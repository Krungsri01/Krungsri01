// ໜ້າຕິດຕໍ່ເຈົ້າໜ້າທີ່: ປຸ່ມ LINE (ຖ້າ admin ໃສ່ລິ້ງ) + ແຊັດແບບ real-time ກັບ admin
import ChatBox from '../components/ChatBox.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLineUrl } from '../context/SiteSettingsContext.jsx'

function LineLogo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 3C6.48 3 2 6.6 2 11.05c0 3.99 3.55 7.33 8.35 7.96.33.07.77.22.88.5.1.25.07.65.03.9l-.14.85c-.04.25-.2.98.86.53 1.06-.45 5.72-3.37 7.8-5.77C21.21 14.44 22 12.84 22 11.05 22 6.6 17.52 3 12 3Zm-3.6 10.6H6.45a.53.53 0 0 1-.53-.53V9.2a.53.53 0 0 1 1.06 0v3.34H8.4a.53.53 0 0 1 0 1.06Zm2.02-.53a.53.53 0 0 1-1.06 0V9.2a.53.53 0 0 1 1.06 0v3.87Zm4.68 0a.53.53 0 0 1-.95.32l-1.98-2.7v2.38a.53.53 0 0 1-1.06 0V9.2a.53.53 0 0 1 .95-.32l1.98 2.7V9.2a.53.53 0 0 1 1.06 0v3.87Zm3.13-2.47a.53.53 0 0 1 0 1.06h-1.42v.88h1.42a.53.53 0 0 1 0 1.06h-1.95a.53.53 0 0 1-.53-.53V9.2c0-.29.24-.53.53-.53h1.95a.53.53 0 0 1 0 1.06h-1.42v.87h1.42Z"
      />
    </svg>
  )
}

export default function ContactPage() {
  const { user } = useAuth()
  const lineUrl = useLineUrl()

  return (
    <div className="page">
      {lineUrl && (
        <a className="line-btn" href={lineUrl} target="_blank" rel="noopener noreferrer">
          <LineLogo />
          ติดต่อทาง LINE
        </a>
      )}

      <ChatBox
        roomUserId={user.id}
        role="user"
        title="แชทกับเจ้าหน้าที่"
        subtitle="ข้อความจะแสดงทันทีเมื่อเจ้าหน้าที่ตอบกลับ"
      />
    </div>
  )
}
