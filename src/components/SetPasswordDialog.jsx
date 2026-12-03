// ກ່ອງຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້ຜູ້ສະໝັກ (admin ເທົ່ານັ້ນ)
// ການກວດສິດ ແລະ hash ລະຫັດ ເຮັດຢູ່ໃນ SQL (admin_set_user_password, migration 040)
// ລະຫັດເກົ່າເບິ່ງບໍ່ໄດ້: ເກັບເປັນ hash. ແອັດມິນແຈ້ງລະຫັດໃໝ່ໃຫ້ຜູ້ໃຊ້ເອງ
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fullName } from '../lib/format.js'

function randomPassword(len = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => chars[n % chars.length]).join('')
}

export default function SetPasswordDialog({ open, user, onDone, onCancel }) {
  const ref = useRef(null)
  const inputRef = useRef(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(null) // ລະຫັດທີ່ຫາກໍ່ຕັ້ງ: ສະແດງເທື່ອດຽວໃຫ້ແອັດມິນສຳເນົາ

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setPassword('')
      setError(null)
      setSaved(null)
      dialog.showModal()
      inputRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open, user])

  const tooShort = password.length > 0 && password.length < 6

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy || password.length < 6) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('admin_set_user_password', { p_user: user.id, p_password: password })
    setBusy(false)
    if (error) {
      setError(error.message)
      return
    }
    setSaved(password)
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      onCancel={(e) => {
        e.preventDefault()
        if (busy) return
        if (saved) onDone()
        else onCancel()
      }}
    >
      {saved ? (
        <div>
          <h2>ตั้งรหัสผ่านใหม่แล้ว</h2>
          <p className="muted small">{fullName(user)}</p>
          <p>
            รหัสผ่านใหม่: <code className="password-reveal">{saved}</code>
          </p>
          <p className="muted small">
            แจ้งรหัสนี้ให้ผู้ใช้ ระบบจะไม่แสดงอีก ผู้ใช้ถูกออกจากระบบทุกเครื่องแล้ว
          </p>
          <div className="dialog-actions">
            <button type="button" className="btn-ghost" onClick={() => navigator.clipboard?.writeText(saved)}>
              คัดลอก
            </button>
            <button type="button" className="btn-buy" onClick={onDone}>
              เสร็จ
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <h2>ตั้งรหัสผ่านใหม่</h2>
          <p className="muted small">{fullName(user)}</p>

          <label className="field">
            <span>รหัสผ่านใหม่</span>
            <input
              ref={inputRef}
              type="text"
              value={password}
              minLength={6}
              maxLength={72}
              autoComplete="new-password"
              spellCheck={false}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="button" className="btn-ghost" onClick={() => setPassword(randomPassword())} disabled={busy}>
            สุ่มรหัส
          </button>

          <p className={`small ${tooShort ? 'msg error' : 'muted'}`}>
            {tooShort ? 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร' : 'ผู้ใช้จะถูกออกจากระบบทุกเครื่อง การตั้งนี้จะถูกบันทึกไว้'}
          </p>

          {error && <p className="msg error">{error}</p>}

          <div className="dialog-actions">
            <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-buy" disabled={busy || password.length < 6}>
              {busy ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
