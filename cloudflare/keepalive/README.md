# Supabase Keep-Alive (Cloudflare Worker)

Worker ini memanggil REST API Supabase setiap 6 jam supaya project free tier
tidak dianggap tidak aktif lalu di-pause.

## Deploy lewat dashboard Cloudflare

1. Buka **Workers & Pages → Create → Worker**.
2. Beri nama `dyah-supabase-keepalive`.
3. Klik **Edit code**, lalu ganti seluruh isi editor dengan isi
   [`src/index.js`](src/index.js).
4. **Save and Deploy**.
5. Buka **Settings → Variables and Secrets**, tambahkan:
   - `SUPABASE_URL` = `https://bvrggpxcntkmrvhslnik.supabase.co`
   - `SUPABASE_ANON_KEY` = publishable key (`sb_publishable_...`), klik **Encrypt**
6. Buka **Settings → Triggers → Cron Triggers**, tambahkan:
   ```
   0 */6 * * *
   ```
7. Buka URL Worker untuk mengetes; respons `{"ok":true,...}` berarti berhasil.

## Deploy lewat CLI

```bash
cd cloudflare/keepalive
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler deploy
```

Jangan memakai service role/secret key di Worker. Cukup publishable key karena
tabel `site_content` punya policy RLS untuk `select` publik.
