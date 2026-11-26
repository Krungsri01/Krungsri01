# GoldSim: ທົດລອງຊື້ຂາຍທອງຄຳ

ເວັບສຳລັບຮຽນ: ເບິ່ງກາຟລາຄາທອງຈິງ ແລະ ທົດລອງຊື້ຂາຍດ້ວຍ **ເງິນສົມມຸດ** ທີ່ admin ເຕີມໃຫ້ (ບັນຊີໃໝ່ເລີ່ມທີ່ ฿0) (ສະກຸນເງິນບາດ). ທຸກຢ່າງຟຣີ.

- **Frontend:** React + Vite, ກາຟດ້ວຍ lightweight-charts
- **Backend:** Supabase (ລະບົບສະມາຊິກ + ຖານຂໍ້ມູນ Postgres)
- **Hosting:** Vercel
- **ລາຄາທອງ:** api.gold-api.com (USD) × ອັດຕາ USD/THB ຈາກ open.er-api.com (ຟຣີທັງສອງ, ບໍ່ຕ້ອງໃຊ້ key)

---

## ຂັ້ນຕອນທີ 1: ສ້າງ Supabase (ປະມານ 10 ນາທີ)

1. ໄປ https://supabase.com ແລ້ວສະໝັກ (ໃຊ້ GitHub ໄດ້, ບໍ່ຕ້ອງໃຊ້ບັດ).
2. ກົດ **New project**. ຕັ້ງຊື່ ແລະ ລະຫັດຜ່ານຖານຂໍ້ມູນ. ເລືອກ Region ທີ່ໃກ້ ເຊັ່ນ Singapore.
3. ໄປ **SQL Editor** → **New query**. ວາງເນື້ອໃນໄຟລ໌ [`supabase/schema.sql`](supabase/schema.sql) ທັງໝົດ ແລ້ວກົດ **Run**.
4. ສ້າງ query ໃໝ່ອີກອັນ. ວາງ [`supabase/seed_prices.sql`](supabase/seed_prices.sql) ແລ້ວກົດ **Run**. ຂັ້ນຕອນນີ້ໃສ່ລາຄາຍ້ອນຫຼັງ 2021–2026 ສຳລັບກາຟ.
5. **ປິດການຢືນຢັນ email:** ໄປ **Authentication** → **Sign In / Providers** → **Email** → ປິດ **Confirm email** → Save.
6. ໄປ **Project Settings** → **API Keys**. ຄັດລອກ **Publishable key** (`sb_publishable_...`). Project URL ຢູ່ໜ້າ Home ຂອງໂປຣເຈັກ.

### ກວດວ່າ SQL ເຮັດວຽກ
ແລ່ນຄຳສັ່ງນີ້ໃນ SQL Editor. ຄວນໄດ້ລາຄາທອງປັດຈຸບັນ:
```sql
select public.record_gold_price();
```

## ຂັ້ນຕອນທີ 2: ແລ່ນໃນເຄື່ອງ

```bash
npm install
```

ສ້າງໄຟລ໌ `.env.local` ໂດຍສຳເນົາຈາກ `.env.example` ແລ້ວໃສ່ URL ແລະ key ທີ່ຄັດລອກມາ.

```bash
npm run dev
```

ເປີດ http://localhost:5173 → ສ້າງບັນຊີ → ເລີ່ມເທຣດ.

## ຂັ້ນຕອນທີ 3: ເອົາຂຶ້ນອອນລາຍດ້ວຍ Vercel (ຟຣີ)

1. ອັບໂຫຼດໂຄງການນີ້ຂຶ້ນ GitHub repo. ໄຟລ໌ `.env.local` ຈະບໍ່ຖືກອັບໂຫຼດ ເພາະຢູ່ໃນ `.gitignore`.
2. ໄປ https://vercel.com → ສະໝັກດ້ວຍ GitHub → **Add New** → **Project** → ເລືອກ repo.
3. ໃນ **Environment Variables** ໃສ່ `VITE_SUPABASE_URL` ແລະ `VITE_SUPABASE_ANON_KEY`.
4. ກົດ **Deploy**. ຈະໄດ້ URL ເຊັ່ນ `goldsim-xxx.vercel.app`.

