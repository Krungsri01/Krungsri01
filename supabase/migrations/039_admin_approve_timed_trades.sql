-- =====================================================================
-- Migration 039: เพิ่มระบบ Admin Approve สำหรับรายการซื้อขายแบบกำหนดเวลา
--   - ตอนเปิดไม้ is_approved = false (หน้าบ้านขึ้นสถานะ open ปกติ)
--   - Admin กด Approve ผ่าน function admin_approve_timed_trade
--   - ตอนปิดไม้ ถ้า is_approved = false → ไม่นับว่า Win (ถือว่าขาดทุน −% ใน Lot นั้นแม้กราฟเขียว)
-- =====================================================================

alter table public.timed_trades
  add column if not exists is_approved boolean not null default false,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references public.profiles (id);

-- 1. Function สำหรับ Admin กด Approve รายการที่ยังเปิดอยู่
create or replace function public.admin_approve_timed_trade(p_trade_id bigint)
returns public.timed_trades
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.timed_trades;
begin
  if auth.uid() is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;

  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์อนุมัติรายการ';
  end if;

  update public.timed_trades
     set is_approved = true,
         approved_at = now(),
         approved_by = auth.uid()
   where id = p_trade_id
     and status = 'open'
  returning * into rec;

  if not found then
    raise exception 'ไม่พบรายการที่เปิดอยู่ หรือรายการปิดไปแล้ว';
  end if;

  return rec;
end;
$$;

revoke execute on function public.admin_approve_timed_trade(bigint) from public, anon;
grant  execute on function public.admin_approve_timed_trade(bigint) to authenticated;

-- 2. แทนที่ settle_expired_timed_trades จาก 036: เพิ่มเงื่อนไขเช็ก is_approved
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
    pct := coalesce(public.timed_trade_pct(t.duration_s), 0) / 100;

    if not coalesce(t.is_approved, false) then
      -- ยังไม่ได้รับการ Approve จาก Admin → ไม่นับว่า Win (ถือว่าขาดทุน −% ใน Lot นั้น)
      payout := round(t.cost_thb * (1 - pct), 2);
    elsif price = t.entry_price_thb then
      payout := t.cost_thb;                                   -- เท่าเดิม: คืนเต็ม
    elsif (t.side = 'buy' and price > t.entry_price_thb)
       or (t.side = 'sell' and price < t.entry_price_thb) then
      payout := round(t.cost_thb * (1 + pct), 2);             -- ถูก: ได้ +%
    else
      payout := round(t.cost_thb * (1 - pct), 2);             -- ผิด: เสียแต่ %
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

revoke execute on function public.settle_expired_timed_trades(uuid) from public, anon, authenticated;
