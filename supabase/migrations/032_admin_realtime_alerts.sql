-- =====================================================================
-- Migration 032: ແຈ້ງເຕືອນແບບ real-time ໃນຫຼັງບ້ານ
-- ຕ້ອງແລ່ນ 003, 013, 021 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ໃຫ້ admin ອ່ານ profiles / topup_requests / withdrawals ໄດ້ (RLS) ແລະ
--   ເປີດ Realtime ໃຫ້ 3 ຕາຕະລາງນີ້ → ຫຼັງບ້ານຮູ້ທັນທີເມື່ອ ມີຄົນສະໝັກ / ຂໍຝາກ / ຂໍຖອນ
--   (chat_messages ເປີດ Realtime ແລ້ວໃນ migration 005)
--   ຜູ້ໃຊ້ທົ່ວໄປຍັງອ່ານໄດ້ແຕ່ແຖວຂອງຕົນເອງຄືເກົ່າ
-- =====================================================================

drop policy if exists "admin read profiles" on public.profiles;
create policy "admin read profiles" on public.profiles
  for select to authenticated using (public.is_admin());

drop policy if exists "admin read topup requests" on public.topup_requests;
create policy "admin read topup requests" on public.topup_requests
  for select to authenticated using (public.is_admin());

drop policy if exists "admin read withdrawals" on public.withdrawals;
create policy "admin read withdrawals" on public.withdrawals
  for select to authenticated using (public.is_admin());

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'topup_requests', 'withdrawals'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
