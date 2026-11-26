// ຮູບຂອງຜູ້ໃຊ້ (ອັບໂຫຼດຕອນສະໝັກ) — bucket ສ່ວນຕົວ ເບິ່ງໄດ້ສະເພາະເຈົ້າຂອງ ແລະ admin
import { supabase } from './supabase.js'
import { MAX_INPUT_BYTES, shrinkImage } from './shrinkImage.js'

export const PROFILE_PHOTO_BUCKET = 'profile-photos'
export const PHOTO_ACCEPT = 'image/png,image/jpeg,image/webp'
const MAX_BYTES = 5 * 1024 * 1024 // ຕ້ອງກົງກັບ file_size_limit ໃນ migration 011 (ໃຫຍ່ກວ່ານີ້ → ຫຍໍ້ກ່ອນອັບໂຫຼດ)

// ຄືນຂໍ້ຄວາມຜິດພາດ ຫຼື null ຖ້າໄຟລ໌ໃຊ້ໄດ້
export function validatePhoto(file) {
  if (!file) return 'กรุณาเลือกรูปภาพ'
  if (!PHOTO_ACCEPT.split(',').includes(file.type)) return 'รองรับเฉพาะไฟล์ PNG, JPG หรือ WEBP'
  if (file.size > MAX_INPUT_BYTES) return 'รูปต้องมีขนาดไม่เกิน 50 MB'
  return null
}

// ອັບໂຫຼດເຂົ້າໂຟນເດີຂອງຜູ້ໃຊ້ ແລ້ວບັນທຶກ path ລົງ profile → ຄືນ error message ຫຼື null
export async function uploadProfilePhoto(userId, original) {
  let file
  try {
    file = await shrinkImage(original, { maxBytes: MAX_BYTES, maxDim: 2000 })
  } catch (err) {
    return err.message
  }
  const ext = file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${userId}/${Date.now()}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .upload(path, file, { contentType: file.type })
  if (uploadError) return `อัปโหลดรูปไม่สำเร็จ: ${uploadError.message}`
  const { error } = await supabase.rpc('set_profile_photo', { p_path: path })
  return error ? error.message : null
}

// URL ຊົ່ວຄາວ (1 ຊົ່ວໂມງ) ສຳລັບເບິ່ງຮູບໃນ bucket ສ່ວນຕົວ
export async function profilePhotoUrl(path) {
  if (!path) return null
  const { data } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).createSignedUrl(path, 3600)
  return data?.signedUrl ?? null
}
