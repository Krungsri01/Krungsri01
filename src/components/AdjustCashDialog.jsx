// ກ່ອງປັບເງິນສົດຂອງຜູ້ໃຊ້ (admin): ເລືອກ ເພີ່ມ / ຫັກ, ໃສ່ຈຳນວນ ແລະ ໝາຍເຫດ
// ການກວດສິດ ແລະ ກວດເງິນບໍ່ໃຫ້ຕິດລົບ ເຮັດຢູ່ໃນ SQL (admin_adjust_cash)
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatThb, fullName } from '../lib/format.js'

export default function AdjustCashDialog({ open, user, onDone, onCancel }) {
  const ref = useRef(null)
  const amountRef = useRef(null)
  const [mode, setMode] = useState('add') // 'add' | 'deduct'
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setMode('add')
      setAmount('')
      setNote('')
      setError(null)
      dialog.showModal()
      // autoFocus ຂອງ React ເຮັດວຽກຕອນ mount (ກ່ອງຍັງປິດ) → focus ເອງຫຼັງເປີດ
      amountRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const value = Math.round(Number(amount) * 100) / 100
  const valid = Number.isFinite(value) && value > 0
  const delta = mode === 'add' ? value : -value
  const after = (user?.cash ?? 0) + (valid ? delta : 0)
  const tooMuch = mode === 'deduct' && valid && after < 0

  async function handleSubmit(e) {
    e.preventDefault()
    if (!valid || tooMuch || busy) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('admin_adjust_cash', {
      p_user: user.id,
      p_amount: delta,
      p_note: note,
    })
    setBusy(false)
    if (error) {
      setError(error.message)
      return
    }
    onDone()
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <form onSubmit={handleSubmit}>
        <h2>ปรับเงินสด</h2>
        <p className="muted small">
          {fullName(user)} · เงินสดปัจจุบัน {formatThb(user?.cash)}
        </p>

        <div className="range-tabs adjust-mode" role="radiogroup" aria-label="ประเภทการปรับ">
          <button type="button" role="radio" aria-checked={mode === 'add'} className={mode === 'add' ? 'active' : ''} onClick={() => setMode('add')}>
            เพิ่มเงิน
          </button>
          <button type="button" role="radio" aria-checked={mode === 'deduct'} className={mode === 'deduct' ? 'active' : ''} onClick={() => setMode('deduct')}>
            หักเงิน
          </button>
        </div>

        <label className="field">
          <span>จำนวนเงิน (บาท)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            ref={amountRef}
            required
          />
        </label>

        <label className="field">
          <span>หมายเหตุ (ไม่บังคับ)</span>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </label>

        <p className={`small ${tooMuch ? 'msg error' : 'muted'}`}>
          {tooMuch ? `หักได้ไม่เกิน ${formatThb(user?.cash)}` : `เงินสดหลังปรับ: ${formatThb(after)}`}
        </p>
        <p className="muted small">เงินเริ่มต้นจะปรับตามด้วย เพื่อไม่ให้นับเป็นกำไร/ขาดทุน การปรับจะถูกบันทึกไว้</p>

        {error && <p className="msg error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </button>
          <button type="submit" className={mode === 'add' ? 'btn-buy' : 'btn-sell'} disabled={!valid || tooMuch || busy}>
            {busy ? 'กำลังบันทึก...' : mode === 'add' ? 'เพิ่มเงิน' : 'หักเงิน'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
