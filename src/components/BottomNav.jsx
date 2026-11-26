// ແຖບເມນູລຸ່ມສຸດ (ສະແດງສະເພາະໜ້າຈໍມືຖື, ເບິ່ງ .bottom-nav ໃນ index.css)
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { ChartIcon, ChatIcon, HistoryIcon, HomeIcon, PortfolioIcon, UserIcon } from './Icons.jsx'

const ITEMS = [
  { to: '/', label: 'หน้าแรก', Icon: HomeIcon, end: true },
  { to: '/trade', label: 'เทรด', Icon: ChartIcon },
  { to: '/portfolio', label: 'พอร์ต', Icon: PortfolioIcon },
  { to: '/history', label: 'ประวัติ', Icon: HistoryIcon },
  { to: '/contact', label: 'ติดต่อ', Icon: ChatIcon },
  { to: '/account', label: 'บัญชี', Icon: UserIcon },
]

export default function BottomNav() {
  const { user, profile } = useAuth()
  // ບັນຊີທີ່ຍັງບໍ່ອະນຸມັດ ບໍ່ສະແດງເມນູ
  if (!user || profile?.status !== 'approved') return null

  return (
    <nav className="bottom-nav" aria-label="เมนูหลัก">
      {ITEMS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end}>
          <Icon size={22} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
