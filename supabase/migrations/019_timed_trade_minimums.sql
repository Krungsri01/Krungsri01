-- =====================================================================
-- Migration 019: ຍອດຂັ້ນຕ່ຳຂອງການຊື້ແບບກຳນົດເວລາ ຕາມລະຍະເວລາ
--   300S  ≥ ฿1,000
--   600S  ≥ ฿200,000
--   900S  ≥ ฿500,000
--   1200S ≥ ฿1,500,000
-- ຕ້ອງແລ່ນ 014 ກ່ອນ. ແລ່ນຊ້ຳໄດ້ (ແທນທີ່ open_timed_trade, ສິດເດີມຍັງຢູ່)
-- =====================================================================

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
  min_amt numeric;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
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
    raise exception 'ซื้อ %S ต้องใช้เงินตั้งแต่ ฿% ขึ้นไป', p_seconds, to_char(min_amt, 'FM999,999,999');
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

  insert into public.timed_trades (user_id, duration_s, quantity_oz, entry_price_thb, cost_thb, expires_at)
  values (uid, p_seconds, qty, price, cost, now() + make_interval(secs => p_seconds))
  returning * into rec;

  insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
  values (uid, 'buy', qty, price, cost);

  return rec;
end;
$$;
