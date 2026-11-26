// ໂຫຼດປຸ່ມຈຳນວນດ່ວນທີ່ admin ຕັ້ງໄວ້ (app_settings.trade_presets)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

export const DEFAULT_PRESETS = { thb: [1000, 5000, 10000], pct: [25, 50, 100] }

function clean(list) {
  return Array.isArray(list) ? list.map(Number).filter((n) => Number.isFinite(n) && n > 0) : []
}

export function useTradePresets() {
  const [presets, setPresets] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(() => {
    return supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'trade_presets')
      .maybeSingle()
      .then(({ data, error }) => {
        setError(error?.message ?? null)
        const v = data?.value ?? DEFAULT_PRESETS
        setPresets({ thb: clean(v.thb), pct: clean(v.pct) })
      })
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { presets, error, reload }
}
