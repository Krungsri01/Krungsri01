// ກ່ອງແຊັດ (ໃຊ້ທັງຝັ່ງຜູ້ໃຊ້ ແລະ ຝັ່ງ admin) · ສົ່ງຂໍ້ຄວາມ ແລະ/ຫຼື ຮູບ (migration 024)
import { useEffect, useRef, useState } from 'react'
import { useChat } from '../hooks/useChat.js'
import { chatImageUrl, uploadChatImage } from '../lib/chatImages.js'
import { MAX_INPUT_BYTES } from '../lib/shrinkImage.js'
import ImageViewer from './ImageViewer.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'

const MAX_LENGTH = 2000
// ຄຳທັກທາຍສຳຮອງ: ປົກກະຕິເຊີບເວີບັນທຶກໃຫ້ (migration 027, chat_greet)
// ສະແດງອັນນີ້ສະເພາະຕອນເອີ້ນເຊີບເວີບໍ່ສຳເລັດ (ເຊັ່ນ ຍັງບໍ່ໄດ້ແລ່ນ migration)
const GREETING = 'สวัสดีค่ะ ไม่ทราบว่าลูกค้าต้องการติดต่อด้านไหนคะ'

const timeOf = (d) => new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
const dayOf = (d) => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

// ຮູບໃນຟອງແຊັດ: ຂໍ signed URL ແລ້ວສະແດງ, ກົດ → ເບິ່ງເຕັມຈໍໃນໜ້ານີ້ (ມີປຸ່ມ ✕ ປິດ)
function ChatImage({ path, onLoad }) {
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  const [viewing, setViewing] = useState(false)
  useEffect(() => {
    let alive = true
    chatImageUrl(path)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [path])
  if (failed) return <div className="bubble-img-missing muted small">โหลดรูปไม่ได้</div>
  if (!url) return <div className="bubble-img-loading" aria-label="กำลังโหลดรูป" />
  return (
    <>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="bubble-img"
        onClick={(e) => {
          e.preventDefault()
          setViewing(true)
        }}
      >
        <img src={url} alt="รูปในแชท" onLoad={onLoad} />
      </a>
      <ImageViewer src={viewing ? url : null} alt="รูปในแชท" onClose={() => setViewing(false)} />
    </>
  )
}

export default function ChatBox({ roomUserId, role, title, subtitle, onBack, onClose }) {
  const { messages: dbMessages, error, connected, send, removeImage, clear, greetFailed } = useChat(roomUserId, role)
  const [clearing, setClearing] = useState(false)
  // ເວລາທີ່ເຂົ້າຫ້ອງ → ຄຳທັກທາຍຢູ່ຕໍ່ຈາກຂໍ້ຄວາມເກົ່າ ແລະ ກ່ອນຂໍ້ຄວາມໃໝ່
  const [enteredAt] = useState(() => new Date().toISOString())
  const messages =
    dbMessages && role === 'user' && greetFailed
      ? [
          ...dbMessages.filter((m) => m.created_at <= enteredAt),
          { id: 'greeting', sender: 'admin', body: GREETING, created_at: enteredAt, read_at: null },
          ...dbMessages.filter((m) => m.created_at > enteredAt),
        ]
      : dbMessages
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [picked, setPicked] = useState(null) // { file, preview } ຮູບທີ່ເລືອກ ລໍຖ້າສົ່ງ
  const bodyRef = useRef(null)
  const fileRef = useRef(null)

  const me = role // ຂໍ້ຄວາມທີ່ sender === me ຢູ່ເບື້ອງຂວາ

  // ເລື່ອນລົງລຸ່ມສຸດທຸກຄັ້ງທີ່ມີຂໍ້ຄວາມໃໝ່ (ເລື່ອນສະເພາະໃນກ່ອງແຊັດ ບໍ່ດຶງທັງໜ້າ)
  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages?.length])

  // ຮູບໂຫຼດແລ້ວຄວາມສູງປ່ຽນ → ເລື່ອນລົງອີກ ຖ້າຢູ່ໃກ້ລຸ່ມສຸດ
  function stickToBottom() {
    const el = bodyRef.current
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 400) el.scrollTop = el.scrollHeight
  }

  // ຄືນໜ່ວຍຄວາມຈຳຂອງຮູບຕົວຢ່າງ
  useEffect(() => () => picked && URL.revokeObjectURL(picked.preview), [picked])

  function pickImage(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // ເລືອກຮູບເດີມຊ້ຳໄດ້
    if (!file) return
    if (!file.type.startsWith('image/')) return setSendError('ต้องเป็นไฟล์รูปภาพ')
    if (file.size > MAX_INPUT_BYTES) return setSendError('ไฟล์ใหญ่เกิน 50 MB')
    setSendError(null)
    setPicked({ file, preview: URL.createObjectURL(file) })
  }

  // admin ລຶບຮູບ (ຖາມຢືນຢັນກ່ອນ ເພາະລຶບແລ້ວກູ້ຄືນບໍ່ໄດ້)
  async function handleDeleteImage(id) {
    if (!window.confirm('ลบรูปนี้? ทั้งสองฝ่ายจะไม่เห็นรูปนี้อีก และกู้คืนไม่ได้')) return
    setDeletingId(id)
    setSendError(null)
    try {
      await removeImage(id)
    } catch (err) {
      setSendError(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  // admin ລ້າງແຊັດທັງຫ້ອງ (ຖາມຢືນຢັນກ່ອນ ເພາະກູ້ຄືນບໍ່ໄດ້)
  const [askClear, setAskClear] = useState(false)
  const [clearError, setClearError] = useState(null)
  async function confirmClear() {
    setClearing(true)
    setClearError(null)
    try {
      await clear()
      setAskClear(false)
    } catch (err) {
      setClearError(err.message)
    } finally {
      setClearing(false)
    }
  }

  const canSend = !sending && (text.trim() !== '' || picked)

  async function handleSend(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body && !picked) return
    setSending(true)
    setSendError(null)
    try {
      const imagePath = picked ? await uploadChatImage(roomUserId, picked.file) : null
      await send(body, imagePath)
      setText('')
      setPicked(null)
    } catch (err) {
      setSendError(err.message)
    } finally {
      setSending(false)
    }
  }

  // Enter = ສົ່ງ, Shift+Enter = ຂຶ້ນແຖວໃໝ່
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      handleSend(e)
    }
  }

  // ຂໍ້ຄວາມສຸດທ້າຍຂອງຂ້ອຍທີ່ອີກຝ່າຍອ່ານແລ້ວ → ສະແດງ "อ่านแล้ว"
  const lastMine = dbMessages?.filter((m) => m.sender === me).at(-1)

  return (
    <section className="card chat">
      <header className="chat-head">
        {/* ປຸ່ມກັບໄປລາຍຊື່ຫ້ອງ (ຫຼັງບ້ານເທິງມືຖື) */}
        {onBack && (
          <button type="button" className="chat-back" onClick={onBack} aria-label="กลับไปรายชื่อห้องแชท">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
        )}
        <div className="chat-head-text">
          <h2>{title}</h2>
          {subtitle && <div className="muted small">{subtitle}</div>}
        </div>
        <span className={`chat-status ${connected ? 'on' : ''}`}>
          <span className="live-dot" /> <span className="chat-status-text">{connected ? 'เชื่อมต่อแล้ว' : 'กำลังเชื่อมต่อ...'}</span>
        </span>
        {role === 'admin' && dbMessages?.length > 0 && (
          <button
            type="button"
            className="chat-clear"
            onClick={() => {
              setClearError(null)
              setAskClear(true)
            }}
          >
            ล้างแชท
          </button>
        )}
        {/* ປຸ່ມປິດແຊັດ (ແຊັດທີ່ເປີດຈາກຄຳຂໍຝາກ/ຖອນ) */}
        {onClose && (
          <button type="button" className="chat-close" onClick={onClose} aria-label="ปิดแชท">
            ✕
          </button>
        )}
      </header>

      <div className="chat-body" aria-live="polite" ref={bodyRef}>
        {error && <p className="msg error">{error}</p>}
        {!messages && <p className="muted center">กำลังโหลด...</p>}
        {messages?.length === 0 && (
          <p className="muted center chat-empty">
            {role === 'user' ? 'เริ่มพูดคุยกับเจ้าหน้าที่ได้เลย' : 'ยังไม่มีข้อความในห้องนี้'}
          </p>
        )}
        {messages?.map((m, i) => {
          const newDay = i === 0 || dayOf(m.created_at) !== dayOf(messages[i - 1].created_at)
          const mine = m.sender === me
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day">{dayOf(m.created_at)}</div>}
              <div className={`bubble-row ${mine ? 'mine' : 'theirs'}`}>
                <div className="bubble">
                  {!mine && <div className="bubble-from">{m.sender === 'admin' ? 'เจ้าหน้าที่' : 'ผู้ใช้'}</div>}
                  {m.image_path && (
                    <div className="bubble-img-wrap">
                      <ChatImage path={m.image_path} onLoad={stickToBottom} />
                      {role === 'admin' && (
                        <button
                          type="button"
                          className="bubble-img-del"
                          onClick={() => handleDeleteImage(m.id)}
                          disabled={deletingId === m.id}
                          aria-label="ลบรูป"
                          title="ลบรูป"
                        >
                          {deletingId === m.id ? (
                            '…'
                          ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                            </svg>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                  {!m.image_path && m.image_removed && <div className="bubble-img-removed">รูปภาพถูกลบแล้ว</div>}
                  {m.body && <div className="bubble-text">{m.body}</div>}
                  <div className="bubble-time">
                    {timeOf(m.created_at)}
                    {mine && m.id === lastMine?.id && m.read_at && ' · อ่านแล้ว'}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {picked && (
        <div className="chat-picked">
          <img src={picked.preview} alt="รูปที่เลือก" />
          <span className="muted small">{sending ? 'กำลังส่งรูป...' : 'พร้อมส่งรูปนี้'}</span>
          <button type="button" className="chat-picked-x" onClick={() => setPicked(null)} disabled={sending} aria-label="ยกเลิกรูป">
            ✕
          </button>
        </div>
      )}
      <form className="chat-input" onSubmit={handleSend}>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} />
        <button
          type="button"
          className="chat-attach"
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          aria-label="แนบรูป"
          title="แนบรูป"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        </button>
        <textarea
          rows={1}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="พิมพ์ข้อความ..."
          aria-label="ข้อความ"
          enterKeyHint="send"
        />
        <button className="btn-primary chat-send" disabled={!canSend} aria-label="ส่ง">
          {sending ? (
            '...'
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2 11 13" />
              <path d="M22 2 15 22l-4-9-9-4 20-7z" />
            </svg>
          )}
        </button>
      </form>
      {sendError && <p className="msg error">{sendError}</p>}

      {role === 'admin' && (
        <ConfirmDialog
          open={askClear}
          title="ล้างแชทห้องนี้"
          message={`ลบข้อความและรูปทั้งหมดในแชทของ ${title} ถาวร กู้คืนไม่ได้ การล้างจะถูกบันทึกไว้`}
          confirmText="ล้างแชท"
          busy={clearing}
          error={clearError}
          onConfirm={confirmClear}
          onCancel={() => setAskClear(false)}
        />
      )}
    </section>
  )
}
