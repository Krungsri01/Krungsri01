// ປ້າຍເດັ້ງເຕືອນສຳລັບ admin (ທຸກໜ້າ): ມີຄົນສະໝັກ / ສົ່ງແຊັດ / ຂໍຝາກເງິນ / ຂໍຖອນເງິນ (real-time, migration 032)
//   + ລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ ທີ່ລໍອະນຸມັດ (ຖາມທຸກ 5 ວິ)
// ຟັງ INSERT ຂອງ 4 ຕາຕະລາງ → ສະແດງປ້າຍມຸມຂວາເທິງ + ສຽງສັ້ນ · ກົດປ້າຍ → ໄປລາຍການນັ້ນ
// RLS: admin ອ່ານໄດ້ທຸກແຖວຂອງ 4 ຕາຕະລາງນີ້ → Realtime ສົ່ງມາໃຫ້ admin ເທົ່ານັ້ນ
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsAdmin } from '../hooks/useIsAdmin.js'
import { supabase } from '../lib/supabase.js'
import { formatThb } from '../lib/format.js'

const SHOW_MS = 12_000
const MAX_ALERTS = 4

// ສຽງແຈ້ງເຕືອນສັ້ນໆ (ສ້າງດ້ວຍ Web Audio, ບໍ່ຕ້ອງມີໄຟລ໌ສຽງ)
// browser ອາດບລັອກສຽງຈົນກວ່າຈະກົດໜ້າເວັບຄັ້ງໜຶ່ງ → ບລັອກກໍບໍ່ເປັນຫຍັງ ປ້າຍຍັງຂຶ້ນ
let audioCtx = null
export function chime() {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)()
    const t = audioCtx.currentTime
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t + i * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.18, t + i * 0.12 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.35)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(t + i * 0.12)
      osc.stop(t + i * 0.12 + 0.4)
    }
  } catch {
    // ບໍ່ມີສຽງກໍບໍ່ເປັນຫຍັງ
  }
}

const KIND = {
  signup: { icon: '👤', title: 'มีผู้สมัครใหม่' },
  chat: { icon: '💬', title: 'ข้อความใหม่' },
  topup: { icon: '⬇', title: 'คำขอฝากเงินใหม่' },
  withdraw: { icon: '⬆', title: 'คำขอถอนเงินใหม่' },
  timed: { icon: '⏱', title: 'รายการซื้อรออนุมัติ' },
}

// timed_trades ບໍ່ຢູ່ໃນ Realtime → ຖາມທຸກ 5 ວິ ຫາລາຍການເປີດທີ່ຍັງບໍ່ອະນຸມັດ (migration 039)
const TIMED_POLL_MS = 5_000

// ຊື່ຜູ້ໃຊ້ຈາກ profiles (admin ອ່ານໄດ້ທຸກແຖວ, migration 032) · ເກັບໄວ້ບໍ່ຕ້ອງຖາມຊ້ຳ
const nameCache = new Map()
const nameFromProfile = (p) => [p?.first_name, p?.last_name].filter(Boolean).join(' ') || p?.display_name || null
async function nameOf(userId) {
  if (nameCache.has(userId)) return nameCache.get(userId)
  const { data } = await supabase
    .from('profiles')
    .select('first_name, last_name, display_name')
    .eq('id', userId)
    .maybeSingle()
  const n = nameFromProfile(data) ?? 'ไม่มีชื่อ'
  nameCache.set(userId, n)
  return n
}

// ໜ້າຫຼັງບ້ານຟັງ event ນີ້ ເພື່ອໂຫຼດລາຍການໃໝ່ທັນທີ (detail = kind)
export const ADMIN_ALERT_EVENT = 'admin-alert'

