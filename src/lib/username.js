// ສະໝັກດ້ວຍ "ຊື່ຜູ້ໃຊ້" ແທນອີເມລ
// Supabase Auth ຕ້ອງມີອີເມລ → ແປງຊື່ຜູ້ໃຊ້ເປັນອີເມລພາຍໃນ (ບໍ່ມີການສົ່ງອີເມລແທ້ ເພາະປິດ Confirm email)
// ບັນຊີເກົ່າທີ່ສະໝັກດ້ວຍອີເມລແທ້ ຍັງເຂົ້າສູ່ລະບົບດ້ວຍອີເມລໄດ້ຄືເກົ່າ
export const USERNAME_DOMAIN = 'users.goldsim.local'
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/

export const normalizeUsername = (value) => value.trim().toLowerCase()

// ຄ່າທີ່ພິມໃນຊ່ອງເຂົ້າສູ່ລະບົບ → ອີເມລທີ່ສົ່ງໃຫ້ Supabase
export function loginEmail(value) {
  const v = normalizeUsername(value)
  return v.includes('@') ? v : `${v}@${USERNAME_DOMAIN}`
}

// ອີເມລໃນລະບົບ → ສິ່ງທີ່ສະແດງໃຫ້ຄົນເຫັນ (ຊື່ຜູ້ໃຊ້ ຫຼື ອີເມລແທ້ຂອງບັນຊີເກົ່າ)
export function displayLogin(email) {
  if (!email) return '—'
  const suffix = `@${USERNAME_DOMAIN}`
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email
}
