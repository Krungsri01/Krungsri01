// ຫຼັງບ້ານ: ຕັ້ງ % ຄ່າທຳນຽມຖອນເງິນ (0–50%). ໃຊ້ກັບຄຳຂໍໃໝ່ເທົ່ານັ້ນ (migration 023)
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useSiteSettings } from '../context/SiteSettingsContext.jsx'

const MAX_PCT = 50

export default function AdminWithdrawFee() {
  const { withdrawFeePct, reload } = useSiteSettings()
  const [value, setValue] = useState(String(withdrawFeePct))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  // ຄ່າໃນຖານຂໍ້ມູນປ່ຽນ (ໂຫຼດສຳເລັດ ຫຼື admin ຄົນອື່ນປ່ຽນ) → ອັບເດດຊ່ອງ
  useEffect(() => {
    setValue(String(withdrawFeePct))
  }, [withdrawFeePct])

  const num = Number(value)
  const valid = value.trim() !== '' && num >= 0 && num <= MAX_PCT
  const changed = valid && num !== withdrawFeePct

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.rpc('admin_set_withdraw_fee', { p_pct: num })
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: `บันทึกแล้ว ค่าธรรมเนียมถอน ${num}%` })
    reload()
  }

  return (
    <form className="card fee-setting" onSubmit={save}>
      <div className="fee-setting-text">
        <h2>ค่าธรรมเนียมถอนเงิน</h2>
        <p className="muted small">หักจากจำนวนที่ขอถอน ใช้กับคำขอใหม่เท่านั้น (0–{MAX_PCT}%)</p>
      </div>
      <div className="fee-setting-row">
        <label className="fee-input">
          <input
            type="number"
            min="0"
            max={MAX_PCT}
            step="0.01"
            inputMode="decimal"
            aria-label="ค่าธรรมเนียมถอน (%)"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <span aria-hidden="true">%</span>
        </label>
        <button className="btn-primary" disabled={!changed || busy}>
          {busy ? 'กำลังบันทึก...' : 'บันทึก'}
        </button>
      </div>
      {!valid && value !== '' && <p className="msg error">ต้องอยู่ระหว่าง 0–{MAX_PCT}%</p>}
      {message && <p className={`msg ${message.type}`}>{message.text}</p>}
    </form>
  )
}
