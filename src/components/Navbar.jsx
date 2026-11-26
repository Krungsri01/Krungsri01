import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useIsAdmin } from '../hooks/useIsAdmin.js'
import SiteLogo from './SiteLogo.jsx'
import { useSiteName } from '../context/SiteSettingsContext.jsx'

export default function Navbar() {
  const { user, profile, signOut } = useAuth()
  const siteName = useSiteName()
  const isAdmin = useIsAdmin() // ສະແດງລິ້ງ "หลังบ้าน" ສະເພາະ admin
  const approved = profile?.status === 'approved' // ຍັງບໍ່ອະນຸມັດ → ບໍ່ສະແດງເມນູ

  return (
    <>
      <div className="demo-banner"></div>
      <header className="navbar">
        <NavLink to="/" className="brand">
          <SiteLogo horizontal />
          <span className="brand-name">{siteName}</span>
        </NavLink>

        {user && approved && (
          <nav className="nav-links">
            <NavLink to="/" end>หน้าแรก</NavLink>
            <NavLink to="/trade">เทรด</NavLink>
            <NavLink to="/portfolio">พอร์ต</NavLink>
            <NavLink to="/history">ประวัติ</NavLink>
            <NavLink to="/contact">ติดต่อ</NavLink>
            <NavLink to="/account">บัญชี</NavLink>
          </nav>
        )}

        {user && (
          <div className="nav-user">
            {isAdmin && (
              <NavLink to="/admin" className="nav-admin">
                หลังบ้าน
              </NavLink>
            )}
            <span className="nav-email">{profile?.displayName ?? user.email}</span>
            <button className="btn-ghost" onClick={signOut}>
              ออกจากระบบ
            </button>
          </div>
        )}
      </header>
    </>
  )
}
