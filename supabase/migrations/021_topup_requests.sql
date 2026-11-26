-- =====================================================================
-- Migration 021: ຮັບເງິນຈຳລອງ ຕ້ອງຜ່ານ admin ອະນຸມັດ
-- ຕ້ອງແລ່ນ 003, 007, 008, 016 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ຜູ້ໃຊ້ຂໍເຕີມ: ສ້າງຄຳຂໍສະຖານະ 'pending' (ຍັງບໍ່ເພີ່ມເງິນ)
--   ອະນຸມັດ: ເພີ່ມ cash ແລະ starting_cash (ບໍ່ນັບເປັນກຳໄລ)
--   ປະຕິເສດ: ພຽງປ່ຽນສະຖານະ
--   ປິດ claim_demo_cash ເກົ່າ (ເຕີມເອງໄດ້ທັນທີ) ບໍ່ໃຫ້ຜູ້ໃຊ້ຂ້າມການອະນຸມັດ
-- =====================================================================

create table if not exists public.topup_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  amount_thb  numeric(16, 2) not null check (amount_thb > 0),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note  text check (admin_note is null or char_length(admin_note) <= 200),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
create index if not exists topup_requests_user_idx on public.topup_requests (user_id, created_at desc);
create index if not exists topup_requests_pending_idx on public.topup_requests (created_at) where status = 'pending';

alter table public.topup_requests enable row level security;
drop policy if exists "read own topup requests" on public.topup_requests;
create policy "read own topup requests" on public.topup_requests
  for select to authenticated using (user_id = auth.uid());
grant select on public.topup_requests to authenticated;

-- ---------- ຜູ້ໃຊ້: ຂໍເຕີມເງິນ ----------
create or replace function public.request_topup(p_amount numeric)
returns public.topup_requests
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  amt numeric := round(p_amount, 2);
  rec public.topup_requests;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if amt is null or amt < 1 or amt > 1000000 then
    raise exception 'จำนวนต้องอยู่ระหว่าง ฿1 ถึง ฿1,000,000 ต่อครั้ง';
  end if;
  if (select count(*) from public.topup_requests where user_id = uid and status = 'pending') >= 5 then
    raise exception 'มีคำขอเติมเงินที่รออนุมัติครบ 5 รายการแล้ว กรุณารอผู้ดูแลระบบ';
  end if;

  insert into public.topup_requests (user_id, amount_thb) values (uid, amt)
  returning * into rec;
  return rec;
end;
$$;

-- ---------- admin: ລາຍການຄຳຂໍເຕີມເງິນ ----------
drop function if exists public.admin_list_topups();
create function public.admin_list_topups()
returns table (
  id            bigint,
  user_id       uuid,
  email         text,
  display_name  text,
  first_name    text,
  last_name     text,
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
  select t.id, t.user_id, u.email::text, p.display_name, p.first_name, p.last_name,
         t.amount_thb, t.status, t.admin_note, t.created_at, t.decided_at, p.cash_thb
  from public.topup_requests t
  join public.profiles p on p.id = t.user_id
  left join auth.users u on u.id = t.user_id
  order by (t.status = 'pending') desc, t.created_at desc
  limit 500;
end;
$$;

-- ---------- admin: ອະນຸມັດ (ເພີ່ມເງິນ) / ປະຕິເສດ ----------
create or replace function public.admin_decide_topup(p_id bigint, p_status text, p_note text default null)
returns public.topup_requests
language plpgsql
security definer set search_path = public, auth
as $$
declare
  note         text := nullif(left(btrim(p_note), 200), '');
  rec          public.topup_requests;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'สถานะไม่ถูกต้อง';
  end if;

  select * into rec from public.topup_requests where id = p_id for update;
  if not found then
    raise exception 'ไม่พบคำขอเติมเงิน';
  end if;
  if rec.status <> 'pending' then
    raise exception 'คำขอนี้ดำเนินการไปแล้ว';
  end if;

  -- ອະນຸມັດ → ເພີ່ມເງິນເຂົ້າບັນຊີ
  if p_status = 'approved' then
    update public.profiles
      set cash_thb = cash_thb + rec.amount_thb, starting_cash_thb = starting_cash_thb + rec.amount_thb
      where id = rec.user_id;
    insert into public.demo_topups (user_id, amount_thb) values (rec.user_id, rec.amount_thb);
  end if;

  update public.topup_requests
    set status = p_status, admin_note = note, decided_at = now(), decided_by = auth.uid()
    where id = p_id
    returning * into rec;

  select email into target_email from auth.users where id = rec.user_id;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (
    auth.uid(), 'topup:' || p_status, rec.user_id, target_email,
    json_build_object('topup_id', rec.id, 'amount', rec.amount_thb, 'note', note)
  );

  return rec;
end;
$$;

revoke execute on function public.request_topup(numeric)                   from public, anon;
revoke execute on function public.admin_list_topups()                      from public, anon;
revoke execute on function public.admin_decide_topup(bigint, text, text)   from public, anon;
grant  execute on function public.request_topup(numeric)                   to authenticated;
grant  execute on function public.admin_list_topups()                      to authenticated;
grant  execute on function public.admin_decide_topup(bigint, text, text)   to authenticated;

-- ປິດການເຕີມເອງທັນທີ (ຕ້ອງຜ່ານ admin ແລ້ວ)
revoke execute on function public.claim_demo_cash(numeric) from authenticated;

notify pgrst, 'reload schema';
