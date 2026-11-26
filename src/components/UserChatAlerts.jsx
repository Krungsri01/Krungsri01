// ປ້າຍເດັ້ງເຕືອນສຳລັບລູກຄ້າ (ທຸກໜ້າ): ເຈົ້າໜ້າທີ່ສົ່ງແຊັດມາຫາ
// ຟັງ INSERT ໃນ chat_messages ຂອງຫ້ອງຕົນເອງ (RLS ໃຫ້ອ່ານແຕ່ຫ້ອງຕົນເອງ) · sender = 'admin'
// ຢູ່ໜ້າ /contact (ເປີດແຊັດຢູ່ແລ້ວ) → ບໍ່ຕ້ອງເຕືອນ · ກົດປ້າຍ → ໄປໜ້າແຊັດ
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useIsAdmin } from '../hooks/useIsAdmin.js'
import { supabase } from '../lib/supabase.js'
import { chime } from './AdminAlerts.jsx'

const SHOW_MS = 10_000
const MAX_ALERTS = 3
const CHAT_PATH = '/contact'

export default function UserChatAlerts() {
  const { user } = useAuth()
  const userId = user?.id
  const isAdmin = useIsAdmin()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [alerts, setAlerts] = useState([])
  // ອ່ານ pathname ປັດຈຸບັນໃນ callback ຂອງ realtime ໂດຍບໍ່ຕ້ອງສະໝັກໃໝ່ທຸກຄັ້ງທີ່ປ່ຽນໜ້າ
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  const dismiss = useCallback((id) => setAlerts((prev) => prev.filter((a) => a.id !== id)), [])

  // ເຂົ້າໜ້າແຊັດແລ້ວ → ເກັບປ້າຍທັງໝົດ
  useEffect(() => {
    if (pathname === CHAT_PATH) setAlerts([])
  }, [pathname])

  useEffect(() => {
    // ລໍຖ້າຮູ້ວ່າເປັນ admin ຫຼືບໍ່ (null) · admin ມີ AdminAlerts ຂອງຕົນເອງ
    if (!userId || isAdmin !== false) return
    const channel = supabase
      .channel(`user-chat-alerts-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `user_id=eq.${userId}` },
        ({ new: m }) => {
          if (m.sender !== 'admin' || pathRef.current === CHAT_PATH) return
          const text = m.body ? (m.body.length > 80 ? `${m.body.slice(0, 80)}…` : m.body) : '[รูปภาพ]'
          const id = m.id
          setAlerts((prev) => (prev.some((a) => a.id === id) ? prev : [...prev, { id, text }].slice(-MAX_ALERTS)))
          setTimeout(() => dismiss(id), SHOW_MS)
          chime()
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, isAdmin, dismiss])

  if (alerts.length === 0) return null

  return (
    <div className="admin-alerts user-chat-alerts" role="status" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.id} className="admin-alert is-chat">
          <button
            type="button"
            className="admin-alert-body"
            onClick={() => {
              setAlerts([])
              navigate(CHAT_PATH)
            }}
          >
            <span className="admin-alert-icon" aria-hidden="true">
              💬
            </span>
            <span>
              <strong>ข้อความใหม่จากเจ้าหน้าที่</strong>
              <span className="admin-alert-detail">{a.text}</span>
              <span className="user-chat-alert-cta">กดเพื่อเปิดแชท</span>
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
