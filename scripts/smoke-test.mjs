// ທົດສອບລະບົບທັງໝົດກັບ Supabase ແທ້: ສະໝັກ → ຊື້ → ຂາຍ → ກວດກົດ → ຄວາມປອດໄພ → ຣີເຊັດ
// ແລ່ນ: node --env-file=.env.local scripts/smoke-test.mjs
// ໝາຍເຫດ: ຈະສ້າງຜູ້ໃຊ້ທົດສອບ (smoke-...@example.com) ໄວ້ໃນ Supabase. ລຶບໄດ້ໃນ Authentication → Users
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const supabase = createClient(url, key, { auth: { persistSession: false } })

let failed = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  · ' + detail : ''}`)
  if (!ok) failed++
}

// 1. ຄົນທີ່ບໍ່ເຂົ້າສູ່ລະບົບ ອ່ານລາຄາໄດ້ ແຕ່ເທຣດບໍ່ໄດ້
const hist = await supabase.rpc('get_price_history', {
  p_from: new Date(Date.now() - 365 * 864e5).toISOString(),
  p_bucket: '1 day',
})
check('anon reads 1Y price history', !hist.error && hist.data.length > 50, `${hist.data?.length} points`)
const anonTrade = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 1 })
check('anon cannot trade', Boolean(anonTrade.error), anonTrade.error?.message)
const anonAdmin = await supabase.rpc('admin_list_users')
check('anon cannot open admin user list', Boolean(anonAdmin.error), anonAdmin.error?.message)

// 2. ສະໝັກ (ບໍ່ຕ້ອງຢືນຢັນ email)
const email = `smoke-${Date.now()}@example.com`
const password = randomBytes(12).toString('hex')
const signUp = await supabase.auth.signUp({ email, password, options: { data: { display_name: 'Smoke Tester' } } })
check('sign up returns a session (Confirm email is off)', Boolean(signUp.data?.session), signUp.error?.message)
const uid = signUp.data?.user?.id

const profile = await supabase.from('profiles').select('*').single()
check('new profile starts with ฿0 and 0 oz', Number(profile.data?.cash_thb) === 0 && Number(profile.data?.gold_oz) === 0)
check('display name is saved from sign-up', profile.data?.display_name === 'Smoke Tester', profile.data?.display_name)

// 2b. ບັນຊີໃໝ່ຕ້ອງລໍຖ້າ admin ອະນຸມັດ
check('new account starts as pending', profile.data?.status === 'pending', profile.data?.status)
const pendingTrade = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 0.1 })
check('pending account cannot trade', Boolean(pendingTrade.error), pendingTrade.error?.message)
const pendingChat = await supabase.rpc('send_chat_message', { p_body: 'hi' })
check('pending account cannot chat', Boolean(pendingChat.error), pendingChat.error?.message)
const pendingReset = await supabase.rpc('reset_account')
check('pending account cannot reset', Boolean(pendingReset.error), pendingReset.error?.message)
const selfApprove = await supabase.rpc('admin_set_user_status', { p_user: uid, p_status: 'approved' })
check('user cannot approve themself', Boolean(selfApprove.error), selfApprove.error?.message)
const directApprove = await supabase.from('profiles').update({ status: 'approved' }).eq('id', uid).select()
const stillPending = await supabase.from('profiles').select('status').single()
check('user cannot edit own status directly', stillPending.data?.status === 'pending', directApprove.error?.message ?? 'no rows updated')

// ລໍຖ້າ admin ອະນຸມັດ (ຕອນທົດສອບ: ອະນຸມັດໃນ /admin ຫຼື SQL Editor ພາຍໃນ 2 ນາທີ)
console.log(`\n>>> WAITING FOR APPROVAL of ${email} (id ${uid})\n`)
let approved = false
for (let i = 0; i < 120 && !approved; i++) {
  await new Promise((r) => setTimeout(r, 1000))
  approved = (await supabase.from('profiles').select('status').single()).data?.status === 'approved'
}
check('account becomes usable after admin approval', approved)
if (!approved) {
  console.log('\nNOT APPROVED IN TIME — stopping')
  process.exit(1)
}