ໄຟລ໌ `vercel.json` ເຮັດໃຫ້ການເປີດ URL ໂດຍກົງ ເຊັ່ນ `/portfolio` ບໍ່ສະແດງ 404.

---

## ໂຄງສ້າງໂຄດ

```
src/
  main.jsx              ຈຸດເລີ່ມຕົ້ນ
  App.jsx               ກຳນົດວ່າ URL ໃດສະແດງໜ້າໃດ
  index.css             ສະໄຕລ໌ທັງໝົດ
  context/AuthContext   ສະຖານະການເຂົ້າສູ່ລະບົບ
  hooks/                ດຶງຂໍ້ມູນ: ລາຄາ, ບັນຊີ, ປະຫວັດການຊື້ຂາຍ
  lib/                  ໂຄດທີ່ບໍ່ແມ່ນ React: ເຊື່ອມ Supabase, API ລາຄາ, ຄຳນວນພອດ, ຈັດຮູບແບບຕົວເລກ
  components/           ສ່ວນປະກອບ: ກາຟ, ແຜງຊື້ຂາຍ, ແຖບເທິງ ...
  pages/                ໜ້າ: Login, ເທຣດ, ພອດ, ປະຫວັດ
supabase/
  schema.sql            ຕາຕະລາງ, ຄວາມປອດໄພ (RLS), function ຊື້ຂາຍ, cron
  seed_prices.sql       ລາຄາຍ້ອນຫຼັງ (ສ້າງດ້ວຍ scripts/build-seed.mjs)
```

## ຄວາມປອດໄພ: ເປັນຫຍັງໂກງບໍ່ໄດ້

- Browser **ແກ້ໄຂຕາຕະລາງໂດຍກົງບໍ່ໄດ້** ເພາະ RLS ອະນຸຍາດໃຫ້ອ່ານໄດ້ຢ່າງດຽວ ແລະ ອ່ານໄດ້ສະເພາະຂໍ້ມູນຂອງຕົນເອງ.
- ການຊື້ຂາຍຕ້ອງຜ່ານ function `execute_trade` ໃນຖານຂໍ້ມູນ ເຊິ່ງ **ດຶງລາຄາເອງ** ແລະ ກວດວ່າມີເງິນ ຫຼື ທອງພໍ.

## ຄຳສັ່ງອື່ນໆ

```bash
npm test
```
ທົດສອບການຄຳນວນພອດ.

```bash
npm run build
```
ສ້າງເວັບສຳລັບ production ໄວ້ໃນ `dist/`.

```bash
node scripts/build-seed.mjs
```
ດຶງລາຄາຍ້ອນຫຼັງໃໝ່ ແລະ ສ້າງ seed_prices.sql ຄືນ.

## ຂໍ້ຄວນຮູ້

- Supabase ແຜນຟຣີຈະ **ຢຸດໂປຣເຈັກຊົ່ວຄາວ ຖ້າບໍ່ມີການໃຊ້ງານ 7 ມື້**. ເຂົ້າ dashboard ແລ້ວກົດ Restore.
- ກາຟ 1D ແລະ 1W ຈະຄ່ອຍໆມີຂໍ້ມູນ ເພາະ cron ເກັບລາຄາທຸກ 10 ນາທີ ຕັ້ງແຕ່ມື້ທີ່ແລ່ນ schema.sql.
- ຂໍ້ມູນຍ້ອນຫຼັງລາຍວັນມີເຖິງ 2026-02. ຫຼັງຈາກນັ້ນເປັນລາຍເດືອນເຖິງ 2026-10.

## Migration (ສຳລັບໂປຣເຈັກທີ່ຕັ້ງໄວ້ກ່ອນ)

ຖ້າເຄີຍແລ່ນ `schema.sql` ລຸ້ນ USD ມາກ່ອນແລ້ວ ໃຫ້ແລ່ນ [`supabase/migrations/002_usd_to_thb.sql`](supabase/migrations/002_usd_to_thb.sql) ໃນ SQL Editor ເທື່ອດຽວ. ມັນຈະແປງຍອດເງິນ ແລະ ປະຫວັດເປັນບາດຕາມອັດຕາປັດຈຸບັນ. ໂປຣເຈັກໃໝ່ແລ່ນ `schema.sql` ຢ່າງດຽວພໍ.

