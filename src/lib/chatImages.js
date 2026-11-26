// ຮູບໃນແຊັດ: bucket ສ່ວນຕົວ 'chat-images' (migration 024)
//   ໄຟລ໌ຢູ່ໃນໂຟນເດີ {user_id ຂອງຫ້ອງ}/ → ຜູ້ໃຊ້ເຫັນສະເພາະຫ້ອງຕົນເອງ, admin ເຫັນທຸກຫ້ອງ
//   ສະແດງຜ່ານ signed URL (ໝົດອາຍຸ 1 ຊົ່ວໂມງ) ແລະ ເກັບໄວ້ໃນໜ່ວຍຄວາມຈຳ ບໍ່ຂໍຊ້ຳ
import { supabase } from './supabase.js'
import { shrinkImage } from './shrinkImage.js'

export const CHAT_IMAGE_BUCKET = 'chat-images'
const MAX_BYTES = 5 * 1024 * 1024
const URL_TTL = 3600
const cache = new Map() // path → { url, expires }

// ຫຍໍ້ຮູບ ແລ້ວອັບໂຫຼດ → ຄືນ path ສຳລັບສົ່ງໄປກັບຂໍ້ຄວາມ
export async function uploadChatImage(roomUserId, original) {
  const file = await shrinkImage(original, { maxBytes: MAX_BYTES, maxDim: 1600 })
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[file.type]
  if (!ext) throw new Error('รองรับเฉพาะ PNG, JPG, WEBP หรือ GIF')
  const path = `${roomUserId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(CHAT_IMAGE_BUCKET).upload(path, file, { contentType: file.type })
  if (error) throw new Error(error.message)
  return path
}

export async function chatImageUrl(path) {
  const hit = cache.get(path)
  if (hit && hit.expires > Date.now()) return hit.url
  const { data, error } = await supabase.storage.from(CHAT_IMAGE_BUCKET).createSignedUrl(path, URL_TTL)
  if (error) throw new Error(error.message)
  cache.set(path, { url: data.signedUrl, expires: Date.now() + (URL_TTL - 60) * 1000 })
  return data.signedUrl
}

// admin: ລຶບຮູບ → ຖານຂໍ້ມູນລ້າງ path ແລະ ຄືນ path ມາ → ລຶບໄຟລ໌ໃນ storage
export async function deleteChatImage(messageId) {
  const { data: path, error } = await supabase.rpc('admin_delete_chat_image', { p_id: messageId })
  if (error) throw new Error(error.message)
  cache.delete(path)
  const { error: rmError } = await supabase.storage.from(CHAT_IMAGE_BUCKET).remove([path])
  if (rmError) throw new Error(`ซ่อนรูปแล้ว แต่ลบไฟล์ไม่สำเร็จ: ${rmError.message}`)
}
