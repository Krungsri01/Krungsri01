-- =====================================================================
-- Migration 026: ປຸ່ມຕິດຕໍ່ Line ໃນໜ້າຕິດຕໍ່ (admin ໃສ່ລິ້ງເອງ)
-- ຕ້ອງແລ່ນ 017 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   site_settings.line_url: null = ບໍ່ສະແດງປຸ່ມ
--   ຮັບສະເພາະ https://…line.me/… ຫຼື https://lin.ee/… (ກັນລິ້ງແປກ ຫຼື javascript:)
-- =====================================================================

alter table public.site_settings add column if not exists line_url text;

alter table public.site_settings drop constraint if exists site_settings_line_url_check;
alter table public.site_settings
  add constraint site_settings_line_url_check check (
    line_url is null
    or (char_length(line_url) <= 300
        and line_url ~* '^https://([a-z0-9-]+\.)*(line\.me|lin\.ee)(/[^\s<>"'']*)?$')
  );

create or replace function public.admin_set_line_url(p_url text)
returns public.site_settings
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_settings;
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if v_url is not null and (char_length(v_url) > 300
      or v_url !~* '^https://([a-z0-9-]+\.)*(line\.me|lin\.ee)(/[^\s<>"'']*)?$') then
    raise exception 'ลิงก์ต้องเป็นลิงก์ LINE ที่ขึ้นต้นด้วย https:// (เช่น https://lin.ee/... หรือ https://line.me/...)';
  end if;

  update public.site_settings
     set line_url = v_url, updated_at = now(), updated_by = auth.uid()
   where id = 1
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'set_line_url', json_build_object('url', v_url));

  return rec;
end;
$$;

revoke execute on function public.admin_set_line_url(text) from public, anon;
grant  execute on function public.admin_set_line_url(text) to authenticated;