## ຫຼັງບ້ານ (admin)

ໜ້າ `/admin` ສະແດງລາຍຊື່ຜູ້ສະໝັກ ແລະ ລາຍລະອຽດບັນຊີ/ປະຫວັດການຊື້ຂາຍຂອງແຕ່ລະຄົນ (ອ່ານຢ່າງດຽວ).

1. ແລ່ນ [`supabase/migrations/003_admin.sql`](supabase/migrations/003_admin.sql) ໃນ SQL Editor.
2. ຕັ້ງ admin (ເອົາ User ID ຈາກ Supabase → Authentication → Users):
   ```sql
   insert into public.admins (user_id) values ('<user-id>');
   ```
3. ເຂົ້າສູ່ລະບົບດ້ວຍບັນຊີນັ້ນ ຈະເຫັນປຸ່ມ "หลังบ้าน" ທາງເທິງ.

ຄວາມປອດໄພ: ທຸກ function ຂອງຫຼັງບ້ານກວດສິດ admin ໃນຖານຂໍ້ມູນເອງ. ຜູ້ໃຊ້ທຳມະດາ ແລະ ຄົນທີ່ບໍ່ໄດ້ເຂົ້າສູ່ລະບົບ ເອີ້ນບໍ່ໄດ້ ແລະ ເພີ່ມຕົນເອງເປັນ admin ບໍ່ໄດ້ (ທົດສອບໃນ `scripts/smoke-test.mjs`).

## ຕິດຕໍ່ເຈົ້າໜ້າທີ່

ໜ້າ `/contact` ໃຫ້ຜູ້ໃຊ້ສົ່ງຂໍ້ຄວາມ (ຈຳກັດ 10 ຂໍ້ຄວາມ/ຊົ່ວໂມງ) ແລະ ເບິ່ງຄຳຕອບ. Admin ຕອບໄດ້ໃນ `/admin` → ແຖບ "ข้อความ".
ແລ່ນ [`supabase/migrations/004_support.sql`](supabase/migrations/004_support.sql) ຫຼັງ 003. ຜູ້ໃຊ້ຂຽນຊ່ອງຄຳຕອບເອງບໍ່ໄດ້ ແລະ ອ່ານໄດ້ສະເພາະຂໍ້ຄວາມຂອງຕົນເອງ.

## ແຊັດ real-time

ໜ້າ `/contact` ເປັນແຊັດສົດກັບເຈົ້າໜ້າທີ່ (Supabase Realtime). Admin ຕອບໃນ `/admin` → ແຖບ "แชท".
ແລ່ນ [`supabase/migrations/005_chat.sql`](supabase/migrations/005_chat.sql) ຫຼັງ 004 (ມັນຍ້າຍຂໍ້ຄວາມເກົ່າມາໃຫ້ເອງ).
ຕາຕະລາງ `support_messages` ແລະ function ຂອງ 004 ບໍ່ຖືກໃຊ້ແລ້ວ ແຕ່ເກັບໄວ້ເປັນປະຫວັດ.
RLS ໃຊ້ກັບ Realtime ນຳ → ຜູ້ໃຊ້ໄດ້ຮັບສະເພາະຂໍ້ຄວາມໃນຫ້ອງຂອງຕົນເອງ (ທົດສອບໃນ smoke test).

## ລຶບບັນຊີຜູ້ສະໝັກ (admin)

ໃນ `/admin` → ກົດອີເມລຜູ້ໃຊ້ → "ลบบัญชีนี้" → ພິມອີເມລຢືນຢັນ. ລຶບຖາວອນພ້ອມ profile, ປະຫວັດການຊື້ຂາຍ ແລະ ແຊັດ.
ແລ່ນ [`supabase/migrations/006_admin_delete_user.sql`](supabase/migrations/006_admin_delete_user.sql). ລຶບບັນຊີຕົນເອງ ຫຼື admin ຄົນອື່ນບໍ່ໄດ້. ທຸກການລຶບຖືກບັນທຶກໃນ `admin_audit_log` (ເບິ່ງໃນ SQL Editor).

