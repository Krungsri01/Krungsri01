-- =====================================================================
-- Migration 020: ຂາຍແບບກຳນົດເວລາ (ຄາດວ່າລາຄາຈະລົງ)
-- ຕ້ອງແລ່ນ 014 ແລະ 019 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ຊື້ (buy):  ຈ່າຍເງິນ → ຄົບເວລາໄດ້ຄືນ = ຈຳນວນທອງ × ລາຄາອອກ (ລາຄາຂຶ້ນ = ກຳໄລ)
--   ຂາຍ (sell): ກັນເງິນໄວ້ → ຄົບເວລາໄດ້ຄືນ = ເງິນທີ່ກັນ + ຈຳນວນທອງ × (ລາຄາເຂົ້າ − ລາຄາອອກ)
--               (ລາຄາລົງ = ກຳໄລ, ລາຄາຂຶ້ນ = ຂາດທຶນ, ເສຍສູງສຸດເທົ່າເງິນທີ່ກັນ)
--   ຂາຍແບບກຳນົດເວລາ ບໍ່ແຕະທອງທີ່ຖື ແລະ ບໍ່ລົງຕາຕະລາງ trades (ບໍ່ໃຫ້ຕົ້ນທຶນສະເລ່ຍຜິດ)
--   ຍອດຂັ້ນຕ່ຳຕາມເວລາຄືກັບຊື້ (migration 019)
-- =====================================================================

alter table public.timed_trades
  add column if not exists side text not null default 'buy';
alter table public.timed_trades drop constraint if exists timed_trades_side_check;
alter table public.timed_trades
  add constraint timed_trades_side_check check (side in ('buy', 'sell'));

-- ລຶບລຸ້ນ 2 ພາຣາມິເຕີ ແລ້ວສ້າງລຸ້ນໃໝ່ (p_side ມີຄ່າເລີ່ມຕົ້ນ 'buy' → ລູກຄ້າເກົ່າເອີ້ນແບບເດີມໄດ້)
drop function if exists public.open_timed_trade(numeric, int);

create or replace function public.open_timed_trade(p_amount numeric, p_seconds int, p_side text default 'buy')
returns public.timed_trades
language plpgsql
security definer set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  amt     numeric := round(p_amount, 2);
  v_side  text := coalesce(p_side, 'buy');
  price   numeric;
  qty     numeric;
  cost    numeric;
  acc     public.profiles;
  rec     public.timed_trades;
  min_amt numeric;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if v_side not in ('buy', 'sell') then
    raise exception 'ทิศทางต้องเป็น ซื้อ หรือ ขาย';
  end if;
  if p_seconds is null or p_seconds not in (300, 600, 900, 1200) then
    raise exception 'ระยะเวลาต้องเป็น 300, 600, 900 หรือ 1200 วินาที';
  end if;
  -- ຍອດຂັ້ນຕ່ຳຕາມເວລາ (ຕ້ອງກົງກັບ MIN_AMOUNT_BY_DURATION ໃນ src/hooks/useTimedTrades.js)
  min_amt := case p_seconds
    when 300  then 1000
    when 600  then 200000
    when 900  then 500000
    when 1200 then 1500000
  end;
  if amt is null or amt < min_amt then
    raise exception '% %S ต้องใช้เงินตั้งแต่ ฿% ขึ้นไป',
      case v_side when 'buy' then 'ซื้อ' else 'ขาย' end, p_seconds, to_char(min_amt, 'FM999,999,999');
  end if;
  if amt > 100000000 then
    raise exception 'จำนวนเงินต้องไม่เกิน ฿100,000,000';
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

  insert into public.timed_trades (user_id, side, duration_s, quantity_oz, entry_price_thb, cost_thb, expires_at)
  values (uid, v_side, p_seconds, qty, price, cost, now() + make_interval(secs => p_seconds))
  returning * into rec;

  if v_side = 'buy' then
    insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
    values (uid, 'buy', qty, price, cost);
  end if;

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
    if t.side = 'sell' then
      -- ລາຄາລົງ = ກຳໄລ; ເສຍສູງສຸດເທົ່າເງິນທີ່ກັນໄວ້
      payout := greatest(0, round(t.cost_thb + t.quantity_oz * (t.entry_price_thb - price), 2));
    else
      payout := round(t.quantity_oz * price, 2);
    end if;
    update public.profiles set cash_thb = cash_thb + payout where id = t.user_id;
    update public.timed_trades
      set status = 'settled', exit_price_thb = price, payout_thb = payout, settled_at = now()
      where id = t.id;
    if t.side = 'buy' then
      insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
      values (t.user_id, 'sell', t.quantity_oz, price, payout);
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.open_timed_trade(numeric, int, text)    from public, anon;
grant  execute on function public.open_timed_trade(numeric, int, text)    to authenticated;
revoke execute on function public.settle_expired_timed_trades(uuid)       from public, anon, authenticated;
