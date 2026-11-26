// ການຄຳນວນພອດ (ເປັນ function ລ້ວນໆ ບໍ່ມີ React → ທົດສອບງ່າຍ)

// ເງິນຕັ້ງຕົ້ນຂອງບັນຊີໃໝ່ (ເງິນບາດ). ຕ້ອງກົງກັບ default ໃນ schema.sql
export const STARTING_CASH = 0

// ສະຫຼຸບມູນຄ່າບັນຊີ ທີ່ລາຄາທອງປັດຈຸບັນ (ເງິນບາດ)
// startingCash: ແຕ່ລະບັນຊີມີເງິນຕັ້ງຕົ້ນບໍ່ເທົ່າກັນ (ບັນຊີເກົ່າ ฿300,000, admin ປັບເງິນ) → ສົ່ງຄ່າຂອງບັນຊີມາ
export function summarizeAccount({ cash, goldOz, price, startingCash = STARTING_CASH }) {
  const goldValue = goldOz * (price || 0)
  const totalValue = cash + goldValue
  const profit = totalValue - startingCash
  return {
    goldValue,
    totalValue,
    profit,
    // ເງິນຕັ້ງຕົ້ນ 0 (ບັນຊີໃໝ່ທີ່ admin ຍັງບໍ່ເຕີມເງິນ) → ຫານບໍ່ໄດ້ → 0%
    profitPct: startingCash > 0 ? (profit / startingCash) * 100 : 0,
  }
}

// ຄຳນວນຕົ້ນທຶນສະເລ່ຍ (average cost) ຈາກປະຫວັດການຊື້ຂາຍ
// trades ຕ້ອງລຽງຈາກເກົ່າ → ໃໝ່
//   ຊື້: ຕົ້ນທຶນລວມ ເພີ່ມຂຶ້ນຕາມເງິນທີ່ຈ່າຍ
//   ຂາຍ: ຕົ້ນທຶນລວມ ຫຼຸດລົງຕາມ "ຕົ້ນທຶນສະເລ່ຍ × ຈຳນວນທີ່ຂາຍ"
//         ກຳໄລທີ່ເກີດຂຶ້ນແລ້ວ (realized) = (ລາຄາຂາຍ − ຕົ້ນທຶນສະເລ່ຍ) × ຈຳນວນ
export function computeCostBasis(trades) {
  let oz = 0
  let cost = 0
  let realized = 0

  for (const t of trades) {
    const qty = Number(t.quantity_oz)
    const price = Number(t.price_thb)
    if (t.side === 'buy') {
      oz += qty
      cost += qty * price
    } else {
      const avg = oz > 0 ? cost / oz : 0
      realized += (price - avg) * qty
      cost -= avg * qty
      oz -= qty
    }
    // ກັນຄວາມຄາດເຄື່ອນຂອງເລກທົດສະນິຍົມເມື່ອຂາຍໝົດ
    if (oz < 1e-9) {
      oz = 0
      cost = 0
    }
  }

  return {
    oz,
    totalCost: cost,
    averageCost: oz > 0 ? cost / oz : 0,
    realizedProfit: realized,
  }
}

// ກຳໄລທີ່ຍັງບໍ່ໄດ້ຂາຍ (unrealized) ຂອງທອງທີ່ຖືຢູ່
export function unrealizedProfit({ oz, averageCost }, price) {
  if (!oz || !price) return 0
  return (price - averageCost) * oz
}
