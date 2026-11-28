// ຕັກກະຂອງຟອມຊື້/ຂາຍ (ໃຊ້ຮ່ວມກັນລະຫວ່າງແຜງເທຣດ ແລະ ໜ້າຕ່າງຊື້ຂາຍຂ້າງກາຟ)
// submit(side, duration): duration = null → ຊື້ຂາຍປົກກະຕິ, ຕົວເລກ = ຊື້/ຂາຍແບບກຳນົດເວລາ (ວິນາທີ)
import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatOz, formatThb } from '../lib/format.js'

export function useTradeForm({ price, account, timed, onTraded, onTradeEvent }) {
  // ເກັບຈຳນວນເງິນເປັນບາດໂດຍກົງ → ກົດ ฿1,000 ກໍ່ໄດ້ ฿1,000 ຖ້ວນ (ບໍ່ແປງເປັນອອນຊ໌ແລ້ວປັດ)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }

  const estimate = Number(amount) > 0 ? Number(amount) : 0
  const validAmount = estimate > 0
  // ຈຳນວນອອນຊ໌ (ໃຊ້ສະເພາະຊື້ຂາຍປົກກະຕິ) ປັດລົງ 4 ຕຳແໜ່ງ
  const qty = validAmount && price ? Math.floor((estimate / price) * 10000) / 10000 : 0
  const canTrade = Boolean(price && account && validAmount && !busy)

  // ປຸ່ມ % ຂອງເງິນສົດ → ປັດລົງເປັນບາດຖ້ວນ
  function fillPct(pct) {
    if (!account) return
    setAmount(String(Math.floor((account.cash * pct) / 100)))
  }

  // ຄືນ true ຖ້າສຳເລັດ
  async function submit(side, duration = null) {
    setBusy(true)
    setMessage(null)
    try {
      if (duration) {
        // ກຳນົດເວລາ (ຊື້ ຫຼື ຂາຍ): ສົ່ງຈຳນວນເງິນທີ່ເລືອກໄປຕາມນັ້ນ, ເຊີບເວີຄິດລາຄາ ແລະ ຈຳນວນທອງເອງ
        const t = await timed.open(Math.round(estimate * 100) / 100, duration, side)
        const verb = side === 'buy' ? 'ซื้อขึ้น' : 'ซื้อลง'
        setMessage({
          type: 'ok',
          text: `${verb} ${formatOz(t.quantity_oz)} ที่ราคา ${formatThb(t.entry_price_thb)} · ปิดอัตโนมัติใน ${duration} วินาที`,
        })
        onTradeEvent?.({
          side,
          title: `${verb} ${duration}S · ${formatOz(t.quantity_oz)}`,
          detail: `ที่ราคา ${formatThb(t.entry_price_thb)}`,
        })
      } else {
        // ເອີ້ນ execute_trade ໃນຖານຂໍ້ມູນ. ເຊີບເວີຈະດຶງລາຄາເອງ
        const { data, error } = await supabase.rpc('execute_trade', { p_side: side, p_quantity: qty })
        if (error) throw new Error(error.message)
        const verb = data.side === 'buy' ? 'ซื้อ' : 'ขาย'
        setMessage({
          type: 'ok',
          text: `${verb} ${formatOz(data.quantity_oz)} ที่ราคา ${formatThb(data.price_thb)} · รวม ${formatThb(data.total_thb)}`,
        })
        onTradeEvent?.({
          side: data.side,
          title: `${verb} ${formatOz(data.quantity_oz)}`,
          detail: `ที่ราคา ${formatThb(data.price_thb)} · รวม ${formatThb(data.total_thb)}`,
        })
      }
      onTraded?.()
      setBusy(false)
      return true
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
      setBusy(false)
      return false
    }
  }

  return { amount, setAmount, qty, validAmount, estimate, canTrade, busy, message, setMessage, fillPct, submit }
}
