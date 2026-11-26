// Hook ໂຫຼດບັນຊີ (ເງິນສົດ ແລະ ທອງ) ຂອງຜູ້ໃຊ້ທີ່ເຂົ້າສູ່ລະບົບ
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { STARTING_CASH } from '../lib/portfolio.js'

export function useAccount() {
  const { user } = useAuth()
  const [account, setAccount] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    if (!user) return
    const { data, error } = await supabase
      .from('profiles')
      .select('cash_thb, gold_oz, starting_cash_thb')
      .eq('id', user.id)
      .maybeSingle()

    if (error) {
      setError(error.message)
      return
    }
    // Supabase ສົ່ງ numeric ມາເປັນ string ຫຼື number → ແປງເປັນ Number ທຸກຄັ້ງ
    setAccount({
      cash: Number(data?.cash_thb ?? STARTING_CASH),
      goldOz: Number(data?.gold_oz ?? 0),
      startingCash: Number(data?.starting_cash_thb ?? STARTING_CASH),
    })
    setError(null)
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  return { account, error, reload }
}
