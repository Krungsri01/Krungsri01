-- =====================================================================
-- Migration 014: ຊື້ແບບກຳນົດເວລາ (300 / 600 / 900 / 1200 ວິນາທີ)
-- ຕ້ອງແລ່ນ 007 ກ່ອນ (require_approved). ແລ່ນຊ້ຳໄດ້
--   ເປີດ: ຊື້ທອງດ້ວຍເງິນທີ່ເລືອກ ທີ່ລາຄາຕະຫຼາດຕອນນັ້ນ (ເຊີບເວີດຶງລາຄາເອງ)
--   ຄົບເວລາ: ຂາຍອັດຕະໂນມັດທີ່ລາຄາຕະຫຼາດຕອນນັ້ນ → ເງິນຄືນ = ຈຳນວນທອງ × ລາຄາອອກ
--   ຜົນມາຈາກລາຄາຕະຫຼາດເທົ່ານັ້ນ: ບໍ່ມີ % ຄົງທີ່ ແລະ ບໍ່ມີ function ໃຫ້ admin ປ່ຽນຜົນ
--   ປິດໂດຍ pg_cron ທຸກ 1 ນາທີ + browser ຂໍປິດທັນທີເມື່ອຄົບເວລາ (ໃຊ້ function ດຽວກັນ)
-- =====================================================================

create table if not exists public.timed_trades (
  id               bigint generated always as identity primary key,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  duration_s       int not null check (duration_s in (300, 600, 900, 1200)),
  quantity_oz      numeric(14, 4) not null check (quantity_oz > 0),
  entry_price_thb  numeric(14, 2) not null check (entry_price_thb > 0),
  cost_thb         numeric(16, 2) not null check (cost_thb > 0),
  opened_at        timestamptz not null default now(),
  expires_at       timestamptz not null,
  status           text not null default 'open' check (status in ('open', 'settled')),
  exit_price_thb   numeric(14, 2),
  payout_thb       numeric(16, 2),
  settled_at       timestamptz
);
create index if not exists timed_trades_user_idx on public.timed_trades (user_id, opened_at desc);
create index if not exists timed_trades_open_idx on public.timed_trades (expires_at) where status = 'open';

alter table public.timed_trades enable row level security;
drop policy if exists "read own timed trades" on public.timed_trades;
create policy "read own timed trades" on public.timed_trades
  for select to authenticated using (user_id = auth.uid());
-- ຂຽນໄດ້ຜ່ານ function ຂ້າງລຸ່ມເທົ່ານັ້ນ
grant select on public.timed_trades to authenticated;

-- ---------- ຜູ້ໃຊ້: ເປີດການຊື້ແບບກຳນົດເວລາ ----------
create or replace function public.open_timed_trade(p_amount numeric, p_seconds int)
returns public.timed_trades
language plpgsql
security definer set search_path = public
as $$
declare
  uid   uuid := auth.uid();
  amt   numeric := round(p_amount, 2);
  price numeric;
  qty   numeric;
  cost  numeric;
  acc   public.profiles;
  rec   public.timed_trades;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if p_seconds is null or p_seconds not in (300, 600, 900, 1200) then
    raise exception 'ระยะเวลาต้องเป็น 300, 600, 900 หรือ 1200 วินาที';
  end if;
  if amt is null or amt < 100 or amt > 100000000 then
    raise exception 'จำนวนเงินต้องอยู่ระหว่าง ฿100 ถึง ฿100,000,000';
  end if;
  if (select count(*) from public.timed_trades where user_id = uid and status = 'open') >= 10 then
    raise exception 'มีรายการที่ยังไม่ครบเวลา 10 รายการแล้ว กรุณารอให้ครบเวลาก่อน';
  end if;

  price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  qty   := floor(amt / price * 10000) / 10000; -- ປັດລົງ ບໍ່ໃຫ້ເກີນເງິນທີ່ເລືອກ
  if qty < 0.0001 then
    raise exception 'จำนวนเงินน้อยเกินไป';
  end if;
  cost := round(qty * price, 2);

  select * into acc from public.profiles where id = uid for update;
  if acc.cash_thb < cost then
    raise exception 'เงินสดไม่พอ (ต้องการ ฿%, มี ฿%)', cost, acc.cash_thb;
  end if;

  update public.profiles set cash_thb = cash_thb - cost where id = uid;

  insert into public.timed_trades (user_id, duration_s, quantity_oz, entry_price_thb, cost_thb, expires_at)
  values (uid, p_seconds, qty, price, cost, now() + make_interval(secs => p_seconds))
  returning * into rec;

  insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
  values (uid, 'buy', qty, price, cost);

  return rec;
end;
$$;

-- ---------- ພາຍໃນ: ປິດລາຍການທີ່ຄົບເວລາ (p_user null = ທຸກຄົນ) ----------
create or replace function public.settle_expired_timed_trades(p_user uuid default null)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  price  numeric;
  t      public.timed_trades;
  payout numeric;
  n      int := 0;
begin
  if not exists (
    select 1 from public.timed_trades
    where status = 'open' and expires_at <= now() and (p_user is null or user_id = p_user)
  ) then
    return 0;
  end if;

  -- ລາຄາອອກ = ລາຄາຕະຫຼາດຕອນປິດ (ດຶງເທື່ອດຽວ ໃຊ້ກັບທຸກລາຍການໃນຮອບນີ້)
  begin
    price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  exception when others then
    return 0; -- ດຶງລາຄາບໍ່ໄດ້ → ປ່ອຍໄວ້ ຮອບໜ້າຄ່ອຍປິດ
  end;

  for t in
    select * from public.timed_trades
    where status = 'open' and expires_at <= now() and (p_user is null or user_id = p_user)
    order by expires_at
    for update skip locked
  loop
    payout := round(t.quantity_oz * price, 2);
    update public.profiles set cash_thb = cash_thb + payout where id = t.user_id;
    update public.timed_trades
      set status = 'settled', exit_price_thb = price, payout_thb = payout, settled_at = now()
      where id = t.id;
    insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
    values (t.user_id, 'sell', t.quantity_oz, price, payout);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- ຜູ້ໃຊ້: ຂໍປິດລາຍການຂອງຕົນເອງທີ່ຄົບເວລາແລ້ວ ----------
create or replace function public.settle_my_timed_trades()
returns int
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  return public.settle_expired_timed_trades(auth.uid());
end;
$$;

revoke execute on function public.open_timed_trade(numeric, int)          from public, anon;
revoke execute on function public.settle_expired_timed_trades(uuid)       from public, anon, authenticated;
revoke execute on function public.settle_my_timed_trades()                from public, anon;
grant  execute on function public.open_timed_trade(numeric, int)          to authenticated;
grant  execute on function public.settle_my_timed_trades()                to authenticated;

-- ປິດລາຍການທີ່ຄົບເວລາທຸກ 1 ນາທີ (ເຖິງຜູ້ໃຊ້ຈະປິດໜ້າເວັບໄປແລ້ວ)
select cron.unschedule('settle-timed-trades')
where exists (select 1 from cron.job where jobname = 'settle-timed-trades');
select cron.schedule('settle-timed-trades', '* * * * *', $$select public.settle_expired_timed_trades()$$);
