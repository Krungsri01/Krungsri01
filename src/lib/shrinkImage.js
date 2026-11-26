// ຫຍໍ້ຮູບໃນ browser ກ່ອນອັບໂຫຼດ: ຮັບຮູບໃຫຍ່ກວ່າຂີດຈຳກັດຂອງ storage ໄດ້
// - ຮູບທີ່ນ້ອຍພໍແລ້ວ ແລະ ບໍ່ກວ້າງເກີນ → ສົ່ງໄຟລ໌ເດີມ (ບໍ່ແຕະ ບໍ່ເສຍຄຸນນະພາບ, GIF ຍັງເຄື່ອນໄຫວ)
// - ໃຫຍ່ເກີນ → ຫຍໍ້ດ້ານຍາວສຸດລົງ ແລ້ວບີບເປັນ WEBP (ຮັກສາພື້ນໂປ່ງໃສ) ຈົນກວ່າຈະນ້ອຍກວ່າ maxBytes
// - GIF ທີ່ໃຫຍ່ເກີນຈະກາຍເປັນຮູບນິ່ງ

export const MAX_INPUT_BYTES = 50 * 1024 * 1024 // ຮັບໄຟລ໌ຕົ້ນສະບັບໄດ້ເຖິງ 50 MB

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('เปิดไฟล์รูปนี้ไม่ได้'))
    }
    img.src = url
  })
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))

// ຄືນ File ທີ່ພ້ອມອັບໂຫຼດ (ອາດເປັນໄຟລ໌ເດີມ) ຫຼື throw Error ພ້ອມຂໍ້ຄວາມພາສາໄທ
export async function shrinkImage(file, { maxBytes, maxDim = 2000 }) {
  if (!file.type.startsWith('image/')) throw new Error('ต้องเป็นไฟล์รูปภาพ')
  if (file.size > MAX_INPUT_BYTES) throw new Error('ไฟล์ใหญ่เกิน 50 MB')

  const img = await loadImage(file)
  const longest = Math.max(img.naturalWidth, img.naturalHeight)
  if (file.size <= maxBytes && longest <= maxDim) return file

  // ລອງຫຼາຍຂັ້ນ: ຫຍໍ້ຂະໜາດ + ລົດຄຸນນະພາບ ຈົນກວ່າຈະພໍດີ
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let dim = Math.min(longest, maxDim)
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = dim / longest
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const quality = attempt < 4 ? 0.9 - attempt * 0.1 : 0.6
    let blob = await toBlob(canvas, 'image/webp', quality)
    // browser ເກົ່າທີ່ບໍ່ຮອງຮັບ WEBP ຈະຄືນ PNG → ໃຊ້ JPEG ແທນ (ນ້ອຍກວ່າ)
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality)
    if (blob && blob.size <= maxBytes) {
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
      const name = file.name.replace(/\.[^.]+$/, '') + '.' + ext
      return new File([blob], name, { type: blob.type })
    }
    if (attempt >= 3) dim = Math.round(dim * 0.75)
  }
  throw new Error('ย่อรูปให้เล็กพอไม่ได้ ลองใช้รูปอื่น')
}
