-- =====================================================================
-- Migration 007: ຊື່ທີ່ສະແດງ + admin ອະນຸມັດບັນຊີໃໝ່
-- ຕ້ອງແລ່ນ 002–006 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   status: 'pending' (ລໍຖ້າ) | 'approved' (ອະນຸມັດ) | 'rejected' (ປະຕິເສດ)
--   ບັນຊີທີ່ມີຢູ່ແລ້ວ = approved, ບັນຊີໃໝ່ = pending
--   ກວດສິດຢູ່ໃນ SQL → ຜູ້ໃຊ້ທີ່ຍັງບໍ່ອະນຸມັດ ຊື້ຂາຍ/ແຊັດບໍ່ໄດ້ ເຖິງວ່າຈະແກ້ໂຄດໃນ browser
-- =====================================================================

-- 1. ຖັນໃໝ່
alter table public.profiles add column if not exists display_name text
  check (display_name is null or char_length(display_name) between 1 and 50);
alter table public.profiles add column if not exists status text not null default 'approved'
  check (status in ('pending', 'approved', 'rejected'));
-- ບັນຊີເກົ່າໄດ້ 'approved' ຈາກ default ຂ້າງເທິງ → ປ່ຽນ default ເປັນ 'pending' ສຳລັບບັນຊີໃໝ່
alter table public.profiles alter column status set default 'pending';
-- admin ຕ້ອງໄດ້ຮັບອະນຸມັດສະເໝີ
update public.profiles set status = 'approved' where id in (select user_id from public.admins);

-- 2. ສ້າງ profile ເມື່ອສະໝັກ: ເອົາຊື່ທີ່ສະແດງຈາກ metadata ຂອງການສະໝັກ
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  name text := nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 50), '');
begin
  insert into public.profiles (id, display_name) values (new.id, name)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 3. ກວດວ່າຜູ້ໃຊ້ປັດຈຸບັນໄດ້ຮັບອະນຸມັດແລ້ວ (ໃຊ້ໃນ function ອື່ນ)
create or replace function public.require_approved()
returns void
language plpgsql
stable
security definer set search_path = public
as $$
declare
  st text;
begin
  select status into st from public.profiles where id = auth.uid();
  if st is distinct from 'approved' then
    raise exception 'บัญชีของคุณยังไม่ได้รับการอนุมัติจากผู้ดูแลระบบ';
  end if;
end;
$$;

-- 4. ໃສ່ການກວດໃນ function ທີ່ຜູ້ໃຊ້ເອີ້ນ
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
  perform public.require_approved();
  if p_side not in ('buy', 'sell') then
    raise exception 'ประเภทการซื้อขายไม่ถูกต้อง';
  end if;
  if qty is null or qty < 0.0001 or qty > 1000000 then
    raise exception 'จำนวนต้องอยู่ระหว่าง 0.0001 ถึง 1,000,000 ออนซ์';
  end if;

  price := round(public.current_gold_price() * public.usd_thb_rate(), 2);
  total := round(qty * price, 2);

  select * into acc from public.profiles where id = uid for update;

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
  perform public.require_approved();
  delete from public.trades where user_id = uid;
  update public.profiles
    set cash_thb = 300000, starting_cash_thb = 300000, gold_oz = 0
    where id = uid;
end;
$$;

create or replace function public.send_chat_message(p_body text)
returns public.chat_messages
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  txt text := btrim(p_body);
  rec public.chat_messages;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if txt is null or char_length(txt) = 0 or char_length(txt) > 2000 then
    raise exception 'ข้อความต้องมีความยาว 1–2,000 ตัวอักษร';
  end if;
  if (select count(*) from public.chat_messages
      where user_id = uid and sender = 'user' and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'ส่งข้อความเร็วเกินไป กรุณารอสักครู่';
  end if;

  insert into public.chat_messages (user_id, sender, body)
  values (uid, 'user', txt)
  returning * into rec;
  return rec;
end;
$$;

-- 5. admin: ລາຍຊື່ຜູ້ສະໝັກ (ເພີ່ມຊື່ ແລະ ສະຖານະ) — ປ່ຽນຊະນິດທີ່ຄືນ ຈຶ່ງຕ້ອງ drop ກ່ອນ
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  display_name       text,
  status             text,
  created_at         timestamptz,
  last_sign_in_at    timestamptz,
  cash_thb           numeric,
  gold_oz            numeric,
  starting_cash_thb  numeric,
  trade_count        bigint,
  last_trade_at      timestamptz
)
language plpgsql
stable
security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.status,
    u.created_at,
    u.last_sign_in_at,
    p.cash_thb,
    p.gold_oz,
    p.starting_cash_thb,
    count(t.id),
    max(t.created_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.trades t on t.user_id = u.id
  group by u.id, p.id
  order by (p.status = 'pending') desc, u.created_at desc;
end;
$$;

-- 6. admin: ອະນຸມັດ / ປະຕິເສດ (ບັນທຶກໃນ audit log)
create or replace function public.admin_set_user_status(p_user uuid, p_status text)
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'สถานะไม่ถูกต้อง';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) and p_status <> 'approved' then
    raise exception 'ไม่สามารถเปลี่ยนสถานะบัญชีผู้ดูแลระบบได้';
  end if;

  update public.profiles set status = p_status where id = p_user;
  if not found then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  select email into target_email from auth.users where id = p_user;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email)
  values (auth.uid(), 'set_status:' || p_status, p_user, target_email);
end;
$$;

revoke execute on function public.require_approved()                   from public, anon, authenticated;
revoke execute on function public.admin_list_users()                    from public, anon;
revoke execute on function public.admin_set_user_status(uuid, text)     from public, anon;
grant  execute on function public.admin_list_users()                    to authenticated;
grant  execute on function public.admin_set_user_status(uuid, text)     to authenticated;
