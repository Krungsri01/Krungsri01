// ຫຼັງບ້ານ: ຕັ້ງຄ່າປຸ່ມຈຳນວນດ່ວນໃນໜ້າຊື້ຂາຍ (ບາດ ແລະ % ຂອງເງິນສົດ)
// ປຸ່ມພຽງແຕ່ເຕີມຈຳນວນ, ລາຄາ ແລະ ຜົນກຳໄລ/ຂາດທຶນ ຍັງມາຈາກລາຄາຕະຫຼາດ
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useTradePresets } from '../hooks/useTradePresets.js'

const MAX_BUTTONS = 8

function ListEditor({ label, unit, max, values, onChange }) {
  function set(i, v) {
    onChange(values.map((x, j) => (j === i ? v : x)))
  }
  return (
    <div className="field">
      <span>
        {label} ({values.length}/{MAX_BUTTONS})
      </span>
      <ul className="preset-list">
        {values.map((v, i) => (
          <li key={i}>
            <input
              type="number"
              min="0"
              max={max}
              step="any"
              inputMode="decimal"
              value={v}
              onChange={(e) => set(i, e.target.value)}
              aria-label={`${label} ปุ่มที่ ${i + 1}`}
            />
            <span className="muted small">{unit}</span>
            <button type="button" className="btn-delete" onClick={() => onChange(values.filter((_, j) => j !== i))}>
              ลบ
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn-adjust"
        disabled={values.length >= MAX_BUTTONS}
        onClick={() => onChange([...values, ''])}
      >
        + เพิ่มปุ่ม
      </button>
    </div>
  )
}

export default function AdminTradePresets() {
  const { presets, error: loadError, reload } = useTradePresets()
  const [thb, setThb] = useState([])
  const [pct, setPct] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (!presets) return
    setThb(presets.thb.map(String))
    setPct(presets.pct.map(String))
  }, [presets])

  async function save() {
    const t = thb.map(Number)
    const p = pct.map(Number)
    if (t.some((n) => !(n > 0 && n <= 100000000))) {
      setMsg({ type: 'error', text: 'จำนวนเงินต้องมากกว่า 0 และไม่เกิน 100,000,000 บาท' })
      return
    }
    if (p.some((n) => !(n > 0 && n <= 100))) {
      setMsg({ type: 'error', text: 'เปอร์เซ็นต์ต้องมากกว่า 0 และไม่เกิน 100' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.rpc('admin_save_trade_presets', { p_thb: t, p_pct: p })
    if (error) {
      setBusy(false)
      setMsg({ type: 'error', text: error.message })
      return
    }
    await reload()
    setBusy(false)
    setMsg({ type: 'ok', text: 'บันทึกแล้ว ผู้ใช้จะเห็นปุ่มใหม่เมื่อเปิดหน้าซื้อขาย' })
  }

  if (!presets) return <p className="muted">กำลังโหลด...</p>

  return (
    <section className="card page-editor">
      <h2>ปุ่มจำนวนด่วน (หน้าซื้อขาย)</h2>
      <p className="muted small">
        ปุ่มแค่เติมจำนวนลงในช่อง ผู้ใช้ยังกดซื้อหรือขายเอง ราคาและกำไร/ขาดทุนมาจากราคาตลาด
      </p>
      {loadError && <p className="msg error">{loadError}</p>}

      <ListEditor label="จำนวนเงิน" unit="บาท" max={100000000} values={thb} onChange={setThb} />
      <ListEditor label="เปอร์เซ็นต์ของเงินสด" unit="%" max={100} values={pct} onChange={setPct} />

      {msg && <p className={`msg ${msg.type === 'ok' ? 'ok' : 'error'}`}>{msg.text}</p>}

      <div className="dialog-actions">
        <button type="button" className="btn-buy" onClick={save} disabled={busy}>
          {busy ? 'กำลังบันทึก...' : 'บันทึก'}
        </button>
      </div>
    </section>
  )
}
