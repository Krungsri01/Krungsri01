// ໜ້າຫຼັງບ້ານ: ລາຍຊື່ຜູ້ສະໝັກ ແລະ ລາຍລະອຽດຂອງແຕ່ລະຄົນ (admin ແກ້ໄຂຂໍ້ມູນໄດ້ຜ່ານ EditProfileDialog)
// /admin           → ລາຍຊື່ທັງໝົດ
// /admin/:userId   → ລາຍຊື່ + ລາຍລະອຽດຂອງຄົນທີ່ເລືອກ
import { displayLogin } from '../lib/username.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useGoldPrice } from '../hooks/useGoldPrice.js'
import { useIsAdmin } from '../hooks/useIsAdmin.js'
import { useAuth } from '../context/AuthContext.jsx'
import AdminMessages from '../components/AdminMessages.jsx'
import ChatBox from '../components/ChatBox.jsx'
import ImageViewer from '../components/ImageViewer.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import AdjustCashDialog from '../components/AdjustCashDialog.jsx'
import EditProfileDialog from '../components/EditProfileDialog.jsx'
import SetPasswordDialog from '../components/SetPasswordDialog.jsx'
import { ADMIN_ALERT_EVENT } from '../components/AdminAlerts.jsx'
import AdminTradePresets from '../components/AdminTradePresets.jsx'
import AdminPageEditor from '../components/AdminPageEditor.jsx'
import AdminWithdrawals from '../components/AdminWithdrawals.jsx'
import AdminWithdrawFee from '../components/AdminWithdrawFee.jsx'
import AdminLineLink from '../components/AdminLineLink.jsx'
import AdminTopups from '../components/AdminTopups.jsx'
import AdminLogo from '../components/AdminLogo.jsx'
import AdminMarquee from '../components/AdminMarquee.jsx'
import AdminTimedApprovals, { usePendingTimedTrades } from '../components/AdminTimedApprovals.jsx'
import { STARTING_CASH, computeCostBasis, summarizeAccount } from '../lib/portfolio.js'
import { profilePhotoUrl } from '../lib/profilePhoto.js'
import { sideLabel } from '../hooks/useTimedTrades.js'
import { formatDateTime, formatShortDateTime, formatOz, formatPct, formatSignedThb, formatThb, fullName, trendClass } from '../lib/format.js'

// ແປງແຖວຈາກ SQL ເປັນ object ທີ່ມີຕົວເລກແທ້ ແລະ ມູນຄ່າປັດຈຸບັນ
function toRow(u, price) {
  const account = {
    cash: Number(u.cash_thb ?? 0),
    goldOz: Number(u.gold_oz ?? 0),
    startingCash: Number(u.starting_cash_thb ?? STARTING_CASH),
  }
  return { ...u, ...account, ...summarizeAccount({ ...account, price }) }
}

const isToday = (d) => d && new Date(d).toDateString() === new Date().toDateString()


