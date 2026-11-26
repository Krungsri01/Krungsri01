// ສະແດງເມື່ອຍັງບໍ່ໄດ້ໃສ່ຄ່າ Supabase ໃນ .env
export default function SetupNotice() {
  return (
    <div className="card setup-notice">
      <h2>ยังไม่ได้เชื่อมต่อ Supabase</h2>
      <p>
        สร้างไฟล์ <code>.env.local</code> จาก <code>.env.example</code> แล้วใส่{' '}
        <code>VITE_SUPABASE_URL</code> และ <code>VITE_SUPABASE_ANON_KEY</code> จากนั้นปิดแล้วเปิด{' '}
        <code>npm run dev</code> ใหม่
      </p>
      <p className="muted">ดูขั้นตอนโดยละเอียดใน README.md</p>
    </div>
  )
}
