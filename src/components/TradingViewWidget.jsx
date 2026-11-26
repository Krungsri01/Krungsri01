// ໂຕຫໍ່ widget ຟຣີຂອງ TradingView (ໃຊ້ໄດ້ກັບທຸກ widget ແບບ embed)
// ວິທີເຮັດວຽກ: ສ້າງ <script> ຂອງ TradingView ທີ່ມີການຕັ້ງຄ່າເປັນ JSON ໃສ່ໃນ div
// ແລ້ວ script ນັ້ນຈະສ້າງ iframe ໃຫ້ເອງ
// ລາຍຊື່ widget: https://www.tradingview.com/widget-docs/widgets/
import { memo, useEffect, useRef } from 'react'

function TradingViewWidget({ widget, config, className = '' }) {
  const containerRef = useRef(null)
  // ແປງ config ເປັນ string ເພື່ອໃຫ້ effect ແລ່ນໃໝ່ສະເພາະເມື່ອການຕັ້ງຄ່າປ່ຽນແທ້
  const configJson = JSON.stringify(config)

  useEffect(() => {
    const container = containerRef.current
    // ໃນ dev, StrictMode ແລ່ນ effect 2 ເທື່ອ. ຖ້າມີ script ແລ້ວ ບໍ່ຕ້ອງໃສ່ຊ້ຳ
    if (container.querySelector('script')) return
    const script = document.createElement('script')
    script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${widget}.js`
    script.async = true
    script.type = 'text/javascript'
    script.innerHTML = configJson
    container.appendChild(script)
    // ບໍ່ມີ cleanup: ເມື່ອອອກຈາກໜ້າ React ລຶບ div ທັງໝົດ (ລວມ widget) ໃຫ້ເອງ
    // ຖ້າລຶບ script ກ່ອນມັນໂຫຼດແລ້ວ TradingView ຈະ error "querySelector of null"
  }, [widget, configJson])

  // div ນອກກຳນົດຂະໜາດ. ບໍ່ໃສ່ໃນ div ໃນ ເພາະ script ຂອງ TradingView
  // ຈະຂຽນ style="height: 100%" ທັບໃສ່ div ທີ່ມັນຄວບຄຸມ
  return (
    <div className={`tv-widget ${className}`}>
      <div className="tradingview-widget-container" ref={containerRef}>
        <div className="tradingview-widget-container__widget" />
      </div>
    </div>
  )
}

// memo: ບໍ່ສ້າງ widget ໃໝ່ທຸກຄັ້ງທີ່ໜ້າ render ຄືນ (ເຊັ່ນ ລາຄາອັບເດດທຸກ 15 ວິ)
export default memo(TradingViewWidget)
