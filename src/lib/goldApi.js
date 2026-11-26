// ດຶງລາຄາທອງປັດຈຸບັນ (USD ຕໍ່ troy ounce) ແລະ ອັດຕາແລກປ່ຽນ USD → THB ຈາກ API ຟຣີ
// ລາຄານີ້ໃຊ້ສະແດງຜົນເທົ່ານັ້ນ. ຕອນຊື້ຂາຍ ເຊີບເວີຈະດຶງລາຄາ ແລະ ອັດຕາເອງ
const LIVE_PRICE_URL = 'https://api.gold-api.com/price/XAU'
// ExchangeRate-API (ຟຣີ, ອັບເດດວັນລະເທື່ອ) — ເງື່ອນໄຂ: ຕ້ອງໃສ່ລິ້ງອ້າງອີງໃນເວັບ
const FX_URL = 'https://open.er-api.com/v6/latest/USD'
const FX_CACHE_MS = 60 * 60 * 1000 // ອັດຕາປ່ຽນຊ້າ → ດຶງໃໝ່ທຸກ 1 ຊົ່ວໂມງພໍ

export async function fetchLivePrice() {
  const res = await fetch(LIVE_PRICE_URL)
  if (!res.ok) throw new Error(`gold api error ${res.status}`)
  const data = await res.json()
  return {
    price: data.price,
    updatedAt: new Date(data.updatedAt),
  }
}

// ເກັບອັດຕາໄວ້ໃນຕົວແປ (ຢູ່ນອກ function) → ທຸກໜ້າໃຊ້ຮ່ວມກັນ ບໍ່ດຶງຊ້ຳ
let fxCache = null // { rate, at }

export async function fetchUsdThb() {
  if (fxCache && Date.now() - fxCache.at < FX_CACHE_MS) return fxCache.rate
  const res = await fetch(FX_URL)
  if (!res.ok) throw new Error(`fx api error ${res.status}`)
  const data = await res.json()
  const rate = data?.rates?.THB
  if (!rate) throw new Error('fx api returned no THB rate')
  fxCache = { rate, at: Date.now() }
  return rate
}
