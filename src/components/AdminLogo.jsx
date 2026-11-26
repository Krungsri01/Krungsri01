// ຫຼັງບ້ານ: ປ່ຽນຊື່ເວັບ ແລະ ໂລໂກ້ — ບັນທຶກແລ້ວປ່ຽນທຸກໜ້າ (navbar, favicon, ຊື່ແທັບ) ຂອງທຸກຄົນທັນທີ
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { SITE_IMAGES_BUCKET } from '../hooks/useSitePage.js'
import { shrinkImage } from '../lib/shrinkImage.js'
import { DEFAULT_SITE_NAME, useSiteSettings } from '../context/SiteSettingsContext.jsx'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
const MAX_BYTES = 2 * 1024 * 1024 // ໂລໂກ້ທີ່ໃຫຍ່ກວ່ານີ້ຈະຖືກຫຍໍ້ກ່ອນອັບໂຫຼດ (ໂຫຼດໄວທຸກໜ້າ)

export default function AdminLogo() {
  const { logoPath, logoUrl, siteName, reload } = useSiteSettings()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'error', text }

  // ຊື່ເວັບ
  const [nameInput, setNameInput] = useState(siteName)
  const [nameBusy, setNameBusy] = useState(false)
  const [nameMsg, setNameMsg] = useState(null)
  useEffect(() => setNameInput(siteName), [siteName])
  const trimmedName = nameInput.trim()
  const nameDirty = trimmedName !== siteName

  async function saveName(value) {
    setNameBusy(true)
    setNameMsg(null)
    const { error } = await supabase.rpc('admin_set_site_name', { p_name: value })
    if (!error) await reload()
    setNameBusy(false)
    setNameMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: 'เปลี่ยนชื่อเว็บแล้ว ผู้ใช้ทุกคนจะเห็นชื่อใหม่ทันที' })
  }

  // ຕັ້ງ path ໃໝ່ (ຫຼື null) ແລ້ວລຶບໄຟລ໌ເກົ່າ (ບໍ່ສຳຄັນຖ້າລຶບບໍ່ສຳເລັດ)
  async function apply(newPath, okText) {
    const oldPath = logoPath
    const { error } = await supabase.rpc('admin_set_logo', { p_path: newPath })
    if (error) {
      if (newPath) await supabase.storage.from(SITE_IMAGES_BUCKET).remove([newPath])
      setMsg({ type: 'error', text: error.message })
      return
    }
    if (oldPath && oldPath !== newPath) await supabase.storage.from(SITE_IMAGES_BUCKET).remove([oldPath])
    await reload()
    setMsg({ type: 'ok', text: okText })
  }

  async function handleFile(e) {
    const original = e.target.files?.[0]
    e.target.value = ''
    if (!original) return
    if (!ACCEPT.split(',').includes(original.type)) {
      setMsg({ type: 'error', text: 'รองรับ PNG, JPG, WEBP หรือ GIF' })
      return
    }
    setBusy(true)
    setMsg(null)
    let file
    try {
      file = await shrinkImage(original, { maxBytes: MAX_BYTES, maxDim: 1024 })
    } catch (err) {
      setBusy(false)
      setMsg({ type: 'error', text: err.message })
      return
    }
    const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
    const path = `logo/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage
      .from(SITE_IMAGES_BUCKET)
      .upload(path, file, { contentType: file.type, cacheControl: '31536000' })
    if (error) {
      setBusy(false)
      setMsg({ type: 'error', text: `อัปโหลดไม่สำเร็จ: ${error.message}` })
      return
    }
    await apply(path, 'เปลี่ยนโลโก้แล้ว ผู้ใช้ทุกคนจะเห็นโลโก้ใหม่ทันที')
    setBusy(false)
  }

  async function resetLogo() {
    setBusy(true)
    setMsg(null)
    await apply(null, 'กลับไปใช้โลโก้เริ่มต้นแล้ว')
    setBusy(false)
  }

  return (
    <>
    <section className="card logo-editor">
      <div className="card-head">
        <h2>ชื่อเว็บไซต์</h2>
      </div>
      <p className="muted small">ใช้ที่แถบด้านบนทุกหน้า ชื่อแท็บเบราว์เซอร์ และข้อความในหน้าต่างๆ</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (trimmedName && nameDirty) saveName(trimmedName)
        }}
      >
        <label className="field">
          <span>ชื่อเว็บ (1–40 ตัวอักษร)</span>
          <input value={nameInput} maxLength={40} onChange={(e) => setNameInput(e.target.value)} placeholder={DEFAULT_SITE_NAME} />
        </label>
        {nameMsg && <p className={`msg ${nameMsg.type === 'ok' ? 'ok' : 'error'}`}>{nameMsg.text}</p>}
        <div className="dialog-actions">
          {siteName !== DEFAULT_SITE_NAME && (
            <button type="button" className="btn-reject" onClick={() => saveName(DEFAULT_SITE_NAME)} disabled={nameBusy}>
              ใช้ชื่อเริ่มต้น
            </button>
          )}
          <button type="submit" className="btn-buy" disabled={nameBusy || !trimmedName || !nameDirty}>
            {nameBusy ? 'กำลังบันทึก...' : 'บันทึกชื่อ'}
          </button>
        </div>
      </form>
    </section>

    <section className="card logo-editor">
      <div className="card-head">
        <h2>โลโก้เว็บไซต์</h2>
      </div>
      <p className="muted small">ใช้ที่แถบด้านบนทุกหน้า และไอคอนบนแท็บเบราว์เซอร์ · ใช้รูปทรงไหนก็ได้ (แสดงตามสัดส่วนจริง) · ไฟล์ใหญ่จะถูกย่อให้อัตโนมัติ</p>

      <div className="logo-preview">
        {logoUrl ? <img src={logoUrl} alt="โลโก้ปัจจุบัน" /> : <span className="brand-coin logo-preview-coin" aria-hidden="true" />}
        <div>
          <div className="small muted">ตัวอย่างบนแถบด้านบน</div>
          <div className="brand logo-preview-bar">
            {logoUrl ? <img src={logoUrl} alt="" className="brand-logo" /> : <span className="brand-coin" aria-hidden="true" />}
            {siteName}
          </div>
        </div>
      </div>

      {msg && <p className={`msg ${msg.type === 'ok' ? 'ok' : 'error'}`}>{msg.text}</p>}

      <div className="dialog-actions">
        {logoPath && (
          <button type="button" className="btn-reject" onClick={resetLogo} disabled={busy}>
            ใช้โลโก้เริ่มต้น
          </button>
        )}
        <label className={`btn-buy upload-btn ${busy ? 'disabled' : ''}`}>
          {busy ? 'กำลังบันทึก...' : logoPath ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}
          <input type="file" accept={ACCEPT} hidden disabled={busy} onChange={handleFile} />
        </label>
      </div>
    </section>
    </>
  )
}
