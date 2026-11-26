-- =====================================================================
-- Migration 028: ຊື້ຂຶ້ນ/ຊື້ລົງ ແບບເປີເຊັນຄົງທີ່ຕາມເວລາ
-- ຕ້ອງແລ່ນ 020 ກ່ອນ. ແລ່ນຊ້ຳໄດ້ (ແທນທີ່ settle_expired_timed_trades)
--   300S = 8% · 600S = 10% · 900S = 15% · 1200S = 20%
--   ທາຍທິດຖືກ  → ໄດ້ຄືນ ເງິນລົງ × (1 + %)
--   ທາຍທິດຜິດ  → ໄດ້ຄືນ ເງິນລົງ × (1 − %)
--   ລາຄາເທົ່າເດີມ → ໄດ້ເງິນລົງຄືນເຕັມ
--   ທິດທາງ: buy = ຊື້ຂຶ້ນ (ລາຄາອອກ > ລາຄາເຂົ້າ = ຖືກ), sell = ຊື້ລົງ (ລາຄາອອກ < ລາຄາເຂົ້າ = ຖືກ)
--   ບໍ່ລົງຕາຕະລາງ trades ຕອນປິດ (ບໍ່ແມ່ນການຂາຍທອງແທ້ → ບໍ່ໃຫ້ກຳໄລ/ຕົ້ນທຶນໃນພອດຜິດ)
--   ເປີເຊັນຕ້ອງກົງກັບ PAYOUT_PCT_BY_DURATION ໃນ src/hooks/useTimedTrades.js
-- =====================================================================

-- ເປີເຊັນຕາມເວລາ (ໃຊ້ທັງ open ແລະ settle)
create or replace function public.timed_trade_pct(p_seconds int)
returns numeric
language sql
immutable
as $$
  select case p_seconds
    when 300  then 8
    when 600  then 10
    when 900  then 15
    when 1200 then 20
  end::numeric
$$;

-- ---------- ເປີດລາຍການ: ຄືເກົ່າ ແຕ່ບໍ່ລົງຕາຕະລາງ trades ----------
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
    raise exception 'ทิศทางต้องเป็น ซื้อขึ้น หรือ ซื้อลง';
  end if;
  if p_seconds is null or p_seconds not in (300, 600, 900, 1200) then
    raise exception 'ระยะเวลาต้องเป็น 300, 600, 900 หรือ 1200 วินาที';
  end if;
  min_amt := case p_seconds
    when 300  then 1000
    when 600  then 200000
    when 900  then 500000
    when 1200 then 1500000
  end;
  if amt is null or amt < min_amt then
    raise exception '% %S ต้องใช้เงินตั้งแต่ ฿% ขึ้นไป',
      case v_side when 'buy' then 'ซื้อขึ้น' else 'ซื้อลง' end, p_seconds, to_char(min_amt, 'FM999,999,999');
  end if;
  if amt > 100000000 then
    raise exception 'จำนวนเงินต้องไม่เกิน ฿100,000,000';
  end if;
  if (select count(*) from public.timed_trades where user_id = uid and status = 'open') >= 10 then
    raise exception 'มีรายการที่ยังไม่ครบเวลา 10 รายการแล้ว กรุณารอให้ครบเวลาก่อน';
  end if;

  price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  qty   := floor(amt / price * 10000) / 10000;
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

  return rec;
end;
$$;

-- ---------- ປິດລາຍການທີ່ຄົບເວລາ: ຈ່າຍຕາມເປີເຊັນ ----------
create or replace function public.settle_expired_timed_trades(p_user uuid default null)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  price  numeric;
  t      public.timed_trades;
  pct    numeric;
  payout numeric;
  n      int := 0;
begin
  if not exists (
    select 1 from public.timed_trades
    where status = 'open' and expires_at <= now() and (p_user is null or user_id = p_user)
  ) then
    return 0;
  end if;

  begin
    price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  exception when others then
    return 0;
  end;

  for t in
    select * from public.timed_trades
    where status = 'open' and expires_at <= now() and (p_user is null or user_id = p_user)
    order by expires_at
    for update skip locked
  loop
    pct := public.timed_trade_pct(t.duration_s) / 100;
    if price = t.entry_price_thb then
      payout := t.cost_thb;                                   -- ເທົ່າເດີມ: ຄືນເຕັມ
    elsif (t.side = 'buy' and price > t.entry_price_thb)
       or (t.side = 'sell' and price < t.entry_price_thb) then
      payout := round(t.cost_thb * (1 + pct), 2);             -- ຖືກ
    else
      payout := round(t.cost_thb * (1 - pct), 2);             -- ຜິດ
    end if;
    update public.profiles set cash_thb = cash_thb + payout where id = t.user_id;
    update public.timed_trades
      set status = 'settled', exit_price_thb = price, payout_thb = payout, settled_at = now()
      where id = t.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.open_timed_trade(numeric, int, text)    from public, anon;
grant  execute on function public.open_timed_trade(numeric, int, text)    to authenticated;
revoke execute on function public.settle_expired_timed_trades(uuid)       from public, anon, authenticated;
