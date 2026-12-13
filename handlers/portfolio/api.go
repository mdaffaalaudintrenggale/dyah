package portfolio

import (
	"bytes"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/web"
	"golang.org/x/crypto/bcrypt"
)

const (
	maxBody      = 12 << 20 // 12 MB
	maxUpload    = 8 << 20  // 8 MB
	tokenTTL     = 8 * time.Hour
	contentRowID = 1
)

var (
	errBodyTooLarge      = errors.New("body terlalu besar")
	errUnsupportedUpload = errors.New("file tidak didukung atau terlalu besar")
	dataURLPattern       = regexp.MustCompile(`^data:(image/(png|jpeg|webp|gif|avif)|application/pdf);base64,([A-Za-z0-9+/=\s]+)$`)
	slugPattern          = regexp.MustCompile(`[^a-z0-9]+`)
)

var uploadExt = map[string]string{
	"image/png":       ".png",
	"image/jpeg":      ".jpg",
	"image/webp":      ".webp",
	"image/gif":       ".gif",
	"image/avif":      ".avif",
	"application/pdf": ".pdf",
}

// API holds the admin endpoints and their in-memory login tokens.
type API struct {
	cfg      *config.Config
	password string

	// Supabase (opsional). Bila URL + secret key diisi, konten dan media
	// disimpan di Supabase; bila tidak, tetap memakai file lokal.
	supabaseURL   string
	supabaseKey   string
	bucket        string
	privateBucket string
	httpClient    *http.Client
	readClient    *http.Client

	mu     sync.Mutex
	tokens map[string]time.Time
}

// NewAPI builds the admin API, reading ADMIN_PASSWORD from the environment.
func NewAPI(cfg *config.Config) *API {
	base := cfg.App.BasePath
	if base == "" {
		base = "."
	}
	env := config.ReadEnv(base)
	password := env.String("ADMIN_PASSWORD", "admin123")

	secret := env.String("SUPABASE_SERVICE_ROLE_KEY", "")
	if secret == "" {
		secret = env.String("SUPABASE_SECRET_KEY", "")
	}

	bucket := strings.TrimSpace(env.String("SUPABASE_BUCKET", "site-media"))
	if bucket == "" {
		bucket = "site-media"
	}

	privateBucket := strings.TrimSpace(env.String("SUPABASE_PRIVATE_BUCKET", "site-private"))
	if privateBucket == "" {
		privateBucket = "site-private"
	}

	return &API{
		cfg:           cfg,
		password:      password,
		supabaseURL:   strings.TrimRight(strings.TrimSpace(env.String("SUPABASE_URL", "")), "/"),
		supabaseKey:   strings.TrimSpace(secret),
		bucket:        bucket,
		privateBucket: privateBucket,
		httpClient:    &http.Client{Timeout: 45 * time.Second},
		readClient:    &http.Client{Timeout: 6 * time.Second},
		tokens:        make(map[string]time.Time),
	}
}

func (a *API) supabaseReady() bool {
	return a.supabaseURL != "" && a.supabaseKey != "" && a.bucket != ""
}

func (a *API) contentPath() string {
	return a.cfg.App.StoragePath("content.json")
}

func (a *API) credentialsPath() string {
	return a.cfg.App.StoragePath("admin.json")
}

type storedCredentials struct {
	PasswordHash string `json:"passwordHash"`
	UpdatedAt    string `json:"updatedAt,omitempty"`
}

// readPrivateObject mengambil berkas rahasia dari bucket privat Supabase.
func (a *API) readPrivateObject(name string) ([]byte, bool, error) {
	// Query unik mencegah CDN mengembalikan versi lama sesaat setelah sandi diubah.
	cacheBust := strconv.FormatInt(time.Now().UnixNano(), 36)
	path := "/storage/v1/object/" + a.privateBucket + "/" + name + "?v=" + cacheBust
	res, err := a.supabaseDoWith(
		a.readClient,
		http.MethodGet,
		path,
		"",
		nil,
		map[string]string{"Cache-Control": "no-cache"},
	)
	if err != nil {
		return nil, false, err
	}
	defer res.Body.Close()

	if res.StatusCode == http.StatusNotFound ||
		res.StatusCode == http.StatusBadRequest {
		body, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
		text := strings.ToLower(string(body))
		if res.StatusCode == http.StatusNotFound ||
			strings.Contains(text, "not_found") ||
			strings.Contains(text, "not found") ||
			strings.Contains(text, "nosuchkey") {
			return nil, false, nil
		}
		return nil, false, errors.New(strings.TrimSpace(string(body)))
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return nil, false, supabaseError(res)
	}

	data, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil {
		return nil, false, err
	}
	return data, true, nil
}

