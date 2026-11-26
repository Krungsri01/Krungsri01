// ຫຼັງບ້ານ: ໃສ່ລິ້ງ LINE ສຳລັບປຸ່ມ "ติดต่อทาง LINE" ໃນໜ້າຕິດຕໍ່ (migration 026)
// ປ່ອຍວ່າງ = ເຊື່ອງປຸ່ມ
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useSiteSettings } from '../context/SiteSettingsContext.jsx'

// ກົງກັບການກວດໃນຖານຂໍ້ມູນ
const LINE_RE = /^https:\/\/([a-z0-9-]+\.)*(line\.me|lin\.ee)(\/[^\s<>"']*)?$/i

export default function AdminLineLink() {
  const { lineUrl, reload } = useSiteSettings()
  const [value, setValue] = useState(lineUrl ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    setValue(lineUrl ?? '')
  }, [lineUrl])

  const trimmed = value.trim()
  const valid = trimmed === '' || (trimmed.length <= 300 && LINE_RE.test(trimmed))
  const changed = valid && trimmed !== (lineUrl ?? '')

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.rpc('admin_set_line_url', { p_url: trimmed })
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: trimmed ? 'บันทึกลิงก์ LINE แล้ว' : 'ลบลิงก์แล้ว ปุ่ม LINE จะถูกซ่อน' })
    reload()
  }

  return (
    <form className="card fee-setting" onSubmit={save}>
      <div className="fee-setting-text">
        <h2>ปุ่มติดต่อ LINE</h2>
        <p className="muted small">แสดงในหน้าติดต่อ ปล่อยว่างเพื่อซ่อนปุ่ม (เช่น https://lin.ee/xxxx)</p>
      </div>
      <div className="fee-setting-row">
        <label className="fee-input line-input">
          <input
            type="url"
            inputMode="url"
            placeholder="https://lin.ee/..."
            aria-label="ลิงก์ LINE"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <button className="btn-primary" disabled={!changed || busy}>
          {busy ? 'กำลังบันทึก...' : 'บันทึก'}
        </button>
      </div>
      {!valid && <p className="msg error">ต้องเป็นลิงก์ LINE ที่ขึ้นต้นด้วย https:// (line.me หรือ lin.ee)</p>}
      {lineUrl && (
        <a className="muted small" href={lineUrl} target="_blank" rel="noopener noreferrer">
          ทดสอบลิงก์ปัจจุบัน ↗
        </a>
      )}
      {message && <p className={`msg ${message.type}`}>{message.text}</p>}
    </form>
  )
}
