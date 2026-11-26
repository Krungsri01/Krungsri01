// ໜ້າເຂົ້າສູ່ລະບົບ / ສະໝັກ (ຊື່ຜູ້ໃຊ້ + ລະຫັດຜ່ານ, ບັນຊີເກົ່າໃຊ້ອີເມລໄດ້)
// ກົດ "สร้างบัญชีใหม่" → ປ໊ອບອັບຖາມລະຫັດເຊີນກ່ອນ → ຖືກຈຶ່ງເຂົ້າຟອມສະໝັກ
// ສະໝັກ: ຕ້ອງໃສ່ ຊື່, ນາມສະກຸນ, ຂໍ້ມູນທະນາຄານ, ຮູບ, ຊື່ຜູ້ໃຊ້ ແລະ ລະຫັດຜ່ານ
// ລະຫັດເຊີນກວດຊ້ຳໃນເຊີບເວີ (migration 034) → ແກ້ໜ້າເວັບກໍຂ້າມບໍ່ໄດ້
import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { uploadProfilePhoto, validatePhoto } from '../lib/profilePhoto.js'
import { useAuth } from '../context/AuthContext.jsx'
import PhotoPicker from '../components/PhotoPicker.jsx'
import SiteLogo from '../components/SiteLogo.jsx'
import { useSiteName } from '../context/SiteSettingsContext.jsx'
import { USERNAME_PATTERN, loginEmail, normalizeUsername } from '../lib/username.js'

const INVITE_CODE = 'bay059'
const BANKS = [
  'ธนาคารกรุงศรีอยุธยา',
  'ธนาคารกสิกรไทย',
  'ธนาคารกรุงเทพ',
  'ธนาคารไทยพาณิชย์',
  'ธนาคารกรุงไทย',
  'ธนาคารทหารไทยธนชาต (ttb)',
  'ธนาคารออมสิน',
  'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)',
  'ธนาคารยูโอบี',
  'ธนาคารซีไอเอ็มบี ไทย',
  'ธนาคารเกียรตินาคินภัทร',
  'ธนาคารแลนด์ แอนด์ เฮ้าส์',
  'ธนาคารอาคารสงเคราะห์',
]

