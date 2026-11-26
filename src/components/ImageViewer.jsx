// ເບິ່ງຮູບເຕັມຈໍໃນໜ້າເວັບ (ແທນການເປີດແທັບໃໝ່ທີ່ບໍ່ມີປຸ່ມກັບ ເຊັ່ນ ໃນແອັບ ຫຼື ມືຖື)
// ປິດໄດ້ 3 ທາງ: ປຸ່ມ ✕ · ກົດພື້ນທີ່ນອກຮູບ · ກົດ Esc
import { useEffect, useRef } from 'react'

export default function ImageViewer({ src, alt = '', onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (src && !dialog.open) dialog.showModal()
    else if (!src && dialog.open) dialog.close()
  }, [src])

  return (
    <dialog
      ref={ref}
      className="image-viewer"
      aria-label="ดูรูป"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // ກົດພື້ນດຳ (ບໍ່ແມ່ນຮູບ) → ປິດ
      onClick={(e) => {
        if (e.target === e.currentTarget || e.target.classList.contains('image-viewer-stage')) onClose()
      }}
    >
      {src && (
        <>
          <button type="button" className="image-viewer-close" onClick={onClose} aria-label="ปิดรูป" autoFocus>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <div className="image-viewer-stage">
            <img src={src} alt={alt} />
          </div>
        </>
      )}
    </dialog>
  )
}
