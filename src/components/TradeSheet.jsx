// ໜ້າຕ່າງຊື້/ຂາຍ ເປີດຈາກປຸ່ມໃຕ້ກາຟ
// ຊື້ ແລະ ຂາຍ ໜ້າຕາດຽວກັນ: ເລືອກເວລາ (300S–1200S) ແລະ ເລືອກຈຳນວນເງິນຈາກປຸ່ມ ຫຼື ພິມເອງ (ຕ້ອງບໍ່ຕ່ຳກວ່າຂັ້ນຕ່ຳຂອງເວລາ)
//   ຊື້ = ຄາດວ່າລາຄາຂຶ້ນ · ຂາຍ = ຄາດວ່າລາຄາລົງ (ແບບກຳນົດເວລາ, migration 020)
// ສຳເລັດແລ້ວປິດເອງ ແລະ ປ້າຍຜົນຈະຂຶ້ນເທິງກາຟ
import { useEffect, useRef, useState } from 'react'
import { formatThb } from '../lib/format.js'
import { useTradePresets } from '../hooks/useTradePresets.js'
import { DURATIONS, MIN_AMOUNT_BY_DURATION, PAYOUT_PCT_BY_DURATION } from '../hooks/useTimedTrades.js'
import { useTradeForm } from '../hooks/useTradeForm.js'

// ກົດເລືອກເວລາ → ຕັ້ງຈຳນວນເປັນຍອດຂັ້ນຕ່ຳຂອງເວລານັ້ນໃຫ້ເລີຍ
const DEFAULT_DURATION = DURATIONS[0] // 300S
const minFor = (s) => (s ? MIN_AMOUNT_BY_DURATION[s] : null)

// ປຸ່ມເລືອກເວລາ
function DurationButtons({ value, onPick, disabled = false }) {
  return DURATIONS.map((s) => (
    <button
      key={s}
      type="button"
      role="radio"
      aria-checked={value === s}
      className={`duration-btn${value === s ? ' active' : ''}`}
      onClick={() => onPick(s)}
      disabled={disabled}
    >
      <strong>{s}S</strong>
      <em className="duration-pct">{PAYOUT_PCT_BY_DURATION[s]}%</em>
    </button>
  ))
}

