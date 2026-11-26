// ເກັບສະຖານະ "ໃຜເຂົ້າສູ່ລະບົບຢູ່" ໄວ້ບ່ອນດຽວ ແລ້ວແບ່ງໃຫ້ທຸກໜ້າໃຊ້ຜ່ານ useAuth()
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

const AuthContext = createContext(null)

// ກວດວ່າບັນຊີຍັງມີຢູ່ທຸກໆ 30 ວິນາທີ (ແລະ ທຸກຄັ້ງທີ່ກັບມາເປີດແທັບນີ້)
const ACCOUNT_CHECK_MS = 30_000

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [accountDeleted, setAccountDeleted] = useState(false)
  const userId = session?.user?.id

  // ຂໍ້ມູນ profile (ຊື່ທີ່ສະແດງ + ສະຖານະອະນຸມັດ) ຂອງຜູ້ໃຊ້ປັດຈຸບັນ
  // ເກັບ userId ໄວ້ນຳ → ຖ້າປ່ຽນຜູ້ໃຊ້ ຂໍ້ມູນເກົ່າຈະບໍ່ຖືກໃຊ້ (profile = null ຈົນກວ່າໂຫຼດໃໝ່)
  const [profileState, setProfileState] = useState({ userId: null, data: null })
  const profile = profileState.userId === userId ? profileState.data : null

  // ອ່ານ user id ຈາກ session ປັດຈຸບັນ → ເອີ້ນໄດ້ທັນທີຫຼັງສະໝັກ (ກ່ອນ state userId ຈະອັບເດດ)
  const refreshProfile = useCallback(async () => {
    if (!supabase) return
    const id = (await supabase.auth.getSession()).data.session?.user?.id
    if (!id) return
    const { data, error } = await supabase
      .from('profiles')
      .select('*') // '*' → ບໍ່ພັງ ຖ້າຍັງບໍ່ໄດ້ແລ່ນ migration 011 (photo_path ຈະເປັນ undefined)
      .eq('id', id)
      .maybeSingle()
    if (!error && data) {
      setProfileState({
        userId: id,
        data: {
          displayName: data.display_name,
          status: data.status,
          photoPath: data.photo_path,
          firstName: data.first_name ?? null,
          lastName: data.last_name ?? null,
          bankName: data.bank_name ?? null, // migration 034
          bankAccount: data.bank_account ?? null,
        },
      })
    }
  }, [])

  // ທຸກ 30 ວິນາທີ (ແລະ ເມື່ອກັບມາເປີດແທັບ):
  //   1. Logout ອັດຕະໂນມັດເມື່ອ admin ລຶບບັນຊີນີ້
  //      token ທີ່ຢູ່ໃນ browser ຍັງໃຊ້ໄດ້ຈົນໝົດອາຍຸ (≤ 1 ຊົ່ວໂມງ) → ຕ້ອງຖາມເຊີບເວີເອງ
  //      getUser() ຖາມເຊີບເວີທຸກຄັ້ງ: ຖ້າບັນຊີຖືກລຶບ ຈະໄດ້ error code 'user_not_found'
  //   2. ໂຫຼດສະຖານະອະນຸມັດໃໝ່ → ຜູ້ທີ່ລໍຖ້າຈະເຂົ້າໃຊ້ໄດ້ເອງເມື່ອ admin ອະນຸມັດ
  useEffect(() => {
    if (!supabase || !userId) return
    let stopped = false

    async function check() {
      const { error } = await supabase.auth.getUser()
      // logout ສະເພາະເມື່ອເຊີບເວີຢືນຢັນວ່າບໍ່ມີບັນຊີ (ເນັດຫຼຸດ ຫຼື error ອື່ນ ບໍ່ logout)
      if (!stopped && error?.code === 'user_not_found') {
        stopped = true
        setAccountDeleted(true)
        // scope 'local' = ລຶບ session ໃນ browser ນີ້ (ເຊີບເວີບໍ່ມີບັນຊີໃຫ້ logout ແລ້ວ)
        await supabase.auth.signOut({ scope: 'local' })
        return
      }
      if (!stopped && !error) refreshProfile()
    }

    function onVisible() {
      if (document.visibilityState === 'visible') check()
    }

    check()
    const timer = setInterval(check, ACCOUNT_CHECK_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId, refreshProfile])

  useEffect(() => {
    if (!supabase) return

    // 1) ອ່ານ session ທີ່ມີຢູ່ແລ້ວ (ເຊັ່ນ ເຂົ້າສູ່ລະບົບໄວ້ຕັ້ງແຕ່ມື້ວານ)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    // 2) ຟັງການປ່ຽນແປງ (ເຂົ້າ/ອອກລະບົບ)
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    signOut: () => supabase.auth.signOut(),
    profile, // { displayName, status, photoPath } ຫຼື null ຖ້າຍັງໂຫຼດບໍ່ສຳເລັດ
    refreshProfile,
    accountDeleted, // ໃຊ້ສະແດງຂໍ້ຄວາມໃນໜ້າເຂົ້າສູ່ລະບົບ
    clearAccountDeleted: () => setAccountDeleted(false),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
