// ກາຟສົດຂອງ TradingView (Advanced Chart). ເຄື່ອນທຸກວິນາທີໃນຊ່ວງຕະຫຼາດເປີດ
// ຄູ່ມື: https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart/
import TradingViewWidget from './TradingViewWidget.jsx'

const CONFIG = {
  symbol: 'FX_IDC:XAUTHB', // ທອງຄຳ ເປັນເງິນບາດ ຕໍ່ troy oz
  interval: '1', // ແທ່ງລະ 1 ນາທີ
  timezone: 'Asia/Bangkok', // ເວລາດຽວກັບລາວ (UTC+7)
  theme: 'dark',
  style: '1', // candlestick
  locale: 'th_TH',
  autosize: true,
  backgroundColor: 'rgba(22, 27, 34, 1)',
  gridColor: 'rgba(255, 255, 255, 0.04)',
  hide_side_toolbar: false,
  allow_symbol_change: false,
  save_image: false,
  calendar: false,
  support_host: 'https://www.tradingview.com',
}

export default function TradingViewChart() {
  return <TradingViewWidget widget="advanced-chart" config={CONFIG} className="tv-chart" />
}
