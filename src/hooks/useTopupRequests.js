// Hook ໂຫຼດຄຳຂໍເຕີມເງິນຈຳລອງຂອງຜູ້ໃຊ້ (ໃໝ່ → ເກົ່າ)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'

export function useTopupRequests() {
  const { user } = useAuth()
  const [requests, setRequests] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    if (!user) return
    // RLS ຮັບປະກັນວ່າຈະໄດ້ແຕ່ຂອງຕົນເອງ
    const { data, error } = await supabase
      .from('topup_requests')
      .select('id, amount_thb, status, admin_note, created_at, decided_at')
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) {
      setError(error.message)
      return
    }
    setRequests(data)
    setError(null)
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  return { requests, error, reload }
}
