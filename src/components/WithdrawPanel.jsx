// ໜ້າຖອນເງິນ (ແບບກະເປົາເງິນ): ຍອດເງິນໃຫຍ່ + ກ່ອງຂໍ້ມູນ + ແຖບ ຝາກ/ຖອນ + ຂັ້ນຕອນ + ຟອມ + ປະຫວັດ
// ກົດຖອນ → ເງິນຖືກຫັກ (ກັນໄວ້) ທັນທີ ແລະ ລໍຖ້າ admin ອະນຸມັດ. ຖ້າຖືກປະຕິເສດ ເງິນຈະຄືນ
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAccount } from '../hooks/useAccount.js'
import { useWithdrawals } from '../hooks/useWithdrawals.js'
import { WithdrawIcon } from './Icons.jsx'
import { formatDateTime, formatThb } from '../lib/format.js'
import { useWithdrawFeePct } from '../context/SiteSettingsContext.jsx'

const STATUS_LABEL = { pending: 'รออนุมัติ', approved: 'สำเร็จ', rejected: 'ปฏิเสธ (คืนเงินแล้ว)' }
const REFRESH_MS = 15_000
const MIN_WITHDRAW = 100 // ຖອນຂັ້ນຕ່ຳ (ກວດຢູ່ໜ້າເວັບ)
const MIN_DEPOSIT = 100 // ສະແດງໃຫ້ຮູ້ເທົ່ານັ້ນ
// ຄ່າທຳນຽມ: % ມາຈາກ site_settings (admin ປ່ຽນໄດ້). ຖານຂໍ້ມູນຄິດໄລ່ຄ່າຈິງຕອນສົ່ງຄຳຂໍ (migration 023)
const feeOf = (n, pct) => Math.round(n * pct) / 100
const pctText = (pct) => `${Number(pct).toLocaleString('th-TH', { maximumFractionDigits: 2 })}%`
const STEPS = [
  'กรอกจำนวนเงินที่จะทำการถอน',
  'ตรวจสอบจำนวนเงิน ค่าธรรมเนียม และยอดที่จะได้รับให้ถูกต้อง',
  'กดยืนยันเพื่อทำการถอน',
  'รอแอดมินอนุมัติ เงินจะถูกหักทันทีและคืนให้หากถูกปฏิเสธ',
]

