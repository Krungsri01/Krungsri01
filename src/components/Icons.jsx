// ໄອຄອນ SVG ແບບມາດຕະຖານ (ເສັ້ນຈາກຊຸດ Lucide, https://lucide.dev — ISC License)
// ຝັງເປັນ SVG ໃນໄຟລ໌ນີ້ ບໍ່ຕ້ອງຕິດຕັ້ງ library
// ທຸກໂຕໃຊ້ສີ currentColor → ປ່ຽນສີໄດ້ດ້ວຍ CSS "color"

function Svg({ children, size = 24, strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

// ໜ້າຫຼັກ (house)
export const HomeIcon = (p) => (
  <Svg {...p}>
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
)

// ເທຣດ / ຊື້ຂາຍ (candlestick chart)
export const ChartIcon = (p) => (
  <Svg {...p}>
    <path d="M9 5v4" />
    <rect width="4" height="6" x="7" y="9" rx="1" />
    <path d="M9 15v2" />
    <path d="M17 3v2" />
    <rect width="4" height="8" x="15" y="5" rx="1" />
    <path d="M17 13v3" />
    <path d="M3 3v16a2 2 0 0 0 2 2h16" />
  </Svg>
)

// ແລກປ່ຽນ (arrow left-right)
export const SwapIcon = (p) => (
  <Svg {...p}>
    <path d="M8 3 4 7l4 4" />
    <path d="M4 7h16" />
    <path d="m16 21 4-4-4-4" />
    <path d="M20 17H4" />
  </Svg>
)

// ກະເປົາເງິນ (wallet)
export const WalletIcon = (p) => (
  <Svg {...p}>
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </Svg>
)

// ຮັບເງິນ / ເຕີມເງິນ (banknote + arrow down)
export const DepositIcon = (p) => (
  <Svg {...p}>
    <path d="M12 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5" />
    <path d="m16 19 3 3 3-3" />
    <path d="M18 12h.01" />
    <path d="M19 16v6" />
    <path d="M6 12h.01" />
    <circle cx="12" cy="12" r="2" />
  </Svg>
)

// ຖອນເງິນ (banknote + arrow up)
export const WithdrawIcon = (p) => (
  <Svg {...p}>
    <path d="M12 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5" />
    <path d="M18 12h.01" />
    <path d="M19 22v-6" />
    <path d="m22 19-3-3-3 3" />
    <path d="M6 12h.01" />
    <circle cx="12" cy="12" r="2" />
  </Svg>
)

// ພອດ (pie chart)
export const PortfolioIcon = (p) => (
  <Svg {...p}>
    <path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z" />
    <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
  </Svg>
)

// ປະຫວັດ (history)
export const HistoryIcon = (p) => (
  <Svg {...p}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l4 2" />
  </Svg>
)

// ເລີ່ມໃໝ່ (rotate ccw)
export const ResetIcon = (p) => (
  <Svg {...p}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </Svg>
)

// ແຊັດ / ຕິດຕໍ່ (message circle more)
export const ChatIcon = (p) => (
  <Svg {...p}>
    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    <path d="M8 12h.01" />
    <path d="M12 12h.01" />
    <path d="M16 12h.01" />
  </Svg>
)

export const ArrowUpIcon = (p) => (
  <Svg {...p}>
    <path d="m5 12 7-7 7 7" />
    <path d="M12 19V5" />
  </Svg>
)

export const ArrowDownIcon = (p) => (
  <Svg {...p}>
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </Svg>
)

// ບັນຊີຜູ້ໃຊ້ (circle-user)
export const UserIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="10" r="3" />
    <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
  </Svg>
)
