// ກ່ອງແຊັດໃນຫຼັງບ້ານ: ລາຍຊື່ຫ້ອງແຊັດ (ຊ້າຍ) + ຫ້ອງທີ່ເລືອກ (ຂວາ)
// ລາຍຊື່ອັບເດດແບບ real-time: ມີຂໍ້ຄວາມໃໝ່ຈາກໃຜກໍຕາມ → ໂຫຼດລາຍຊື່ຄືນ
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import ChatBox from './ChatBox.jsx'
import { fullName } from '../lib/format.js'
import { clearChat } from '../lib/chatImages.js'
import ConfirmDialog from './ConfirmDialog.jsx'

const shortTime = (d) => {
  const date = new Date(d)
  const sameDay = date.toDateString() === new Date().toDateString()
  return sameDay
    ? date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}

export default function AdminMessages({ onCountChange, openUser }) {
  const [chats, setChats] = useState(null)
  const [error, setError] = useState(null)
  const [selectedId, setSelectedId] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_chats')
    setError(error?.message ?? null)
    setChats(data ?? [])
  }, [])

  useEffect(() => {
    load()
    // admin ອ່ານໄດ້ທຸກແຖວ (RLS) → ຟັງທຸກການປ່ຽນແປງໃນ chat_messages
    const channel = supabase
      .channel('admin-chat-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [load])

  // ລ້າງແຊັດທຸກຫ້ອງ (ລຶບຂໍ້ຄວາມ ແລະ ຮູບທັງໝົດ) ເພື່ອບໍ່ໃຫ້ພື້ນທີ່ເຕັມ
  const [askClearAll, setAskClearAll] = useState(false)
  const [clearingAll, setClearingAll] = useState(false)
  const [clearError, setClearError] = useState(null)
  async function confirmClearAll() {
    setClearingAll(true)
    setClearError(null)
    try {
      await clearChat(null)
      setAskClearAll(false)
      setSelectedId(null)
      load()
    } catch (err) {
      setClearError(err.message)
    } finally {
      setClearingAll(false)
    }
  }

  const unreadTotal =chats?.reduce((n, c) => n + Number(c.unread), 0) ?? 0
  useEffect(() => {
    onCountChange?.(unreadTotal)
  }, [unreadTotal, onCountChange])

  // ເປີດຈາກໜ້າອື່ນ (ເຊັ່ນ ຄຳຂໍຖອນເງິນ) → ເລືອກຫ້ອງຂອງຄົນນັ້ນ
  useEffect(() => {
    if (!openUser) return
    setSelectedId(openUser.user_id)
    // ຈໍແຄບ ຫ້ອງແຊັດຢູ່ລຸ່ມລາຍຊື່ → ເລື່ອນລົງໄປຫາຫ້ອງໃຫ້ເລີຍ
    const id = setTimeout(() => {
      const room = document.querySelector('.admin-chat > :last-child')
      if (room) window.scrollTo({ top: room.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' })
    }, 400)
    return () => clearTimeout(id)
  }, [openUser])

  // ລູກຄ້າຍັງບໍ່ເຄີຍສົ່ງຂໍ້ຄວາມ → ບໍ່ມີໃນລາຍຊື່ ແຕ່ຍັງເປີດຫ້ອງໃຫ້ admin ທັກກ່ອນໄດ້
  const selected =
    chats?.find((c) => c.user_id === selectedId) ??
    (openUser?.user_id === selectedId ? { user_id: openUser.user_id, name: openUser.name } : null)

  return (
    <div className={`admin-chat ${selected ? 'has-room' : ''}`}>
      <section className="card chat-list-card">
        <div className="card-head">
          <h2>ห้องแชท</h2>
          {chats?.length > 0 && (
            <button
              type="button"
              className="chat-clear"
              onClick={() => {
                setClearError(null)
                setAskClearAll(true)
              }}
            >
              ล้างแชททั้งหมด
            </button>
          )}
        </div>
        {error && <p className="msg error">{error}</p>}
        {!chats && <p className="muted">กำลังโหลด...</p>}
        {chats?.length === 0 && <p className="muted">ยังไม่มีผู้ใช้ส่งข้อความ</p>}
        {chats?.length > 0 && (
          <ul className="chat-list">
            {chats.map((c) => (
              <li key={c.user_id}>
                <button
                  className={`chat-list-item ${c.user_id === selectedId ? 'active' : ''}`}
                  onClick={() => setSelectedId(c.user_id)}
                >
                  <div className="chat-list-top">
                    <span className="chat-list-email">{fullName(c)}</span>
                    <span className="muted small">{shortTime(c.last_at)}</span>
                  </div>
                  <div className="chat-list-bottom">
                    <span className="muted small chat-list-preview">
                      {c.last_sender === 'admin' ? 'คุณ: ' : ''}
                      {c.last_body || 'รูปภาพ'}
                    </span>
                    {Number(c.unread) > 0 && <span className="badge">{c.unread}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selected ? (
        // key = ຫ້ອງ → ປ່ຽນຫ້ອງແລ້ວ ChatBox ເລີ່ມໃໝ່ (ບໍ່ປົນຂໍ້ຄວາມຫ້ອງເກົ່າ)
        <ChatBox
          key={selected.user_id}
          roomUserId={selected.user_id}
          role="admin"
          title={selected.name ?? fullName(selected)}
          subtitle="แชทกับผู้ใช้"
          onBack={() => setSelectedId(null)}
        />
      ) : (
        <section className="card chat-placeholder">
          <p className="muted center">เลือกห้องแชทด้านซ้ายเพื่อเริ่มตอบ</p>
        </section>
      )}

      <ConfirmDialog
        open={askClearAll}
        title="ล้างแชททั้งหมด"
        message={`ลบข้อความและรูปในแชททุกห้อง (${chats?.length ?? 0} ห้อง) ถาวร กู้คืนไม่ได้ การล้างจะถูกบันทึกไว้`}
        confirmText="ล้างแชททั้งหมด"
        requireText="ล้างแชท"
        busy={clearingAll}
        error={clearError}
        onConfirm={confirmClearAll}
        onCancel={() => setAskClearAll(false)}
      />
    </div>
  )
}
