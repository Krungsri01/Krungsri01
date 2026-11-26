-- =====================================================================
-- Migration 003: ຫຼັງບ້ານ (admin) — ເບິ່ງຂໍ້ມູນຜູ້ສະໝັກແຕ່ລະຄົນ (ອ່ານຢ່າງດຽວ)
-- ແລ່ນຊ້ຳໄດ້
-- =====================================================================

-- 1. ລາຍຊື່ admin (ບໍ່ມີ policy → browser ອ່ານ/ແກ້ໂດຍກົງບໍ່ໄດ້)
--    ເພີ່ມ admin ໄດ້ສະເພາະໃນ SQL Editor:
--    insert into public.admins (user_id) values ('<uuid ຂອງຜູ້ໃຊ້>');
create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;

-- 2. ຜູ້ໃຊ້ປັດຈຸບັນເປັນ admin ບໍ?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 3. ລາຍຊື່ຜູ້ສະໝັກທັງໝົດ + ສະຫຼຸບບັນຊີ (admin ເທົ່ານັ້ນ)
--    email ແລະ ເວລາເຂົ້າສູ່ລະບົບ ຢູ່ໃນ auth.users ເຊິ່ງ browser ອ່ານບໍ່ໄດ້
--    → ຕ້ອງໃຊ້ function ແບບ security definer ທີ່ກວດສິດກ່ອນ
create or replace function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  created_at         timestamptz,
  last_sign_in_at    timestamptz,
  cash_thb           numeric,
  gold_oz            numeric,
  starting_cash_thb  numeric,
  trade_count        bigint,
  last_trade_at      timestamptz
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
    u.created_at,
    u.last_sign_in_at,
    p.cash_thb,
    p.gold_oz,
    p.starting_cash_thb,
    count(t.id),
    max(t.created_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.trades t on t.user_id = u.id
  group by u.id, p.id
  order by u.created_at desc;
end;
$$;

-- 4. ປະຫວັດການຊື້ຂາຍຂອງຜູ້ໃຊ້ຄົນໜຶ່ງ (admin ເທົ່ານັ້ນ)
create or replace function public.admin_user_trades(p_user uuid)
returns setof public.trades
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  return query
  select * from public.trades where user_id = p_user order by created_at desc;
end;
$$;

-- 5. ສິດ: ສະເພາະຜູ້ທີ່ເຂົ້າສູ່ລະບົບເອີ້ນໄດ້ (ແລະ function ກວດ admin ອີກຊັ້ນ)
revoke execute on function public.is_admin()                from public, anon;
revoke execute on function public.admin_list_users()        from public, anon;
revoke execute on function public.admin_user_trades(uuid)   from public, anon;
grant  execute on function public.is_admin()                to authenticated;
grant  execute on function public.admin_list_users()        to authenticated;
grant  execute on function public.admin_user_trades(uuid)   to authenticated;
