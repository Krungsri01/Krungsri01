// ໜ້າສຳລັບບັນຊີທີ່ຍັງບໍ່ໄດ້ຮັບອະນຸມັດ (ຫຼື ຖືກປະຕິເສດ)
// AuthContext ກວດສະຖານະໃໝ່ທຸກ 30 ວິນາທີ → ເມື່ອ admin ອະນຸມັດ ໜ້ານີ້ຈະປ່ຽນເອງ
import { useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { uploadProfilePhoto, validatePhoto } from '../lib/profilePhoto.js'
import PhotoPicker from '../components/PhotoPicker.jsx'

export default function PendingPage() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const [checking, setChecking] = useState(false)
  const rejected = profile?.status === 'rejected'
  // null = ຍັງບໍ່ມີຮູບ (ເຊັ່ນ ອັບໂຫຼດຕອນສະໝັກລົ້ມເຫຼວ). undefined = ຍັງບໍ່ໄດ້ແລ່ນ migration 011
  const needsPhoto = !rejected && profile?.photoPath === null
  const [photo, setPhoto] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState(null)

  async function handleUpload(e) {
    e.preventDefault()
    const invalid = validatePhoto(photo)
    if (invalid) {
      setPhotoError(invalid)
      return
    }
    setUploading(true)
    setPhotoError(null)
    const err = await uploadProfilePhoto(user.id, photo)
    if (err) setPhotoError(err)
    else await refreshProfile()
    setUploading(false)
  }

  async function handleCheck() {
    setChecking(true)
    await refreshProfile()
    setChecking(false)
  }

  return (
    <div className="auth-wrap">
      <section className="card auth-card pending-card">
        <div className={`pending-icon ${rejected ? 'rejected' : ''}`} aria-hidden="true">
          {rejected ? '✕' : '⏳'}
        </div>
        <h1>{rejected ? 'บัญชีไม่ได้รับการอนุมัติ' : 'รอการอนุมัติ'}</h1>
        <p className="muted">
          {rejected
            ? 'ผู้ดูแลระบบไม่ได้อนุมัติบัญชีนี้ หากคิดว่าเป็นความผิดพลาด กรุณาติดต่อผู้ดูแลระบบ'
            : 'สมัครสำเร็จแล้ว ผู้ดูแลระบบกำลังตรวจสอบบัญชีของคุณ เมื่ออนุมัติแล้วหน้านี้จะเปลี่ยนให้อัตโนมัติ'}
        </p>

        <dl className="stats pending-info">
          <dt>ชื่อ</dt>
          <dd>{profile?.displayName ?? '—'}</dd>
          <dt>อีเมล</dt>
          <dd>{user?.email}</dd>
        </dl>

        {needsPhoto && (
          <form className="pending-photo" onSubmit={handleUpload}>
            <p className="msg error">ยังไม่มีรูปถ่ายบัตรประชาชน กรุณาอัปโหลดรูปเพื่อให้ผู้ดูแลระบบตรวจสอบ</p>
            <PhotoPicker file={photo} onChange={setPhoto} label="รูปถ่ายบัตรประชาชน" required />
            {photoError && <p className="msg error">{photoError}</p>}
            <button className="btn-primary" disabled={uploading}>
              {uploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป'}
            </button>
          </form>
        )}

        {!rejected && !needsPhoto && (
          <button className="btn-primary" onClick={handleCheck} disabled={checking}>
            {checking ? 'กำลังตรวจสอบ...' : 'ตรวจสอบอีกครั้ง'}
          </button>
        )}
        <button className="btn-link" onClick={signOut}>
          ออกจากระบบ
        </button>
      </section>
    </div>
  )
}
