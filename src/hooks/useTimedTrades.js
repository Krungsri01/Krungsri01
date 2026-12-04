// Hook ລາຍການຊື້ແບບກຳນົດເວລາ: ໂຫຼດຂອງຕົນເອງ, ເປີດລາຍການໃໝ່,
// ແລະ ຂໍໃຫ້ເຊີບເວີປິດທັນທີເມື່ອຄົບເວລາ (ເຊີບເວີຍັງປິດເອງທຸກ 1 ນາທີ ຖ້າປິດໜ້າເວັບ)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'

export const DURATIONS = [300, 600, 900, 1200] // ວິນາທີ (ຕ້ອງກົງກັບ migration 014)
// ຍອດເງິນຂັ້ນຕ່ຳຕາມເວລາ (ຕ້ອງກົງກັບ migration 019 — ເຊີບເວີກວດຊ້ຳ)
export const MIN_AMOUNT_BY_DURATION = { 300: 1000, 600: 200000, 900: 500000, 1200: 1500000 }
// ເປີເຊັນຕາມເວລາ (ຕ້ອງກົງກັບ timed_trade_pct ໃນ migration 034 — ເຊີບເວີເປັນຄົນຄິດຜົນແທ້)
//   ທາຍຖືກ = +%, ທາຍຜິດ = −% (migration 036), ລາຄາເທົ່າເດີມ = ຄືນເຕັມ
export const PAYOUT_PCT_BY_DURATION = { 300: 6, 600: 10, 900: 15, 1200: 20 }

// ຜົນປະມານ ຂອງລາຍການທີ່ຍັງເປີດຢູ່ ຖ້າປິດທີ່ລາຄາຕອນນີ້ (ແບບເປີເຊັນຄົງທີ່, migration 028)
// ຊື້ຂຶ້ນ: ລາຄາສູງກວ່າລາຄາເຂົ້າ = ຖືກ · ຊື້ລົງ: ລາຄາຕ່ຳກວ່າລາຄາເຂົ້າ = ຖືກ
export function openPl(row, price) {
  const pct = (PAYOUT_PCT_BY_DURATION[row.duration_s] ?? 0) / 100
  // admin ອະນຸມັດແລ້ວ = ຊະນະເລີຍ (migration 041)
  if (row.is_approved) return row.cost_thb * pct
  if (!price || price === row.entry_price_thb) return 0
  const right = row.side === 'sell' ? price < row.entry_price_thb : price > row.entry_price_thb
  return right ? row.cost_thb * pct : -row.cost_thb * pct
}
export const sideLabel = (side) => (side === 'sell' ? 'ซื้อลง' : 'ซื้อขึ้น')

const toNum = (r) => ({
  ...r,
  // [เพิ่ม] เก็บสถานะว่า Admin กด Approve หรือยัง (default เป็น false)
  is_approved: Boolean(r.is_approved),
  quantity_oz: Number(r.quantity_oz),
  entry_price_thb: Number(r.entry_price_thb),
  cost_thb: Number(r.cost_thb),
  exit_price_thb: r.exit_price_thb == null ? null : Number(r.exit_price_thb),
  payout_thb: r.payout_thb == null ? null : Number(r.payout_thb),
  expiresAt: new Date(r.expires_at).getTime(),
})

// limit: ຈຳນວນລາຍການຫຼ້າສຸດທີ່ໂຫຼດ (ໜ້າເທຣດ 20, ໜ້າປະຫວັດໃຊ້ຫຼາຍກວ່າ)
export function useTimedTrades({ onSettled, limit = 20 } = {}) {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  const reload = useCallback(async () => {
    if (!user) return
    // ຕ້ອງກອງ user_id ເອງ: admin ອ່ານລາຍການຂອງທຸກຄົນໄດ້ (policy migration 038)
    const { data, error } = await supabase
      .from('timed_trades')
      .select('*')
      .eq('user_id', user.id)
      .order('opened_at', { ascending: false })
      .limit(limit)
    if (error) {
      setError(error.message)
      return
    }
    setRows(data.map(toNum))
    setError(null)
  }, [user, limit])

  useEffect(() => {
    reload()
  }, [reload])

  // ນາລິກາ 1 ວິ ສຳລັບນັບຖອຍຫຼັງ
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  // ມີລາຍການຄົບເວລາ → ຂໍໃຫ້ເຊີບເວີປິດ (ລອງໃໝ່ທຸກ 5 ວິ ຖ້າລາຄາຍັງດຶງບໍ່ໄດ້)
  const hasExpired = rows?.some((r) => r.status === 'open' && r.expiresAt <= now)
  useEffect(() => {
    if (!hasExpired) return
    let cancelled = false
    async function settle() {
      const { data } = await supabase.rpc('settle_my_timed_trades')
      if (cancelled) return
      if (data > 0) {
        await reload()
        onSettled?.()
      }
    }
    settle()
    const id = setInterval(settle, 5000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [hasExpired, reload, onSettled])

  const open = useCallback(
    // side: 'buy' (ຄາດວ່າລາຄາຂຶ້ນ) | 'sell' (ຄາດວ່າລາຄາລົງ) — migration 020
    async (amount, seconds, side = 'buy') => {
      const { data, error } = await supabase.rpc('open_timed_trade', { p_amount: amount, p_seconds: seconds, p_side: side })
      if (error) throw new Error(error.message)
      await reload()
      return toNum(data)
    },
    [reload],
  )

  // [เพิ่ม] สำหรับฝั่ง Admin กด Approve รายการที่ยังเปิดอยู่
  const approveTrade = useCallback(
    async (tradeId) => {
      const { data, error } = await supabase.rpc('admin_approve_timed_trade', { p_trade_id: tradeId })
      if (error) throw new Error(error.message)
      await reload()
      return toNum(data)
    },
    [reload],
  )

  // [แก้] เพิ่ม approveTrade ใน return
  return { rows, error, now, open, approveTrade, reload }
}
