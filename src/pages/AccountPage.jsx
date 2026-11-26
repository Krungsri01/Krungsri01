// ໜ້າບັນຊີຂອງຜູ້ໃຊ້: ຊື່, ອີເມລ, ຂໍ້ມູນທະນາຄານ, ຍອດເງິນ ແລະ ອອກຈາກລະບົບ
import { useAuth } from '../context/AuthContext.jsx'
import { useAccount } from '../hooks/useAccount.js'
import { formatDateTime, formatThb } from '../lib/format.js'
import { UserIcon } from '../components/Icons.jsx'
import { displayLogin } from '../lib/username.js'

const STATUS_LABEL = { approved: 'อนุมัติแล้ว', pending: 'รออนุมัติ', rejected: 'ถูกปฏิเสธ' }

export default function AccountPage() {
  const { user, profile, signOut } = useAuth()
  const { account } = useAccount()

  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || profile?.displayName || '—'

  const personal = [
    ['ชื่อ', profile?.firstName ?? '—'],
    ['นามสกุล', profile?.lastName ?? '—'],
    ['ชื่อผู้ใช้', displayLogin(user.email)],
    ['สถานะบัญชี', <span key="s" className={`tag ${profile?.status ?? ''}`}>{STATUS_LABEL[profile?.status] ?? '—'}</span>],
    ['สมัครเมื่อ', formatDateTime(user.created_at)],
  ]
  const bank = [
    ['ชื่อธนาคาร', profile?.bankName ?? '—'],
    ['เลขบัญชีธนาคาร', profile?.bankAccount ?? '—'],
  ]

  return (
    <div className="account-page">
      <section className="card account-head">
        <span className="account-avatar">
          <UserIcon size={34} />
        </span>
        <div>
          <h1>{fullName}</h1>
          <p className="muted small">{displayLogin(user.email)}</p>
        </div>
      </section>

      <section className="card topup-hero">
        <span className="topup-hero-label">ยอดเงินในบัญชี</span>
        <strong className="topup-hero-amount">{account ? formatThb(account.cash) : '—'}</strong>
      </section>

      <InfoCard title="ข้อมูลส่วนตัว" rows={personal} />
      <InfoCard title="ข้อมูลธนาคาร" rows={bank} />

      <button type="button" className="btn-ghost account-signout" onClick={signOut}>
        ออกจากระบบ
      </button>
    </div>
  )
}

function InfoCard({ title, rows }) {
  return (
    <section className="card">
      <h2 className="topup-title">{title}</h2>
      <dl className="stats">
        {rows.map(([label, value]) => (
          <div key={label} className="stat-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
