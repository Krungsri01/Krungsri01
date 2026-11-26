// ຫຼັງບ້ານ: ແກ້ຂໍ້ຄວາມແຖບເລື່ອນໃນໜ້າຫຼັກ (migration 033)
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useSiteSettings } from '../context/SiteSettingsContext.jsx'

const MAX_LEN = 200

export default function AdminMarquee() {
  const { marqueeText, reload } = useSiteSettings()
  const [value, setValue] = useState(marqueeText)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    setValue(marqueeText)
  }, [marqueeText])

  const trimmed = value.trim()
  const valid = trimmed.length >= 1 && trimmed.length <= MAX_LEN
  const changed = valid && trimmed !== marqueeText

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.rpc('admin_set_marquee_text', { p_text: trimmed })
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: 'บันทึกข้อความแถบเลื่อนแล้ว' })
    reload()
  }

  return (
    <form className="card fee-setting" onSubmit={save}>
      <div className="fee-setting-text">
        <h2>ข้อความแถบเลื่อน</h2>
        <p className="muted small">แสดงเป็นตัวอักษรวิ่งด้านบนของหน้าแรก (1–{MAX_LEN} ตัวอักษร)</p>
      </div>
      <div className="fee-setting-row">
        <label className="fee-input line-input">
          <input
            type="text"
            maxLength={MAX_LEN}
            aria-label="ข้อความแถบเลื่อน"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <button className="btn-primary" disabled={!changed || busy}>
          {busy ? 'กำลังบันทึก...' : 'บันทึก'}
        </button>
      </div>
      {!valid && <p className="msg error">ข้อความต้องมี 1–{MAX_LEN} ตัวอักษร</p>}
      {message && <p className={`msg ${message.type}`}>{message.text}</p>}
    </form>
  )
}
