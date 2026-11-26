// ຟັງຊັນຈັດຮູບແບບຕົວເລກໃຫ້ອ່ານງ່າຍ

// ເງິນບາດ ເຊັ່ນ ฿127,543.21
const thb = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatThb(value) {
  return thb.format(Number(value) || 0)
}

export function formatOz(value) {
  return `${(Number(value) || 0).toFixed(4)} oz`
}

// ໃສ່ເຄື່ອງໝາຍ + ສຳລັບຄ່າບວກ ເຊັ່ນ +฿120.00
export function formatSignedThb(value) {
  const n = Number(value) || 0
  return (n > 0 ? '+' : n < 0 ? '−' : '') + thb.format(Math.abs(n))
}

export function formatPct(value) {
  const n = Number(value) || 0
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}%`
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ວັນທີແບບສັ້ນສຳລັບຕາຕະລາງ: ບໍ່ສະແດງປີຖ້າເປັນປີນີ້ ເຊັ່ນ 19 พ.ย. 09:51
export function formatShortDateTime(value) {
  const d = new Date(value)
  return d.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== new Date().getFullYear() && { year: '2-digit' }),
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ຄືນຊື່ class CSS ສຳລັບສີ ຂຽວ/ແດງ
export function trendClass(value) {
  const n = Number(value) || 0
  return n > 0 ? 'up' : n < 0 ? 'down' : ''
}

// ຊື່ລູກຄ້າສຳລັບຫຼັງບ້ານ: "ຊື່ ນາມສະກຸນ" → ຊື່ທີ່ແສດງ → "ไม่มีชื่อ" (ບໍ່ສະແດງອີເມວ)
export function fullName(u) {
  const name = [u?.first_name, u?.last_name].filter(Boolean).join(' ').trim()
  return name || u?.display_name || 'ไม่มีชื่อ'
}