// writePrivateObject menyimpan berkas rahasia (hash sandi) ke bucket privat.
func (a *API) writePrivateObject(name string, data []byte) error {
	path := "/storage/v1/object/" + a.privateBucket + "/" + name
	res, err := a.supabaseDo(
		http.MethodPost,
		path,
		"application/json",
		data,
		map[string]string{"x-upsert": "true", "Cache-Control": "no-store"},
	)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return supabaseError(res)
	}
	return nil
}

// loadPasswordHash mengembalikan hash tersimpan, atau string kosong bila
// belum ada (berarti masih memakai ADMIN_PASSWORD dari .env).
func (a *API) loadPasswordHash() (string, error) {
	var data []byte
	var found bool

	if a.supabaseReady() {
		remote, ok, err := a.readPrivateObject("admin.json")
		if err != nil {
			return "", err
		}
		data, found = remote, ok
	} else {
		local, err := os.ReadFile(a.credentialsPath())
		if errors.Is(err, os.ErrNotExist) {
			return "", nil
		}
		if err != nil {
			return "", err
		}
		data, found = local, true
	}

	if !found {
		return "", nil
	}

	data = bytes.TrimPrefix(data, []byte{0xEF, 0xBB, 0xBF}) // buang BOM bila ada
	var credentials storedCredentials
	if err := json.Unmarshal(data, &credentials); err != nil {
		return "", errors.New("format kredensial tidak valid")
	}
	return strings.TrimSpace(credentials.PasswordHash), nil
}

func (a *API) checkPassword(password string) (bool, error) {
	hash, err := a.loadPasswordHash()
	if err != nil {
		return false, err
	}

	if hash != "" {
		return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil, nil
	}

	return secureEqual(password, a.password), nil
}

func (a *API) writeLocalCredentials(data []byte) error {
	path := a.credentialsPath()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o600)
}

// UpdatePassword mengganti sandi admin. Sandi lama tetap diminta meskipun
// permintaan sudah membawa token login.
func (a *API) UpdatePassword(r *web.Request) *web.Response {
	if !a.authorized(r) {
		return jsonError(http.StatusUnauthorized, "Sesi berakhir, silakan masuk lagi.")
	}

	var body struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return jsonError(statusOf(err), err.Error())
	}

	if len(body.NewPassword) < 8 || len(body.NewPassword) > 72 {
		return jsonError(http.StatusBadRequest, "Sandi baru harus 8–72 karakter.")
	}

	ok, err := a.checkPassword(body.CurrentPassword)
	if err != nil {
		return jsonError(http.StatusServiceUnavailable, "Tidak dapat memeriksa sandi saat ini. Coba lagi.")
	}
	if !ok {
		return jsonError(http.StatusBadRequest, "Sandi saat ini salah.")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(body.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		return jsonError(http.StatusInternalServerError, "Gagal membuat hash sandi.")
	}

	payload, err := json.Marshal(storedCredentials{
		PasswordHash: string(hash),
		UpdatedAt:    time.Now().UTC().Format(time.RFC3339),
	})
	if err != nil {
		return jsonError(http.StatusInternalServerError, "Gagal menyiapkan kredensial.")
	}

	if a.supabaseReady() {
		err = a.writePrivateObject("admin.json", payload)
	} else {
		err = a.writeLocalCredentials(payload)
	}
	if err != nil {
		return jsonError(http.StatusBadGateway, "Gagal menyimpan sandi: "+err.Error())
	}

	return web.JSON(map[string]bool{"ok": true})
}

