// ກຳນົດວ່າ URL ໃດ ສະແດງໜ້າໃດ
import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import BottomNav from './components/BottomNav.jsx'
import AdminAlerts from './components/AdminAlerts.jsx'
import UserChatAlerts from './components/UserChatAlerts.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import SetupNotice from './components/SetupNotice.jsx'
import LoginPage from './pages/LoginPage.jsx'
import HomePage from './pages/HomePage.jsx'
import TradePage from './pages/TradePage.jsx'
import PortfolioPage from './pages/PortfolioPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import TopUpPage from './pages/TopUpPage.jsx'
import WithdrawPage from './pages/WithdrawPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import { isSupabaseConfigured } from './lib/supabase.js'

// ຫໍ່ໜ້າທີ່ຕ້ອງເຂົ້າສູ່ລະບົບ ໃຫ້ຂຽນສັ້ນລົງ
const guard = (page) => <ProtectedRoute>{page}</ProtectedRoute>

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        {!isSupabaseConfigured ? (
          <SetupNotice />
        ) : (
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={guard(<HomePage />)} />
            <Route path="/trade" element={guard(<TradePage />)} />
            <Route path="/portfolio" element={guard(<PortfolioPage />)} />
            <Route path="/history" element={guard(<HistoryPage />)} />
            <Route path="/contact" element={guard(<ContactPage />)} />
            <Route path="/topup" element={guard(<TopUpPage />)} />
            <Route path="/withdraw" element={guard(<WithdrawPage />)} />
            <Route path="/account" element={guard(<AccountPage />)} />
            <Route path="/learn" element={<Navigate to="/contact" replace />} />
            <Route path="/admin" element={guard(<AdminPage />)} />
            <Route path="/admin/:userId" element={guard(<AdminPage />)} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      <BottomNav />
      {/* ປ້າຍເຕືອນ admin ທຸກໜ້າ (ບໍ່ແມ່ນ admin = ບໍ່ສະແດງ) */}
      {isSupabaseConfigured && <AdminAlerts />}
      {/* ປ້າຍເຕືອນລູກຄ້າ: ເຈົ້າໜ້າທີ່ສົ່ງແຊັດມາ (ທຸກໜ້າ ຍົກເວັ້ນໜ້າແຊັດ) */}
      {isSupabaseConfigured && <UserChatAlerts />}
    </>
  )
}
