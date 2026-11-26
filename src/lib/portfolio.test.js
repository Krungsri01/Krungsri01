import { describe, expect, it } from 'vitest'
import { computeCostBasis, summarizeAccount, unrealizedProfit } from './portfolio.js'

const buy = (quantity_oz, price_thb) => ({ side: 'buy', quantity_oz, price_thb })
const sell = (quantity_oz, price_thb) => ({ side: 'sell', quantity_oz, price_thb })

describe('summarizeAccount', () => {
  it('new account starts at ฿0 with 0% profit (no divide-by-zero)', () => {
    const s = summarizeAccount({ cash: 0, goldOz: 0, price: 127000 })
    expect(s.totalValue).toBe(0)
    expect(s.profit).toBe(0)
    expect(s.profitPct).toBe(0)
  })

  it('funded account (฿300,000) is worth exactly the starting cash', () => {
    const s = summarizeAccount({ cash: 300000, goldOz: 0, price: 127000, startingCash: 300000 })
    expect(s.totalValue).toBe(300000)
    expect(s.profit).toBe(0)
    expect(s.profitPct).toBe(0)
  })

  it('values gold at the current price', () => {
    const s = summarizeAccount({ cash: 180000, goldOz: 1, price: 132000, startingCash: 300000 })
    expect(s.goldValue).toBe(132000)
    expect(s.totalValue).toBe(312000)
    expect(s.profit).toBe(12000)
    expect(s.profitPct).toBeCloseTo(4)
  })

  it('uses the account’s own starting cash for converted accounts', () => {
    // ບັນຊີເກົ່າ $10,000 ທີ່ແປງເປັນບາດທີ່ອັດຕາ 33.82
    const s = summarizeAccount({ cash: 338200, goldOz: 0, price: 127000, startingCash: 338200 })
    expect(s.profit).toBe(0)
  })

  it('treats a missing price as zero gold value', () => {
    expect(summarizeAccount({ cash: 180000, goldOz: 1, price: null }).goldValue).toBe(0)
  })
})

describe('computeCostBasis', () => {
  it('returns zeros for no trades', () => {
    expect(computeCostBasis([])).toEqual({ oz: 0, totalCost: 0, averageCost: 0, realizedProfit: 0 })
  })

  it('averages the cost of several buys', () => {
    const r = computeCostBasis([buy(1, 4000), buy(1, 5000)])
    expect(r.oz).toBe(2)
    expect(r.averageCost).toBe(4500)
  })

  it('keeps the average cost and records realized profit on a partial sell', () => {
    const r = computeCostBasis([buy(1, 4000), buy(1, 5000), sell(1, 4800)])
    expect(r.oz).toBe(1)
    expect(r.averageCost).toBe(4500)
    expect(r.realizedProfit).toBe(300)
  })

  it('resets to zero after selling everything', () => {
    const r = computeCostBasis([buy(0.3, 4000), sell(0.1, 4100), sell(0.2, 3900)])
    expect(r.oz).toBe(0)
    expect(r.averageCost).toBe(0)
    expect(r.realizedProfit).toBeCloseTo(10 - 20)
  })

  it('accepts numeric strings as returned by Supabase', () => {
    const r = computeCostBasis([buy('0.5000', '4000.00')])
    expect(r.averageCost).toBe(4000)
  })
})

describe('unrealizedProfit', () => {
  it('is (price − average cost) × oz', () => {
    expect(unrealizedProfit({ oz: 2, averageCost: 4500 }, 4600)).toBe(200)
  })

  it('is zero when holding nothing', () => {
    expect(unrealizedProfit({ oz: 0, averageCost: 0 }, 4600)).toBe(0)
  })
})
