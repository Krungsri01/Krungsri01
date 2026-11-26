-- =====================================================================
-- Migration 022: ຄ່າທຳນຽມຖອນເງິນ 5% (ເງິນຈຳລອງ)
-- ຕ້ອງແລ່ນ 013 ແລະ 015 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ຜູ້ໃຊ້ຂໍຖອນ X → ຫັກເງິນສົດ X ຄືເກົ່າ, ຄ່າທຳນຽມ = 5% ຂອງ X, ຍອດທີ່ໄດ້ຮັບ = X − ຄ່າທຳນຽມ
--   ປະຕິເສດ → ຄືນເຕັມ X (ລວມຄ່າທຳນຽມ) ຄືເກົ່າ
--   ຄຳຂໍເກົ່າກ່ອນ migration ນີ້ມີ fee_thb = 0
-- =====================================================================

alter table public.withdrawals
  add column if not exists fee_thb numeric(16, 2) not null default 0 check (fee_thb >= 0);

create or replace function public.request_withdrawal(p_amount numeric)
returns public.withdrawals
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  amt numeric := round(p_amount, 2);
  fee numeric;
  acc public.profiles;
  rec public.withdrawals;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if amt is null or amt < 1 then
    raise exception 'จำนวนเงินต้องอย่างน้อย ฿1';
  end if;
  if amt > 100000000 then
    raise exception 'จำนวนเงินต้องไม่เกิน ฿100,000,000 ต่อครั้ง';
  end if;
  if (select count(*) from public.withdrawals where user_id = uid and status = 'pending') >= 5 then
    raise exception 'มีคำขอถอนที่รออนุมัติครบ 5 รายการแล้ว กรุณารอผู้ดูแลระบบ';
  end if;

  select * into acc from public.profiles where id = uid for update;
  if acc.cash_thb < amt then
    raise exception 'เงินสดไม่พอ (ต้องการ ฿%, มี ฿%)', amt, acc.cash_thb;
  end if;

  fee := round(amt * 0.05, 2); -- ຄ່າທຳນຽມ 5%

  update public.profiles
    set cash_thb = cash_thb - amt, starting_cash_thb = starting_cash_thb - amt
    where id = uid;

  insert into public.withdrawals (user_id, amount_thb, fee_thb) values (uid, amt, fee)
  returning * into rec;
  return rec;
end;
$$;

-- ເພີ່ມ fee_thb ໃນລາຍການຂອງ admin (ປ່ຽນຮູບແບບຜົນລັບ → ຕ້ອງ drop ກ່ອນ)
drop function if exists public.admin_list_withdrawals();
create function public.admin_list_withdrawals()
returns table (
  id            bigint,
  user_id       uuid,
  email         text,
  display_name  text,
  first_name    text,
  last_name     text,
  amount_thb    numeric,
  fee_thb       numeric,
  status        text,
  admin_note    text,
  created_at    timestamptz,
  decided_at    timestamptz,
  cash_thb      numeric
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
  select w.id, w.user_id, u.email::text, p.display_name, p.first_name, p.last_name,
         w.amount_thb, w.fee_thb, w.status, w.admin_note, w.created_at, w.decided_at, p.cash_thb
  from public.withdrawals w
  join public.profiles p on p.id = w.user_id
  left join auth.users u on u.id = w.user_id
  order by (w.status = 'pending') desc, w.created_at desc
  limit 500;
end;
$$;

revoke execute on function public.request_withdrawal(numeric) from public, anon;
revoke execute on function public.admin_list_withdrawals()    from public, anon;
grant  execute on function public.request_withdrawal(numeric) to authenticated;
grant  execute on function public.admin_list_withdrawals()    to authenticated;
