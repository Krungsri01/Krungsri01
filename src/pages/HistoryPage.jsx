// ໜ້າປະຫວັດການຊື້ຂາຍ (ໃໝ່ສຸດຢູ່ເທິງ)
//   1. ຊື້ຂຶ້ນ/ຊື້ລົງ (ຕາຕະລາງ timed_trades) — ລາຍການເຫຼົ່ານີ້ບໍ່ລົງຕາຕະລາງ trades (migration 028)
//   2. ຊື້/ຂາຍທອງແບບເກົ່າ (ຕາຕະລາງ trades) — ສະແດງສະເພາະເມື່ອມີ
import { useTrades } from '../hooks/useTrades.js'
import { sideLabel, useTimedTrades } from '../hooks/useTimedTrades.js'
import { Link } from 'react-router-dom'
import { formatDateTime, formatOz, formatPct, formatSignedThb, formatThb, trendClass } from '../lib/format.js'

export default function HistoryPage() {
  const { trades, error } = useTrades()
  const timed = useTimedTrades({ limit: 200 })

  const err = error ?? timed.error
  if (err) return <p className="msg error">{err}</p>
  if (!trades || !timed.rows) return <p className="muted center">กำลังโหลด...</p>

  // hook ສົ່ງມາແບບເກົ່າ → ໃໝ່. ສຳເນົາແລ້ວກັບລຳດັບ (ບໍ່ແກ້ array ເດີມ)
  const newestFirst = [...trades].reverse()
  const timedRows = timed.rows // ໃໝ່ສຸດກ່ອນແລ້ວ

  return (
    <div className="page">
      <section className="card history-withdraw">
        <span>ต้องการถอนเงิน?</span>
        <Link to="/withdraw" className="link-gold">
          ไปหน้าถอนเงิน →
        </Link>
      </section>
      <section className="card">
        <h2>ประวัติการซื้อขาย</h2>
        {timedRows.length === 0 && newestFirst.length === 0 && (
          <p className="muted">ยังไม่มีการซื้อขาย · ไปที่หน้า เทรด เพื่อเริ่มต้น</p>
        )}

        {timedRows.length > 0 && (
          <div className="table-scroll">
            <table className="history trade-history">
              <thead>
                <tr>
                  <th>เวลา</th>
                  <th>ประเภท</th>
                  <th className="num">จำนวนเงิน</th>
                  <th className="num">ราคาเข้า → ออก</th>
                  <th className="num">ผล</th>
                </tr>
              </thead>
              <tbody>
                {timedRows.map((r) => {
                  const done = r.status === 'settled'
                  const pl = done ? r.payout_thb - r.cost_thb : 0
                  return (
                    <tr key={r.id}>
                      <td className="th-time">{formatDateTime(r.opened_at)}</td>
                      <td className="th-side">
                        <span className={r.side === 'sell' ? 'down' : 'up'}>{sideLabel(r.side)}</span> {r.duration_s}S
                      </td>
                      <td className="num th-qty">{formatThb(r.cost_thb)}</td>
                      <td className="num th-price">
                        {formatThb(r.entry_price_thb)}
                        {done && ` → ${formatThb(r.exit_price_thb)}`}
                      </td>
                      <td className={`num th-total ${done ? trendClass(pl) : 'muted'}`}>
                        {done ? `${formatSignedThb(pl)} (${formatPct((pl / r.cost_thb) * 100)})` : 'กำลังถือ'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {newestFirst.length > 0 && (
          <div className="table-scroll">
            <table className="history trade-history">
              <thead>
                <tr>
                  <th>เวลา</th>
                  <th>ประเภท</th>
                  <th className="num">จำนวน</th>
                  <th className="num">ราคา</th>
                  <th className="num">รวม</th>
                </tr>
              </thead>
              <tbody>
                {newestFirst.map((t) => (
                  <tr key={t.id}>
                    <td className="th-time">{formatDateTime(t.created_at)}</td>
                    <td className="th-side">
                      <span className={`tag ${t.side}`}>{t.side === 'buy' ? 'ซื้อ' : 'ขาย'}</span>
                    </td>
                    <td className="num th-qty">{formatOz(t.quantity_oz)}</td>
                    <td className="num th-price">{formatThb(t.price_thb)}</td>
                    <td className="num th-total">{formatThb(t.total_thb)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
