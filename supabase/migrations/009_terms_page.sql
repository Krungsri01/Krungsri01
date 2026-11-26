-- =====================================================================
-- Migration 009: ໜ້າ "ข้อกำหนด" ທີ່ admin ແກ້ຂໍ້ຄວາມ ແລະ ຮູບໄດ້
-- ຕ້ອງແລ່ນ 003 ກ່ອນ (ໃຊ້ is_admin). ແລ່ນຊ້ຳໄດ້
--   ຜູ້ໃຊ້ທີ່ login ອ່ານໄດ້, ແກ້ໄດ້ສະເພາະ admin ຜ່ານ admin_save_page
--   ຮູບເກັບໃນ storage bucket "site-pages" (ທຸກຄົນເບິ່ງໄດ້, admin ອັບໂຫຼດ/ລຶບ)
-- =====================================================================

create table if not exists public.site_pages (
  slug        text primary key,
  title       text not null default '' check (char_length(title) <= 200),
  body        text not null default '' check (char_length(body) <= 20000),
  images      jsonb not null default '[]'::jsonb,  -- [{ "path": "terms/...", "caption": "..." }]
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
alter table public.site_pages enable row level security;

drop policy if exists "signed-in users read pages" on public.site_pages;
create policy "signed-in users read pages" on public.site_pages
  for select to authenticated using (true);
-- ໂປຣເຈັກນີ້ບໍ່ໃຫ້ສິດຕາຕະລາງໃໝ່ອັດຕະໂນມັດ → ຕ້ອງ grant ເອງ (ຄືກັບ schema.sql)
grant select on public.site_pages to authenticated;

insert into public.site_pages (slug, title) values ('terms', 'ข้อกำหนดการใช้งาน')
on conflict (slug) do nothing;

create or replace function public.admin_save_page(p_slug text, p_title text, p_body text, p_images jsonb)
returns public.site_pages
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_pages;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_slug !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'ชื่อหน้าไม่ถูกต้อง';
  end if;
  if jsonb_typeof(coalesce(p_images, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_images, '[]'::jsonb)) > 20 then
    raise exception 'รูปภาพต้องไม่เกิน 20 รูป';
  end if;

  insert into public.site_pages (slug, title, body, images, updated_at, updated_by)
  values (p_slug, coalesce(btrim(p_title), ''), coalesce(p_body, ''), coalesce(p_images, '[]'::jsonb), now(), auth.uid())
  on conflict (slug) do update
    set title = excluded.title, body = excluded.body, images = excluded.images,
        updated_at = now(), updated_by = auth.uid()
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'save_page:' || p_slug, json_build_object('images', jsonb_array_length(rec.images)));

  return rec;
end;
$$;

revoke execute on function public.admin_save_page(text, text, text, jsonb) from public, anon;
grant  execute on function public.admin_save_page(text, text, text, jsonb) to authenticated;

-- ---------- ຮູບ (Supabase Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-pages', 'site-pages', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin uploads site images" on storage.objects;
create policy "admin uploads site images" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-pages' and public.is_admin());

-- ການລຶບຜ່ານ API ຕ້ອງອ່ານແຖວໄດ້ກ່ອນ (ການເບິ່ງຮູບຜ່ານ public URL ບໍ່ຕ້ອງໃຊ້ policy ນີ້)
drop policy if exists "admin reads site images" on storage.objects;
create policy "admin reads site images" on storage.objects
  for select to authenticated using (bucket_id = 'site-pages' and public.is_admin());

drop policy if exists "admin deletes site images" on storage.objects;
create policy "admin deletes site images" on storage.objects
  for delete to authenticated using (bucket_id = 'site-pages' and public.is_admin());
