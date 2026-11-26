// Hook ກວດວ່າຜູ້ໃຊ້ປັດຈຸບັນເປັນ admin ບໍ (ຖາມຖານຂໍ້ມູນຜ່ານ function is_admin)
// ໝາຍເຫດ: ນີ້ໃຊ້ພຽງເພື່ອສະແດງ/ເຊື່ອງເມນູ. ຄວາມປອດໄພແທ້ຢູ່ໃນ SQL
// (admin_list_users ກວດສິດເອງທຸກຄັ້ງ) → ຄົນທີ່ແກ້ໂຄດໃນ browser ກໍເບິ່ງຂໍ້ມູນບໍ່ໄດ້
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'

export function useIsAdmin() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(null) // null = ກຳລັງກວດ

  useEffect(() => {
    if (!user) return
    let cancelled = false
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!cancelled) setIsAdmin(!error && data === true)
    })
    return () => {
      cancelled = true
    }
  }, [user])

  return user ? isAdmin : false
}
