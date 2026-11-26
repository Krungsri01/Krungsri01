-- =====================================================================
-- Migration 002: ປ່ຽນສະກຸນເງິນບັນຊີຈາກ USD ເປັນເງິນບາດ (THB)
-- ໃຊ້ກັບໂປຣເຈັກທີ່ແລ່ນ schema.sql ລຸ້ນເກົ່າ (USD) ໄປແລ້ວເທົ່ານັ້ນ
-- ໂປຣເຈັກໃໝ່: ແລ່ນ schema.sql ຢ່າງດຽວ ບໍ່ຕ້ອງແລ່ນໄຟລ໌ນີ້
-- ແລ່ນຊ້ຳໄດ້: ຖ້າແປງແລ້ວ ຈະຂ້າມສ່ວນແປງຂໍ້ມູນ
-- =====================================================================

-- 1. ຕາຕະລາງອັດຕາແລກປ່ຽນ
create table if not exists public.fx_rates (
  currency    text primary key,
  rate        numeric(14, 6) not null check (rate > 0),
  fetched_at  timestamptz not null default now()
);
alter table public.fx_rates enable row level security;

-- 2. function ອັດຕາ USD → THB (ຄືກັບໃນ schema.sql)
create or replace function public.usd_thb_rate()
returns numeric
language plpgsql
security definer set search_path = public, extensions
as $$
declare
  cached public.fx_rates;
  resp   extensions.http_response;
  fresh  numeric;
begin
  select * into cached from public.fx_rates where currency = 'THB';
  if found and cached.fetched_at > now() - interval '1 hour' then
    return cached.rate;
  end if;

  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
    select * into resp from extensions.http_get('https://open.er-api.com/v6/latest/USD');
    fresh := (resp.content::jsonb -> 'rates' ->> 'THB')::numeric;
  exception when others then
    fresh := null;
  end;

  if fresh is not null and fresh > 0 then
    insert into public.fx_rates (currency, rate, fetched_at) values ('THB', fresh, now())
    on conflict (currency) do update set rate = excluded.rate, fetched_at = excluded.fetched_at;
    return fresh;
  end if;

  if cached.rate is not null and cached.fetched_at > now() - interval '3 days' then
    return cached.rate;
  end if;
  raise exception 'ไม่สามารถดึงอัตราแลกเปลี่ยนได้ในขณะนี้ กรุณาลองใหม่';
end;
$$;
revoke execute on function public.usd_thb_rate() from public, anon, authenticated;

-- 3. ແປງຂໍ້ມູນເກົ່າ: ປ່ຽນຊື່ຖັນ ແລະ ຄູນດ້ວຍອັດຕາປັດຈຸບັນ (ບໍ່ລຶບປະຫວັດ)
do $$
declare
  r numeric;
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'cash_usd'
  ) then
    r := public.usd_thb_rate();
    raise notice 'converting USD → THB at rate %', r;

    alter table public.profiles rename column cash_usd to cash_thb;
    alter table public.profiles alter column cash_thb type numeric(16, 2);
    alter table public.profiles add column if not exists starting_cash_thb numeric(16, 2) not null default 300000;
    -- ບັນຊີເກົ່າເລີ່ມທີ່ $10,000 → ເງິນຕັ້ງຕົ້ນເປັນບາດ = 10,000 × ອັດຕາ (ກຳໄລ/ຂາດທຶນຈຶ່ງຍັງຖືກ)
    update public.profiles
      set cash_thb = round(cash_thb * r, 2), starting_cash_thb = round(10000 * r, 2);
    alter table public.profiles alter column cash_thb set default 300000;

    alter table public.trades rename column price_usd to price_thb;
    alter table public.trades rename column total_usd to total_thb;
    alter table public.trades alter column price_thb type numeric(14, 2);
    alter table public.trades alter column total_thb type numeric(16, 2);
    update public.trades
      set price_thb = round(price_thb * r, 2), total_thb = round(total_thb * r, 2);
  end if;
end;
$$;

-- 4. function ຊື້ຂາຍ ແລະ ເລີ່ມໃໝ່ ແບບເງິນບາດ (ຄືກັບໃນ schema.sql)
create or replace function public.execute_trade(p_side text, p_quantity numeric)
returns json
language plpgsql
security definer set search_path = public
as $$
declare
  uid   uuid := auth.uid();
  qty   numeric := round(p_quantity, 4);
  price numeric;
  total numeric;
  acc   public.profiles;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if p_side not in ('buy', 'sell') then
    raise exception 'ประเภทการซื้อขายไม่ถูกต้อง';
  end if;
  if qty is null or qty < 0.0001 or qty > 1000000 then
    raise exception 'จำนวนต้องอยู่ระหว่าง 0.0001 ถึง 1,000,000 ออนซ์';
  end if;

  price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  total := round(qty * price, 2);

  select * into acc from public.profiles where id = uid for update;
  if not found then
    insert into public.profiles (id) values (uid) returning * into acc;
  end if;

  if p_side = 'buy' then
    if acc.cash_thb < total then
      raise exception 'เงินสดไม่พอ (ต้องการ ฿%, มี ฿%)', total, acc.cash_thb;
    end if;
    update public.profiles
      set cash_thb = cash_thb - total, gold_oz = gold_oz + qty
      where id = uid returning * into acc;
  else
    if acc.gold_oz < qty then
      raise exception 'ทองไม่พอ (ต้องการ % ออนซ์, มี % ออนซ์)', qty, acc.gold_oz;
    end if;
    update public.profiles
      set cash_thb = cash_thb + total, gold_oz = gold_oz - qty
      where id = uid returning * into acc;
  end if;

  insert into public.trades (user_id, side, quantity_oz, price_thb, total_thb)
  values (uid, p_side, qty, price, total);

  return json_build_object(
    'side', p_side, 'quantity_oz', qty, 'price_thb', price, 'total_thb', total,
    'cash_thb', acc.cash_thb, 'gold_oz', acc.gold_oz
  );
end;
$$;

create or replace function public.reset_account()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  delete from public.trades where user_id = uid;
  update public.profiles
    set cash_thb = 300000, starting_cash_thb = 300000, gold_oz = 0
    where id = uid;
end;
$$;

-- 5. ກວດຜົນ
select
  (select rate from public.fx_rates where currency = 'THB') as usd_thb,
  (select count(*) from public.profiles)                     as profiles,
  (select count(*) from public.trades)                       as trades;