// Login exchanges the admin password for a short-lived bearer token.
func (a *API) Login(r *web.Request) *web.Response {
	var body struct {
		Password string `json:"password"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return jsonError(statusOf(err), err.Error())
	}

	if ok, err := a.checkPassword(body.Password); err != nil {
		return jsonError(http.StatusServiceUnavailable, "Tidak dapat memeriksa sandi. Coba lagi.")
	} else if !ok {
		return jsonError(http.StatusUnauthorized, "Password salah.")
	}

	return web.JSON(map[string]string{"token": a.createToken()}).WithHeader("Cache-Control", "no-store")
}

// GetContent returns the current site content.
func (a *API) GetContent(*web.Request) *web.Response {
	if data, ok := a.readSupabaseContent(); ok {
		return web.JSON(data).WithHeader("Cache-Control", "no-store")
	}

	data, err := os.ReadFile(a.contentPath())
	if err != nil || !json.Valid(data) {
		return web.JSON(map[string]any{}).WithHeader("Cache-Control", "no-store")
	}

	return web.JSON(json.RawMessage(data)).WithHeader("Cache-Control", "no-store")
}

// PutContent validates and saves the whole content document.
func (a *API) PutContent(r *web.Request) *web.Response {
	if !a.authorized(r) {
		return jsonError(http.StatusUnauthorized, "Sesi berakhir, silakan masuk lagi.")
	}

	data, err := readBody(r)
	if err != nil {
		return jsonError(statusOf(err), err.Error())
	}

	var content map[string]any
	if err := json.Unmarshal(data, &content); err != nil || content == nil {
		return jsonError(http.StatusBadRequest, "Format konten tidak valid.")
	}

	if a.supabaseReady() {
		if err := a.writeSupabaseContent(data); err != nil {
			// Tetap simpan salinan lokal agar data tidak hilang.
			_ = a.writeContent(content)
			return jsonError(http.StatusBadGateway, "Gagal menyimpan ke Supabase: "+err.Error())
		}
		_ = a.writeContent(content)
		return web.JSON(map[string]bool{"ok": true})
	}

	if err := a.writeContent(content); err != nil {
		return jsonError(http.StatusInternalServerError, "Gagal menyimpan konten.")
	}

	return web.JSON(map[string]bool{"ok": true})
}

// Upload stores an image or PDF sent as a base64 data URL.
func (a *API) Upload(r *web.Request) *web.Response {
	if !a.authorized(r) {
		return jsonError(http.StatusUnauthorized, "Sesi berakhir, silakan masuk lagi.")
	}

	var body struct {
		Filename string `json:"filename"`
		DataURL  string `json:"dataUrl"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return jsonError(statusOf(err), err.Error())
	}

	saved, err := a.saveUpload(body.Filename, body.DataURL)
	if err != nil {
		if errors.Is(err, errUnsupportedUpload) {
			return jsonError(http.StatusBadRequest, "File tidak didukung atau terlalu besar (maks 8 MB).")
		}
		return jsonError(http.StatusBadGateway, "Gagal mengunggah ke Supabase: "+err.Error())
	}

	return web.JSON(map[string]string{"path": saved})
}

func (a *API) authorized(r *web.Request) bool {
	token := strings.TrimSpace(r.BearerToken())
	if token == "" {
		return false
	}

	a.mu.Lock()
	defer a.mu.Unlock()

	expiry, ok := a.tokens[token]
	if !ok {
		return false
	}
	if time.Now().After(expiry) {
		delete(a.tokens, token)
		return false
	}

	return true
}

func (a *API) createToken() string {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		// fall back to the clock if the system random source fails
		return strconv.FormatInt(time.Now().UnixNano(), 36)
	}
	token := hex.EncodeToString(buf)

	a.mu.Lock()
	defer a.mu.Unlock()

	now := time.Now()
	for key, expiry := range a.tokens {
		if now.After(expiry) {
			delete(a.tokens, key)
		}
	}
	a.tokens[token] = now.Add(tokenTTL)

	return token
}

func (a *API) writeContent(content map[string]any) error {
	path := a.contentPath()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}

	// Keep one previous revision, like the original Node server did.
	if previous, err := os.ReadFile(path); err == nil {
		_ = os.WriteFile(path+".bak", previous, 0o644)
	}

	payload, err := json.MarshalIndent(content, "", "  ")
	if err != nil {
		return err
	}
	payload = append(payload, '\n')

	// Write then rename so a crash never leaves a half-written document.
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, payload, 0o644); err != nil {
		return err
	}

	return os.Rename(tmp, path)
}

func (a *API) supabaseDo(method, path, contentType string, body []byte, extra map[string]string) (*http.Response, error) {
	return a.supabaseDoWith(a.httpClient, method, path, contentType, body, extra)
}

func (a *API) supabaseDoWith(client *http.Client, method, path, contentType string, body []byte, extra map[string]string) (*http.Response, error) {
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}

	req, err := http.NewRequest(method, a.supabaseURL+path, reader)
	if err != nil {
		return nil, err
	}
	req.Header.Set("apikey", a.supabaseKey)
	req.Header.Set("Authorization", "Bearer "+a.supabaseKey)
	req.Header.Set("Accept", "application/json")
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for key, value := range extra {
		req.Header.Set(key, value)
	}

	return client.Do(req)
}

func supabaseError(res *http.Response) error {
	body, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
	message := strings.TrimSpace(string(body))
	if message == "" {
		message = res.Status
	}
	return errors.New(message)
}

