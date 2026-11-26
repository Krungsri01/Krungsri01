-- =====================================================================
-- Migration 030: admin ຕັ້ງ/ຖອນສິດ admin ໃຫ້ບັນຊີອື່ນໄດ້ຈາກຫຼັງບ້ານ
-- ຕ້ອງແລ່ນ 003, 006 (admin_audit_log) ແລະ 007 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   admin_set_admin(p_user, p_admin):
--     - ສະເພາະ admin ເອີ້ນໄດ້
--     - ຖອນສິດຕົນເອງບໍ່ໄດ້ (ກັນລັອກຕົນເອງອອກ) ແລະ ຖອນ admin ຄົນສຸດທ້າຍບໍ່ໄດ້
--     - ຕັ້ງເປັນ admin → ອະນຸມັດບັນຊີໃຫ້ເລີຍ
--     - ບັນທຶກລົງ admin_audit_log ທຸກຄັ້ງ
--   admin_list_users: ເພີ່ມຖັນ is_admin
-- =====================================================================

create or replace function public.admin_set_admin(p_user uuid, p_admin boolean)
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
  if p_user is null or p_admin is null then
    raise exception 'ข้อมูลไม่ครบ';
  end if;

  select email into target_email from auth.users where id = p_user;
  if target_email is null then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  -- ລັອກຕາຕະລາງ admins ກັນສອງຄົນຖອນສິດກັນພ້ອມກັນຈົນບໍ່ເຫຼືອ admin
  lock table public.admins in share row exclusive mode;

  if p_admin then
    insert into public.admins (user_id) values (p_user) on conflict (user_id) do nothing;
    update public.profiles set status = 'approved' where id = p_user;
  else
    if p_user = auth.uid() then
      raise exception 'ไม่สามารถถอนสิทธิ์ผู้ดูแลระบบของตัวเองได้';
    end if;
    if (select count(*) from public.admins) <= 1 then
      raise exception 'ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน';
    end if;
    delete from public.admins where user_id = p_user;
  end if;

  insert into public.admin_audit_log (admin_id, action, target_id, target_email)
  values (auth.uid(), case when p_admin then 'grant_admin' else 'revoke_admin' end, p_user, target_email);
end;
$$;

revoke execute on function public.admin_set_admin(uuid, boolean) from public, anon;
grant  execute on function public.admin_set_admin(uuid, boolean) to authenticated;

-- ---------- ລາຍຊື່ຜູ້ໃຊ້: ເພີ່ມ is_admin (ປ່ຽນຮູບແບບຜົນ → ຕ້ອງລຶບແລ້ວສ້າງໃໝ່) ----------
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  display_name       text,
  first_name         text,
  last_name          text,
  photo_path         text,
  status             text,
  created_at         timestamptz,
  last_sign_in_at    timestamptz,
  cash_thb           numeric,
  gold_oz            numeric,
  starting_cash_thb  numeric,
  trade_count        bigint,
  last_trade_at      timestamptz,
  is_admin           boolean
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
    p.first_name,
    p.last_name,
    p.photo_path,
    p.status,
    u.created_at,
    u.last_sign_in_at,
    p.cash_thb,
    p.gold_oz,
    p.starting_cash_thb,
    count(t.id),
    max(t.created_at),
    exists (select 1 from public.admins a where a.user_id = u.id)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.trades t on t.user_id = u.id
  group by u.id, p.id
  order by (p.status = 'pending') desc, u.created_at desc;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant  execute on function public.admin_list_users() to authenticated;