// 2c. ເງິນ ฿0 → ຊື້ບໍ່ໄດ້ ຈົນກວ່າ admin ຈະເຕີມເງິນ (ປຸ່ມ "ปรับเงิน" ໃນ /admin)
const brokeBuy = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 0.01 })
check('account with ฿0 cannot buy', Boolean(brokeBuy.error), brokeBuy.error?.message)

console.log(`\n>>> ADD AT LEAST ฿300,000 to ${email} via "ปรับเงิน" in /admin (within 2 minutes)\n`)
let funded = false
for (let i = 0; i < 120 && !funded; i++) {
  await new Promise((r) => setTimeout(r, 1000))
  funded = Number((await supabase.from('profiles').select('cash_thb').single()).data?.cash_thb) >= 300000
}
check('admin added cash', funded)
if (!funded) {
  console.log('\nNO CASH ADDED IN TIME — stopping')
  process.exit(1)
}

// 3. ຊື້ ແລະ ຂາຍ
const buy = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 1 })
check('buy 1 oz', !buy.error, buy.error?.message ?? `price ${buy.data?.price_thb}, cash ${buy.data?.cash_thb}`)
const sell = await supabase.rpc('execute_trade', { p_side: 'sell', p_quantity: 0.5 })
check('sell 0.5 oz', !sell.error, sell.error?.message ?? `gold left ${sell.data?.gold_oz}`)

// 4. ກົດການຊື້ຂາຍ
const tooMuch = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 100 })
check('cannot buy more than cash allows', Boolean(tooMuch.error), tooMuch.error?.message)
const oversell = await supabase.rpc('execute_trade', { p_side: 'sell', p_quantity: 5 })
check('cannot sell more gold than held', Boolean(oversell.error), oversell.error?.message)
const zero = await supabase.rpc('execute_trade', { p_side: 'buy', p_quantity: 0 })
check('cannot trade zero', Boolean(zero.error), zero.error?.message)

// 5. ແກ້ໄຂຂໍ້ມູນໂດຍກົງບໍ່ໄດ້ (RLS)
await supabase.from('profiles').update({ cash_thb: 99999999 }).eq('id', uid)
const after = await supabase.from('profiles').select('cash_thb').single()
check('direct balance edit is blocked', Number(after.data?.cash_thb) < 1000000, `cash ${after.data?.cash_thb}`)
const fakeTrade = await supabase.from('trades').insert({ user_id: uid, side: 'buy', quantity_oz: 1, price_thb: 1, total_thb: 1 })
check('direct trade insert is blocked', Boolean(fakeTrade.error), fakeTrade.error?.message)

const trades = await supabase.from('trades').select('*')
check('sees own 2 trades', trades.data?.length === 2, `${trades.data?.length} rows`)

// 5b. ຫຼັງບ້ານ: ຜູ້ໃຊ້ທຳມະດາເຂົ້າບໍ່ໄດ້
const isAdmin = await supabase.rpc('is_admin')
check('new user is not admin', isAdmin.data === false, isAdmin.error?.message)
const userList = await supabase.rpc('admin_list_users')
check('non-admin cannot list users', Boolean(userList.error), userList.error?.message)
const otherTrades = await supabase.rpc('admin_user_trades', { p_user: uid })
check('non-admin cannot read trades via admin function', Boolean(otherTrades.error), otherTrades.error?.message)
const selfPromote = await supabase.from('admins').insert({ user_id: uid })
check('user cannot make themself admin', Boolean(selfPromote.error), selfPromote.error?.message)

