-- =====================================================================
-- Migration 006: admin ລຶບບັນຊີຜູ້ສະໝັກ + ບັນທຶກການກະທຳຂອງ admin
-- ຕ້ອງແລ່ນ 003_admin.sql ກ່ອນ. ແລ່ນຊ້ຳໄດ້
-- ການລຶບ auth.users ຈະລຶບ profiles, trades, chat_messages ຕາມ (on delete cascade)
-- =====================================================================

-- ບັນທຶກການກະທຳຂອງ admin (ກວດຄືນໄດ້ວ່າໃຜລຶບໃຜ ເມື່ອໃດ)
create table if not exists public.admin_audit_log (
  id            bigint generated always as identity primary key,
  admin_id      uuid,                 -- ບໍ່ອ້າງອີງ auth.users: ຖ້າ admin ຖືກລຶບ ປະຫວັດຍັງຢູ່
  action        text not null,
  target_id     uuid,
  target_email  text,
  created_at    timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security; -- ບໍ່ມີ policy → ອ່ານໄດ້ໃນ SQL Editor ເທົ່ານັ້ນ

create or replace function public.admin_delete_user(p_user uuid)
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
  if p_user = auth.uid() then
    raise exception 'ไม่สามารถลบบัญชีของตัวเองได้';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'ไม่สามารถลบบัญชีผู้ดูแลระบบได้';
  end if;

  select email into target_email from auth.users where id = p_user;
  if not found then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  insert into public.admin_audit_log (admin_id, action, target_id, target_email)
  values (auth.uid(), 'delete_user', p_user, target_email);

  delete from auth.users where id = p_user;
end;
$$;

revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant  execute on function public.admin_delete_user(uuid) to authenticated;