export default function LoginPage() {
  const { user, accountDeleted, clearAccountDeleted, refreshProfile } = useAuth()
  const siteName = useSiteName()
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [photo, setPhoto] = useState(null)
  const [inviteCode, setInviteCode] = useState('') // ລະຫັດເຊີນທີ່ກວດຜ່ານແລ້ວໃນປ໊ອບອັບ
  const [inviteOpen, setInviteOpen] = useState(false)
  const [bankName, setBankName] = useState('')
  const [bankAccount, setBankAccount] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // ເຂົ້າສູ່ລະບົບແລ້ວ → ໄປໜ້າເທຣດ
  // (ລໍຖ້າໃຫ້ອັບໂຫຼດຮູບຕອນສະໝັກແລ້ວກ່ອນ ຈຶ່ງ redirect)
  if (user && !busy) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault() // ບໍ່ໃຫ້ browser reload ໜ້າ
    setError(null)
    clearAccountDeleted()

    if (mode === 'signup') {
      if (inviteCode !== INVITE_CODE) {
        setInviteOpen(true)
        return
      }
      if (!USERNAME_PATTERN.test(normalizeUsername(username))) {
        setError('ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ ยาว 3–20 ตัว')
        return
      }
      if (!firstName.trim() || !lastName.trim()) {
        setError('กรุณากรอกชื่อและนามสกุล')
        return
      }
      if (!bankName.trim()) {
        setError('กรุณากรอกชื่อธนาคาร')
        return
      }
      if (!/^[0-9]{6,20}$/.test(bankAccount.replace(/[\s-]/g, ''))) {
        setError('เลขบัญชีธนาคารต้องเป็นตัวเลข 6–20 หลัก')
        return
      }
      const photoError = validatePhoto(photo)
      if (photoError) {
        setError(photoError)
        return
      }
    }

    setBusy(true)
    const credentials = { email: loginEmail(username), password }
    const first = firstName.trim()
    const last = lastName.trim()
    const { data, error } =
      mode === 'login'
        ? await supabase.auth.signInWithPassword(credentials)
        : // ຊື່/ນາມສະກຸນສົ່ງໄປເປັນ metadata → trigger ໃນຖານຂໍ້ມູນເອົາໄປໃສ່ profiles
          await supabase.auth.signUp({
            ...credentials,
            options: {
              data: {
                first_name: first,
                last_name: last,
                display_name: `${first} ${last}`,
                invite_code: inviteCode,
                bank_name: bankName.trim(),
                bank_account: bankAccount.replace(/[\s-]/g, ''),
              },
            },
          })

    if (error) {
      setError(translateError(error.message))
    } else if (mode === 'signup' && !data.session) {
      // ເກີດຂຶ້ນເມື່ອ "Confirm email" ຍັງເປີດຢູ່ໃນ Supabase
      setError('สมัครแล้ว แต่ Supabase ยังเปิด "Confirm email" อยู่ กรุณาปิดก่อน (ดู README)')
    } else if (mode === 'signup') {
      // ມີ session ແລ້ວ → ອັບໂຫຼດຮູບເຂົ້າໂຟນເດີຂອງຕົນເອງ
      // ຖ້າລົ້ມເຫຼວ ບັນຊີຍັງຖືກສ້າງ ແລະ ໜ້າລໍຖ້າອະນຸມັດຈະໃຫ້ອັບໂຫຼດໃໝ່
      await uploadProfilePhoto(data.user.id, photo)
      await refreshProfile()
    }
    setBusy(false)
    // ຖ້າສຳເລັດ AuthContext ຈະຮູ້ເອງ ແລະ ໜ້ານີ້ຈະ redirect ໄປ "/"
  }

  return (
    <div className="auth-wrap">
      {/* ໂລໂກ້ໃຫຍ່ຢູ່ກາງ ເທິງຟອມ */}
      <div className="auth-hero">
        <SiteLogo className="auth-logo" />
      </div>
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h1>{mode === 'login' ? 'เข้าสู่ระบบ' : 'สร้างบัญชีใหม่'}</h1>
        <p className="muted">
          {mode === 'login'
            ? `ยินดีต้อนรับกลับสู่ ${siteName}`
            : ''}
        </p>

        {/* ສະແດງເມື່ອຖືກ logout ອັດຕະໂນມັດ ເພາະ admin ລຶບບັນຊີ */}
        {accountDeleted && (
          <p className="msg error" role="alert">
            บัญชีของคุณถูกลบโดยผู้ดูแลระบบแล้ว และได้ออกจากระบบโดยอัตโนมัติ
          </p>
        )}

        {mode === 'signup' && (
          <>
            <div className="name-row">
              <label className="field">
                <span>ชื่อ</span>
                <input
                  type="text"
                  required
                  maxLength={50}
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>นามสกุล</span>
                <input
                  type="text"
                  required
                  maxLength={50}
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </label>
            </div>
            <label className="field">
              <span>ชื่อธนาคาร</span>
              <input
                type="text"
                required
                maxLength={100}
                list="signup-banks"
                placeholder="เลือกหรือพิมพ์ชื่อธนาคาร"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
              <datalist id="signup-banks">
                {BANKS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </label>
            <label className="field">
              <span>เลขบัญชีธนาคาร</span>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={24}
                placeholder="ตัวเลขเท่านั้น"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value.replace(/[^0-9\s-]/g, ''))}
              />
            </label>
            <PhotoPicker file={photo} onChange={setPhoto} label="รูปถ่ายบัตรประชาชน" required />
          </>
        )}

        <label className="field">
          <span>{mode === 'login' ? 'ชื่อผู้ใช้' : 'ตั้งชื่อผู้ใช้ (a-z, 0-9, _ ยาว 3–20 ตัว)'}</span>
          <input
            type="text"
            required
            maxLength={mode === 'login' ? 100 : 20}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label className="field">
          <span>รหัสผ่าน (อย่างน้อย 6 ตัว)</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="msg error">{error}</p>}

        <button className="btn-primary" disabled={busy}>
          {busy ? 'กำลังดำเนินการ...' : mode === 'login' ? 'เข้าสู่ระบบ' : 'สร้างบัญชี'}
        </button>

        <button
          type="button"
          className="btn-link"
          onClick={() => {
            setError(null)
            // ຈະສະໝັກ → ຖາມລະຫັດເຊີນກ່ອນ (ຖ້າຍັງບໍ່ໄດ້ໃສ່ຖືກ)
            if (mode === 'login' && inviteCode !== INVITE_CODE) setInviteOpen(true)
            else setMode(mode === 'login' ? 'signup' : 'login')
          }}
        >
          {mode === 'login' ? 'ยังไม่มีบัญชี? สร้างบัญชีใหม่' : 'มีบัญชีแล้ว? เข้าสู่ระบบ'}
        </button>
      </form>

      <InviteDialog
        open={inviteOpen}
        onCancel={() => setInviteOpen(false)}
        onPass={(code) => {
          setInviteCode(code)
          setInviteOpen(false)
          setMode('signup')
        }}
      />
    </div>
  )
}

// ປ໊ອບອັບໃສ່ລະຫັດເຊີນ: ຖືກ → onPass(code) · ຜິດ → ສະແດງຂໍ້ຄວາມ ແລະ ຢູ່ໃນປ໊ອບອັບ
function InviteDialog({ open, onCancel, onPass }) {
  const ref = useRef(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      setCode('')
      setError(null)
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function submit(e) {
    e.preventDefault()
    const value = code.trim().toLowerCase()
    if (value === INVITE_CODE) onPass(value)
    else setError('รหัสเชิญไม่ถูกต้อง')
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog invite-dialog"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <form onSubmit={submit}>
        <h2>กรอกรหัสเชิญ</h2>
        <p className="muted">ต้องมีรหัสเชิญจึงจะสมัครสมาชิกได้</p>
        <label className="field">
          <span>รหัสเชิญ</span>
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setError(null)
            }}
            maxLength={20}
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        {error && <p className="msg error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            ยกเลิก
          </button>
          <button type="submit" className="btn-primary" disabled={!code.trim()}>
            ถัดไป
          </button>
        </div>
      </form>
    </dialog>
  )
}

// ແປຂໍ້ຜິດພາດທີ່ພົບເລື້ອຍເປັນພາສາລາວ
function translateError(message) {
  if (message.includes('Invalid login credentials')) return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'
  if (message.includes('already registered')) return 'ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาตั้งชื่ออื่น'
  if (message.includes('Password should be')) return 'รหัสผ่านสั้นเกินไป'
  // trigger ໃນເຊີບເວີປະຕິເສດ (migration 034) → Supabase ສົ່ງມາເປັນ "Database error saving new user"
  if (message.includes('INVITE_CODE_INVALID') || message.includes('Database error saving new user'))
    return 'รหัสเชิญไม่ถูกต้อง หรือข้อมูลสมัครไม่ถูกต้อง'
  return message
}
