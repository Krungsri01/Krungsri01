// ຫຼັງບ້ານ: ລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ ທີ່ຍັງເປີດຢູ່ ແລະ ຍັງບໍ່ໄດ້ອະນຸມັດ (migration 039)
//   ລາຍການທີ່ບໍ່ໄດ້ອະນຸມັດກ່ອນຄົບເວລາ ຈະເສຍ −% ສະເໝີ → ຕ້ອງເຫັນໄວ ແລະ ກົດງ່າຍ
//   ອ່ານໄດ້ທຸກຄົນດ້ວຍ policy "admin read timed trades" (migration 038)
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { sideLabel } from '../hooks/useTimedTrades.js'
import { formatThb, fullName } from '../lib/format.js'

const REFRESH_MS = 5_000 // ໄມ້ສັ້ນສຸດ 5 ນາທີ → ໂຫຼດຖີ່

// ໂຫຼດລາຍການທີ່ລໍອະນຸມັດ + ຟັງຊັນອະນຸມັດ (ໃຊ້ທັງແຖບ ແລະ ປຸ່ມຂ້າງຊື່ລູກຄ້າ)
export function usePendingTimedTrades(enabled) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('timed_trades')
      .select('id, user_id, side, duration_s, cost_thb, entry_price_thb, opened_at, expires_at')
      .eq('status', 'open')
      .eq('is_approved', false)
      .order('expires_at', { ascending: true })
    if (error) {
      setError(error.message)
      return
    }
    setError(null)
    setRows(data)
  }, [])

  useEffect(() => {
    if (!enabled) return
    load()
    const timer = setInterval(load, REFRESH_MS)
    const clock = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(timer)
      clearInterval(clock)
    }
  }, [enabled, load])

  const approve = useCallback(
    async (id) => {
      setBusyId(id)
      const { error } = await supabase.rpc('admin_approve_timed_trade', { p_trade_id: id })
      setBusyId(null)
      if (error) {
        setError(error.message)
        load()
        return
      }
      setRows((prev) => (prev ?? []).filter((r) => r.id !== id))
    },
    [load],
  )

  // ຄົບເວລາແລ້ວ = ລໍເຊີບເວີປິດ, ອະນຸມັດບໍ່ທັນແລ້ວ → ບໍ່ສະແດງ
  const pending = (rows ?? []).filter((r) => new Date(r.expires_at).getTime() > now)
  return { rows: rows && pending, error, busyId, now, approve, reload: load }
}

function timeLeft(expiresAt, now) {
  const s = Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function AdminTimedApprovals({ pending, usersById }) {
  const { rows, error, busyId, now, approve } = pending
  return (
    <section className="card">
      <div className="card-head">
        <h2>อนุมัติรายการซื้อขึ้น/ซื้อลง</h2>
        <span className="muted small">ไม่อนุมัติก่อนหมดเวลา = เสียตาม %</span>
      </div>
      {error && <p className="msg error">{error}</p>}
      {!rows && <p className="muted">กำลังโหลด...</p>}
      {rows && rows.length === 0 && <p className="muted">ไม่มีรายการที่รออนุมัติ</p>}
      {rows?.length > 0 && (
        <div className="table-scroll">
          <table className="history admin-table card-table">
            <thead>
              <tr>
                <th>ลูกค้า</th>
                <th>ประเภท</th>
                <th className="num">จำนวนเงิน</th>
                <th className="num">เหลือเวลา</th>
                <th aria-label="จัดการ" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="user-cell">
                    <Link to={`/admin/${r.user_id}`} className="link-gold">
                      {fullName(usersById.get(r.user_id))}
                    </Link>
                  </td>
                  <td data-label="ประเภท">
                    <span>
                      <span className={r.side === 'sell' ? 'down' : 'up'}>{sideLabel(r.side)}</span> {r.duration_s}S
                    </span>
                  </td>
                  <td className="num" data-label="จำนวนเงิน">{formatThb(Number(r.cost_thb))}</td>
                  <td className="num" data-label="เหลือเวลา">{timeLeft(r.expires_at, now)}</td>
                  <td className="cell-actions">
                    <button className="btn-approve" disabled={busyId === r.id} onClick={() => approve(r.id)}>
                      {busyId === r.id ? 'กำลังอนุมัติ...' : 'อนุมัติ'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
