-- =====================================================================
-- Migration 017: ໂລໂກ້ເວັບທີ່ admin ປ່ຽນໄດ້ (ປ່ຽນທັງລະບົບ: navbar + favicon)
-- ຕ້ອງແລ່ນ 003 (is_admin) ແລະ 009 (bucket "site-pages") ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ທຸກຄົນອ່ານໄດ້ (ລວມທັງໜ້າ login ທີ່ຍັງບໍ່ເຂົ້າລະບົບ)
--   ແກ້ໄດ້ສະເພາະ admin ຜ່ານ admin_set_logo
--   ໄຟລ໌ຮູບເກັບໃນ bucket "site-pages" ໂຟນເດີ logo/
-- =====================================================================

create table if not exists public.site_settings (
  id          int primary key default 1 check (id = 1),  -- ມີແຖວດຽວ
  logo_path   text check (logo_path is null or logo_path ~ '^logo/[A-Za-z0-9._-]{1,100}$'),
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
alter table public.site_settings enable row level security;

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

drop policy if exists "everyone reads site settings" on public.site_settings;
create policy "everyone reads site settings" on public.site_settings
  for select to anon, authenticated using (true);
grant select on public.site_settings to anon, authenticated;

-- p_path = null → ກັບໄປໃຊ້ໂລໂກ້ເລີ່ມຕົ້ນ
create or replace function public.admin_set_logo(p_path text)
returns public.site_settings
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_settings;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_path is not null and p_path !~ '^logo/[A-Za-z0-9._-]{1,100}$' then
    raise exception 'ไฟล์โลโก้ไม่ถูกต้อง';
  end if;

  update public.site_settings
     set logo_path = p_path, updated_at = now(), updated_by = auth.uid()
   where id = 1
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'set_logo', json_build_object('path', p_path));

  return rec;
end;
$$;

revoke execute on function public.admin_set_logo(text) from public, anon;
grant  execute on function public.admin_set_logo(text) to authenticated;

-- Realtime: ທຸກໜ້າທີ່ເປີດຢູ່ເຫັນໂລໂກ້ໃໝ່ທັນທີ ບໍ່ຕ້ອງ refresh
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_settings'
  ) then
    alter publication supabase_realtime add table public.site_settings;
  end if;
end;
$$;
