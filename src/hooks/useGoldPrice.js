// Hook ດຶງລາຄາທອງປັດຈຸບັນເປັນເງິນບາດ ແລະ ອັບເດດທຸກ 15 ວິນາທີ
// (ແຫຼ່ງລາຄາປ່ຽນທຸກ ~30 ວິ → ດຶງຖີ່ກວ່ານັ້ນເລັກນ້ອຍ ເພື່ອບໍ່ໃຫ້ພາດ)
// ລາຄາບາດ ຕໍ່ troy oz = ລາຄາ USD × ອັດຕາ USD/THB
import { useEffect, useState } from 'react'
import { fetchLivePrice, fetchUsdThb } from '../lib/goldApi.js'

const REFRESH_MS = 15_000

export function useGoldPrice() {
  const [price, setPrice] = useState(null) // ບາດ ຕໍ່ troy oz
  const [rate, setRate] = useState(null) // ບາດ ຕໍ່ 1 USD
  const [updatedAt, setUpdatedAt] = useState(null)
  const [error, setError] = useState(null)
  const [direction, setDirection] = useState('none') // 'up' | 'down' | 'none'

  useEffect(() => {
    let cancelled = false
    let previous = null

    async function load() {
      try {
        // ດຶງສອງຢ່າງພ້ອມກັນ (Promise.all) ແທນທີ່ຈະລໍຖ້າເທື່ອລະອັນ
        const [data, usdThb] = await Promise.all([fetchLivePrice(), fetchUsdThb()])
        if (cancelled) return
        const thb = data.price * usdThb
        // ທຽບກັບລາຄາກ່ອນໜ້າ ເພື່ອໃຫ້ໜ້າເວັບກະພິບສີຂຽວ/ແດງ
        setDirection(previous === null || thb === previous ? 'none' : thb > previous ? 'up' : 'down')
        previous = thb
        setPrice(thb)
        setRate(usdThb)
        setUpdatedAt(data.updatedAt)
        setError(null)
      } catch (err) {
        // ເກັບລາຄາເກົ່າໄວ້ ແຕ່ບອກວ່າອັບເດດບໍ່ໄດ້
        if (!cancelled) setError(err.message)
      }
    }

    load()
    const timer = setInterval(load, REFRESH_MS)
    // cleanup: ຢຸດ timer ເມື່ອອອກຈາກໜ້າ
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  return { price, rate, updatedAt, direction, error }
}
