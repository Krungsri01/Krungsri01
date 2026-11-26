// ຕົວເລືອກທະນາຄານແບບກຳນົດເອງ (ແທນ <select> ທີ່ browser ວາດເອງ ແລະ ບໍ່ເຂົ້າກັບທີມ)
// ກົດເປີດ/ປິດ · ລູກສອນ ຂຶ້ນ/ລົງ ເລື່ອນ · Enter ເລືອກ · Esc ຫຼື ກົດຂ້າງນອກ ປິດ
import { useEffect, useId, useRef, useState } from 'react'

export default function BankPicker({ banks, value, onChange, label }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef(null)
  const listId = useId()
  const current = banks.find((b) => b.id === value) ?? banks[0]

  // ກົດຂ້າງນອກ → ປິດ
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function toggle() {
    setActive(Math.max(0, banks.findIndex((b) => b.id === value)))
    setOpen((o) => !o)
  }

  function pick(id) {
    onChange(id)
    setOpen(false)
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return toggle()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + banks.length) % banks.length)
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault()
      pick(banks[active].id)
    }
  }

  return (
    <div className={`card pick-row bank-picker ${open ? 'open' : ''}`} ref={rootRef}>
      <span className="muted">{label}</span>
      <button
        type="button"
        className="bank-picker-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={toggle}
        onKeyDown={onKeyDown}
      >
        <span className="bank-dot" style={{ background: current.color }} aria-hidden="true" />
        <span className="bank-picker-name">{current.name}</span>
        <svg className="bank-picker-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>

      {open && (
        <ul className="bank-menu" role="listbox" id={listId} aria-label={label}>
          {banks.map((b, i) => (
            <li
              key={b.id}
              role="option"
              aria-selected={b.id === value}
              className={`${b.id === value ? 'selected' : ''} ${i === active ? 'active' : ''}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(b.id)}
            >
              <span className="bank-dot" style={{ background: b.color }} aria-hidden="true" />
              <span className="bank-menu-text">
                <strong>{b.name}</strong>
                <span className="muted small">{b.number}</span>
              </span>
              <span className="bank-menu-check" aria-hidden="true">
                {b.id === value ? '✓' : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
