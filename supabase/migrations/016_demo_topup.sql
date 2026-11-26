-- =====================================================================
-- Migration 016: ຮັບເງິນຈຳລອງ (ຜູ້ໃຊ້ເຕີມເງິນປອມໃຫ້ຕົນເອງ ບໍ່ຕ້ອງໂອນຫຍັງ)
-- ຕ້ອງແລ່ນ 007 ກ່ອນ (require_approved). ແລ່ນຊ້ຳໄດ້
--   ເງິນນີ້ເປັນເງິນຈຳລອງ ບໍ່ມີມູນຄ່າແທ້ → ເພີ່ມທັງ cash ແລະ starting_cash (ບໍ່ນັບເປັນກຳໄລ)
--   ຈຳກັດ ฿1–฿1,000,000 ຕໍ່ຄັ້ງ ແລະ ເງິນສົດລວມບໍ່ເກີນ ฿10,000,000
-- =====================================================================

create table if not exists public.demo_topups (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  amount_thb  numeric(16, 2) not null check (amount_thb > 0),
  created_at  timestamptz not null default now()
);
create index if not exists demo_topups_user_idx on public.demo_topups (user_id, created_at desc);
alter table public.demo_topups enable row level security;
drop policy if exists "read own demo topups" on public.demo_topups;
create policy "read own demo topups" on public.demo_topups
  for select to authenticated using (user_id = auth.uid());
grant select on public.demo_topups to authenticated;

create or replace function public.claim_demo_cash(p_amount numeric)
returns json
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  amt numeric := round(p_amount, 2);
  acc public.profiles;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if amt is null or amt < 1 or amt > 1000000 then
    raise exception 'จำนวนต้องอยู่ระหว่าง ฿1 ถึง ฿1,000,000 ต่อครั้ง';
  end if;

  select * into acc from public.profiles where id = uid for update;
  if acc.cash_thb + amt > 10000000 then
    raise exception 'เงินจำลองรวมต้องไม่เกิน ฿10,000,000 (มีอยู่ ฿%)', acc.cash_thb;
  end if;

  update public.profiles
    set cash_thb = cash_thb + amt, starting_cash_thb = starting_cash_thb + amt
    where id = uid
    returning * into acc;

  insert into public.demo_topups (user_id, amount_thb) values (uid, amt);

  return json_build_object('amount_thb', amt, 'cash_thb', acc.cash_thb);
end;
$$;

revoke execute on function public.claim_demo_cash(numeric) from public, anon;
grant  execute on function public.claim_demo_cash(numeric) to authenticated;

notify pgrst, 'reload schema';
