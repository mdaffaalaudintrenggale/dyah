# Portfolio Dyah — Laravel Go + Supabase

Situs portfolio ini berjalan di **Laravel Go** (framework Laravel untuk bahasa Go).
Konten disimpan di **Supabase** (tabel `site_content`) dan foto/berkas di
**Supabase Storage** (bucket `site-media`). Bila Supabase belum dikonfigurasi,
aplikasi tetap berjalan dengan penyimpanan lokal `storage/content.json`.

Tidak ada database relasional untuk pengunjung: seluruh dokumen konten disimpan
sebagai satu baris JSONB di Supabase.

## Menjalankan

Klik dua kali `mulai.bat`, atau dari terminal:

```powershell
go build -o dyah.exe .
.\dyah.exe serve
```

Alamat:

- Website: <http://127.0.0.1:8000/>
- Admin: <http://127.0.0.1:8000/admin>
- Password admin: `admin123`

Port dan password bisa diubah lewat `.env` (`SERVER_PORT`, `ADMIN_PASSWORD`).
Laravel Go membutuhkan **Go 1.27 atau lebih baru**.

## Supabase

Ikuti [`supabase/README.md`](supabase/README.md). Ringkasnya:

1. Jalankan [`supabase/schema.sql`](supabase/schema.sql) sekali di SQL Editor.
2. Isi `.env`:

   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   SUPABASE_BUCKET=site-media
   SUPABASE_PRIVATE_BUCKET=site-private
   ```

3. Restart server, buka admin, lalu klik **Simpan** sekali untuk menyalin
   konten lokal ke Supabase.

Secret key hanya dibaca server dan **tidak boleh** dipasang di frontend.
Sandi admin bisa diganti dari menu **Keamanan** di panel admin; hash bcrypt-nya
disimpan di bucket privat `site-private`.

## Upload saat Simpan

Memilih foto/berkas di panel admin hanya menampilkan pratinjau. Berkas baru
benar-benar diunggah ke Supabase Storage saat tombol **Simpan** diklik, lalu
konten diperbarui. Bila salah satu upload gagal, konten tidak disimpan sehingga
tidak ada tautan berkas yang rusak.

Panel admin juga punya bagian **Dokumen** untuk mengunggah PDF/gambar. Dokumen
akan tampil di bagian “Berkas” pada website dan hanya muncul di navbar bila
ada berkas yang diunggah.

## Struktur

```
main.go                     titik masuk aplikasi
bootstrap/app.go            konfigurasi Laravel Go (routing saja)
routes/web.go               halaman publik + berkas statis
routes/api.go               endpoint admin di bawah /api
handlers/portfolio/         handler halaman dan API (termasuk Supabase)
public/                     index.html, admin.html, assets/
public/assets/js/           parallax, konten, admin, ambient
supabase/schema.sql         skema tabel + bucket Supabase
supabase/README.md          panduan setup Supabase
storage/content.json        cadangan konten lokal / fallback
storage/content.json.bak    salinan revisi sebelumnya
```

## API

| Metode | Alamat         | Keterangan                             |
| ------ | -------------- | -------------------------------------- |
| POST   | `/api/login`   | Tukar password menjadi token bearer    |
| PUT    | `/api/password`| Ganti sandi admin (butuh token)        |
| GET    | `/api/content` | Ambil seluruh konten situs             |
| PUT    | `/api/content` | Simpan konten (butuh token)            |
| POST   | `/api/upload`  | Unggah foto/PDF base64 (butuh token)   |

Foto/berkas disimpan di Supabase Storage dan URL publiknya otomatis dipakai
website. Bila Supabase tidak aktif, berkas disimpan di
`public/assets/img/uploads/`.

## Tema panel admin

Panel admin memakai aset **Velzon (Material)** yang disalin ke
`public/assets/velzon/` (Bootstrap, ikon, dan CSS aplikasi). Sumber aslinya ada
di folder `material velzon/material/assets/` (tidak ikut di-commit karena besar).
Penyesuaian khusus panel admin ada di `public/assets/css/admin.css`.

## Versi Node lama

`server.js` masih disimpan sebagai versi lama dan sudah diarahkan ke folder
`public/` serta `storage/`. Jalankan dengan `node server.js` bila diperlukan.
Versi Node ini belum memakai Supabase.

