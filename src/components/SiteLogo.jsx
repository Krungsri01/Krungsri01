// ໂລໂກ້ຂອງເວັບ: ຮູບທີ່ admin ອັບໂຫຼດ ຫຼື ໂລໂກ້ຫຼັກ Krungsri (ຖ້າຍັງບໍ່ຕັ້ງ ຫຼື ໂຫຼດຮູບບໍ່ໄດ້)
import { useState } from 'react'
import { DEFAULT_LOGO, useSiteSettings } from '../context/SiteSettingsContext.jsx'

// ໂລໂກ້ແນວນອນ (ຕັດມາຈາກ logo.png) ສຳລັບແຖບເທິງທີ່ກວ້າງ ແຕ່ເຕ້ຍ
const HORIZONTAL_LOGO = '/logo-horizontal.png'

export default function SiteLogo({ className = 'brand-logo', horizontal = false }) {
  const { logoUrl } = useSiteSettings()
  const [brokenUrl, setBrokenUrl] = useState(null)

  // ຮູບທີ່ admin ອັບໂຫຼດໂຫຼດບໍ່ໄດ້ → ກັບໄປໃຊ້ໂລໂກ້ຫຼັກ
  let src = brokenUrl === logoUrl ? DEFAULT_LOGO : logoUrl
  // ໃຊ້ໂລໂກ້ຫຼັກ (admin ບໍ່ໄດ້ອັບໂຫຼດອັນອື່ນ) ໃນແຖບເທິງ → ສະບັບແນວນອນ
  if (horizontal && src === DEFAULT_LOGO) src = HORIZONTAL_LOGO
  return <img src={src} alt="Krungsri Asset Management" className={className} onError={() => setBrokenUrl(logoUrl)} />
}
