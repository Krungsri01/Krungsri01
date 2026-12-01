// ກ່ອງແກ້ໄຂຂໍ້ມູນຜູ້ສະໝັກ (admin ເທົ່ານັ້ນ): ຊື່, ນາມສະກຸນ, ຊື່ທີ່ສະແດງ, ທະນາຄານ, ເລກບັນຊີ
// ການກວດສິດ ແລະ ກວດຂໍ້ມູນ ເຮັດຢູ່ໃນ SQL (admin_update_profile, migration 037)
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fullName } from '../lib/format.js'

const FIELDS = [
  ['first_name', 'ชื่อ', 50],
  ['last_name', 'นามสกุล', 50],
  ['display_name', 'ชื่อที่แสดง', 50],
  ['bank_name', 'ชื่อธนาคาร', 100],
  ['bank_account', 'เลขบัญชีธนาคาร', 20],
]

const fromUser = (user) => Object.fromEntries(FIELDS.map(([key]) => [key, user?.[key] ?? '']))

export default function EditProfileDialog({ open, user, onDone, onCancel }) {
  const ref = useRef(null)
  const firstRef = useRef(null)
  const [values, setValues] = useState(() => fromUser(user))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setValues(fromUser(user))
      setError(null)
      dialog.showModal()
      firstRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open, user])

  const account = values.bank_account.replace(/\D/g, '')
  const badAccount = account !== '' && (account.length < 6 || account.length > 20)

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy || badAccount) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('admin_update_profile', {
      p_user: user.id,
      p_first_name: values.first_name,
      p_last_name: values.last_name,
      p_display_name: values.display_name,
      p_bank_name: values.bank_name,
      p_bank_account: account,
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
        <h2>แก้ไขข้อมูลผู้สมัคร</h2>
        <p className="muted small">{fullName(user)}</p>

        {FIELDS.map(([key, label, max], i) => (
          <label key={key} className="field">
            <span>{label}</span>
            <input
              ref={i === 0 ? firstRef : undefined}
              value={values[key]}
              maxLength={max}
              inputMode={key === 'bank_account' ? 'numeric' : undefined}
              autoComplete="off"
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
            />
          </label>
        ))}

        <p className={`small ${badAccount ? 'msg error' : 'muted'}`}>
          {badAccount ? 'เลขบัญชีต้องเป็นตัวเลข 6–20 หลัก' : 'ช่องที่เว้นว่างจะถูกล้าง การแก้ไขจะถูกบันทึกไว้'}
        </p>

        {error && <p className="msg error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </button>
          <button type="submit" className="btn-buy" disabled={busy || badAccount}>
            {busy ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
