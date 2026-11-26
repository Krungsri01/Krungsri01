-- =====================================================================
-- Migration 015: ລາຍຊື່ແຊັດ ແລະ ຄຳຂໍຖອນ ໃນຫຼັງບ້ານ ສົ່ງຊື່-ນາມສະກຸນມານຳ
-- ຕ້ອງແລ່ນ 005, 011, 013 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ໜ້າເວັບສະແດງ "ຊື່ ນາມສະກຸນ" ແທນອີເມວ (ອີເມວຍັງສົ່ງມາ ໃຊ້ຄົ້ນຫາ/ຢືນຢັນການລຶບ)
--   ປ່ຽນຖັນທີ່ຄືນ → ຕ້ອງ drop function ເກົ່າກ່ອນ
-- =====================================================================

drop function if exists public.admin_list_chats();
create function public.admin_list_chats()
returns table (
  user_id          uuid,
  email            text,
  display_name     text,
  first_name       text,
  last_name        text,
  last_body        text,
  last_sender      text,
  last_at          timestamptz,
  unread           bigint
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
    c.user_id,
    u.email::text,
    p.display_name,
    p.first_name,
    p.last_name,
    lm.body,
    lm.sender,
    lm.created_at,
    (select count(*) from public.chat_messages x
      where x.user_id = c.user_id and x.sender = 'user' and x.read_at is null)
  from (select distinct m.user_id from public.chat_messages m) c
  join auth.users u on u.id = c.user_id
  left join public.profiles p on p.id = c.user_id
  cross join lateral (
    select m.body, m.sender, m.created_at from public.chat_messages m
    where m.user_id = c.user_id order by m.created_at desc limit 1
  ) lm
  order by lm.created_at desc;
end;
$$;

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
         w.amount_thb, w.status, w.admin_note, w.created_at, w.decided_at, p.cash_thb
  from public.withdrawals w
  join public.profiles p on p.id = w.user_id
  left join auth.users u on u.id = w.user_id
  order by (w.status = 'pending') desc, w.created_at desc
  limit 500;
end;
$$;

revoke execute on function public.admin_list_chats()       from public, anon;
revoke execute on function public.admin_list_withdrawals() from public, anon;
grant  execute on function public.admin_list_chats()       to authenticated;
grant  execute on function public.admin_list_withdrawals() to authenticated;