// 5c. ແຊັດ real-time
// ຜູ້ໃຊ້ຄົນທີສອງ (spy) ຟັງຫ້ອງຂອງຜູ້ໃຊ້ຄົນທຳອິດ → RLS ຕ້ອງບໍ່ສົ່ງຫຍັງໃຫ້
const spy = createClient(url, key, { auth: { persistSession: false } })
await spy.auth.signUp({ email: `smoke-spy-${Date.now()}@example.com`, password: randomBytes(12).toString('hex') })

const ownEvents = []
const spyEvents = []
const subscribe = (client, events, name) =>
  new Promise((resolve) => {
    const ch = client
      .channel(name)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `user_id=eq.${uid}` }, (p) =>
        events.push(p.new),
      )
      .subscribe((status) => status === 'SUBSCRIBED' && resolve(ch))
  })
// realtime ຕ້ອງໃຊ້ token ຂອງຜູ້ໃຊ້ (ບໍ່ດັ່ງນັ້ນ RLS ຈະເຫັນເປັນ anon)
await supabase.realtime.setAuth((await supabase.auth.getSession()).data.session.access_token)
await spy.realtime.setAuth((await spy.auth.getSession()).data.session.access_token)
const ownCh = await subscribe(supabase, ownEvents, 'smoke-own')
const spyCh = await subscribe(spy, spyEvents, 'smoke-spy')

const sent = await supabase.rpc('send_chat_message', { p_body: 'smoke realtime message' })
check('user can send a chat message', !sent.error && sent.data?.sender === 'user', sent.error?.message)
await new Promise((r) => setTimeout(r, 4000)) // ລໍຖ້າ realtime ສົ່ງມາ
check('user receives own message via realtime', ownEvents.some((m) => m.id === sent.data?.id), `${ownEvents.length} events`)
check('other user does NOT receive it via realtime', spyEvents.length === 0, `${spyEvents.length} events`)
await supabase.removeChannel(ownCh)
await spy.removeChannel(spyCh)

const spyRead = await spy.from('chat_messages').select('id').eq('user_id', uid)
check('other user cannot read the chat', spyRead.data?.length === 0, `${spyRead.data?.length} rows`)
const fakeStaff = await supabase.from('chat_messages').insert({ user_id: uid, sender: 'admin', body: 'fake staff' })
check('user cannot insert a fake staff message', Boolean(fakeStaff.error), fakeStaff.error?.message)
const asAdmin = await supabase.rpc('admin_send_chat_message', { p_user: uid, p_body: 'x' })
check('non-admin cannot send as staff', Boolean(asAdmin.error), asAdmin.error?.message)
const chatList = await supabase.rpc('admin_list_chats')
check('non-admin cannot list chat rooms', Boolean(chatList.error), chatList.error?.message)
const markOther = await supabase.rpc('mark_chat_read', { p_user: uid })
check('non-admin cannot mark as staff-read', Boolean(markOther.error), markOther.error?.message)
// 5d. ລຶບບັນຊີ: ຜູ້ໃຊ້ທຳມະດາລຶບຄົນອື່ນບໍ່ໄດ້
const spyId = (await spy.auth.getUser()).data.user?.id
const delOther = await supabase.rpc('admin_delete_user', { p_user: spyId })
check('non-admin cannot delete another account', Boolean(delOther.error), delOther.error?.message)
const spyStill = await spy.from('profiles').select('id').single()
check('that account still exists afterwards', spyStill.data?.id === spyId)

const empty = await supabase.rpc('send_chat_message', { p_body: '   ' })
check('empty chat message is rejected', Boolean(empty.error), empty.error?.message)

// 6. ຣີເຊັດ
const reset = await supabase.rpc('reset_account')
const afterReset = await supabase.from('profiles').select('*').single()
const tradesAfter = await supabase.from('trades').select('id')
check('reset sets cash to ฿0 and clears trades', !reset.error && Number(afterReset.data?.cash_thb) === 0 && tradesAfter.data?.length === 0)

console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED')
process.exit(failed ? 1 : 0)
