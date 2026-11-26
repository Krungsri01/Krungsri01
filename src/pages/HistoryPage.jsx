// ໜ້າປະຫວັດການຊື້ຂາຍ (ໃໝ່ສຸດຢູ່ເທິງ)
import { useTrades } from '../hooks/useTrades.js'
import { Link } from 'react-router-dom'
import { formatDateTime, formatOz, formatThb } from '../lib/format.js'

export default function HistoryPage() {
  const { trades, error } = useTrades()

  if (error) return <p className="msg error">{error}</p>
  if (!trades) return <p className="muted center">กำลังโหลด...</p>

  // hook ສົ່ງມາແບບເກົ່າ → ໃໝ່. ສຳເນົາແລ້ວກັບລຳດັບ (ບໍ່ແກ້ array ເດີມ)
  const newestFirst = [...trades].reverse()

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
        {newestFirst.length === 0 ? (
          <p className="muted">ยังไม่มีการซื้อขาย · ไปที่หน้า เทรด เพื่อเริ่มต้น</p>
        ) : (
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
