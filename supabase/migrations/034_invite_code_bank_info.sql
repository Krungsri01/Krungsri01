-- =====================================================================
-- Migration 034: ລະຫັດເຊີນ + ຂໍ້ມູນທະນາຄານຕອນສະໝັກ + 300S ເປັນ 6%
-- ຕ້ອງແລ່ນ 011, 028 ແລະ 030 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   1. ສະໝັກໄດ້ສະເພາະຜູ້ທີ່ມີລະຫັດເຊີນ "bay059" (ກວດໃນເຊີບເວີ → ຂ້າມໜ້າເວັບບໍ່ໄດ້)
--   2. profiles ມີຖັນ bank_name ແລະ bank_account (ສົ່ງມາເປັນ metadata ຕອນສະໝັກ)
--   3. admin_list_users ສົ່ງ bank_name / bank_account ໃຫ້ admin ເບິ່ງ
--   4. ເປີເຊັນ 300S: 8% → 6% (ຕ້ອງກົງກັບ PAYOUT_PCT_BY_DURATION ໃນ src/hooks/useTimedTrades.js)
-- =====================================================================

-- 1. ຖັນທະນາຄານ
alter table public.profiles add column if not exists bank_name text
  check (bank_name is null or char_length(bank_name) between 1 and 100);
alter table public.profiles add column if not exists bank_account text
  check (bank_account is null or bank_account ~ '^[0-9]{6,20}$');

-- 2. ສ້າງ profile ເມື່ອສະໝັກ: ຕ້ອງມີລະຫັດເຊີນຖືກຕ້ອງ (ບໍ່ຖືກ → ຍົກເລີກການສະໝັກທັງໝົດ)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  fname  text := nullif(left(btrim(new.raw_user_meta_data ->> 'first_name'), 50), '');
  lname  text := nullif(left(btrim(new.raw_user_meta_data ->> 'last_name'), 50), '');
  name   text := coalesce(
    nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 50), ''),
    nullif(left(btrim(concat_ws(' ', fname, lname)), 50), '')
  );
  bname  text := nullif(left(btrim(new.raw_user_meta_data ->> 'bank_name'), 100), '');
  bacct  text := nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'bank_account', ''), '[^0-9]', '', 'g'), '');
  invite text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
begin
  if invite <> 'bay059' then
    raise exception 'INVITE_CODE_INVALID';
  end if;
  if bacct is not null and bacct !~ '^[0-9]{6,20}$' then
    raise exception 'BANK_ACCOUNT_INVALID';
  end if;

  insert into public.profiles (id, display_name, first_name, last_name, bank_name, bank_account)
  values (new.id, name, fname, lname, bname, bacct)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 3. ລາຍຊື່ຜູ້ໃຊ້ສຳລັບ admin: ເພີ່ມຂໍ້ມູນທະນາຄານ (ປ່ຽນຮູບແບບຜົນ → ລຶບແລ້ວສ້າງໃໝ່)
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  display_name       text,
  first_name         text,
  last_name          text,
  photo_path         text,
  status             text,
  created_at         timestamptz,
  last_sign_in_at    timestamptz,
  cash_thb           numeric,
  gold_oz            numeric,
  starting_cash_thb  numeric,
  trade_count        bigint,
  last_trade_at      timestamptz,
  is_admin           boolean,
  bank_name          text,
  bank_account       text
)
language plpgsql
stable
security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.first_name,
    p.last_name,
    p.photo_path,
    p.status,
    u.created_at,
    u.last_sign_in_at,
    p.cash_thb,
    p.gold_oz,
    p.starting_cash_thb,
    count(t.id),
    max(t.created_at),
    exists (select 1 from public.admins a where a.user_id = u.id),
    p.bank_name,
    p.bank_account
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.trades t on t.user_id = u.id
  group by u.id, p.id
  order by (p.status = 'pending') desc, u.created_at desc;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant  execute on function public.admin_list_users() to authenticated;

-- 4. ເປີເຊັນຕາມເວລາ: 300S = 6% · 600S = 10% · 900S = 15% · 1200S = 20%
create or replace function public.timed_trade_pct(p_seconds int)
returns numeric
language sql
immutable
as $$
  select case p_seconds
    when 300  then 6
    when 600  then 10
    when 900  then 15
    when 1200 then 20
  end::numeric
$$;
