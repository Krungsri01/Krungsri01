-- =====================================================================
-- GoldSim: ໂຄງສ້າງຖານຂໍ້ມູນ
-- ວິທີໃຊ້: ເປີດ Supabase → SQL Editor → ວາງໄຟລ໌ນີ້ທັງໝົດ → ກົດ Run
-- ແລ່ນຊ້ຳໄດ້ (ທຸກຄຳສັ່ງຂຽນໃຫ້ແລ່ນຊ້ຳແລ້ວບໍ່ພັງ)
-- =====================================================================

-- ---------- 1. Extensions ----------
-- http: ໃຫ້ Postgres ເອີ້ນ API ລາຄາທອງໄດ້ເອງ (ເພື່ອບໍ່ຕ້ອງເຊື່ອລາຄາຈາກ browser)
create extension if not exists http with schema extensions;
-- pg_cron: ຕັ້ງເວລາໃຫ້ເກັບລາຄາອັດຕະໂນມັດ
create extension if not exists pg_cron with schema pg_catalog;

-- ---------- 2. ຕາຕະລາງ ----------

-- ບັນຊີຂອງຜູ້ໃຊ້ແຕ່ລະຄົນ (1 ແຖວ ຕໍ່ 1 ຄົນ). ເງິນທັງໝົດເປັນເງິນບາດ (THB)
-- starting_cash_thb = ເງິນຕັ້ງຕົ້ນ ໃຊ້ຄຳນວນກຳໄລ/ຂາດທຶນ
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  cash_thb           numeric(16, 2) not null default 0 check (cash_thb >= 0),
  starting_cash_thb  numeric(16, 2) not null default 0,
  gold_oz            numeric(14, 4) not null default 0      check (gold_oz >= 0),
  created_at         timestamptz not null default now()
);

-- ທຸກການຊື້ຂາຍ (ລາຄາ ແລະ ຍອດລວມເປັນເງິນບາດ)
create table if not exists public.trades (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  side         text not null check (side in ('buy', 'sell')),
  quantity_oz  numeric(14, 4) not null check (quantity_oz > 0),
  price_thb    numeric(14, 2) not null check (price_thb > 0),
  total_thb    numeric(16, 2) not null,
  created_at   timestamptz not null default now()
);

-- ອັດຕາແລກປ່ຽນ (ເກັບໄວ້ 1 ຊົ່ວໂມງ ບໍ່ຕ້ອງເອີ້ນ API ທຸກຄັ້ງທີ່ຊື້ຂາຍ)
create table if not exists public.fx_rates (
  currency    text primary key,          -- ເຊັ່ນ 'THB' = ຈຳນວນບາດ ຕໍ່ 1 USD
  rate        numeric(14, 6) not null check (rate > 0),
  fetched_at  timestamptz not null default now()
);
create index if not exists trades_user_created_idx on public.trades (user_id, created_at desc);

-- ປະຫວັດລາຄາທອງ (ສຳລັບກາຟ)
create table if not exists public.gold_prices (
  ts         timestamptz primary key,
  price_usd  numeric(12, 2) not null check (price_usd > 0)
);

-- ---------- 3. ຄວາມປອດໄພ (Row Level Security) ----------
-- ເປີດ RLS = ຫ້າມທຸກຢ່າງ ຍົກເວັ້ນສິ່ງທີ່ policy ອະນຸຍາດ
alter table public.profiles    enable row level security;
alter table public.trades      enable row level security;
alter table public.gold_prices enable row level security;
alter table public.fx_rates    enable row level security; -- ບໍ່ມີ policy → browser ອ່ານບໍ່ໄດ້ (ໃຊ້ພາຍໃນເທົ່ານັ້ນ)

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "read own trades" on public.trades;
create policy "read own trades" on public.trades
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "anyone reads prices" on public.gold_prices;
create policy "anyone reads prices" on public.gold_prices
  for select to anon, authenticated using (true);

-- ສິດລະດັບຕາຕະລາງ: ໂປຣເຈັກ Supabase ໃໝ່ບໍ່ໃຫ້ສິດອັດຕະໂນມັດ ຕ້ອງ grant ເອງ
-- (grant = "ອ່ານຕາຕະລາງນີ້ໄດ້", RLS ຂ້າງເທິງ = "ອ່ານໄດ້ແຖວໃດແດ່")
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.trades to authenticated;
grant select on public.gold_prices to anon, authenticated;

-- ສັງເກດ: ບໍ່ມີ policy ສຳລັບ insert/update/delete ເລີຍ
-- → browser ແກ້ໄຂຂໍ້ມູນໂດຍກົງບໍ່ໄດ້ ຕ້ອງຜ່ານ function ຂ້າງລຸ່ມເທົ່ານັ້ນ

-- ---------- 4. ສ້າງ profile ອັດຕະໂນມັດເມື່ອມີຄົນສະໝັກ ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 5. ລາຄາທອງ ----------

