-- =====================================================================
-- Migration 029: ທາຍຜິດ ເສຍເງິນທີ່ລົງທັງໝົດ
-- ຕ້ອງແລ່ນ 028 ກ່ອນ. ແລ່ນຊ້ຳໄດ້ (ແທນທີ່ settle_expired_timed_trades)
--   ທາຍຖືກ      → ໄດ້ຄືນ ເງິນລົງ × (1 + %)   (300S 8% · 600S 10% · 900S 15% · 1200S 20%)
--   ທາຍຜິດ      → ໄດ້ຄືນ ฿0 (ເສຍທັງໝົດ)
--   ລາຄາເທົ່າເດີມ → ໄດ້ເງິນລົງຄືນເຕັມ
-- =====================================================================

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
      payout := 0;                                            -- ຜິດ: ເສຍທັງໝົດ
    end if;
    if payout > 0 then
      update public.profiles set cash_thb = cash_thb + payout where id = t.user_id;
    end if;
    update public.timed_trades
      set status = 'settled', exit_price_thb = price, payout_thb = payout, settled_at = now()
      where id = t.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.settle_expired_timed_trades(uuid) from public, anon, authenticated;
