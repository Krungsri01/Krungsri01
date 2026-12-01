// Hook ແຊັດແບບ real-time ຂອງຫ້ອງໜຶ່ງ (1 ຫ້ອງ = ຜູ້ໃຊ້ 1 ຄົນ ກັບ admin)
//   role 'user'  → ຫ້ອງຂອງຕົນເອງ
//   role 'admin' → ຫ້ອງຂອງຜູ້ໃຊ້ roomUserId
//
// ວິທີເຮັດວຽກ:
//   1. ໂຫຼດຂໍ້ຄວາມເກົ່າທັງໝົດຄັ້ງດຽວ
//   2. ຟັງ Supabase Realtime: ເມື່ອມີແຖວໃໝ່ (INSERT) ຫຼື ຖືກອ່ານ (UPDATE) ໃນຫ້ອງນີ້
//      ຖານຂໍ້ມູນຈະ "push" ມາໃຫ້ທັນທີ ບໍ່ຕ້ອງ refresh
//   RLS ຍັງໃຊ້ກັບ Realtime → ຜູ້ໃຊ້ບໍ່ໄດ້ຮັບຂໍ້ຄວາມຂອງຫ້ອງອື່ນ
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { clearChat, deleteChatImage } from '../lib/chatImages.js'

// ເພີ່ມ ຫຼື ແທນທີ່ຂໍ້ຄວາມຕາມ id ແລ້ວລຽງຕາມເວລາ (ກັນຂໍ້ຄວາມຊ້ຳ)
function upsert(list, msg) {
  const others = list.filter((m) => m.id !== msg.id)
  return [...others, msg].sort((a, b) => a.id - b.id)
}

export function useChat(roomUserId, role) {
  const [messages, setMessages] = useState(null)
  const [error, setError] = useState(null)
  const [connected, setConnected] = useState(false)
  // ລູກຄ້າເຂົ້າຫ້ອງ → ໃຫ້ເຊີບເວີບັນທຶກຄຳທັກທາຍ (migration 027). ລົ້ມເຫຼວ = ໜ້າເວັບສະແດງແທນ
  const [greetFailed, setGreetFailed] = useState(false)

  useEffect(() => {
    if (role !== 'user' || !roomUserId) return
    let cancelled = false
    supabase.rpc('chat_greet').then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        console.warn('chat_greet failed:', error.message)
        setGreetFailed(true)
      } else if (data?.id) {
        setMessages((prev) => upsert(prev ?? [], data))
      }
    })
    return () => {
      cancelled = true
    }
  }, [role, roomUserId])

  useEffect(() => {
    if (!roomUserId) return
    let cancelled = false

    supabase
      .from('chat_messages')
      .select('*')
      .eq('user_id', roomUserId)
      .order('id', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return
        setError(error?.message ?? null)
        // ລວມກັບຂໍ້ຄວາມທີ່ອາດມາທາງ realtime ກ່ອນໂຫຼດສຳເລັດ
        setMessages((prev) => (data ?? []).reduce(upsert, prev ?? []))
      })

    const channel = supabase
      .channel(`chat-${roomUserId}-${role}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages', filter: `user_id=eq.${roomUserId}` },
        (payload) => {
          if (payload.new?.id) setMessages((prev) => upsert(prev ?? [], payload.new))
        },
      )
      .subscribe((status) => setConnected(status === 'SUBSCRIBED'))

    // cleanup: ເຊົາຟັງເມື່ອອອກຈາກໜ້າ ຫຼື ປ່ຽນຫ້ອງ
    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [roomUserId, role])

  const send = useCallback(
    async (body, imagePath = null) => {
      const { data, error } =
        role === 'admin'
          ? await supabase.rpc('admin_send_chat_message', { p_user: roomUserId, p_body: body, p_image: imagePath })
          : await supabase.rpc('send_chat_message', { p_body: body, p_image: imagePath })
      if (error) throw new Error(error.message)
      // ສະແດງທັນທີ ບໍ່ຕ້ອງລໍຖ້າ realtime (ຖ້າ realtime ມາຕາມຫຼັງ upsert ຈະບໍ່ໃຫ້ຊ້ຳ)
      setMessages((prev) => upsert(prev ?? [], data))
    },
    [roomUserId, role],
  )

  // ມີຂໍ້ຄວາມຈາກອີກຝ່າຍທີ່ຍັງບໍ່ອ່ານບໍ → ໝາຍວ່າອ່ານແລ້ວ
  const otherSide = role === 'admin' ? 'user' : 'admin'
  const hasUnread = messages?.some((m) => m.sender === otherSide && !m.read_at)
  useEffect(() => {
    if (!hasUnread) return
    // ສຳຄັນ: supabase.rpc() ຈະບໍ່ສົ່ງ request ຈົນກວ່າຈະມີ await ຫຼື .then()
    // ຜົນ (read_at) ຈະກັບມາທາງ realtime ເປັນ UPDATE ເອງ
    supabase.rpc('mark_chat_read', role === 'admin' ? { p_user: roomUserId } : {}).then(({ error }) => {
      if (error) console.warn('mark_chat_read failed:', error.message)
    })
  }, [hasUnread, role, roomUserId])

  // admin: ລຶບຮູບໃນຂໍ້ຄວາມ (ອັບເດດທັນທີ, realtime ຈະສົ່ງ UPDATE ໄປຫາອີກຝ່າຍ)
  const removeImage = useCallback(async (messageId) => {
    await deleteChatImage(messageId)
    setMessages((prev) =>
      (prev ?? []).map((m) => (m.id === messageId ? { ...m, image_path: null, image_removed: true } : m)),
    )
  }, [])

  // admin: ລ້າງແຊັດທັງຫ້ອງ (ລຶບຂໍ້ຄວາມ ແລະ ໄຟລ໌ຮູບ) → ຫ້ອງວ່າງທັນທີ
  const clear = useCallback(async () => {
    await clearChat(roomUserId)
    setMessages([])
  }, [roomUserId])

  return { messages, error, connected, send, removeImage, clear, greetFailed }
}
