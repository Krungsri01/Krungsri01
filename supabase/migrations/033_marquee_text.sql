-- =====================================================================
-- Migration 033: admin ປ່ຽນຂໍ້ຄວາມແຖບເລື່ອນ (marquee) ໃນໜ້າຫຼັກໄດ້
-- ຕ້ອງແລ່ນ 017 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   site_settings.marquee_text: 1–200 ຕົວອັກສອນ
-- =====================================================================

alter table public.site_settings
  add column if not exists marquee_text text not null
  default 'Krungsri Asset Management มุ่งมั่นมอบประสบการณ์';

alter table public.site_settings drop constraint if exists site_settings_marquee_text_check;
alter table public.site_settings
  add constraint site_settings_marquee_text_check check (char_length(btrim(marquee_text)) between 1 and 200);

create or replace function public.admin_set_marquee_text(p_text text)
returns public.site_settings
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_settings;
  v_text text := btrim(coalesce(p_text, ''));
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if char_length(v_text) < 1 or char_length(v_text) > 200 then
    raise exception 'ข้อความต้องมี 1–200 ตัวอักษร';
  end if;

  update public.site_settings
     set marquee_text = v_text, updated_at = now(), updated_by = auth.uid()
   where id = 1
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'set_marquee_text', json_build_object('text', v_text));

  return rec;
end;
$$;

revoke execute on function public.admin_set_marquee_text(text) from public, anon;
grant  execute on function public.admin_set_marquee_text(text) to authenticated;