ເມື່ອບັນຊີຖືກລຶບ ຜູ້ໃຊ້ທີ່ເປີດເວັບຄ້າງໄວ້ຈະຖືກ logout ອັດຕະໂນມັດພາຍໃນ 30 ວິນາທີ (ຫຼື ທັນທີທີ່ກັບມາເປີດແທັບ) ແລະ ເຫັນຂໍ້ຄວາມແຈ້ງໃນໜ້າເຂົ້າສູ່ລະບົບ. ກວດດ້ວຍ `supabase.auth.getUser()` ທີ່ຄືນ error code `user_not_found` (ເບິ່ງ `src/context/AuthContext.jsx`).

## ອະນຸມັດບັນຊີໃໝ່

ໜ້າສະໝັກມີຊ່ອງ "ຊື່ທີ່ສະແດງ". ບັນຊີໃໝ່ເລີ່ມເປັນ `pending` ແລະ ເຫັນໜ້າ "ລໍຖ້າການອະນຸມັດ" ຈົນກວ່າ admin ຈະກົດ "อนุมัติ" ໃນ `/admin` (ໜ້າຈະປ່ຽນເອງພາຍໃນ 30 ວິນາທີ).
ແລ່ນ [`supabase/migrations/007_display_name_approval.sql`](supabase/migrations/007_display_name_approval.sql). ບັນຊີທີ່ມີຢູ່ກ່ອນຈະເປັນ `approved`.
ຖານຂໍ້ມູນກວດສະຖານະເອງ: ບັນຊີທີ່ຍັງບໍ່ອະນຸມັດ ຊື້ຂາຍ, ແຊັດ ແລະ ເລີ່ມໃໝ່ບໍ່ໄດ້. ການອະນຸມັດ/ປະຕິເສດຖືກບັນທຶກໃນ `admin_audit_log`.
`scripts/smoke-test.mjs` ຈະລໍຖ້າໃຫ້ admin ອະນຸມັດບັນຊີທົດສອບ (ພາຍໃນ 2 ນາທີ) ກ່ອນທົດສອບສ່ວນທີ່ເຫຼືອ.

## ຊື່, ນາມສະກຸນ ແລະ ຮູບຕອນສະໝັກ

ໜ້າສະໝັກມີຊ່ອງ "ชื่อ", "นามสกุล" ແລະ ຕ້ອງເລືອກຮູບ (PNG/JPG/WEBP ≤ 5 MB). ຊື່ທີ່ສະແດງ = "ຊື່ ນາມສະກຸນ".
ແລ່ນ [`supabase/migrations/011_signup_name_photo.sql`](supabase/migrations/011_signup_name_photo.sql) ຫຼັງ 007. ຮູບເກັບໃນ bucket ສ່ວນຕົວ `profile-photos` (ເຈົ້າຂອງ ແລະ admin ເທົ່ານັ້ນທີ່ເບິ່ງໄດ້). admin ເຫັນຮູບໃນລາຍລະອຽດຜູ້ໃຊ້ໃນ `/admin`.
ຖ້າອັບໂຫຼດຮູບຕອນສະໝັກລົ້ມເຫຼວ ໜ້າ "ລໍຖ້າການອະນຸມັດ" ຈະໃຫ້ອັບໂຫຼດໃໝ່.

## ບັນຊີໃໝ່ເລີ່ມທີ່ ฿0

ແລ່ນ [`supabase/migrations/012_zero_starting_cash.sql`](supabase/migrations/012_zero_starting_cash.sql). ບັນຊີໃໝ່ເລີ່ມດ້ວຍເງິນ ฿0 ແລະ ຊື້ທອງບໍ່ໄດ້ ຈົນກວ່າ admin ຈະເຕີມເງິນໃຫ້ຜ່ານ "ปรับเงิน". ບັນຊີທີ່ມີຢູ່ແລ້ວບໍ່ປ່ຽນ. `reset_account` ກໍ່ຕັ້ງເງິນເປັນ ฿0 ເຊັ່ນກັນ.

