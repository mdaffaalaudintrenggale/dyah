# Supabase — konten & media portfolio

Supabase dipakai untuk dua hal:

1. **Tabel `public.site_content`** — menyimpan seluruh dokumen konten situs
   (teks, daftar organisasi, skill, sertifikat, karya, dokumen, dan pengaturan
   tampilan) sebagai satu baris JSONB.
2. **Bucket `site-media`** — menyimpan foto dan berkas PDF yang diunggah dari
   panel admin. Bucket bersifat publik untuk dibaca; penulisan hanya lewat
   server.
3. **Bucket `site-private`** — menyimpan hash sandi admin (`admin.json`).
   Bucket privat: tidak bisa dibaca publik, hanya server dengan service role.

## Sandi admin

- Saat pertama kali dipakai, login memakai `ADMIN_PASSWORD` dari `.env`.
- Setelah sandi diubah dari menu **Keamanan** di panel admin, hash bcrypt
  disimpan di `site-private/admin.json` dan nilai `.env` tidak lagi dipakai.
- Untuk kembali ke sandi dari `.env`, hapus objek `admin.json` di bucket
  `site-private`.

## Setup sekali saja

1. Buka **Supabase Dashboard → SQL Editor → New query**.
2. Salin isi [`schema.sql`](./schema.sql), tempel, lalu klik **Run**.
   Skrip ini membuat tabel, RLS baca publik, trigger `updated_at`, dan bucket
   `site-media` beserta batas ukuran/MIME.
3. Isi `.env`:

   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   SUPABASE_BUCKET=site-media
   SUPABASE_PRIVATE_BUCKET=site-private
   ```

4. Jalankan ulang server (`mulai.bat` atau `go run . serve`).
5. Masuk ke `/admin`, lalu klik **Simpan** satu kali. Konten lokal
   `storage/content.json` akan disalin ke tabel `site_content`.

Mulai saat itu:

- `GET /api/content` membaca dari Supabase (fallback ke file lokal bila tabel
  belum ada atau Supabase tidak dapat dihubungi).
- `PUT /api/content` menyimpan ke Supabase dan tetap menulis salinan lokal.
- `POST /api/upload` mengunggah foto/PDF ke bucket lalu mengembalikan URL
  publik. Bila Supabase tidak dikonfigurasi, berkas disimpan lokal di
  `public/assets/img/uploads/`.

## Catatan keamanan

- **Jangan pernah** menaruh `SUPABASE_SERVICE_ROLE_KEY` di HTML/JavaScript
  frontend. Key ini hanya dibaca server dari `.env`, dan `.env` sudah
  di-ignore oleh Git.
- Publishable key (`sb_publishable_...`) boleh dipakai di browser, tetapi
  aplikasi ini tidak memerlukannya karena pembacaan publik dilakukan server.
- Kebijakan RLS pada tabel hanya mengizinkan `SELECT` publik. Operasi tulis
  hanya bisa dilakukan oleh `service_role`.

## Struktur penyimpanan

```
site_content
├── id = 1
├── data = { ...seluruh content.json... }
└── updated_at

site-media/
└── uploads/
    ├── foto-hero-xxxx.jpg
    └── sertifikat-xxxx.pdf

site-private/
└── admin.json      (hash bcrypt sandi admin — tidak publik)
```
