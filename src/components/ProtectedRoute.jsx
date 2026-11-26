// ໜ້າທີ່ຕ້ອງເຂົ້າສູ່ລະບົບ ແລະ ໄດ້ຮັບອະນຸມັດກ່ອນ
//   ຍັງບໍ່ເຂົ້າສູ່ລະບົບ → ສົ່ງໄປໜ້າ /login
//   ເຂົ້າແລ້ວ ແຕ່ຍັງບໍ່ອະນຸມັດ → ສະແດງໜ້າລໍຖ້າ
// (ຖານຂໍ້ມູນກໍກວດສະຖານະເອງ → ນີ້ເປັນພຽງການສະແດງຜົນ)
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import PendingPage from '../pages/PendingPage.jsx'

export default function ProtectedRoute({ children }) {
  const { user, loading, profile } = useAuth()

  if (loading) return <p className="muted center">กำลังโหลด...</p>
  if (!user) return <Navigate to="/login" replace />
  if (!profile) return <p className="muted center">กำลังโหลด...</p>
  if (profile.status !== 'approved') return <PendingPage />
  return children
}