// ຕົວເລກແບບ 19,998.33 (ບໍ່ມີ ฿) ສຳລັບຕໍ່ທ້າຍດ້ວຍ THB
const plain = (n) => Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function WithdrawPanel() {
  const { account, error: accountError, reload: reloadAccount } = useAccount()
  const { withdrawals, error: listError, reload: reloadList } = useWithdrawals()
  const feePct = useWithdrawFeePct()
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const cash = account?.cash ?? 0
  const pending = (withdrawals ?? []).filter((w) => w.status === 'pending')
  const pendingTotal = pending.reduce((sum, w) => sum + Number(w.amount_thb), 0)
  const value = Number(amount)
  const valid = value >= MIN_WITHDRAW && value <= cash
  const canSubmit = !busy && account && valid
  const fee = valid ? feeOf(value, feePct) : 0

  // ມີຄຳຂໍລໍຖ້າຢູ່ → ກວດຄືນເປັນໄລຍະ ເພື່ອໃຫ້ສະຖານະອັບເດດເມື່ອ admin ຕັດສິນ
  useEffect(() => {
    if (pending.length === 0) return
    const timer = setInterval(() => {
      reloadList()
      reloadAccount()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [pending.length, reloadList, reloadAccount])

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { data, error } = await supabase.rpc('request_withdrawal', { p_amount: value })
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    // ໃຊ້ຄ່າທຳນຽມທີ່ຖານຂໍ້ມູນຄິດໄລ່ຈິງ (ເຜື່ອ admin ຫາກໍປ່ຽນ %)
    const realFee = data?.fee_thb != null ? Number(data.fee_thb) : fee
    setMessage({
      type: 'ok',
      text: `ส่งคำขอถอน ${formatThb(value)} แล้ว (ค่าธรรมเนียม ${formatThb(realFee)} · ได้รับ ${formatThb(value - realFee)}) รอผู้ดูแลระบบอนุมัติ`,
    })
    setAmount('')
    reloadAccount()
    reloadList()
  }

  return (
    <div className="topup wallet">
      {/* ຍອດເງິນໃຫຍ່ */}
      <section className="wallet-hero">
        <span className="muted small">ยอดเงินคงเหลือ</span>
        <div className="wallet-amount">
          {account ? plain(cash) : '—'} <span>THB</span>
        </div>
      </section>

      <section className="card">
        {/* ກ່ອງຂໍ້ມູນ */}
        <dl className="wallet-info">
          <div>
            <dt>ยอดที่ใช้ได้</dt>
            <dd>{account ? plain(cash) : '—'} THB</dd>
          </div>
          {pendingTotal > 0 && (
            <div>
              <dt>รออนุมัติถอน</dt>
              <dd className="wallet-pending">{plain(pendingTotal)} THB</dd>
            </div>
          )}
          <div>
            <dt>ถอนขั้นต่ำ</dt>
            <dd>{plain(MIN_WITHDRAW)} THB</dd>
          </div>
          <div>
            <dt>ค่าธรรมเนียมถอน</dt>
            <dd>{pctText(feePct)}</dd>
          </div>
          <div>
            <dt>ฝากขั้นต่ำ</dt>
            <dd>{plain(MIN_DEPOSIT)} THB</dd>
          </div>
        </dl>
        {accountError && <p className="msg error">{accountError}</p>}

        {/* ແຖບ ຝາກ / ຖອນ */}
        <div className="wallet-head">
          <h2>
            <span className="wallet-head-icon">
              <WithdrawIcon size={20} />
            </span>
            ทรัพย์สิน
          </h2>
          <div className="wallet-switch" role="tablist" aria-label="ฝากหรือถอน">
            <Link to="/topup" role="tab" aria-selected="false">
              ฝาก
            </Link>
            <span role="tab" aria-selected="true" className="active">
              ถอน
            </span>
          </div>
        </div>

        <h3 className="wallet-steps-title">ขั้นตอนการถอนเงิน</h3>
        <ol className="wallet-steps">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>

        {/* ຟອມຖອນ */}
        <form onSubmit={handleSubmit}>
          <label className="topup-amount">
            <span className="topup-currency" aria-hidden="true">฿</span>
            <input
              type="number"
              min={MIN_WITHDRAW}
              step="0.01"
              max={cash || undefined}
              inputMode="decimal"
              placeholder="0.00"
              aria-label="จำนวนเงินที่จะถอน (บาท)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          {amount !== '' && value < MIN_WITHDRAW && <p className="msg error">ถอนขั้นต่ำ {formatThb(MIN_WITHDRAW)}</p>}
          {value > cash && <p className="msg error">จำนวนเกินเงินสดที่มี</p>}

          <dl className="withdraw-bill">
            <div>
              <dt>ค่าธรรมเนียม {pctText(feePct)}</dt>
              <dd className="withdraw-fee">{valid ? `−${formatThb(fee)}` : '—'}</dd>
            </div>
            <div>
              <dt>คงเหลือหลังถอน</dt>
              <dd>{account && valid ? formatThb(cash - value) : '—'}</dd>
            </div>
          </dl>
          <div className="topup-summary">
            <span className="muted">ยอดที่จะได้รับ</span>
            <strong>{valid ? formatThb(value - fee) : '—'}</strong>
          </div>

          <button className="btn-primary topup-btn wallet-submit withdraw-submit" disabled={!canSubmit}>
            {busy ? 'กำลังส่งคำขอ...' : 'ยืนยันถอนเงิน'}
          </button>
          {message && <p className={`msg ${message.type}`}>{message.text}</p>}
        </form>
      </section>

      <section className="card">
        <h2 className="topup-title">ประวัติการถอน</h2>
        {listError && <p className="msg error">{listError}</p>}
        {!withdrawals && !listError && <p className="muted">กำลังโหลด...</p>}
        {withdrawals?.length === 0 && <p className="muted">ยังไม่มีการถอน</p>}
        {withdrawals?.length > 0 && (
          <ul className="topup-history">
            {withdrawals.map((w) => (
              <li key={w.id}>
                <div>
                  <strong>{formatThb(w.amount_thb)}</strong>
                  <span className="muted small">
                    {formatDateTime(w.created_at)}
                    {Number(w.fee_thb) > 0 &&
                      ` · ค่าธรรมเนียม ${formatThb(w.fee_thb)} · ได้รับ ${formatThb(w.amount_thb - w.fee_thb)}`}
                    {w.admin_note && ` · ${w.admin_note}`}
                  </span>
                </div>
                <span className={`tag ${w.status}`}>{STATUS_LABEL[w.status] ?? w.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
