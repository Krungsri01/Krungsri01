// ຊັ້ນຊ້ອນເທິງກາຟ TradingView: ປ້າຍແຈ້ງເມື່ອຊື້/ຂາຍ ແລະ ລາຍການກຳນົດເວລາທີ່ກຳລັງຖື
// (widget ຂອງ TradingView ແຕ້ມລົງໃນກາຟບໍ່ໄດ້ → ສະແດງເປັນປ້າຍລອຍຢູ່ມຸມຂວາເທິງແທນ)
// pointer-events: none → ບໍ່ບັງການຊູມ/ລາກກາຟ
import { useCallback, useEffect, useRef, useState } from 'react'
import { formatOz, formatSignedThb, formatThb, trendClass } from '../lib/format.js'
import { openPl, sideLabel } from '../hooks/useTimedTrades.js'

const TOAST_MS = 6000
const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function ChartTradeOverlay({ event, timed, price }) {
  const [toasts, setToasts] = useState([])

  // ເພີ່ມປ້າຍແລ້ວລຶບເອງຫຼັງ TOAST_MS
  const pushToast = useCallback((t) => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev.slice(-2), { ...t, id }])
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), TOAST_MS)
  }, [])

  // ຊື້/ຂາຍໃໝ່ຈາກແຜງເທຣດ
  useEffect(() => {
    if (event) pushToast(event)
  }, [event, pushToast])

  // ລາຍການກຳນົດເວລາທີ່ຫາກໍ່ຄົບເວລາ → ປ້າຍຜົນ
  const seenOpen = useRef(null)
  useEffect(() => {
    const rows = timed.rows
    if (!rows) return
    const openIds = new Set(rows.filter((r) => r.status === 'open').map((r) => r.id))
    if (seenOpen.current) {
      for (const r of rows) {
        if (r.status === 'settled' && seenOpen.current.has(r.id)) {
          const pl = r.payout_thb - r.cost_thb
          pushToast({
            side: 'settle',
            title: `ปิดอัตโนมัติ · ${sideLabel(r.side)} ${r.duration_s}S`,
            detail: `${formatThb(r.entry_price_thb)} → ${formatThb(r.exit_price_thb)}`,
            pl,
          })
        }
      }
    }
    seenOpen.current = openIds
  }, [timed.rows, pushToast])

  const openRows = timed.rows?.filter((r) => r.status === 'open') ?? []

  return (
    <div className="chart-overlay" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`chart-toast ${t.side}`}>
          <span className="chart-toast-mark" aria-hidden="true" />
          <div>
            <strong>{t.title}</strong>
            <div className="small">{t.detail}</div>
            {t.pl != null && <div className={`small ${trendClass(t.pl)}`}>{formatSignedThb(t.pl)}</div>}
          </div>
        </div>
      ))}

      {openRows.map((r) => {
        const left = r.expiresAt - timed.now
        const pl = openPl(r, price)
        const progress = Math.min(100, 100 - (left / (r.duration_s * 1000)) * 100)
        return (
          <div key={r.id} className={`chart-position ${r.side === 'sell' ? 'is-sell' : 'is-buy'}`}>
            <div className="chart-position-row">
              <strong>
                {sideLabel(r.side)} {r.duration_s}S
              </strong>
              <span className="num">{left > 0 ? fmtClock(left) : 'กำลังปิด...'}</span>
            </div>
            <div className="chart-position-row small">
              <span className="muted">
                {formatOz(r.quantity_oz)} @ {formatThb(r.entry_price_thb)}
              </span>
              <span className={trendClass(pl)}>{formatSignedThb(pl)}</span>
            </div>
            <div className="timed-progress">
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
