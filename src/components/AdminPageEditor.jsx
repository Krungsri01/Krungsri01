// ແກ້ໜ້າເນື້ອຫາ (ເຊັ່ນ ข้อกำหนด) ໃນຫຼັງບ້ານ: ຫົວຂໍ້, ຂໍ້ຄວາມ ແລະ ຮູບ
// ຮູບອັບໂຫຼດເຂົ້າ storage ທັນທີ ແຕ່ຈະສະແດງໃຫ້ຜູ້ໃຊ້ເຫັນຫຼັງກົດ "บันทึก" ເທົ່ານັ້ນ
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { SITE_IMAGES_BUCKET, siteImageUrl, useSitePage } from '../hooks/useSitePage.js'
import { formatDateTime } from '../lib/format.js'
import { shrinkImage } from '../lib/shrinkImage.js'

const MAX_IMAGES = 20
const MAX_BYTES = 5 * 1024 * 1024 // ຂີດຈຳກັດຂອງ bucket → ຮູບໃຫຍ່ກວ່ານີ້ຈະຖືກຫຍໍ້ກ່ອນອັບໂຫຼດ

export default function AdminPageEditor({ slug, heading, viewPath, titlePlaceholder }) {
  const { page, error: loadError, reload } = useSitePage(slug)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [images, setImages] = useState([])
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'error', text }

  // ເອົາຄ່າຈາກຖານຂໍ້ມູນມາໃສ່ຟອມເມື່ອໂຫຼດສຳເລັດ
  useEffect(() => {
    if (!page) return
    setTitle(page.title ?? '')
    setBody(page.body ?? '')
    setImages(Array.isArray(page.images) ? page.images : [])
  }, [page])

  const dirty =
    page && (title !== (page.title ?? '') || body !== (page.body ?? '') || JSON.stringify(images) !== JSON.stringify(page.images ?? []))

  async function handleFiles(e) {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    if (images.length + files.length > MAX_IMAGES) {
      setMsg({ type: 'error', text: `ใส่รูปได้ไม่เกิน ${MAX_IMAGES} รูป` })
      return
    }
    setUploading(true)
    setMsg(null)
    const added = []
    for (const original of files) {
      let file
      try {
        file = await shrinkImage(original, { maxBytes: MAX_BYTES, maxDim: 2400 })
      } catch (err) {
        setMsg({ type: 'error', text: `${original.name}: ${err.message}` })
        continue
      }
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
      const path = `${slug}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, file, { contentType: file.type })
      if (error) {
        setMsg({ type: 'error', text: `${file.name}: ${error.message}` })
        continue
      }
      added.push({ path, caption: '' })
    }
    setImages((prev) => [...prev, ...added])
    setUploading(false)
  }

  function updateCaption(i, caption) {
    setImages((prev) => prev.map((img, j) => (j === i ? { ...img, caption } : img)))
  }

  function move(i, dir) {
    setImages((prev) => {
      const next = [...prev]
      const j = i + dir
      if (j < 0 || j >= next.length) return prev
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  function remove(i) {
    setImages((prev) => prev.filter((_, j) => j !== i))
  }

  async function save() {
    setBusy(true)
    setMsg(null)
    const cleaned = images.map(({ path, caption }) => ({ path, caption: (caption ?? '').trim().slice(0, 200) }))
    const { error } = await supabase.rpc('admin_save_page', {
      p_slug: slug,
      p_title: title,
      p_body: body,
      p_images: cleaned,
    })
    if (error) {
      setBusy(false)
      setMsg({ type: 'error', text: error.message })
      return
    }
    // ລຶບໄຟລ໌ຮູບທີ່ເອົາອອກແລ້ວ (ບໍ່ສຳຄັນຖ້າລົ້ມເຫຼວ)
    const kept = new Set(cleaned.map((img) => img.path))
    const removed = (page.images ?? []).map((img) => img.path).filter((p) => !kept.has(p))
    if (removed.length) await supabase.storage.from(SITE_IMAGES_BUCKET).remove(removed)
    await reload()
    setBusy(false)
    setMsg({ type: 'ok', text: 'บันทึกแล้ว ผู้ใช้จะเห็นเนื้อหาใหม่ทันที' })
  }

  if (!page) return <p className="muted">กำลังโหลด...</p>

  return (
    <section className="card page-editor">
      <div className="card-head">
        <h2>{heading}</h2>
        <Link to={viewPath} className="link-gold small" target="_blank" rel="noreferrer">
          ดูหน้าจริง ↗
        </Link>
      </div>
      {page.updated_at && <p className="muted small">บันทึกล่าสุด {formatDateTime(page.updated_at)}</p>}
      {loadError && <p className="msg error">{loadError}</p>}

      <label className="field">
        <span>หัวข้อ</span>
        <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={titlePlaceholder} />
      </label>

      <label className="field">
        <span>ข้อความ (ขึ้นบรรทัดใหม่ได้)</span>
        <textarea value={body} maxLength={20000} rows={12} onChange={(e) => setBody(e.target.value)} />
        <span className="small">{body.length.toLocaleString('th-TH')} / 20,000</span>
      </label>

      <div className="field">
        <span>รูปภาพ ({images.length}/{MAX_IMAGES}) · PNG, JPG, WEBP, GIF ไม่เกิน 50 MB (รูปใหญ่จะถูกย่อให้อัตโนมัติ)</span>
        {images.length > 0 && (
          <ul className="editor-images">
            {images.map((img, i) => (
              <li key={img.path}>
                <img src={siteImageUrl(img.path)} alt="" />
                <input
                  value={img.caption ?? ''}
                  maxLength={200}
                  placeholder="คำบรรยายรูป (ไม่บังคับ)"
                  onChange={(e) => updateCaption(i, e.target.value)}
                />
                <div className="row-actions">
                  <button type="button" className="btn-reject" onClick={() => move(i, -1)} disabled={i === 0} aria-label="เลื่อนขึ้น">
                    ↑
                  </button>
                  <button type="button" className="btn-reject" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="เลื่อนลง">
                    ↓
                  </button>
                  <button type="button" className="btn-delete" onClick={() => remove(i)}>
                    ลบ
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className={`btn-adjust upload-btn ${uploading || images.length >= MAX_IMAGES ? 'disabled' : ''}`}>
          {uploading ? 'กำลังย่อและอัปโหลด...' : '+ เพิ่มรูป'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            hidden
            disabled={uploading || images.length >= MAX_IMAGES}
            onChange={handleFiles}
          />
        </label>
      </div>

      {msg && <p className={`msg ${msg.type === 'ok' ? 'ok' : 'error'}`}>{msg.text}</p>}

      <div className="dialog-actions">
        <button type="button" className="btn-buy" onClick={save} disabled={busy || uploading || !dirty}>
          {busy ? 'กำลังบันทึก...' : 'บันทึก'}
        </button>
      </div>
    </section>
  )
}
