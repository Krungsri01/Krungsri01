// ແຜງສະຫຼຸບບັນຊີ: ເງິນສົດ, ທອງ, ມູນຄ່າລວມ, ກຳໄລ/ຂາດທຶນ
import { formatOz, formatPct, formatSignedThb, formatThb, trendClass } from '../lib/format.js'
import { summarizeAccount } from '../lib/portfolio.js'

export default function AccountCard({ account, price }) {
  if (!account) {
    return (
      <section className="card">
        <h2>บัญชีของฉัน</h2>
        <p className="muted">กำลังโหลด...</p>
      </section>
    )
  }

  const s = summarizeAccount({ ...account, price })

  return (
    <section className="card">
      <h2>บัญชีของฉัน</h2>
      <dl className="stats">
        <dt>เงินสด</dt>
        <dd>{formatThb(account.cash)}</dd>
        <dt>ทองคำ</dt>
        <dd>
          {formatOz(account.goldOz)}
          <span className="muted small"> ≈ {formatThb(s.goldValue)}</span>
        </dd>
        <dt>มูลค่ารวม</dt>
        <dd className="big">{formatThb(s.totalValue)}</dd>
        <dt>กำไร/ขาดทุน</dt>
        <dd className={trendClass(s.profit)}>
          {formatSignedThb(s.profit)} ({formatPct(s.profitPct)})
        </dd>
      </dl>
    </section>
  )
}