-- ດຶງລາຄາປັດຈຸບັນຈາກ API ແລ້ວບັນທຶກລົງ gold_prices
create or replace function public.record_gold_price()
returns numeric
language plpgsql
security definer set search_path = public, extensions
as $$
declare
  resp  extensions.http_response;
  price numeric;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
  select * into resp from extensions.http_get('https://api.gold-api.com/price/XAU');
  if resp.status <> 200 then
    raise exception 'gold api returned status %', resp.status;
  end if;

  price := round((resp.content::jsonb ->> 'price')::numeric, 2);
  if price is null or price <= 0 then
    raise exception 'gold api returned no price';
  end if;

  insert into public.gold_prices (ts, price_usd) values (now(), price)
  on conflict (ts) do nothing;
  return price;
end;
$$;

-- ລາຄາສຳລັບຊື້ຂາຍ: ລອງດຶງສົດກ່ອນ, ຖ້າ API ລົ້ມ ໃຊ້ລາຄາທີ່ເກັບໄວ້ບໍ່ເກີນ 15 ນາທີ
create or replace function public.current_gold_price()
returns numeric
language plpgsql
security definer set search_path = public
as $$
declare
  price numeric;
begin
  begin
    return public.record_gold_price();
  exception when others then
    select price_usd into price
    from public.gold_prices
    where ts > now() - interval '15 minutes'
    order by ts desc limit 1;

    if price is null then
      raise exception 'ไม่สามารถดึงราคาทองได้ในขณะนี้ กรุณาลองใหม่';
    end if;
    return price;
  end;
end;
$$;

-- ອັດຕາ USD → THB: ໃຊ້ຄ່າທີ່ເກັບໄວ້ຖ້າຍັງບໍ່ເກີນ 1 ຊົ່ວໂມງ, ບໍ່ດັ່ງນັ້ນດຶງໃໝ່
-- ຖ້າດຶງບໍ່ໄດ້ ໃຊ້ຄ່າເກົ່າທີ່ບໍ່ເກີນ 3 ມື້ (ອັດຕາແລກປ່ຽນປ່ຽນຊ້າ)
-- ແຫຼ່ງ: https://www.exchangerate-api.com (ຟຣີ, ອັບເດດວັນລະເທື່ອ)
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

-- ປະຫວັດລາຄາສຳລັບກາຟ: ຈັດເປັນກຸ່ມ (bucket) ເພື່ອບໍ່ໃຫ້ສົ່ງຂໍ້ມູນຫຼາຍເກີນ
-- ເຊັ່ນ 1 ປີ ໃຊ້ bucket 1 ມື້ → ໄດ້ ~365 ຈຸດ, ເອົາລາຄາສຸດທ້າຍຂອງແຕ່ລະກຸ່ມ
create or replace function public.get_price_history(p_from timestamptz, p_bucket interval)
returns table (ts timestamptz, price_usd numeric)
language sql
stable
security definer set search_path = public
as $$
  select
    date_bin(p_bucket, g.ts, timestamptz '2000-01-01') as ts,
    (array_agg(g.price_usd order by g.ts desc))[1]     as price_usd
  from public.gold_prices g
  where g.ts >= p_from
  group by 1
  order by 1;
$$;

-- ---------- 6. ການຊື້ຂາຍ ----------
-- ລາຄາມາຈາກເຊີບເວີເທົ່ານັ້ນ → ໂກງລາຄາຈາກ browser ບໍ່ໄດ້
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

  -- ລາຄາທອງເປັນບາດ ຕໍ່ troy oz = (USD ຕໍ່ oz) × (ບາດ ຕໍ່ USD)
  price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  total := round(qty * price, 2);

  -- "for update" = ລັອກແຖວນີ້ໄວ້ ກັນການກົດຊື້ສອງຄັ້ງພ້ອມກັນ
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

-- ເລີ່ມບັນຊີໃໝ່: ລຶບປະຫວັດ ແລະ ເງິນກັບເປັນ ฿0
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
    set cash_thb = 0, starting_cash_thb = 0, gold_oz = 0
    where id = uid;
end;
$$;

-- ---------- 7. ສິດການເອີ້ນ function ----------
-- ຄ່າເລີ່ມຕົ້ນຂອງ Postgres ໃຫ້ທຸກຄົນເອີ້ນ function ໄດ້ → ປິດກ່ອນ ແລ້ວເປີດສະເພາະທີ່ຕ້ອງການ
revoke execute on function public.handle_new_user()    from public, anon, authenticated;
revoke execute on function public.record_gold_price()  from public, anon, authenticated;
revoke execute on function public.current_gold_price() from public, anon, authenticated;
revoke execute on function public.usd_thb_rate()       from public, anon, authenticated;
revoke execute on function public.execute_trade(text, numeric) from public, anon;
revoke execute on function public.reset_account()               from public, anon;
grant  execute on function public.execute_trade(text, numeric) to authenticated;
grant  execute on function public.reset_account()               to authenticated;
grant  execute on function public.get_price_history(timestamptz, interval) to anon, authenticated;

-- ---------- 8. ເກັບລາຄາອັດຕະໂນມັດທຸກ 10 ນາທີ ----------
select cron.unschedule('record-gold-price')
where exists (select 1 from cron.job where jobname = 'record-gold-price');

select cron.schedule('record-gold-price', '*/10 * * * *', $$select public.record_gold_price()$$);
