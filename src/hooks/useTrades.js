// Hook ໂຫຼດປະຫວັດການຊື້ຂາຍຂອງຜູ້ໃຊ້ (ລຽງຈາກເກົ່າ → ໃໝ່)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'

export function useTrades() {
  const { user } = useAuth()
  const [trades, setTrades] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    if (!user) return
    // RLS ໃນຖານຂໍ້ມູນຮັບປະກັນວ່າຈະໄດ້ແຕ່ trades ຂອງຕົນເອງ
    const { data, error } = await supabase
      .from('trades')
      .select('id, side, quantity_oz, price_thb, total_thb, created_at')
      .order('created_at', { ascending: true })

    if (error) {
      setError(error.message)
      return
    }
    setTrades(data)
    setError(null)
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  return { trades, error, reload }
}
