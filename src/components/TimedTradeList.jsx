// ລາຍການຊື້/ຂາຍແບບກຳນົດເວລາ: ກຳລັງຖື (ນັບຖອຍຫຼັງ) ແລະ ຄົບເວລາແລ້ວ (ຜົນຈາກລາຄາຕະຫຼາດ)
import { useState } from 'react'
import { formatOz, formatPct, formatSignedThb, formatThb, trendClass } from '../lib/format.js'
import { openPl, sideLabel } from '../hooks/useTimedTrades.js'

const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// [แก้] เพิ่มรับ isAdmin และ onApprove
export default function TimedTradeList({ rows, now, price, isAdmin = false, onApprove }) {
  const [approvingId, setApprovingId] = useState(null)

  const openRows = rows?.filter((r) => r.status === 'open') ?? []
  const doneRows = rows?.filter((r) => r.status === 'settled').slice(0, 5) ?? []
  if (!openRows.length && !doneRows.length) return null

  // [เพิ่ม] Handler กดปุ่ม Approve สำหรับ Admin
  async function handleApprove(tradeId) {
    if (!onApprove) return
    setApprovingId(tradeId)
    try {
      await onApprove(tradeId)
    } finally {
      setApprovingId(null)
    }
  }

  return (
    <>
      {openRows.length > 0 && (
        <>
          <h3 className="timed-sub">กำลังถือ (ปิดอัตโนมัติเมื่อครบเวลา)</h3>
          <ul className="timed-list">
            {openRows.map((r) => {
              const left = r.expiresAt - now
              const pl = openPl(r, price)
              const progress = Math.min(100, 100 - (left / (r.duration_s * 1000)) * 100)
              return (
                <li key={r.id}>
                  <div className="timed-row">
                    <span>
                      <span className={r.side === 'sell' ? 'down' : 'up'}>{sideLabel(r.side)}</span> {r.duration_s}S ·{' '}
                      {formatOz(r.quantity_oz)} · {formatThb(r.cost_thb)}
                    </span>
                    <span className="num">{left > 0 ? fmtClock(left) : 'กำลังปิด...'}</span>
                  </div>
                  <div className="timed-row small">
                    <span className="muted">
                      {sideLabel(r.side)}ที่ {formatThb(r.entry_price_thb)}
                    </span>
                    <span className={trendClass(pl)}>ประมาณ {formatSignedThb(pl)}</span>
                  </div>
                  {/* [เพิ่ม] ปุ่ม Approve เฉพาะฝั่ง Admin เมื่อรายการยังไม่ถูก Approve */}
                  {isAdmin && !r.is_approved && (
                    <div className="timed-row small">
                      <button
                        type="button"
                        disabled={approvingId === r.id}
                        onClick={() => handleApprove(r.id)}
                      >
                        {approvingId === r.id ? 'กำลังอนุมัติ...' : 'Approve'}
                      </button>
                    </div>
                  )}
                  <div className="timed-progress">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {doneRows.length > 0 && (
        <>
          <h3 className="timed-sub">ครบเวลาแล้ว</h3>
          <ul className="timed-list">
            {doneRows.map((r) => {
              const pl = r.payout_thb - r.cost_thb
              return (
                <li key={r.id}>
                  <div className="timed-row">
                    <span>
                      <span className={r.side === 'sell' ? 'down' : 'up'}>{sideLabel(r.side)}</span> {r.duration_s}S ·{' '}
                      {formatThb(r.entry_price_thb)} → {formatThb(r.exit_price_thb)}
                    </span>
                    <span className={`num ${trendClass(pl)}`}>
                      {formatSignedThb(pl)} ({formatPct((pl / r.cost_thb) * 100)})
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
