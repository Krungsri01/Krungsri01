// ໜ້າຫຼັກຫຼັງເຂົ້າສູ່ລະບົບ: ບັດມູນຄ່າບັນຊີ + ປຸ່ມລັດ + ລາຄາຕະຫຼາດ 
import { Link } from 'react-router-dom'
import TradingViewWidget from '../components/TradingViewWidget.jsx'
import BannerSlider from '../components/BannerSlider.jsx'
import banner1 from '../assets/banners/banner-1.jpg'
import banner2 from '../assets/banners/banner-2.jpg'
import banner3 from '../assets/banners/banner-3.jpg'
import banner4 from '../assets/banners/banner-4.jpg'
import {
  ChatIcon,
  ChartIcon,
  DepositIcon,
  HistoryIcon,
  PortfolioIcon,
  WithdrawIcon,
} from '../components/Icons.jsx'
import { useAccount } from '../hooks/useAccount.js'
import { useGoldPrice } from '../hooks/useGoldPrice.js'
import { useMarqueeText } from '../context/SiteSettingsContext.jsx'
import { summarizeAccount } from '../lib/portfolio.js'
import { formatOz, formatPct, formatSignedThb, formatThb, trendClass } from '../lib/format.js'

// ປຸ່ມລັດ: ແຕ່ລະອັນພາໄປໜ້າໃດ
const ACTIONS = [
  { to: '/topup', label: 'ฝากเงิน', Icon: DepositIcon, tone: 'up' },
  { to: '/withdraw', label: 'ถอนเงิน', Icon: WithdrawIcon },
  { to: '/trade', label: 'ซื้อขายทองคำ', Icon: ChartIcon },
  { to: '/portfolio', label: 'พอร์ต', Icon: PortfolioIcon },
  { to: '/history', label: 'ประวัติ', Icon: HistoryIcon },
  { to: '/contact', label: 'ติดต่อเจ้าหน้าที่', Icon: ChatIcon },
]

// ລາຄາຕະຫຼາດສົດ (TradingView "Ticker Tape": ແຖບລາຄາເລື່ອນ, ສະແດງຄົບທຸກສັນຍາລັກທຸກຂະໜາດຈໍ)
const TICKERS_CONFIG = {
  symbols: [
    { proName: 'OANDA:XAUUSD', title: 'Gold' },
    { proName: 'OANDA:XAGUSD', title: 'Silver' },
    // TVC:DXY ສະແດງໃນ widget ທີ່ຝັງບໍ່ໄດ້ (ຂຶ້ນ "!") → ໃຊ້ແຫຼ່ງ CAPITALCOM ແທນ
    { proName: 'CAPITALCOM:DXY', title: 'US Dollar Index' },
    { proName: 'FX_IDC:USDTHB', title: 'USD/THB' },
  ],
  colorTheme: 'dark',
  isTransparent: true,
  showSymbolLogo: true,
  displayMode: 'adaptive',
  locale: 'th_TH',
}

// ແບນເນີກອງທຶນລຸ່ມສຸດຂອງໜ້າຫຼັກ (ເລື່ອນເອງ + ປັດໄດ້)
const BANNERS = [
  { src: banner1, alt: 'KF-QUALITY ลงทุนหุ้นชั้นนำทั่วโลก คัดทั้งคุณภาพและการเติบโต' },
  { src: banner2, alt: 'RMF ใหม่! คัดตัวท็อปครบทุกเทรนด์ หุ้นโลก หุ้น US หุ้นเทค กองทุนผสม' },
  { src: banner3, alt: 'AI โตทั้งระบบ ลงทุนให้ครบมากกว่าหุ้นชิป กับ KF-AINEXT และ KF-AINEXT-FX' },
  { src: banner4, alt: 'KFGDC และ KF-GDCRMF ผสมสินทรัพย์ สร้างสมดุลรับโอกาสดีทั่วโลก' },
]

export default function HomePage() {
  const { price } = useGoldPrice()
  const { account } = useAccount()
  // ຂໍ້ຄວາມໃນແຖບເລື່ອນ: admin ແກ້ໄດ້ໃນ /admin → ชื่อ/โลโก้
  const marqueeText = useMarqueeText()

  const summary = account ? summarizeAccount({ ...account, price }) : null

  return (
    <div className="home">
      {/* ແຖບຂໍ້ຄວາມເລື່ອນ */}
      {/* 2 ຊຸດ × 4 ເທື່ອ: ແຕ່ລະຊຸດກວ້າງກວ່າຈໍ ເລື່ອນ 50% ແລ້ວວົນຄືນ → ບໍ່ມີຊ່ອງວ່າງ */}
      <div className="marquee" aria-label={marqueeText}>
        <div className="marquee-track">
          {[0, 1].map((half) => (
            <div className="marquee-group" key={half} aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span className="marquee-item" key={i}>
                  {marqueeText}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ບັດມູນຄ່າບັນຊີ */}
      <section className="balance-card">
        <div className="balance-label">มูลค่าทั้งหมด THB </div>
        <div className="balance-value">{summary ? formatThb(summary.totalValue) : '—'}</div>
        {summary && (
          <div className="balance-meta">
            <span className={`balance-pl ${trendClass(summary.profit)}`}>
              {formatSignedThb(summary.profit)} ({formatPct(summary.profitPct)})
            </span>
            <span>เงินสด {formatThb(account.cash)}</span>
            <span>ทองคำ {formatOz(account.goldOz)}</span>
          </div>
        )}
      </section>

      {/* ປຸ່ມລັດ */}
      <section className="card action-grid">
        {ACTIONS.map(({ to, label, Icon, tone }) => (
          <Link key={label} to={to} className="action">
            <span className={`action-icon ${tone ?? ''}`}>
              <Icon />
            </span>
            <span className="action-label">{label}</span>
          </Link>
        ))}
      </section>

      {/* ລາຄາຕະຫຼາດສົດ */}
      <section className="card">
        <h2>ตลาด</h2>
        <TradingViewWidget widget="ticker-tape" config={TICKERS_CONFIG} className="tv-tickers" />
      </section>

      {/* ແບນເນີກອງທຶນ (ລຸ່ມສຸດ) */}
      <BannerSlider slides={BANNERS} />

    </div>
  )
}
