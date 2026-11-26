-- =====================================================================
-- Migration 004: ຕິດຕໍ່ເຈົ້າໜ້າທີ່ (ຂໍ້ຄວາມຈາກຜູ້ໃຊ້ + ການຕອບຈາກ admin)
-- ຕ້ອງແລ່ນ 003_admin.sql ກ່ອນ. ແລ່ນຊ້ຳໄດ້
-- =====================================================================

create table if not exists public.support_messages (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  topic       text not null check (topic in ('account', 'trade', 'bug', 'other')),
  message     text not null check (char_length(message) between 1 and 2000),
  reply       text check (reply is null or char_length(reply) <= 2000),
  replied_at  timestamptz,
  status      text not null default 'open' check (status in ('open', 'answered')),
  created_at  timestamptz not null default now()
);
create index if not exists support_messages_user_idx on public.support_messages (user_id, created_at desc);

-- ຜູ້ໃຊ້ອ່ານໄດ້ສະເພາະຂໍ້ຄວາມຂອງຕົນເອງ. ບໍ່ມີ policy insert/update
-- → ສົ່ງຂໍ້ຄວາມໄດ້ຜ່ານ function ເທົ່ານັ້ນ (ກັນຜູ້ໃຊ້ຂຽນຊ່ອງ reply ເອງ)
alter table public.support_messages enable row level security;
drop policy if exists "read own messages" on public.support_messages;
create policy "read own messages" on public.support_messages
  for select to authenticated using (user_id = auth.uid());
grant select on public.support_messages to authenticated;

-- ຜູ້ໃຊ້ສົ່ງຂໍ້ຄວາມ (ຈຳກັດ 10 ຂໍ້ຄວາມ ຕໍ່ ຊົ່ວໂມງ ກັນ spam)
create or replace function public.send_support_message(p_topic text, p_message text)
returns public.support_messages
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  msg text := btrim(p_message);
  rec public.support_messages;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if msg is null or char_length(msg) = 0 or char_length(msg) > 2000 then
    raise exception 'ข้อความต้องมีความยาว 1–2,000 ตัวอักษร';
  end if;
  if (select count(*) from public.support_messages
      where user_id = uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'ส่งข้อความบ่อยเกินไป กรุณารอสักครู่';
  end if;

  insert into public.support_messages (user_id, topic, message)
  values (uid, p_topic, msg)
  returning * into rec;
  return rec;
end;
$$;

-- admin: ຂໍ້ຄວາມທັງໝົດ ພ້ອມອີເມລຜູ້ສົ່ງ (ໃໝ່ສຸດກ່ອນ, ທີ່ຍັງບໍ່ຕອບຂຶ້ນກ່ອນ)
create or replace function public.admin_list_messages()
returns table (
  id          bigint,
  user_id     uuid,
  email       text,
  topic       text,
  message     text,
  reply       text,
  replied_at  timestamptz,
  status      text,
  created_at  timestamptz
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
  select m.id, m.user_id, u.email::text, m.topic, m.message, m.reply, m.replied_at, m.status, m.created_at
  from public.support_messages m
  join auth.users u on u.id = m.user_id
  order by (m.status = 'open') desc, m.created_at desc;
end;
$$;

-- admin: ຕອບຂໍ້ຄວາມ
create or replace function public.admin_reply_message(p_id bigint, p_reply text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  txt text := btrim(p_reply);
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if txt is null or char_length(txt) = 0 or char_length(txt) > 2000 then
    raise exception 'คำตอบต้องมีความยาว 1–2,000 ตัวอักษร';
  end if;

  update public.support_messages
    set reply = txt, replied_at = now(), status = 'answered'
    where id = p_id;
  if not found then
    raise exception 'ไม่พบข้อความ';
  end if;
end;
$$;

revoke execute on function public.send_support_message(text, text)  from public, anon;
revoke execute on function public.admin_list_messages()             from public, anon;
revoke execute on function public.admin_reply_message(bigint, text) from public, anon;
grant  execute on function public.send_support_message(text, text)  to authenticated;
grant  execute on function public.admin_list_messages()             to authenticated;
grant  execute on function public.admin_reply_message(bigint, text) to authenticated;
