// Hook ໂຫຼດຄຳຂໍຖອນເງິນຂອງຜູ້ໃຊ້ (ໃໝ່ → ເກົ່າ)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'

export function useWithdrawals() {
  const { user } = useAuth()
  const [withdrawals, setWithdrawals] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    if (!user) return
    // RLS ຮັບປະກັນວ່າຈະໄດ້ແຕ່ຂອງຕົນເອງ
    const { data, error } = await supabase
      .from('withdrawals')
      .select('id, amount_thb, fee_thb, status, admin_note, created_at, decided_at')
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) {
      setError(error.message)
      return
    }
    setWithdrawals(data)
    setError(null)
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  return { withdrawals, error, reload }
}
