-- =====================================================================
-- Migration 010: ປຸ່ມຈຳນວນດ່ວນໃນໜ້າຊື້ຂາຍ ທີ່ admin ກຳນົດຄ່າໄດ້
-- ຕ້ອງແລ່ນ 003 ແລະ 008 ກ່ອນ (ໃຊ້ is_admin, admin_audit_log.detail). ແລ່ນຊ້ຳໄດ້
--   ປຸ່ມພຽງແຕ່ເຕີມຈຳນວນໃສ່ຊ່ອງ. ລາຄາ ແລະ ກຳໄລ/ຂາດທຶນ ຍັງມາຈາກ execute_trade ຕາມປົກກະຕິ
-- =====================================================================

create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
alter table public.app_settings enable row level security;

drop policy if exists "signed-in users read settings" on public.app_settings;
create policy "signed-in users read settings" on public.app_settings
  for select to authenticated using (true);
grant select on public.app_settings to authenticated;

insert into public.app_settings (key, value)
values ('trade_presets', '{"thb": [1000, 5000, 10000], "pct": [25, 50, 100]}'::jsonb)
on conflict (key) do nothing;

create or replace function public.admin_save_trade_presets(p_thb numeric[], p_pct numeric[])
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  p_thb := coalesce(p_thb, '{}');
  p_pct := coalesce(p_pct, '{}');
  if cardinality(p_thb) > 8 or cardinality(p_pct) > 8 then
    raise exception 'ตั้งได้ไม่เกิน 8 ปุ่มต่อแบบ';
  end if;
  if exists (select 1 from unnest(p_thb) x where x is null or x <= 0 or x > 100000000) then
    raise exception 'จำนวนเงินต้องมากกว่า 0 และไม่เกิน 100,000,000 บาท';
  end if;
  if exists (select 1 from unnest(p_pct) x where x is null or x <= 0 or x > 100) then
    raise exception 'เปอร์เซ็นต์ต้องมากกว่า 0 และไม่เกิน 100';
  end if;

  v := jsonb_build_object('thb', to_jsonb(p_thb), 'pct', to_jsonb(p_pct));

  insert into public.app_settings (key, value, updated_at, updated_by)
  values ('trade_presets', v, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'save_trade_presets', v);

  return v;
end;
$$;

revoke execute on function public.admin_save_trade_presets(numeric[], numeric[]) from public, anon;
grant  execute on function public.admin_save_trade_presets(numeric[], numeric[]) to authenticated;
