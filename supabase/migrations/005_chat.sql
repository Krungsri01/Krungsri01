-- =====================================================================
-- Migration 005: ແຊັດແບບ real-time ລະຫວ່າງຜູ້ໃຊ້ ແລະ admin
-- ຕ້ອງແລ່ນ 003_admin.sql ແລະ 004_support.sql ກ່ອນ. ແລ່ນຊ້ຳໄດ້
-- ຜູ້ໃຊ້ແຕ່ລະຄົນມີ 1 ຫ້ອງແຊັດ (user_id = ເຈົ້າຂອງຫ້ອງ)
-- =====================================================================

create table if not exists public.chat_messages (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  sender      text not null check (sender in ('user', 'admin')),
  body        text not null check (char_length(body) between 1 and 2000),
  read_at     timestamptz,                 -- ອີກຝ່າຍອ່ານແລ້ວເມື່ອໃດ (null = ຍັງບໍ່ອ່ານ)
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_user_created_idx on public.chat_messages (user_id, created_at);

-- ຜູ້ໃຊ້ອ່ານໄດ້ສະເພາະຫ້ອງຂອງຕົນເອງ, admin ອ່ານໄດ້ທຸກຫ້ອງ
-- Realtime ກໍໃຊ້ policy ນີ້ → ຜູ້ໃຊ້ຈະບໍ່ໄດ້ຮັບຂໍ້ຄວາມສົດຂອງຄົນອື່ນ
alter table public.chat_messages enable row level security;
drop policy if exists "read own chat or admin" on public.chat_messages;
create policy "read own chat or admin" on public.chat_messages
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.chat_messages to authenticated;

-- ເປີດ Realtime ໃຫ້ຕາຕະລາງນີ້ (ຖ້າຍັງບໍ່ເປີດ)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;

-- ຜູ້ໃຊ້ສົ່ງຂໍ້ຄວາມ (ຈຳກັດ 20 ຂໍ້ຄວາມ/ນາທີ ກັນ spam)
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

-- admin ສົ່ງຂໍ້ຄວາມເຂົ້າຫ້ອງຂອງຜູ້ໃຊ້ຄົນໜຶ່ງ
create or replace function public.admin_send_chat_message(p_user uuid, p_body text)
returns public.chat_messages
language plpgsql
security definer set search_path = public
as $$
declare
  txt text := btrim(p_body);
  rec public.chat_messages;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if txt is null or char_length(txt) = 0 or char_length(txt) > 2000 then
    raise exception 'ข้อความต้องมีความยาว 1–2,000 ตัวอักษร';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  insert into public.chat_messages (user_id, sender, body)
  values (p_user, 'admin', txt)
  returning * into rec;
  return rec;
end;
$$;

-- ໝາຍວ່າອ່ານແລ້ວ:
--   ຜູ້ໃຊ້ເອີ້ນ mark_chat_read()        → ຂໍ້ຄວາມຈາກ admin ໃນຫ້ອງຕົນເອງ
--   admin ເອີ້ນ mark_chat_read(user_id) → ຂໍ້ຄວາມຈາກຜູ້ໃຊ້ຄົນນັ້ນ
create or replace function public.mark_chat_read(p_user uuid default null)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;

  if p_user is not null then
    if not public.is_admin() then
      raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
    end if;
    update public.chat_messages set read_at = now()
      where user_id = p_user and sender = 'user' and read_at is null;
  else
    update public.chat_messages set read_at = now()
      where user_id = auth.uid() and sender = 'admin' and read_at is null;
  end if;
end;
$$;

-- admin: ລາຍຊື່ຫ້ອງແຊັດ (ຂໍ້ຄວາມລ່າສຸດ + ຈຳນວນທີ່ຍັງບໍ່ອ່ານ), ໃໝ່ສຸດກ່ອນ
create or replace function public.admin_list_chats()
returns table (
  user_id          uuid,
  email            text,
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
    lm.body,
    lm.sender,
    lm.created_at,
    (select count(*) from public.chat_messages x
      where x.user_id = c.user_id and x.sender = 'user' and x.read_at is null)
  from (select distinct m.user_id from public.chat_messages m) c
  join auth.users u on u.id = c.user_id
  cross join lateral (
    select m.body, m.sender, m.created_at from public.chat_messages m
    where m.user_id = c.user_id order by m.created_at desc limit 1
  ) lm
  order by lm.created_at desc;
end;
$$;

-- ຍ້າຍຂໍ້ຄວາມເກົ່າຈາກ support_messages ມາເປັນແຊັດ (ເທື່ອດຽວ ຖ້າແຊັດຍັງຫວ່າງ)
do $$
begin
  if not exists (select 1 from public.chat_messages)
     and exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'support_messages') then
    insert into public.chat_messages (user_id, sender, body, created_at, read_at)
    select user_id, 'user', message, created_at, case when reply is not null then replied_at end
    from public.support_messages;

    insert into public.chat_messages (user_id, sender, body, created_at)
    select user_id, 'admin', reply, replied_at
    from public.support_messages where reply is not null;
  end if;
end;
$$;

revoke execute on function public.send_chat_message(text)               from public, anon;
revoke execute on function public.admin_send_chat_message(uuid, text)   from public, anon;
revoke execute on function public.mark_chat_read(uuid)                  from public, anon;
revoke execute on function public.admin_list_chats()                    from public, anon;
grant  execute on function public.send_chat_message(text)               to authenticated;
grant  execute on function public.admin_send_chat_message(uuid, text)   to authenticated;
grant  execute on function public.mark_chat_read(uuid)                  to authenticated;
grant  execute on function public.admin_list_chats()                    to authenticated;