export default function TradeSheet({ side, onClose, price, account, timed, onTraded, onTradeEvent }) {
  const ref = useRef(null)
  const { presets } = useTradePresets()
  const form = useTradeForm({ price, account, timed, onTraded, onTradeEvent })
  const [duration, setDuration] = useState(null)
  // ປຸ່ມຈຳນວນທີ່ເລືອກຢູ່ (ໄຮໄລທ໌ໃຫ້ເຫັນຊັດ): 'thb-1000' | 'pct-25' | 'custom' (ພິມເອງ) | null
  const [picked, setPicked] = useState(null)
  const [customThb, setCustomThb] = useState('') // ຈຳນວນເງິນທີ່ພິມເອງ (ບາດ)
  const open = Boolean(side)
  const isBuy = side === 'buy'

  // ເປີດ/ປິດ <dialog> ຕາມ side; ເລີ່ມທີ່ 300S ທຸກຄັ້ງທີ່ເປີດ
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setDuration(DEFAULT_DURATION)
      setPicked(null)
      setCustomThb('')
      form.setMessage(null)
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, side])

  // ເງິນບາດ → ອອນຊ໌ ປັດຂຶ້ນ 4 ຕຳແໜ່ງ ໃຫ້ຍອດບໍ່ຕ່ຳກວ່າຈຳນວນທີ່ເລືອກ
  function pickThb(v) {
    if (!price) return
    form.setQuantity((Math.ceil((v / price) * 10000) / 10000).toString())
    setPicked(`thb-${v}`)
    setCustomThb('')
  }

  // ພິມຈຳນວນເອງ: ແປງບາດ → ອອນຊ໌ ຄືກັບປຸ່ມ (ຍອດຕ່ຳກວ່າຂັ້ນຕ່ຳ → ຂຶ້ນຂໍ້ຄວາມເຕືອນ ແລະ ປຸ່ມຢືນຢັນກົດບໍ່ໄດ້)
  function typeThb(text) {
    setCustomThb(text)
    setPicked('custom')
    const v = Number(text)
    form.setQuantity(price && v > 0 ? (Math.ceil((v / price) * 10000) / 10000).toString() : '')
  }

  function pickDuration(s) {
    setDuration(s)
    pickThb(minFor(s))
  }

  // ບໍ່ມີຊ່ອງພິມ → ຕອນເປີດ (ຫຼື ລາຄາຫາກໍ່ມາ) ຕັ້ງຍອດຂັ້ນຕ່ຳຂອງເວລາທີ່ເລືອກໃຫ້
  useEffect(() => {
    if (open && price && duration && picked === null) pickThb(minFor(duration))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, side, price, duration, picked])

  function close() {
    if (!form.busy) onClose()
  }

  async function confirm(e) {
    e.preventDefault()
    if (!form.canTrade || notEnough || belowMin) return
    const ok = await form.submit(side, duration)
    if (ok) onClose()
  }

  const minAmount = minFor(duration)
  const pct = PAYOUT_PCT_BY_DURATION[duration] ?? 0
  // ປຸ່ມຈຳນວນເງິນ: ມີເວລາ → ເລີ່ມດ້ວຍຍອດຂັ້ນຕ່ຳຂອງເວລານັ້ນ ແລ້ວຕາມດ້ວຍປຸ່ມທີ່ສູງກວ່າ
  const presetThb = presets?.thb ?? []
  const thbChips = minAmount ? [minAmount, ...presetThb.filter((v) => v > minAmount)] : presetThb
  const belowMin = Boolean(minAmount && form.validQty && price && form.estimate < minAmount)
  // ຊື້ ແລະ ຂາຍ ກັນເງິນສົດເທົ່າກັນ → ເງິນບໍ່ພໍ = ບອກກ່ອນ ບໍ່ຕ້ອງສົ່ງໄປໃຫ້ເຊີບເວີປະຕິເສດ
  const notEnough = Boolean(account && form.validQty && form.estimate > account.cash)
  const verb = isBuy ? 'ซื้อขึ้น' : 'ซื้อลง'
  const title = isBuy ? '▲ ซื้อขึ้น' : '▼ ซื้อลง'
  const confirmText = `${verb} ${duration}S`

  return (
    <dialog
      ref={ref}
      className={`trade-sheet ${isBuy ? 'is-buy' : 'is-sell'}`}
      aria-labelledby="trade-sheet-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      // ກົດພື້ນທີ່ນອກກ່ອງ (backdrop) → ປິດ
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="trade-sheet-head">
        <span className="sheet-back-space" />
        <div className="trade-sheet-title">
          <h2 id="trade-sheet-title">{title}</h2>
          <span className="small muted">ราคาตอนนี้ {price ? formatThb(price) : '—'}</span>
        </div>
        <button type="button" className="sheet-close" onClick={close} disabled={form.busy} aria-label="ปิด">
          ×
        </button>
      </div>

      <form onSubmit={confirm}>
        <div className="field">
          <span>เวลา</span>
          <div className="sheet-durations" role="radiogroup" aria-label="ระยะเวลา">
            <DurationButtons value={duration} onPick={pickDuration} disabled={form.busy} />
          </div>
        </div>

        {thbChips.length > 0 && (
          <div className="quick-fill amount-grid" aria-label="จำนวนเงินด่วน">
            {thbChips.map((v, i) => (
              <button
                key={`thb-${i}-${v}`}
                type="button"
                className={`btn-ghost amount-chip${picked === `thb-${v}` ? ' active' : ''}`}
                aria-pressed={picked === `thb-${v}`}
                disabled={!price}
                onClick={() => pickThb(v)}
              >
                ฿{v.toLocaleString('th-TH')}
              </button>
            ))}
          </div>
        )}
        {presets?.pct.length > 0 && (
          <div className="quick-fill amount-grid" aria-label="เปอร์เซ็นต์ของเงินสด">
            {presets.pct.map((v, i) => (
              <button
                key={`pct-${i}-${v}`}
                type="button"
                className={`btn-ghost amount-chip${picked === `pct-${v}` ? ' active' : ''}`}
                aria-pressed={picked === `pct-${v}`}
                disabled={!price || !account}
                onClick={() => {
                  form.fillPct(v)
                  setPicked(`pct-${v}`)
                  setCustomThb('')
                }}
              >
                {v}% เงินสด
              </button>
            ))}
          </div>
        )}
        {/* ພິມຈຳນວນເອງ (ຂັ້ນຕ່ຳຕາມເວລາທີ່ເລືອກ) */}
        <label className={`custom-amount${picked === 'custom' ? ' active' : ''}`}>
          <span className="custom-amount-currency" aria-hidden="true">฿</span>
          <input
            type="number"
            inputMode="decimal"
            min={minAmount ?? 1}
            step="any"
            placeholder={minAmount ? `ระบุจำนวนเงิน (ขั้นต่ำ ${minAmount.toLocaleString('th-TH')})` : 'ระบุจำนวนเอง'}
            aria-label="จำนวนเงิน (บาท)"
            value={customThb}
            disabled={!price || form.busy}
            onChange={(e) => typeThb(e.target.value)}
          />
        </label>

        {/* ສະຫຼຸບລາຍການ: ປ້າຍຊ້າຍ, ຄ່າຂວາ */}
        <dl className="bill" aria-label="สรุปรายการ">
          <div>
            <dt>สินทรัพย์</dt>
            <dd className="bill-strong">ทองคำ/บาท</dd>
          </div>
          <div>
            <dt>ทิศทาง</dt>
            <dd className={isBuy ? 'up' : 'down'}>{isBuy ? '▲ ซื้อขึ้น (คาดว่าราคาขึ้น)' : '▼ ซื้อลง (คาดว่าราคาลง)'}</dd>
          </div>
          <div>
            <dt>ราคาปัจจุบัน</dt>
            <dd className="bill-gold">{price ? formatThb(price) : '-'}</dd>
          </div>
          <div>
            <dt>ผลตอบแทน</dt>
            <dd className="bill-gold">{pct}%</dd>
          </div>
          <div>
            <dt>จำนวนเงิน</dt>
            <dd className="bill-strong">{form.validQty && price ? formatThb(form.estimate) : '-'}</dd>
          </div>
          <div>
            <dt>{isBuy ? 'ถ้าราคาขึ้น' : 'ถ้าราคาลง'} (ถูก)</dt>
            <dd className="up">
              {form.validQty && price ? `${formatThb(form.estimate * (1 + pct / 100))} (+${formatThb(form.estimate * pct / 100)})` : '-'}
            </dd>
          </div>
          <div>
            <dt>{isBuy ? 'ถ้าราคาลง' : 'ถ้าราคาขึ้น'} (ผิด)</dt>
            <dd className="down">
              {form.validQty && price ? `฿0 (−${formatThb(form.estimate)} เสียทั้งหมด)` : '-'}
            </dd>
          </div>
          <div>
            <dt>เงินสดคงเหลือ</dt>
            <dd>
              {account ? formatThb(account.cash) : '-'}
              {account && form.validQty && !notEnough && (
                <span className="bill-next">
                  → {formatThb(account.cash - form.estimate)}
                </span>
              )}
            </dd>
          </div>
        </dl>
        {duration && (
          <p className="muted small bill-note">
            {`ครบ ${duration / 60} นาที ระบบปิดให้อัตโนมัติ · ทายถูก +${pct}%, ทายผิด เสียเงินทั้งหมด, ราคาเท่าเดิม = คืนเงินเต็ม`}
          </p>
        )}

        {belowMin && (
          <p className="msg error">
            {verb} {duration}S ต้องใช้เงินตั้งแต่ {formatThb(minAmount)} ขึ้นไป
          </p>
        )}
        {notEnough && <p className="msg error">เงินสดไม่พอ ลดจำนวนลง</p>}
        {form.message?.type === 'error' && <p className="msg error">{form.message.text}</p>}
        {!price && <p className="msg error">ยังไม่มีราคา จึงยังซื้อขายไม่ได้ในขณะนี้</p>}

        <button
          type="submit"
          className={`sheet-confirm ${isBuy ? 'btn-buy' : 'btn-sell'}`}
          disabled={!form.canTrade || notEnough || belowMin}
        >
          {form.busy ? 'กำลังส่งคำสั่ง...' : `${confirmText} · ${formatThb(form.estimate)}`}
        </button>
      </form>
    </dialog>
  )
}