// readSupabaseContent mengambil satu baris konten dari Supabase (id = 1).
func (a *API) readSupabaseContent() (json.RawMessage, bool) {
	if !a.supabaseReady() {
		return nil, false
	}

	path := "/rest/v1/site_content?id=eq." + strconv.Itoa(contentRowID) + "&select=data"
	res, err := a.supabaseDoWith(a.readClient, http.MethodGet, path, "", nil, nil)
	if err != nil {
		return nil, false
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 1024))
		return nil, false
	}

	var rows []struct {
		Data json.RawMessage `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, maxBody)).Decode(&rows); err != nil {
		return nil, false
	}
	if len(rows) == 0 || len(rows[0].Data) == 0 || !json.Valid(rows[0].Data) {
		return nil, false
	}

	return rows[0].Data, true
}

// writeSupabaseContent menyimpan seluruh dokumen konten sebagai satu baris JSONB.
func (a *API) writeSupabaseContent(raw []byte) error {
	payload := make([]byte, 0, len(raw)+48)
	payload = append(payload, `{"id":`...)
	payload = append(payload, strconv.Itoa(contentRowID)...)
	payload = append(payload, `,"data":`...)
	payload = append(payload, raw...)
	payload = append(payload, '}')

	res, err := a.supabaseDo(
		http.MethodPost,
		"/rest/v1/site_content?on_conflict=id",
		"application/json",
		payload,
		map[string]string{"Prefer": "resolution=merge-duplicates,return=minimal"},
	)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return supabaseError(res)
	}
	return nil
}

// uploadToSupabase menyimpan berkas ke bucket publik dan mengembalikan URL-nya.
func (a *API) uploadToSupabase(name, mime string, buffer []byte) (string, error) {
	objectPath := "uploads/" + name
	path := "/storage/v1/object/" + a.bucket + "/" + objectPath

	res, err := a.supabaseDo(
		http.MethodPost,
		path,
		mime,
		buffer,
		map[string]string{
			"x-upsert":      "true",
			"Cache-Control": "public, max-age=31536000",
		},
	)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()

	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", supabaseError(res)
	}

	return a.supabaseURL + "/storage/v1/object/public/" + a.bucket + "/" + objectPath, nil
}

func (a *API) saveUpload(filename, dataURL string) (string, error) {
	match := dataURLPattern.FindStringSubmatch(dataURL)
	if match == nil {
		return "", errUnsupportedUpload
	}

	mime := match[1]
	ext, ok := uploadExt[mime]
	if !ok {
		return "", errUnsupportedUpload
	}

	raw := strings.Map(func(r rune) rune {
		switch r {
		case ' ', '\t', '\r', '\n':
			return -1
		}
		return r
	}, match[3])

	buffer, err := base64.StdEncoding.DecodeString(raw)
	if err != nil || len(buffer) == 0 || len(buffer) > maxUpload {
		return "", errUnsupportedUpload
	}

	name := slugify(filename) + "-" + strconv.FormatInt(time.Now().UnixMilli(), 36) + ext

	if a.supabaseReady() {
		return a.uploadToSupabase(name, mime, buffer)
	}

	dir := a.cfg.App.PublicPath("assets", "img", "uploads")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}

	if err := os.WriteFile(filepath.Join(dir, name), buffer, 0o644); err != nil {
		return "", err
	}

	return "assets/img/uploads/" + name, nil
}

func slugify(filename string) string {
	base := strings.TrimSuffix(strings.ToLower(filename), filepath.Ext(filename))
	base = strings.Trim(slugPattern.ReplaceAllString(base, "-"), "-")
	if len(base) > 40 {
		base = base[:40]
	}
	if base == "" {
		base = "foto"
	}
	return base
}

func decodeJSON(r *web.Request, dst any) error {
	data, err := readBody(r)
	if err != nil {
		return err
	}
	if len(bytes.TrimSpace(data)) == 0 {
		return errors.New("JSON tidak valid")
	}
	if err := json.Unmarshal(data, dst); err != nil {
		return errors.New("JSON tidak valid")
	}
	return nil
}

func readBody(r *web.Request) ([]byte, error) {
	data, err := io.ReadAll(io.LimitReader(r.Body, maxBody+1))
	if err != nil {
		return nil, errors.New("Gagal membaca data.")
	}
	if len(data) > maxBody {
		return nil, errBodyTooLarge
	}
	return data, nil
}

func statusOf(err error) int {
	if errors.Is(err, errBodyTooLarge) {
		return http.StatusRequestEntityTooLarge
	}
	return http.StatusBadRequest
}

func jsonError(status int, message string) *web.Response {
	return web.JSON(map[string]string{"error": message}).WithStatus(status)
}

func secureEqual(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}
