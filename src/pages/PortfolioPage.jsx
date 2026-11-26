// ໜ້າພອດ: ສະຫຼຸບການລົງທຶນ
import { useAccount } from '../hooks/useAccount.js'
import { useTrades } from '../hooks/useTrades.js'
import { useGoldPrice } from '../hooks/useGoldPrice.js'
import { computeCostBasis, summarizeAccount, unrealizedProfit } from '../lib/portfolio.js'
import { formatOz, formatPct, formatSignedThb, formatThb, trendClass } from '../lib/format.js'

export default function PortfolioPage() {
  const { price } = useGoldPrice()
  const { account } = useAccount()
  const { trades } = useTrades()

  if (!account || !trades) return <p className="muted center">กำลังโหลด...</p>

  const summary = summarizeAccount({ ...account, price })
  const basis = computeCostBasis(trades)
  const unrealized = unrealizedProfit(basis, price)

  const rows = [
    ['เงินเริ่มต้น', formatThb(account.startingCash)],
    ['เงินสด', formatThb(account.cash)],
    ['ทองที่ถืออยู่', formatOz(account.goldOz)],
    ['ต้นทุนเฉลี่ย', basis.oz > 0 ? `${formatThb(basis.averageCost)} / oz` : '—'],
    ['ราคาปัจจุบัน', price ? `${formatThb(price)} / oz` : '—'],
    ['มูลค่าทอง', formatThb(summary.goldValue)],
  ]

  return (
    <div className="page">
      <section className="card">
        <h2>มูลค่ารวม</h2>
        <div className="price">{formatThb(summary.totalValue)}</div>
        <div className={trendClass(summary.profit)}>
          {formatSignedThb(summary.profit)} ({formatPct(summary.profitPct)}) ตั้งแต่เริ่มต้น
        </div>
      </section>

      <section className="card">
        <h2>รายละเอียด</h2>
        <dl className="stats">
          {rows.map(([label, value]) => (
            <div key={label} className="stat-row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div className="stat-row">
            <dt>กำไรที่ยังไม่ได้ขาย</dt>
            <dd className={trendClass(unrealized)}>{formatSignedThb(unrealized)}</dd>
          </div>
          <div className="stat-row">
            <dt>กำไรที่ขายแล้ว</dt>
            <dd className={trendClass(basis.realizedProfit)}>{formatSignedThb(basis.realizedProfit)}</dd>
          </div>
          <div className="stat-row">
            <dt>จำนวนการซื้อขาย</dt>
            <dd>{trades.length}</dd>
          </div>
        </dl>
      </section>

    </div>
  )
}
