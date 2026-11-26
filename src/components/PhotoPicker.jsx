// ຊ່ອງເລືອກຮູບ + ສະແດງຕົວຢ່າງ (ໃຊ້ໃນໜ້າສະໝັກ ແລະ ໜ້າລໍຖ້າອະນຸມັດ)
import { useEffect, useState } from 'react'
import { PHOTO_ACCEPT } from '../lib/profilePhoto.js'

export default function PhotoPicker({ file, onChange, label = 'รูปถ่าย', required = false }) {
  const [preview, setPreview] = useState(null)

  // ສ້າງ URL ຕົວຢ່າງຈາກໄຟລ໌ ແລະ ລຶບຖິ້ມເມື່ອປ່ຽນໄຟລ໌ (ກັນໜ່ວຍຄວາມຈຳຮົ່ວ)
  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <label className="field photo-field">
      <span>{label}</span>
      {/* ມີຮູບແລ້ວ → ສະແດງຮູບເຕັມຕາມສັດສ່ວນຈິງ (ບໍ່ຕັດເປັນວົງມົນ) ແລະ ຂໍ້ຄວາມຢູ່ລຸ່ມ */}
      <div className={`photo-picker ${preview ? 'has-photo' : ''}`}>
        <div className="photo-preview" aria-hidden="true">
          {preview ? <img src={preview} alt="" /> : <span>📷</span>}
        </div>
        <div className="photo-picker-text">
          <span className="photo-btn">{file ? 'เปลี่ยนรูป' : 'เลือกรูป'}</span>
          <span className="muted small">{file ? file.name : 'PNG, JPG หรือ WEBP ไม่เกิน 50 MB'}</span>
        </div>
        <input
          type="file"
          className="visually-hidden"
          accept={PHOTO_ACCEPT}
          required={required && !file}
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        />
      </div>
    </label>
  )
}
