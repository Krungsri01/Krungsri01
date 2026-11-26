// ໂຫຼດໜ້າເນື້ອຫາທີ່ admin ຕັ້ງຄ່າໄດ້ (ຕາຕະລາງ site_pages) ເຊັ່ນ 'terms'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

export const SITE_IMAGES_BUCKET = 'site-pages'

// path ໃນ storage → URL ທີ່ເປີດເບິ່ງໄດ້
export function siteImageUrl(path) {
  return supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl
}

export function useSitePage(slug) {
  const [page, setPage] = useState(null)
  const [error, setError] = useState(null)

  const reload = useCallback(() => {
    return supabase
      .from('site_pages')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data, error }) => {
        setError(error?.message ?? null)
        setPage(data ?? { slug, title: '', body: '', images: [] })
      })
  }, [slug])

  useEffect(() => {
    reload()
  }, [reload])

  return { page, error, reload }
}
