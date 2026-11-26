// ໜ້າຝາກເງິນ: ບໍ່ມີຟອມແລ້ວ → ກົດປຸ່ມຕິດຕໍ່ເຈົ້າໜ້າທີ່ເພື່ອຝາກເງິນ (ແຊັດ ຫຼື LINE)
import { Link } from 'react-router-dom'
import { useAccount } from '../hooks/useAccount.js'
import { useTopupRequests } from '../hooks/useTopupRequests.js'
import { formatDateTime, formatThb } from '../lib/format.js'
import { useLineUrl } from '../context/SiteSettingsContext.jsx'
import { ChatIcon } from '../components/Icons.jsx'

const STATUS_LABEL = { pending: 'รออนุมัติ', approved: 'สำเร็จ', rejected: 'ปฏิเสธ' }

export default function TopUpPage() {
  const { account } = useAccount()
  const { requests, error: listError } = useTopupRequests()
  const lineUrl = useLineUrl()

  return (
    <div className="topup">
      <header className="page-heading">
        <h1>ฝากเงิน</h1>
      </header>

      {/* ຍອດເງິນ */}
      <section className="card topup-hero">
        <span className="topup-hero-label">ยอดเงินในบัญชี</span>
        <strong className="topup-hero-amount">{account ? formatThb(account.cash) : '—'}</strong>
      </section>

      {/* ຕິດຕໍ່ເຈົ້າໜ້າທີ່ເພື່ອຝາກເງິນ */}
      <section className="card topup-contact">
        <h2 className="topup-title">ติดต่อเจ้าหน้าที่เพื่อฝากเงิน</h2>
        <p className="muted">กดปุ่มด้านล่างเพื่อแชทกับเจ้าหน้าที่ เจ้าหน้าที่จะแจ้งช่องทางการโอนและเติมเงินเข้าบัญชีให้คุณ</p>
        <Link to="/contact" className="btn-primary topup-btn topup-contact-btn">
          <ChatIcon size={20} />
          ติดต่อพนักงานเพื่อฝากเงิน
        </Link>
        {lineUrl && (
          <a className="line-btn" href={lineUrl} target="_blank" rel="noopener noreferrer">
            ติดต่อทาง LINE
          </a>
        )}
      </section>

      {/* ປະຫວັດຄຳຂໍເກົ່າ (ຖ້າມີ) */}
      {requests?.length > 0 && (
        <section className="card">
          <h2 className="topup-title">ประวัติการฝากเงิน</h2>
          <ul className="topup-history">
            {requests.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{formatThb(r.amount_thb)}</strong>
                  <span className="muted small">
                    {formatDateTime(r.created_at)}
                    {r.admin_note && ` · ${r.admin_note}`}
                  </span>
                </div>
                <span className={`tag ${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {listError && <p className="msg error">{listError}</p>}
    </div>
  )
}
