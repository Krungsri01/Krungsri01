-- 035: ຊື້ແບບກຳນົດເວລາ ຫັກເງິນເທົ່າຈຳນວນທີ່ກົດເລືອກພໍດີ
-- ເກົ່າ: ແປງເງິນເປັນອອນຊ໌ (ປັດລົງ 4 ຕຳແໜ່ງ) ແລ້ວຄູນລາຄາກັບ → ກົດ ฿1,000 ໄດ້ ฿999.xx
-- ໃໝ່: cost_thb = ຈຳນວນເງິນທີ່ສົ່ງມາ; quantity_oz ຍັງຄິດໄວ້ສະແດງເທົ່ານັ້ນ (ການຈ່າຍຄິດຈາກ cost_thb)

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
  cost := amt; -- ຫັກເງິນເທົ່າທີ່ເລືອກພໍດີ (ເກົ່າ: qty × price ເຊິ່ງປັດລົງ ເຮັດໃຫ້ບໍ່ຖ້ວນ)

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