// ວາງໄວ້ໃນ App → ເຕືອນ admin ທຸກໜ້າ. ບໍ່ແມ່ນ admin = ບໍ່ສະໝັກ Realtime ແລະ ບໍ່ສະແດງຫຍັງ
export default function AdminAlerts() {
  const isAdmin = useIsAdmin()
  const navigate = useNavigate()
  const [alerts, setAlerts] = useState([])

  const dismiss = useCallback((id) => setAlerts((prev) => prev.filter((a) => a.id !== id)), [])

  const push = useCallback(
    (alert) => {
      const id = `${alert.kind}-${alert.key}`
      setAlerts((prev) => (prev.some((a) => a.id === id) ? prev : [...prev, { ...alert, id }].slice(-MAX_ALERTS)))
      setTimeout(() => dismiss(id), SHOW_MS)
      chime()
      window.dispatchEvent(new CustomEvent(ADMIN_ALERT_EVENT, { detail: alert.kind }))
    },
    [dismiss],
  )

  useEffect(() => {
    if (!isAdmin) return
    const channel = supabase
      .channel('admin-alerts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'profiles' }, ({ new: p }) => {
        const n = nameFromProfile(p) ?? 'ผู้สมัครใหม่'
        nameCache.set(p.id, n)
        push({ kind: 'signup', key: p.id, userId: p.id, name: n, detail: `${n} · รออนุมัติ` })
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, async ({ new: m }) => {
        if (m.sender !== 'user') return // ຂໍ້ຄວາມຂອງ admin ເອງ / ຄຳທັກທາຍອັດຕະໂນມັດ ບໍ່ຕ້ອງເຕືອນ
        const n = await nameOf(m.user_id)
        const text = m.body ? (m.body.length > 60 ? `${m.body.slice(0, 60)}…` : m.body) : '[รูปภาพ]'
        push({ kind: 'chat', key: m.id, userId: m.user_id, name: n, detail: `${n}: ${text}` })
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'topup_requests' }, async ({ new: r }) => {
        const n = await nameOf(r.user_id)
        push({ kind: 'topup', key: r.id, userId: r.user_id, name: n, detail: `${n} · ${formatThb(Number(r.amount_thb))}` })
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'withdrawals' }, async ({ new: r }) => {
        const n = await nameOf(r.user_id)
        push({ kind: 'withdraw', key: r.id, userId: r.user_id, name: n, detail: `${n} · ${formatThb(Number(r.amount_thb))}` })
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [isAdmin, push])

  // ລູກຄ້າເປີດ ຊື້ຂຶ້ນ/ຊື້ລົງ → ເຕືອນເທື່ອດຽວຕໍ່ລາຍການ (ລວມລາຍການທີ່ຄ້າງຢູ່ຕອນເປີດໜ້າ)
  useEffect(() => {
    if (!isAdmin) return
    const seen = new Set()
    let cancelled = false
    async function check() {
      const { data } = await supabase
        .from('timed_trades')
        .select('id, user_id, side, duration_s, cost_thb, expires_at')
        .eq('status', 'open')
        .eq('is_approved', false)
        .gt('expires_at', new Date().toISOString())
      for (const t of data ?? []) {
        if (cancelled || seen.has(t.id)) continue
        seen.add(t.id)
        const n = await nameOf(t.user_id)
        const side = t.side === 'sell' ? 'ซื้อลง' : 'ซื้อขึ้น'
        push({ kind: 'timed', key: t.id, userId: t.user_id, name: n, detail: `${n} · ${side} ${t.duration_s}S · ${formatThb(Number(t.cost_thb))}` })
      }
    }
    check()
    const timer = setInterval(check, TIMED_POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [isAdmin, push])

  // ກົດປ້າຍ → ໄປໜ້າຫຼັງບ້ານ ສ່ວນທີ່ກ່ຽວຂ້ອງ (AdminPage ອ່ານ state ນີ້)
  function onOpen(a) {
    if (a.kind === 'signup') navigate(`/admin/${a.userId}`, { state: { adminTab: 'users' } })
    else if (a.kind === 'chat') navigate('/admin', { state: { adminTab: 'messages', chatWith: { user_id: a.userId, name: a.name } } })
    else if (a.kind === 'topup') navigate('/admin', { state: { adminTab: 'topups' } })
    else if (a.kind === 'withdraw') navigate('/admin', { state: { adminTab: 'withdrawals' } })
    else if (a.kind === 'timed') navigate('/admin', { state: { adminTab: 'approvals' } })
  }

  if (alerts.length === 0) return null

  return (
    <div className="admin-alerts" role="status" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.id} className={`admin-alert is-${a.kind}`}>
          <button
            type="button"
            className="admin-alert-body"
            onClick={() => {
              dismiss(a.id)
              onOpen(a)
            }}
          >
            <span className="admin-alert-icon" aria-hidden="true">
              {KIND[a.kind].icon}
            </span>
            <span>
              <strong>{KIND[a.kind].title}</strong>
              <span className="admin-alert-detail">{a.detail}</span>
            </span>
          </button>
          <button type="button" className="admin-alert-x" onClick={() => dismiss(a.id)} aria-label="ปิดการแจ้งเตือน">
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
