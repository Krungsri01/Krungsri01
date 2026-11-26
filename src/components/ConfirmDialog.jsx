// ກ່ອງຢືນຢັນໃນໜ້າເວັບ (ໃຊ້ແທນ window.confirm / window.prompt)
// ເຫດຜົນ: ບາງ browser (ເຊັ່ນ browser ໃນແອັບ) ບໍ່ຮອງຮັບ prompt() ແລະ confirm() ຄືນ false ທັນທີ
// ໃຊ້ <dialog> ຂອງ HTML: ກົດ Esc ປິດໄດ້, focus ຢູ່ໃນກ່ອງ, ໃຊ້ໄດ້ທຸກ browser
//
// requireText: ຖ້າໃສ່ (ເຊັ່ນ ອີເມລ) ຕ້ອງພິມໃຫ້ກົງກ່ອນປຸ່ມຢືນຢັນຈະກົດໄດ້
import { useEffect, useRef, useState } from 'react'

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText = 'ยืนยัน',
  requireText,
  busy = false,
  error,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null)
  const [typed, setTyped] = useState('')

  // ເປີດ/ປິດ <dialog> ຕາມ prop open
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setTyped('')
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const matches = !requireText || typed.trim().toLowerCase() === requireText.toLowerCase()

  function handleSubmit(e) {
    e.preventDefault()
    if (matches && !busy) onConfirm()
  }

  return (
    // onCancel = ກົດ Esc → ບອກ parent ໃຫ້ປິດ (ບໍ່ໃຫ້ browser ປິດເອງ)
    <dialog
      ref={ref}
      className="confirm-dialog"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <form onSubmit={handleSubmit}>
        <h2>{title}</h2>
        <p className="muted">{message}</p>

        {requireText && (
          <label className="field">
            <span>
              พิมพ์ <strong>{requireText}</strong> เพื่อยืนยัน
            </span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
          </label>
        )}

        {error && <p className="msg error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </button>
          <button type="submit" className="btn-sell" disabled={!matches || busy}>
            {busy ? 'กำลังดำเนินการ...' : confirmText}
          </button>
        </div>
      </form>
    </dialog>
  )
}