## ປັບເງິນສົດຂອງຜູ້ສະໝັກ (admin)

ໃນ `/admin` → ກົດຜູ້ໃຊ້ → "ปรับเงิน" → ເລືອກ ເພີ່ມ/ຫັກ, ໃສ່ຈຳນວນ ແລະ ໝາຍເຫດ.
ແລ່ນ [`supabase/migrations/008_admin_adjust_cash.sql`](supabase/migrations/008_admin_adjust_cash.sql). ເງິນເລີ່ມຕົ້ນປັບຕາມດ້ວຍ (ຖືເປັນການຝາກ/ຖອນ ບໍ່ນັບເປັນກຳໄລ), ເງິນສົດຕິດລົບບໍ່ໄດ້, ທຸກການປັບຖືກບັນທຶກໃນ `admin_audit_log` (ຖັນ `detail`).

## ຊື່ເວັບ ແລະ ໂລໂກ້ (admin ປ່ຽນໄດ້)

ແລ່ນ [`supabase/migrations/017_site_logo.sql`](supabase/migrations/017_site_logo.sql) ຫຼັງ 009. ໃນ `/admin` → ແຖບ "ชื่อ/โลโก้" → ອັບໂຫຼດຮູບ (PNG/JPG/WEBP/GIF ≤ 2 MB).
ໂລໂກ້ໃໝ່ປ່ຽນທັງລະບົບທັນທີ (ແຖບດ້ານເທິງທຸກໜ້າ ລວມທັງໜ້າ login ແລະ favicon) ຜ່ານ Realtime ບໍ່ຕ້ອງ refresh. ກົດ "ใช้โลโก้เริ่มต้น" ເພື່ອກັບໄປໃຊ້ຫຼຽນທອງເດີມ. ທຸກການປ່ຽນຖືກບັນທຶກໃນ `admin_audit_log`.
ຊື່ເວັບ (ແທນ "GoldSim"): ແລ່ນ [`supabase/migrations/018_site_name.sql`](supabase/migrations/018_site_name.sql) ຫຼັງ 017. ປ່ຽນໃນແຖບດຽວກັນ (1–40 ຕົວອັກສອນ). ຊື່ໃໝ່ສະແດງໃນແຖບດ້ານເທິງ, ຊື່ແທັບເບຣົາເຊີ ແລະ ຂໍ້ຄວາມໃນໜ້າ login/ເທຣດ/ຕິດຕໍ່ ທັນທີ.
ຂໍ້ຄວາມແຖບເລື່ອນໃນໜ້າຫຼັກ: ແລ່ນ [`supabase/migrations/033_marquee_text.sql`](supabase/migrations/033_marquee_text.sql) ຫຼັງ 017. ແກ້ໃນແຖບ "ชื่อ/โลโก้" (1–200 ຕົວອັກສອນ) ປ່ຽນທັນທີຜ່ານ Realtime.

## ຮັບເງິນຈຳລອງ ຜ່ານ admin ອະນຸມັດ

ແລ່ນ [`supabase/migrations/021_topup_requests.sql`](supabase/migrations/021_topup_requests.sql) ຫຼັງ 016. ໃນໜ້າ `/topup` ຜູ້ໃຊ້ກົດ "ขอเติม" → ສ້າງຄຳຂໍສະຖານະ "รออนุมัติ" (ເງິນຍັງບໍ່ເຂົ້າ). admin ເບິ່ງໃນ `/admin` → ແຖບ "เติมเงิน" (ມີຕົວເລກບອກຈຳນວນທີ່ລໍຖ້າ) → ກົດ "อนุมัติ" ເພື່ອເພີ່ມເງິນເຂົ້າບັນຊີ ຫຼື "ปฏิเสธ" (ໃສ່ເຫດຜົນໄດ້). ໜ້າຂອງຜູ້ໃຊ້ອັບເດດເອງທຸກ 15 ວິນາທີ. migration ນີ້ປິດ `claim_demo_cash` ເກົ່າ (ເຕີມເອງທັນທີ) ແລະ ບັນທຶກທຸກການຕັດສິນໃນ `admin_audit_log`.
