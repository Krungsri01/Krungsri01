-- =====================================================================
-- Migration 018: ຊື່ເວັບທີ່ admin ປ່ຽນໄດ້ (ແທນ "GoldSim" ທັງລະບົບ)
-- ຕ້ອງແລ່ນ 017 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
-- =====================================================================

alter table public.site_settings
  add column if not exists site_name text not null default 'GoldSim';

alter table public.site_settings drop constraint if exists site_settings_site_name_check;
alter table public.site_settings
  add constraint site_settings_site_name_check check (char_length(btrim(site_name)) between 1 and 40);

create or replace function public.admin_set_site_name(p_name text)
returns public.site_settings
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_settings;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then
    raise exception 'ชื่อเว็บต้องมี 1–40 ตัวอักษร';
  end if;

  update public.site_settings
     set site_name = v_name, updated_at = now(), updated_by = auth.uid()
   where id = 1
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'set_site_name', json_build_object('name', v_name));

  return rec;
end;
$$;

revoke execute on function public.admin_set_site_name(text) from public, anon;
grant  execute on function public.admin_set_site_name(text) to authenticated;
