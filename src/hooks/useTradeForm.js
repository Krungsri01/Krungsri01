// ຕັກກະຂອງຟອມຊື້/ຂາຍ (ໃຊ້ຮ່ວມກັນລະຫວ່າງແຜງເທຣດ ແລະ ໜ້າຕ່າງຊື້ຂາຍຂ້າງກາຟ)
// submit(side, duration): duration = null → ຊື້ຂາຍປົກກະຕິ, ຕົວເລກ = ຊື້/ຂາຍແບບກຳນົດເວລາ (ວິນາທີ)
import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatOz, formatThb } from '../lib/format.js'

// ປັດລົງ 4 ຕຳແໜ່ງ (ບໍ່ໃຫ້ເກີນເງິນ/ທອງທີ່ມີ)
const floor4 = (n) => (Math.floor(n * 10000) / 10000).toString()

export function useTradeForm({ price, account, timed, onTraded, onTradeEvent }) {
  const [quantity, setQuantity] = useState('0.1')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }

  const qty = Number(quantity)
  const validQty = qty >= 0.0001
  const estimate = validQty && price ? qty * price : 0
  const canTrade = Boolean(price && account && validQty && !busy)

  // ປຸ່ມລັດ: ຊື້ດ້ວຍເງິນທັງໝົດ / ຂາຍທອງທັງໝົດ
  function fillMax(side) {
    if (!account || !price) return
    const max = side === 'buy' ? account.cash / price : account.goldOz
    // ເຫຼືອໄວ້ 0.5% ເພາະລາຄາຕອນກົດອາດຂຶ້ນເລັກນ້ອຍ
    setQuantity(floor4(side === 'buy' ? max * 0.995 : max))
  }

  // ປຸ່ມຈຳນວນດ່ວນ: ເງິນບາດ → ແປງເປັນອອນຊ໌ຕາມລາຄາຕອນນີ້
  function fillThb(amount) {
    if (!price) return
    setQuantity(floor4(amount / price))
  }

  // ປຸ່ມ % ຂອງເງິນສົດ (100% ເຫຼືອໄວ້ 0.5% ຄືກັບ ຊື້ສູງສຸດ)
  function fillPct(pct) {
    if (!account || !price) return
    setQuantity(floor4(((account.cash * pct) / 100 / price) * 0.995))
  }

  // ຄືນ true ຖ້າສຳເລັດ
  async function submit(side, duration = null) {
    setBusy(true)
    setMessage(null)
    try {
      if (duration) {
        // ກຳນົດເວລາ (ຊື້ ຫຼື ຂາຍ): ສົ່ງຈຳນວນເງິນ (ປະມານ) ໄປ, ເຊີບເວີຄິດລາຄາ ແລະ ຈຳນວນທອງເອງ
        const t = await timed.open(Math.floor(estimate * 100) / 100, duration, side)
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

  return { quantity, setQuantity, qty, validQty, estimate, canTrade, busy, message, setMessage, fillMax, fillThb, fillPct, submit }
}
