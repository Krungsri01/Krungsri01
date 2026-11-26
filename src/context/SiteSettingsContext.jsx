// ການຕັ້ງຄ່າເວັບທີ່ admin ປ່ຽນໄດ້ (ຕາຕະລາງ site_settings): ໂລໂກ້, ຊື່ເວັບ, % ຄ່າທຳນຽມຖອນ ແລະ ຂໍ້ຄວາມແຖບເລື່ອນ
// ໂຫຼດຄັ້ງດຽວທີ່ຮາກຂອງແອັບ ແລ້ວຟັງ realtime → ປ່ຽນທຸກໜ້າ, favicon ແລະ ຊື່ແທັບທັນທີ
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'
import { siteImageUrl } from '../hooks/useSitePage.js'

export const DEFAULT_SITE_NAME = 'GoldSim'
export const DEFAULT_WITHDRAW_FEE_PCT = 5
export const DEFAULT_MARQUEE_TEXT = 'Krungsri Asset Management มุ่งมั่นมอบประสบการณ์'
// ໂລໂກ້ຫຼັກ (Krungsri Asset Management): ໃຊ້ເມື່ອ admin ຍັງບໍ່ໄດ້ອັບໂຫຼດໂລໂກ້ອື່ນ
export const DEFAULT_LOGO = '/logo.png'
const TITLE_SUFFIX = 'ทดลองซื้อขายทอง'

const SiteSettingsContext = createContext({
  logoPath: null,
  logoUrl: null,
  siteName: DEFAULT_SITE_NAME,
  withdrawFeePct: DEFAULT_WITHDRAW_FEE_PCT,
  lineUrl: null,
  marqueeText: DEFAULT_MARQUEE_TEXT,
  reload: () => {},
})

function setFavicon(href) {
  let link = document.querySelector('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.removeAttribute('type') // ໂລໂກ້ອາດເປັນ png/jpg ບໍ່ແມ່ນ svg
  link.href = href
}

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState({
    logoPath: null,
    siteName: DEFAULT_SITE_NAME,
    withdrawFeePct: DEFAULT_WITHDRAW_FEE_PCT,
    lineUrl: null,
    marqueeText: DEFAULT_MARQUEE_TEXT,
  })

  const apply = useCallback((row) => {
    setSettings({
      logoPath: row?.logo_path ?? null,
      siteName: row?.site_name?.trim() || DEFAULT_SITE_NAME,
      withdrawFeePct: row?.withdraw_fee_pct != null ? Number(row.withdraw_fee_pct) : DEFAULT_WITHDRAW_FEE_PCT,
      lineUrl: row?.line_url || null,
      marqueeText: row?.marquee_text?.trim() || DEFAULT_MARQUEE_TEXT,
    })
  }, [])

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return
    const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle()
    if (!error) apply(data)
  }, [apply])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    reload()
    const channel = supabase
      .channel('site-settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, (payload) => apply(payload.new))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [reload, apply])

  const { logoPath, siteName, withdrawFeePct, lineUrl, marqueeText } = settings
  const logoUrl = logoPath ? siteImageUrl(logoPath) : DEFAULT_LOGO

  useEffect(() => {
    setFavicon(logoUrl)
  }, [logoUrl])

  useEffect(() => {
    document.title = `${siteName} · ${TITLE_SUFFIX}`
  }, [siteName])

  return (
    <SiteSettingsContext.Provider value={{ logoPath, logoUrl, siteName, withdrawFeePct, lineUrl, marqueeText, reload }}>{children}</SiteSettingsContext.Provider>
  )
}

export const useSiteSettings = () => useContext(SiteSettingsContext)
export const useSiteName = () => useContext(SiteSettingsContext).siteName
export const useLineUrl = () => useContext(SiteSettingsContext).lineUrl
export const useWithdrawFeePct = () => useContext(SiteSettingsContext).withdrawFeePct
export const useMarqueeText = () => useContext(SiteSettingsContext).marqueeText