export default function AdminPage() {
  const isAdmin = useIsAdmin()
  const { user } = useAuth()
  const { userId } = useParams()
  const { price } = useGoldPrice()
  const [users, setUsers] = useState(null)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('users') // 'users' | 'messages' | 'topups' | 'withdrawals' | 'presets' | 'logo'
  const [openMessages, setOpenMessages] = useState(0)
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0)
  const [pendingTopups, setPendingTopups] = useState(0)
  const [chatWith, setChatWith] = useState(null) // ລູກຄ້າທີ່ເປີດມາຈາກປ້າຍເຕືອນ → ເປີດແຊັດໃນແຖບແຊັດ
  const [requestChat, setRequestChat] = useState(null) // { tab, user } ແຊັດທີ່ເປີດຈາກຄຳຂໍຝາກ/ຖອນ (ຢູ່ໃນແຖບນັ້ນເລີຍ)
  const [topupKey, setTopupKey] = useState(0) // ເພີ່ມຂຶ້ນເມື່ອມີຄຳຂໍໃໝ່ → ລາຍການໂຫຼດຄືນທັນທີ
  const [withdrawKey, setWithdrawKey] = useState(0)

  const navigate = useNavigate()

  // ລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ ທີ່ລໍອະນຸມັດ: ໃຊ້ທັງແຖບ "อนุมัติเทรด" ແລະ ປຸ່ມຂ້າງຊື່ລູກຄ້າ
  const pendingTimed = usePendingTimedTrades(Boolean(isAdmin))
  const reloadTimed = pendingTimed.reload
  const pendingTimedByUser = useMemo(() => {
    const m = new Map()
    for (const t of pendingTimed.rows ?? []) {
      if (!m.has(t.user_id)) m.set(t.user_id, [])
      m.get(t.user_id).push(t)
    }
    return m
  }, [pendingTimed.rows])

  // ປ່ຽນແຖບຕອນເລື່ອນລົງໄປແລ້ວ → ເລື່ອນຂຶ້ນມາເທິງສຸດຂອງເນື້ອຫາແຖບໃໝ່ (ສຳຄັນເທິງມືຖື)
  const firstTab = useRef(true)
  useEffect(() => {
    if (firstTab.current) {
      firstTab.current = false
      return
    }
    if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [tab])

  // ໂຫຼດລາຍຊື່ (ໃຊ້ຊ້ຳຫຼັງລຶບບັນຊີ)
  const loadUsers = useCallback(() => {
    supabase.rpc('admin_list_users').then(({ data, error }) => {
      setError(error?.message ?? null)
      setUsers(data ?? [])
    })
  }, [])

  // ໂຫຼດລາຍຊື່ເມື່ອຮູ້ແລ້ວວ່າເປັນ admin
  useEffect(() => {
    if (isAdmin) loadUsers()
  }, [isAdmin, loadUsers])

  // ຫຼັງລຶບ: ປິດລາຍລະອຽດ ແລະ ໂຫຼດລາຍຊື່ໃໝ່
  const handleDeleted = useCallback(() => {
    navigate('/admin')
    loadUsers()
  }, [navigate, loadUsers])

  // ລຶບບັນຊີ: ປຸ່ມ "ลบ" (ໃນຕາຕະລາງ ຫຼື ລາຍລະອຽດ) ເປີດກ່ອງຢືນຢັນ
  // ຕ້ອງພິມອີເມລໃຫ້ກົງ ກັນກົດຜິດ ເພາະກູ້ຄືນບໍ່ໄດ້
  const [pendingDelete, setPendingDelete] = useState(null) // ແຖວທີ່ກຳລັງຈະລຶບ
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  function askDelete(row) {
    setDeleteError(null)
    setPendingDelete(row)
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    const { error } = await supabase.rpc('admin_delete_user', { p_user: pendingDelete.id })
    setDeleting(false)
    if (error) {
      setDeleteError(error.message)
      return
    }
    setPendingDelete(null)
    handleDeleted()
  }

  // ອະນຸມັດ / ປະຕິເສດບັນຊີ (ກວດສິດ ແລະ ບັນທຶກ audit log ຢູ່ໃນ SQL)
  const [statusBusyId, setStatusBusyId] = useState(null)
  async function setStatus(row, status) {
    setStatusBusyId(row.id)
    const { error } = await supabase.rpc('admin_set_user_status', { p_user: row.id, p_status: status })
    setStatusBusyId(null)
    if (error) {
      setError(error.message)
      return
    }
    loadUsers()
  }

  // ຕັ້ງ/ຖອນສິດ admin (migration 030): ຖາມຢືນຢັນກ່ອນ ເພາະ admin ເຫັນ ແລະ ແກ້ຂໍ້ມູນທຸກຄົນໄດ້
  const [pendingRole, setPendingRole] = useState(null) // { row, makeAdmin }
  const [roleBusy, setRoleBusy] = useState(false)
  const [roleError, setRoleError] = useState(null)
  function askRole(row, makeAdmin) {
    setRoleError(null)
    setPendingRole({ row, makeAdmin })
  }
  async function confirmRole() {
    setRoleBusy(true)
    setRoleError(null)
    const { error } = await supabase.rpc('admin_set_admin', {
      p_user: pendingRole.row.id,
      p_admin: pendingRole.makeAdmin,
    })
    setRoleBusy(false)
    if (error) {
      setRoleError(error.message)
      return
    }
    setPendingRole(null)
    loadUsers()
  }

  // ປັບເງິນສົດຂອງຜູ້ໃຊ້ທີ່ເລືອກ (ເປີດກ່ອງ AdjustCashDialog)
  const [adjusting, setAdjusting] = useState(false)
  // ແກ້ໄຂຂໍ້ມູນຜູ້ສະໝັກທີ່ເລືອກ (ເປີດກ່ອງ EditProfileDialog)
  const [editing, setEditing] = useState(false)
  // ຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້ຜູ້ສະໝັກທີ່ເລືອກ (ເປີດກ່ອງ SetPasswordDialog)
  const [settingPassword, setSettingPassword] = useState(false)

  // ກົດອີເມລໃນແຖບຂໍ້ຄວາມ → URL ປ່ຽນເປັນ /admin/:id → ສະຫຼັບໄປແຖບຜູ້ສະໝັກ
  useEffect(() => {
    if (userId) setTab('users')
  }, [userId])

  // ປ້າຍເຕືອນ (AdminAlerts ໃນ App) ແຈ້ງວ່າມີລາຍການໃໝ່ → ໂຫຼດຂໍ້ມູນໃໝ່ທັນທີ
  useEffect(() => {
    function onAlert(e) {
      if (e.detail === 'signup') loadUsers()
      if (e.detail === 'topup') setTopupKey((k) => k + 1)
      if (e.detail === 'withdraw') setWithdrawKey((k) => k + 1)
      if (e.detail === 'timed') reloadTimed()
    }
    window.addEventListener(ADMIN_ALERT_EVENT, onAlert)
    return () => window.removeEventListener(ADMIN_ALERT_EVENT, onAlert)
  }, [loadUsers, reloadTimed])

  // ມາຈາກການກົດປ້າຍເຕືອນ → ເປີດແຖບ (ແລະ ຫ້ອງແຊັດ) ທີ່ກ່ຽວຂ້ອງ
  const location = useLocation()
  useEffect(() => {
    const st = location.state
    if (!st?.adminTab) return
    setTab(st.adminTab)
    if (st.chatWith) setChatWith(st.chatWith)
  }, [location.key, location.state])

  const rows = useMemo(() => (users ?? []).map((u) => toRow(u, price)), [users, price])
  // ຄົ້ນຫາໄດ້ທັງອີເມລ, ຊື່ທີ່ສະແດງ, ຊື່ ແລະ ນາມສະກຸນ
  const q = query.trim().toLowerCase()
  const filtered = rows.filter((r) =>
    [r.email, r.display_name, r.first_name, r.last_name].some((v) => v?.toLowerCase().includes(q)),
  )
  const selected = rows.find((r) => r.id === userId)
  const usersById = useMemo(() => new Map((users ?? []).map((u) => [u.id, u])), [users])
  const pendingTimedCount = pendingTimed.rows?.length ?? 0

  // ມືຖື: ລາຍລະອຽດເປັນ pop-up → ລັອກການເລື່ອນໜ້າຫຼັງ (CSS ໃຊ້ສະເພາະຈໍແຄບ) ແລະ ກົດ Esc ປິດ
  const detailOpen = Boolean(selected) && tab === 'users'
  useEffect(() => {
    if (!detailOpen) return
    document.body.classList.add('admin-modal-open')
    const onKey = (e) => {
      // ມີກ່ອງ <dialog> ເປີດຢູ່ (ຢືນຢັນ/ປັບເງິນ/ເບິ່ງຮູບ) → ໃຫ້ກ່ອງນັ້ນຈັດການ Esc ເອງ
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) navigate('/admin')
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('admin-modal-open')
      window.removeEventListener('keydown', onKey)
    }
  }, [detailOpen, navigate])

  if (isAdmin === null) return <p className="muted center">กำลังตรวจสอบสิทธิ์...</p>
  if (!isAdmin) {
    return (
      <div className="card setup-notice">
        <h2>ไม่มีสิทธิ์เข้าถึง</h2>
        <p className="muted">หน้านี้สำหรับผู้ดูแลระบบเท่านั้น</p>
      </div>
    )
  }

  const stats = [
    ['ผู้สมัครทั้งหมด', rows.length.toLocaleString('th-TH')],
    ['รออนุมัติ', rows.filter((r) => r.status === 'pending').length.toLocaleString('th-TH')],
    ['สมัครวันนี้', rows.filter((r) => isToday(r.created_at)).length.toLocaleString('th-TH')],
    ['เข้าใช้วันนี้', rows.filter((r) => isToday(r.last_sign_in_at)).length.toLocaleString('th-TH')],
    ['การซื้อขายทั้งหมด', rows.reduce((n, r) => n + Number(r.trade_count), 0).toLocaleString('th-TH')],
  ]

  return (
    <div className="admin">
      <div className="admin-head">
        <h1>หลังบ้าน</h1>
        <span className="muted small">ข้อมูลเงินจำลอง</span>
      </div>

      <div className="range-tabs admin-tabs" role="tablist" aria-label="ส่วนของหลังบ้าน">
        <button role="tab" aria-selected={tab === 'users'} className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>
          ผู้สมัคร
        </button>
        <button
          role="tab"
          aria-selected={tab === 'approvals'}
          className={tab === 'approvals' ? 'active' : ''}
          onClick={() => setTab('approvals')}
        >
          อนุมัติเทรด {pendingTimedCount > 0 && <span className="badge">{pendingTimedCount}</span>}
        </button>
        <button
          role="tab"
          aria-selected={tab === 'messages'}
          className={tab === 'messages' ? 'active' : ''}
          onClick={() => setTab('messages')}
        >
          แชท {openMessages > 0 && <span className="badge">{openMessages}</span>}
        </button>
        <button
          role="tab"
          aria-selected={tab === 'topups'}
          className={tab === 'topups' ? 'active' : ''}
          onClick={() => setTab('topups')}
        >
          ฝากเงิน {pendingTopups > 0 && <span className="badge">{pendingTopups}</span>}
        </button>
        <button
          role="tab"
          aria-selected={tab === 'withdrawals'}
          className={tab === 'withdrawals' ? 'active' : ''}
          onClick={() => setTab('withdrawals')}
        >
          ถอนเงิน {pendingWithdrawals > 0 && <span className="badge">{pendingWithdrawals}</span>}
        </button>
        <button role="tab" aria-selected={tab === 'presets'} className={tab === 'presets' ? 'active' : ''} onClick={() => setTab('presets')}>
          ปุ่มจำนวน
        </button>
        <button role="tab" aria-selected={tab === 'logo'} className={tab === 'logo' ? 'active' : ''} onClick={() => setTab('logo')}>
          ชื่อ/โลโก้
        </button>
      </div>

      {tab === 'approvals' && <AdminTimedApprovals pending={pendingTimed} usersById={usersById} />}
      {tab === 'presets' && <AdminTradePresets />}
      {tab === 'logo' && (
        <>
          <AdminLogo />
          <AdminMarquee />
        </>
      )}

      {/* ກ່ອງຂໍ້ຄວາມ mount ໄວ້ຕະຫຼອດ (ເຊື່ອງດ້ວຍ hidden) ເພື່ອໃຫ້ຕົວເລກໃນແຖບອັບເດດ */}
      <div hidden={tab !== 'messages'}>
        <AdminLineLink />
        <AdminMessages onCountChange={setOpenMessages} openUser={chatWith} />
      </div>
      <div hidden={tab !== 'topups'}>
        <RequestChatLayout chat={requestChat?.tab === 'topups' ? requestChat.user : null} onClose={() => setRequestChat(null)}>
          <AdminTopups
            refreshKey={topupKey}
            onCountChange={setPendingTopups}
            activeUserId={requestChat?.tab === 'topups' ? requestChat.user.user_id : null}
            onChat={(u) => setRequestChat({ tab: 'topups', user: u })}
          />
        </RequestChatLayout>
        {/* ຂໍ້ຄວາມ ແລະ ຮູບ (ເຊັ່ນ QR, ວິທີເຕີມເງິນ) ທີ່ສະແດງໃນໜ້າ /topup */}
        {tab === 'topups' && (
          <AdminPageEditor slug="topup" heading="ข้อความและรูปในหน้าฝากเงิน" viewPath="/topup" titlePlaceholder="ฝากเงิน" />
        )}
      </div>
      <div hidden={tab !== 'withdrawals'}>
        <AdminWithdrawFee />
        <RequestChatLayout
          chat={requestChat?.tab === 'withdrawals' ? requestChat.user : null}
          onClose={() => setRequestChat(null)}
        >
          <AdminWithdrawals
            refreshKey={withdrawKey}
            onCountChange={setPendingWithdrawals}
            activeUserId={requestChat?.tab === 'withdrawals' ? requestChat.user.user_id : null}
            onChat={(u) => setRequestChat({ tab: 'withdrawals', user: u })}
          />
        </RequestChatLayout>
      </div>

      <div hidden={tab !== 'users'} className="admin">


      <section className="admin-stats">
        {stats.map(([label, value]) => (
          <div key={label} className="card stat-tile">
            <div className="muted small">{label}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </section>

      {error && <p className="msg error">{error}</p>}

      <div className={`admin-body ${selected ? 'has-detail' : ''}`}>
        <section className="card">
          <div className="card-head">
            <h2>ผู้สมัคร</h2>
            <input
              className="admin-search"
              type="search"
              placeholder="ค้นหาชื่อหรืออีเมล..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {!users ? (
            <p className="muted">กำลังโหลด...</p>
          ) : filtered.length === 0 ? (
            <p className="muted">ไม่พบผู้สมัคร</p>
          ) : (
            <div className="table-scroll">
              <table className="history admin-table card-table users-table">
                <thead>
                  <tr>
                    <th>ผู้ใช้</th>
                    <th>สถานะ</th>
                    <th className="col-extra">สมัครเมื่อ</th>
                    <th className="col-extra">เข้าใช้ล่าสุด</th>
                    <th className="num">มูลค่ารวม</th>
                    <th className="num">กำไร/ขาดทุน</th>
                    <th className="num">ซื้อขาย</th>
                    <th aria-label="จัดการ" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr
                      key={r.id}
                      className={r.id === userId ? 'selected' : ''}
                      // ກົດບ່ອນໃດກໍໄດ້ໃນແຖວເພື່ອເລືອກ (ຍົກເວັ້ນປຸ່ມ/ລິ້ງ ທີ່ມີໜ້າທີ່ຂອງມັນເອງ)
                      onClick={(e) => {
                        if (!e.target.closest('button, a')) navigate(`/admin/${r.id}`)
                      }}
                    >
                      <td className="user-cell">
                        <Link to={`/admin/${r.id}`} className="link-gold">
                          {fullName(r)}
                        </Link>
                        {/* ມີລາຍການລໍອະນຸມັດ → ກົດອະນຸມັດໄດ້ເລີຍ ບໍ່ຕ້ອງເປີດລາຍລະອຽດ */}
                        {pendingTimedByUser.get(r.id)?.map((t) => (
                          <button
                            key={t.id}
                            className="btn-approve btn-approve-inline"
                            disabled={pendingTimed.busyId === t.id}
                            onClick={() => pendingTimed.approve(t.id)}
                            title="อนุมัติรายการนี้"
                          >
                            อนุมัติ {sideLabel(t.side)} {formatThb(Number(t.cost_thb))}
                          </button>
                        ))}
                      </td>
                      <td data-label="สถานะ">
                        <StatusTag status={r.status} />
                        {r.is_admin && <AdminTag />}
                      </td>
                      <td className="col-extra" data-label="สมัครเมื่อ">{formatShortDateTime(r.created_at)}</td>
                      <td className="col-extra" data-label="เข้าใช้ล่าสุด">{r.last_sign_in_at ? formatShortDateTime(r.last_sign_in_at) : '—'}</td>
                      <td className="num" data-label="มูลค่ารวม">{formatThb(r.totalValue)}</td>
                      <td className={`num ${trendClass(r.profit)}`} data-label="กำไร/ขาดทุน">{formatPct(r.profitPct)}</td>
                      <td className="num" data-label="ซื้อขาย">{Number(r.trade_count).toLocaleString('th-TH')}</td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          {/* ບັນຊີທີ່ລໍຖ້າ: ປຸ່ມອະນຸມັດ / ປະຕິເສດ */}
                          {r.status === 'pending' && (
                            <>
                              <button
                                className="btn-approve"
                                onClick={() => setStatus(r, 'approved')}
                                disabled={statusBusyId === r.id}
                              >
                                อนุมัติ
                              </button>
                              <button
                                className="btn-reject"
                                onClick={() => setStatus(r, 'rejected')}
                                disabled={statusBusyId === r.id}
                              >
                                ปฏิเสธ
                              </button>
                            </>
                          )}
                          {/* ບັນຊີຂອງຕົນເອງລຶບບໍ່ໄດ້ → ບໍ່ສະແດງປຸ່ມ */}
                          {r.id !== user?.id && (
                            <button className="btn-delete" onClick={() => askDelete(r)} aria-label={`ลบบัญชี ${fullName(r)}`}>
                              ลบ
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ມືຖື: ພື້ນມືດຫຼັງ pop-up · ກົດ → ປິດ */}
        {selected && <Link to="/admin" className="admin-detail-backdrop" aria-label="ปิดรายละเอียดผู้ใช้" />}
        {selected && (
          <UserDetail
            key={selected.id}
            user={selected}
            price={price}
            canDelete={selected.id !== user?.id}
            onDelete={() => askDelete(selected)}
            onSetStatus={(status) => setStatus(selected, status)}
            statusBusy={statusBusyId === selected.id}
            onAdjustCash={() => setAdjusting(true)}
            onEdit={() => setEditing(true)}
            onSetPassword={() => setSettingPassword(true)}
            isSelf={selected.id === user?.id}
            onSetAdmin={(makeAdmin) => askRole(selected, makeAdmin)}
            onHistoryCleared={loadUsers}
          />
        )}
      </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="ลบบัญชีถาวร"
        message="ลบผู้ใช้ ข้อมูลบัญชี ประวัติการซื้อขาย และแชททั้งหมด กู้คืนไม่ได้ การลบจะถูกบันทึกไว้"
        confirmText="ลบบัญชี"
        requireText={pendingDelete ? displayLogin(pendingDelete.email) : undefined}
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingRole)}
        title={pendingRole?.makeAdmin ? 'ตั้งเป็นผู้ดูแลระบบ' : 'ถอนสิทธิ์ผู้ดูแลระบบ'}
        message={
          pendingRole?.makeAdmin
            ? `${pendingRole ? fullName(pendingRole.row) : ''} จะเข้าหลังบ้านได้ เห็นข้อมูลผู้ใช้ทุกคน อนุมัติบัญชี ปรับเงิน และลบบัญชีได้ การเปลี่ยนนี้จะถูกบันทึกไว้`
            : `${pendingRole ? fullName(pendingRole.row) : ''} จะเข้าหลังบ้านไม่ได้อีก การเปลี่ยนนี้จะถูกบันทึกไว้`
        }
        confirmText={pendingRole?.makeAdmin ? 'ตั้งเป็นผู้ดูแลระบบ' : 'ถอนสิทธิ์'}
        requireText={pendingRole?.makeAdmin ? displayLogin(pendingRole.row.email) : undefined}
        busy={roleBusy}
        error={roleError}
        onConfirm={confirmRole}
        onCancel={() => setPendingRole(null)}
      />

      <AdjustCashDialog
        open={adjusting && Boolean(selected)}
        user={selected}
        onDone={() => {
          setAdjusting(false)
          loadUsers()
        }}
        onCancel={() => setAdjusting(false)}
      />

      <EditProfileDialog
        open={editing && Boolean(selected)}
        user={selected}
        onDone={() => {
          setEditing(false)
          loadUsers()
        }}
        onCancel={() => setEditing(false)}
      />

      <SetPasswordDialog
        open={settingPassword && Boolean(selected)}
        user={selected}
        onDone={() => setSettingPassword(false)}
        onCancel={() => setSettingPassword(false)}
      />
    </div>
  )
}

// ລາຍການຄຳຂໍ (ຊ້າຍ) + ແຊັດກັບລູກຄ້າທີ່ກົດ (ຂວາ) ຢູ່ໃນແຖບດຽວກັນ
// ຈໍແຄບ: ແຊັດຢູ່ລຸ່ມລາຍການ → ເລື່ອນລົງໄປຫາໃຫ້ເລີຍ
function RequestChatLayout({ chat, onClose, children }) {
  const chatRef = useRef(null)
  useEffect(() => {
    if (!chat || window.innerWidth > 960) return
    const id = setTimeout(() => chatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    return () => clearTimeout(id)
  }, [chat])

  return (
    <div className={`admin-body request-chat ${chat ? 'has-detail' : ''}`}>
      <div>{children}</div>
      {chat && (
        <div ref={chatRef} className="request-chat-room">
          {/* key = ລູກຄ້າ → ປ່ຽນຄົນແລ້ວ ChatBox ເລີ່ມໃໝ່ */}
          <ChatBox
            key={chat.user_id}
            roomUserId={chat.user_id}
            role="admin"
            title={chat.name}
            subtitle="แชทกับลูกค้า"
            onClose={onClose}
          />
        </div>
      )}
    </div>
  )
}

// ລາຍລະອຽດຂອງຜູ້ໃຊ້ຄົນໜຶ່ງ + ປະຫວັດການຊື້ຂາຍ
// ປ້າຍສະຖານະບັນຊີ
const STATUS_LABEL = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ปฏิเสธ' }
function StatusTag({ status }) {
  return <span className={`tag ${status}`}>{STATUS_LABEL[status] ?? status}</span>
}
const AdminTag = () => <span className="tag admin-role">ผู้ดูแลระบบ</span>

function UserDetail({ user, price, canDelete, onDelete, onSetStatus, statusBusy, onAdjustCash, onEdit, onSetPassword, isSelf, onSetAdmin, onHistoryCleared }) {
  const [trades, setTrades] = useState(null)
  // ເພີ່ມຂຶ້ນຫຼັງລ້າງປະຫວັດ → ໂຫຼດລາຍການຄືນ
  const [historyKey, setHistoryKey] = useState(0)
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState(null)

  // ລ້າງປະຫວັດການຊື້ຂາຍ (migration 042): ລາຍການທີ່ຍັງເປີດຢູ່ບໍ່ຖືກລຶບ
  async function clearHistory() {
    setClearing(true)
    setClearError(null)
    const { error } = await supabase.rpc('admin_clear_trade_history', { p_user: user.id })
    setClearing(false)
    if (error) {
      setClearError(error.message)
      return
    }
    setConfirmClear(false)
    setHistoryKey((k) => k + 1)
    onHistoryCleared?.()
  }
  const [photo, setPhoto] = useState({ path: null, url: null })

  // ຮູບຢູ່ໃນ bucket ສ່ວນຕົວ → ຂໍ URL ຊົ່ວຄາວ
  useEffect(() => {
    let cancelled = false
    profilePhotoUrl(user.photo_path).then((url) => {
      if (!cancelled) setPhoto({ path: user.photo_path, url })
    })
    return () => {
      cancelled = true
    }
  }, [user.photo_path])
  const photoUrl = photo.path === user.photo_path ? photo.url : null
  const [viewingPhoto, setViewingPhoto] = useState(false) // ກົດຮູບ → ເບິ່ງເຕັມຈໍໃນໜ້ານີ້

  useEffect(() => {
    let cancelled = false
    supabase.rpc('admin_user_trades', { p_user: user.id }).then(({ data }) => {
      if (!cancelled) setTrades(data ?? [])
    })
    return () => {
      cancelled = true
    }
  }, [user.id, historyKey])

  // ລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ (admin ອ່ານໄດ້ຜ່ານ policy ຂອງ migration 038)
  const [timedTrades, setTimedTrades] = useState(null)
  // [เพิ่ม] เก็บ id ของ timed trade ที่กำลังกด Approve
  const [approvingTradeId, setApprovingTradeId] = useState(null)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('timed_trades')
      .select('*')
      .eq('user_id', user.id)
      .order('opened_at', { ascending: false })
      .limit(200)
      .then(({ data }) => {
        if (!cancelled) setTimedTrades(data ?? [])
      })
    return () => {
      cancelled = true
    }
  }, [user.id, historyKey])

  // [เพิ่ม] ฟังก์ชันให้ Admin กด Approve รายการ timed_trades ที่ยังเปิดอยู่
  async function handleApproveTimedTrade(tradeId) {
    setApprovingTradeId(tradeId)
    try {
      const { data, error } = await supabase.rpc('admin_approve_timed_trade', { p_trade_id: tradeId })
      if (!error && data) {
        setTimedTrades((prev) => (prev ?? []).map((item) => (item.id === tradeId ? { ...item, ...data } : item)))
      }
    } finally {
      setApprovingTradeId(null)
    }
  }

  // computeCostBasis ຕ້ອງການລຳດັບເກົ່າ → ໃໝ່ ແຕ່ SQL ສົ່ງມາໃໝ່ → ເກົ່າ
  const basis = trades ? computeCostBasis([...trades].reverse()) : null

  const info = [
    [
      'รูปถ่ายบัตรประชาชน',
      user.photo_path ? (
        photoUrl ? (
          <a
            key="photo"
            href={photoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              e.preventDefault()
              setViewingPhoto(true)
            }}
          >
            <img className="admin-photo" src={photoUrl} alt={`รูปของ ${fullName(user)}`} />
          </a>
        ) : (
          'กำลังโหลด...'
        )
      ) : (
        <span key="photo" className="missing-photo">ยังไม่มีรูป</span>
      ),
    ],
    ['ชื่อ', user.first_name ?? '—'],
    ['นามสกุล', user.last_name ?? '—'],
    ['ชื่อที่แสดง', user.display_name ?? '—'],
    ['ชื่อธนาคาร', user.bank_name ?? '—'],
    ['เลขบัญชีธนาคาร', user.bank_account ?? '—'],
    ['สถานะ', <StatusTag key="status" status={user.status} />],
    ['สิทธิ์', user.is_admin ? <AdminTag key="role" /> : 'ผู้ใช้ทั่วไป'],
    ['ชื่อผู้ใช้ / อีเมล', displayLogin(user.email)],
    ['User ID', <code key="id">{user.id}</code>],
    ['สมัครเมื่อ', formatDateTime(user.created_at)],
    ['เข้าใช้ล่าสุด', user.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : '—'],
    ['ซื้อขายล่าสุด', user.last_trade_at ? formatDateTime(user.last_trade_at) : '—'],
    ['เงินเริ่มต้น', formatThb(user.startingCash)],
    ['เงินสด', formatThb(user.cash)],
    ['ทองที่ถืออยู่', formatOz(user.goldOz)],
    ['ต้นทุนเฉลี่ย', basis?.oz > 0 ? `${formatThb(basis.averageCost)} / oz` : '—'],
    ['มูลค่าทอง', price ? formatThb(user.goldValue) : '—'],
  ]

  return (
    <section className="card admin-detail">
      <div className="card-head">
        <h2>รายละเอียดผู้ใช้</h2>
        <Link to="/admin" className="link-gold small">
          ปิด ✕
        </Link>
      </div>

      <div className="detail-total">
        <div className="price">{formatThb(user.totalValue)}</div>
        <div className={trendClass(user.profit)}>
          {formatSignedThb(user.profit)} ({formatPct(user.profitPct)})
        </div>
      </div>

      <dl className="stats">
        {info.map(([label, value]) => (
          <div key={label} className="stat-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="status-actions">
        <button className="btn-adjust" onClick={onEdit}>
          แก้ไขข้อมูล
        </button>
        {/* ຕັ້ງລະຫັດໃໝ່ໄດ້ສະເພາະຜູ້ໃຊ້ທົ່ວໄປ (ບໍ່ແມ່ນ admin, ບໍ່ແມ່ນຕົນເອງ) */}
        {!isSelf && !user.is_admin && (
          <button className="btn-adjust" onClick={onSetPassword}>
            ตั้งรหัสผ่านใหม่
          </button>
        )}
        <button className="btn-adjust" onClick={onAdjustCash}>
          ปรับเงิน
        </button>
        {/* ຕັ້ງ/ຖອນສິດ admin (ຖອນສິດຕົນເອງບໍ່ໄດ້) */}
        {!user.is_admin && (
          <button className="btn-adjust" onClick={() => onSetAdmin(true)}>
            ตั้งเป็นผู้ดูแลระบบ
          </button>
        )}
        {user.is_admin && !isSelf && (
          <button className="btn-reject" onClick={() => onSetAdmin(false)}>
            ถอนสิทธิ์ผู้ดูแลระบบ
          </button>
        )}
      </div>

      {/* ປ່ຽນສະຖານະ (ບັນຊີ admin ປ່ຽນບໍ່ໄດ້ → ຊ່ອງນີ້ໃຊ້ canDelete ເປັນຕົວບອກວ່າບໍ່ແມ່ນບັນຊີຕົນເອງ) */}
      {canDelete && (
        <div className="status-actions">
          {user.status !== 'approved' && (
            <button className="btn-approve" onClick={() => onSetStatus('approved')} disabled={statusBusy}>
              อนุมัติบัญชี
            </button>
          )}
          {user.status !== 'rejected' && (
            <button className="btn-reject" onClick={() => onSetStatus('rejected')} disabled={statusBusy}>
              {user.status === 'approved' ? 'ระงับบัญชี' : 'ปฏิเสธ'}
            </button>
          )}
        </div>
      )}

      <ImageViewer
        src={viewingPhoto ? photoUrl : null}
        alt={`รูปของ ${fullName(user)}`}
        onClose={() => setViewingPhoto(false)}
      />

      <div className="detail-subhead-row">
        <h2 className="detail-subhead">ประวัติการซื้อขาย</h2>
        {/* ມີລາຍການທີ່ລຶບໄດ້ (ຊື້ຂາຍທອງ ຫຼື ໄມ້ທີ່ປິດແລ້ວ) ຈຶ່ງສະແດງປຸ່ມ */}
        {(trades?.length > 0 || timedTrades?.some((r) => r.status !== 'open')) && (
          <button
            className="btn-reject"
            onClick={() => {
              setClearError(null)
              setConfirmClear(true)
            }}
          >
            ล้างประวัติทั้งหมด
          </button>
        )}
      </div>
      {(!trades || !timedTrades) && <p className="muted">กำลังโหลด...</p>}
      {trades?.length === 0 && timedTrades?.length === 0 && <p className="muted">ยังไม่มีการซื้อขาย</p>}
      {timedTrades?.length > 0 && (
        <ul className="recent-list">
          {timedTrades.map((r) => {
            const done = r.status === 'settled'
            const pl = done ? Number(r.payout_thb) - Number(r.cost_thb) : 0
            return (
              <li key={`timed-${r.id}`}>
                <span className={r.side === 'sell' ? 'down' : 'up'}>
                  {sideLabel(r.side)} {r.duration_s}S
                </span>
                <span>{formatThb(r.cost_thb)}</span>
                <span className="muted small">{formatDateTime(r.opened_at)}</span>
                {/* [เพิ่ม] ปุ่ม Approve สำหรับรายการที่ยังเปิดอยู่และยังไม่ถูก Approve */}
                {!done && !r.is_approved && (
                  <button
                    type="button"
                    className="btn-approve"
                    disabled={approvingTradeId === r.id}
                    onClick={() => handleApproveTimedTrade(r.id)}
                  >
                    {approvingTradeId === r.id ? 'กำลังอนุมัติ...' : 'Approve'}
                  </button>
                )}
                {!done && r.is_approved && <span className="muted small">อนุมัติแล้ว</span>}
                <span className={`num ${done ? trendClass(pl) : 'muted'}`}>
                  {done ? `${formatSignedThb(pl)} (${formatPct((pl / Number(r.cost_thb)) * 100)})` : 'กำลังถือ'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {trades?.length > 0 && (
        <ul className="recent-list">
          {trades.map((t) => (
            <li key={t.id}>
              <span className={`tag ${t.side}`}>{t.side === 'buy' ? 'ซื้อ' : 'ขาย'}</span>
              <span>{formatOz(t.quantity_oz)}</span>
              <span className="muted small">{formatDateTime(t.created_at)}</span>
              <span className="num">{formatThb(t.total_thb)}</span>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="ล้างประวัติการซื้อขาย"
        message={`ลบประวัติการซื้อขายทั้งหมดของ ${fullName(user)} กู้คืนไม่ได้ รายการที่ยังถืออยู่จะไม่ถูกลบ เงินสดและทองที่ถือไม่เปลี่ยน การล้างจะถูกบันทึกไว้`}
        confirmText="ล้างประวัติ"
        busy={clearing}
        error={clearError}
        onConfirm={clearHistory}
        onCancel={() => setConfirmClear(false)}
      />

      {canDelete && (
        <div className="danger-zone admin-danger">
          <h2 className="detail-subhead">ลบบัญชี</h2>
          <p className="muted small">ลบผู้ใช้ ข้อมูลบัญชี ประวัติการซื้อขาย และแชททั้งหมดถาวร การลบจะถูกบันทึกไว้</p>
          <button className="btn-sell" onClick={onDelete}>
            ลบบัญชีนี้
          </button>
        </div>
      )}
    </section>
  )
}
