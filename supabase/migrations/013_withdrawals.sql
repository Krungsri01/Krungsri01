-- =====================================================================
-- Migration 013: ຄຳຂໍຖອນເງິນ (ຈາກໜ້າປະຫວັດ) → admin ອະນຸມັດ / ປະຕິເສດ
-- ຕ້ອງແລ່ນ 003, 007, 008 ກ່ອນ (is_admin, require_approved, admin_audit_log.detail). ແລ່ນຊ້ຳໄດ້
--   ຂໍຖອນ: ຫັກເງິນສົດທັນທີ (ກັນເງິນໄວ້) ແລະ ສ້າງຄຳຂໍສະຖານະ 'pending'
--   ອະນຸມັດ: ເງິນຖືກຫັກແລ້ວ → ພຽງປ່ຽນສະຖານະ
--   ປະຕິເສດ: ຄືນເງິນເຂົ້າບັນຊີ
--   starting_cash_thb ປັບຕາມ (ຄືກັບ admin_adjust_cash) → ການຖອນບໍ່ນັບເປັນຂາດທຶນ
-- =====================================================================

create table if not exists public.withdrawals (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  amount_thb  numeric(16, 2) not null check (amount_thb > 0),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note  text check (admin_note is null or char_length(admin_note) <= 200),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
create index if not exists withdrawals_user_idx on public.withdrawals (user_id, created_at desc);
create index if not exists withdrawals_pending_idx on public.withdrawals (created_at) where status = 'pending';

alter table public.withdrawals enable row level security;
drop policy if exists "read own withdrawals" on public.withdrawals;
create policy "read own withdrawals" on public.withdrawals
  for select to authenticated using (user_id = auth.uid());
-- ຂຽນໄດ້ຜ່ານ function ຂ້າງລຸ່ມເທົ່ານັ້ນ
grant select on public.withdrawals to authenticated;

-- ---------- ຜູ້ໃຊ້: ຂໍຖອນເງິນ ----------
create or replace function public.request_withdrawal(p_amount numeric)
returns public.withdrawals
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  amt numeric := round(p_amount, 2);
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

  update public.profiles
    set cash_thb = cash_thb - amt, starting_cash_thb = starting_cash_thb - amt
    where id = uid;

  insert into public.withdrawals (user_id, amount_thb) values (uid, amt)
  returning * into rec;
  return rec;
end;
$$;

-- ---------- admin: ລາຍການຄຳຂໍຖອນ ----------
create or replace function public.admin_list_withdrawals()
returns table (
  id            bigint,
  user_id       uuid,
  email         text,
  display_name  text,
  amount_thb    numeric,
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
  select w.id, w.user_id, u.email::text, p.display_name, w.amount_thb, w.status, w.admin_note,
         w.created_at, w.decided_at, p.cash_thb
  from public.withdrawals w
  join public.profiles p on p.id = w.user_id
  left join auth.users u on u.id = w.user_id
  order by (w.status = 'pending') desc, w.created_at desc
  limit 500;
end;
$$;

-- ---------- admin: ອະນຸມັດ / ປະຕິເສດ ----------
create or replace function public.admin_decide_withdrawal(p_id bigint, p_status text, p_note text default null)
returns public.withdrawals
language plpgsql
security definer set search_path = public, auth
as $$
declare
  note         text := nullif(left(btrim(p_note), 200), '');
  rec          public.withdrawals;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'สถานะไม่ถูกต้อง';
  end if;

  select * into rec from public.withdrawals where id = p_id for update;
  if not found then
    raise exception 'ไม่พบคำขอถอน';
  end if;
  if rec.status <> 'pending' then
    raise exception 'คำขอนี้ดำเนินการไปแล้ว';
  end if;

  -- ປະຕິເສດ → ຄືນເງິນທີ່ກັນໄວ້
  if p_status = 'rejected' then
    update public.profiles
      set cash_thb = cash_thb + rec.amount_thb, starting_cash_thb = starting_cash_thb + rec.amount_thb
      where id = rec.user_id;
  end if;

  update public.withdrawals
    set status = p_status, admin_note = note, decided_at = now(), decided_by = auth.uid()
    where id = p_id
    returning * into rec;

  select email into target_email from auth.users where id = rec.user_id;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (
    auth.uid(), 'withdrawal:' || p_status, rec.user_id, target_email,
    json_build_object('withdrawal_id', rec.id, 'amount', rec.amount_thb, 'note', note)
  );

  return rec;
end;
$$;

revoke execute on function public.request_withdrawal(numeric)                    from public, anon;
revoke execute on function public.admin_list_withdrawals()                       from public, anon;
revoke execute on function public.admin_decide_withdrawal(bigint, text, text)    from public, anon;
grant  execute on function public.request_withdrawal(numeric)                    to authenticated;
grant  execute on function public.admin_list_withdrawals()                       to authenticated;
grant  execute on function public.admin_decide_withdrawal(bigint, text, text)    to authenticated;
