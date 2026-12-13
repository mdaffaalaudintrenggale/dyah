-- ============================================================================
-- Skema Supabase untuk portfolio Dyah
-- Jalankan sekali di Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Aman dijalankan ulang (idempotent).
-- ============================================================================

-- 1) Dokumen konten situs (satu baris JSONB, id = 1)
create table if not exists public.site_content (
  id integer primary key default 1,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint site_content_single_row check (id = 1)
);

create or replace function public.touch_site_content()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists site_content_touch on public.site_content;
create trigger site_content_touch
before update on public.site_content
for each row execute function public.touch_site_content();

-- RLS: pengunjung hanya boleh membaca. Penulisan dilakukan server memakai
-- service role key (bypass RLS), jadi tidak ada policy insert/update publik.
alter table public.site_content enable row level security;

drop policy if exists "site_content_public_read" on public.site_content;
create policy "site_content_public_read"
on public.site_content
for select
using (true);

grant select on public.site_content to anon, authenticated;
grant all on public.site_content to service_role;

-- 2) Bucket media publik untuk foto & dokumen (PDF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-media',
  'site-media',
  true,
  8388608,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'image/avif',
    'application/pdf'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Bucket publik: berkas dapat diakses lewat URL publik. Upload hanya lewat
-- backend dengan service role key, sehingga tidak perlu policy tulis untuk anon.

-- 3) Bucket privat untuk kredensial admin (hash sandi). Tidak bisa dibaca publik.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-private',
  'site-private',
  false,
  65536,
  array['application/json']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

