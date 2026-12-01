// ໜ້າເທຣດ: ລາຄາ + ກາຟ TradingView + ຊື້ຂາຍ + ບັນຊີ
import { useState } from 'react'
import TradingViewChart from '../components/TradingViewChart.jsx'
import ChartTradeOverlay from '../components/ChartTradeOverlay.jsx'
import TradeSheet from '../components/TradeSheet.jsx'
import TimedTradeList from '../components/TimedTradeList.jsx'
import AccountCard from '../components/AccountCard.jsx'
import { useGoldPrice } from '../hooks/useGoldPrice.js'
import { useAccount } from '../hooks/useAccount.js'
import { useTimedTrades } from '../hooks/useTimedTrades.js'
import { formatThb } from '../lib/format.js'
import { useSiteName } from '../context/SiteSettingsContext.jsx'

export default function TradePage() {
  const { price, rate, updatedAt, direction, error: priceError } = useGoldPrice()
  const { account, reload } = useAccount()
  const siteName = useSiteName()
  // ແຊຣ໌ລາຍການກຳນົດເວລາ ລະຫວ່າງແຜງເທຣດ ແລະ ປ້າຍເທິງກາຟ
  const timed = useTimedTrades({ onSettled: reload })
  const [tradeEvent, setTradeEvent] = useState(null)
  const [sheetSide, setSheetSide] = useState(null) // 'buy' | 'sell' | null = ປິດ

  // [เพิ่ม] เช็กสิทธิ์ Admin (ปรับชื่อฟิลด์ให้ตรงกับตาราง profiles/account หากจำเป็น)
  const isAdmin = account?.role === 'admin'

  return (
    <div className="trade-layout">
      <section className="card chart-card">
        <div className="price-header">
          <div>
            <div className="muted small">
              ราคาซื้อขาย {siteName} · ทองคำ (บาท) ต่อทรอยออนซ์
              {price && !priceError && (
                <span className="live-badge">
                  <span className="live-dot" /> LIVE
                </span>
              )}
            </div>
            {/* key ປ່ຽນທຸກຄັ້ງທີ່ອັບເດດ → React ສ້າງ div ໃໝ່ → animation ກະພິບຫຼິ້ນຄືນ */}
            <div key={updatedAt?.getTime()} className={`price flash-${direction}`}>
              {price ? formatThb(price) : '—'}
            </div>
            <div className="small">
              {updatedAt && <span className="muted">อัปเดต {updatedAt.toLocaleTimeString('th-TH')}</span>}
              {rate && <span className="muted"> · 1 USD = {formatThb(rate)}</span>}
            </div>
            {priceError && <div className="msg error small">อัปเดตราคาไม่ได้ · แสดงราคาล่าสุดที่มี</div>}
          </div>
        </div>

        <div className="chart-stage">
          <TradingViewChart />
          <ChartTradeOverlay event={tradeEvent} timed={timed} price={price} />
        </div>

        {/* ປຸ່ມຊື້/ຂາຍຕິດໃຕ້ກາຟ: ກົດແລ້ວເປີດໜ້າຕ່າງ ເລືອກເວລາ → ເລືອກຈຳນວນ */}
        <div className="chart-trade-bar">
          <button type="button" className="btn-buy" disabled={!price || !account} onClick={() => setSheetSide('buy')}>
            ▲ ซื้อขึ้น
          </button>
          <button type="button" className="btn-sell" disabled={!price || !account} onClick={() => setSheetSide('sell')}>
            ▼ ซื้อลง
          </button>
        </div>
      </section>

      {/* ຊື້ຂາຍຜ່ານປຸ່ມໃຕ້ກາຟ; ທີ່ນີ້ເຫຼືອແຕ່ລາຍການຊື້ແບບກຳນົດເວລາ (ມີລາຍການຈຶ່ງສະແດງ) */}
      {timed.rows?.length > 0 && (
        <section className="card">
          <h2>รายการแบบกำหนดเวลา</h2>
          {/* [แก้] ส่ง isAdmin และ onApprove เข้าไป */}
          <TimedTradeList
            rows={timed.rows}
            now={timed.now}
            price={price}
            isAdmin={isAdmin}
            onApprove={timed.approveTrade}
          />
        </section>
      )}
      <AccountCard account={account} price={price} />

      {/* ເງື່ອນໄຂ API ອັດຕາແລກປ່ຽນແບບຟຣີ (open.er-api.com) ກຳນົດໃຫ້ມີລິ້ງນີ້ */}
      <p className="rate-credit">
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
          Rates By Exchange Rate API
        </a>
      </p>

      <TradeSheet
        side={sheetSide}
        onClose={() => setSheetSide(null)}
        price={price}
        account={account}
        timed={timed}
        onTraded={reload}
        onTradeEvent={setTradeEvent}
      />
    </div>
  )
}
