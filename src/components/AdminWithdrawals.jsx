// ຫຼັງບ້ານ: ຄຳຂໍຖອນເງິນ → ອະນຸມັດ / ປະຕິເສດ
// ເງິນຖືກຫັກແລ້ວຕອນຜູ້ໃຊ້ຂໍ. ປະຕິເສດ = ຄືນເງິນເຂົ້າບັນຊີ (ເຮັດໃນ SQL)
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { formatDateTime, formatThb, fullName } from '../lib/format.js'

const STATUS_LABEL = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ปฏิเสธ' }
const REFRESH_MS = 30_000

export default function AdminWithdrawals({ onCountChange, onChat, activeUserId = null, refreshKey = 0 }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [showDone, setShowDone] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_withdrawals')
    setError(error?.message ?? null)
    setRows(data ?? [])
  }, [])

  // ໂຫຼດຄືນທຸກ 30 ວິນາທີ ເພື່ອໃຫ້ຕົວເລກໃນແຖບອັບເດດ
  useEffect(() => {
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  // ມີຄຳຂໍໃໝ່ເຂົ້າມາ (ປ້າຍເຕືອນ real-time) → ໂຫຼດທັນທີ ບໍ່ຕ້ອງລໍ 30 ວິ
  useEffect(() => {
    if (refreshKey) load()
  }, [refreshKey, load])

  const pending = rows?.filter((r) => r.status === 'pending') ?? []
  useEffect(() => {
    onCountChange?.(pending.length)
  }, [pending.length, onCountChange])

  async function decide(row, status) {
    let note = null
    if (status === 'rejected') {
      note = window.prompt(`เหตุผลที่ปฏิเสธการถอน ${formatThb(row.amount_thb)} (ไม่บังคับ)`)
      if (note === null) return // ກົດຍົກເລີກ
    }
    setBusyId(row.id)
    const { error } = await supabase.rpc('admin_decide_withdrawal', { p_id: row.id, p_status: status, p_note: note })
    setBusyId(null)
    if (error) setError(error.message)
    load()
  }

  const visible = showDone ? rows ?? [] : pending

  return (
    <section className="card">
      <div className="card-head">
        <h2>คำขอถอนเงิน</h2>
        <label className="small muted withdraw-toggle">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> แสดงที่ดำเนินการแล้ว
        </label>
      </div>
      {error && <p className="msg error">{error}</p>}
      {!rows && <p className="muted">กำลังโหลด...</p>}
      {rows && visible.length === 0 && <p className="muted">{showDone ? 'ยังไม่มีคำขอถอน' : 'ไม่มีคำขอที่รออนุมัติ'}</p>}
      {visible.length > 0 && (
        <div className="table-scroll">
          <table className="history admin-table card-table">
            <thead>
              <tr>
                <th>ผู้ใช้</th>
                <th className="col-extra">ขอเมื่อ</th>
                <th className="num">จำนวน</th>
                <th>สถานะ</th>
                <th aria-label="จัดการ" />
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr
                  key={r.id}
                  className={`chat-row ${r.user_id === activeUserId ? 'selected' : ''}`}
                  title="กดเพื่อแชทกับลูกค้า"
                  // ກົດບ່ອນໃດກໍໄດ້ໃນແຖວ → ເປີດແຊັດກັບລູກຄ້າໃນໜ້ານີ້ (ຍົກເວັ້ນປຸ່ມ/ລິ້ງ)
                  onClick={(e) => {
                    if (!e.target.closest('button, a')) onChat?.({ user_id: r.user_id, name: fullName(r) })
                  }}
                >
                  <td className="user-cell">
                    {/* ກົດຊື່ → ເປີດແຊັດກັບລູກຄ້າຄົນນີ້ທັນທີ */}
                    <button
                      type="button"
                      className="link-gold chat-link"
                      title="แชทกับลูกค้า"
                      onClick={() => onChat?.({ user_id: r.user_id, name: fullName(r) })}
                    >
                      <span aria-hidden="true">💬</span> {fullName(r)}
                    </button>
                    <Link to={`/admin/${r.user_id}`} className="muted small">
                      ดูบัญชี
                    </Link>
                  </td>
                  <td className="col-extra" data-label="ขอเมื่อ">{formatDateTime(r.created_at)}</td>
                  <td className="num cell-amount" data-label="จำนวน">
                    {formatThb(r.amount_thb)}
                    {Number(r.fee_thb) > 0 && (
                      <div className="muted small">
                        ค่าธรรมเนียม {formatThb(r.fee_thb)} · ได้รับ {formatThb(r.amount_thb - r.fee_thb)}
                      </div>
                    )}
                  </td>
                  <td data-label="สถานะ">
                    <span className={`tag ${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                    {r.admin_note && <div className="muted small">{r.admin_note}</div>}
                  </td>
                  <td className="cell-actions">
                    {r.status === 'pending' && (
                      <div className="status-actions">
                        <button className="btn-approve" disabled={busyId === r.id} onClick={() => decide(r, 'approved')}>
                          อนุมัติ
                        </button>
                        <button className="btn-reject" disabled={busyId === r.id} onClick={() => decide(r, 'rejected')}>
                          ปฏิเสธ
                        </button>
                      </div>
                    )}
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
