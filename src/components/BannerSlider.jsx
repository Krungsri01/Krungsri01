// ແບນເນີສະໄລຮູບ: ເລື່ອນເອງທຸກ 4 ວິ, ປັດດ້ວຍນິ້ວ/ເມົ້າໄດ້, ກົດຈຸດເພື່ອໄປຮູບນັ້ນ
// ວົນບໍ່ຮູ້ຈົບແບບບໍ່ກະຕຸກ: ຕໍ່ສຳເນົາຮູບທຳອິດໄວ້ທ້າຍ, ເລື່ອນໄປເຖິງແລ້ວກະໂດດກັບຄືນແບບບໍ່ມີອະນິເມຊັນ
import { useCallback, useEffect, useRef, useState } from 'react'

const INTERVAL_MS = 4000
const SWIPE_THRESHOLD = 0.15 // ປັດເກີນ 15% ຂອງຄວາມກວ້າງ = ປ່ຽນຮູບ

export default function BannerSlider({ slides }) {
  const count = slides.length
  const [index, setIndex] = useState(0) // 0..count (count = ສຳເນົາຮູບທຳອິດ)
  const [animate, setAnimate] = useState(true)
  const [dragPx, setDragPx] = useState(0)
  const [paused, setPaused] = useState(false)
  const viewportRef = useRef(null)
  const drag = useRef(null)
  // ເກັບ index ລ່າສຸດໄວ້ໃນ ref: ການປັດໄວໆ pointerup ອາດມາກ່ອນ React render ຄ່າໃໝ່
  const indexRef = useRef(0)
  indexRef.current = index
  const setIdx = (i) => {
    indexRef.current = i
    setIndex(i)
  }

  const go = useCallback(
    (next) => {
      setAnimate(true)
      setIndex(((next % (count + 1)) + count + 1) % (count + 1))
    },
    [count],
  )

  // ເລື່ອນອັດຕະໂນມັດ (ຢຸດເມື່ອຈັບ/ລາກ ຫຼື ແທັບບໍ່ໄດ້ເປີດຢູ່)
  useEffect(() => {
    if (paused || count < 2) return
    const id = setInterval(() => {
      if (!document.hidden) go(index + 1)
    }, INTERVAL_MS)
    return () => clearInterval(id)
  }, [paused, index, go, count])

  // ເຖິງສຳເນົາທ້າຍແລ້ວ → ກະໂດດກັບໄປຮູບແທ້ອັນທຳອິດແບບບໍ່ມີອະນິເມຊັນ
  const onTransitionEnd = () => {
    if (index === count) {
      setAnimate(false)
      setIndex(0)
    }
  }

  // ເປີດອະນິເມຊັນຄືນຫຼັງກະໂດດ (ລໍ 2 ເຟຣມ ໃຫ້ browser ວາດຕຳແໜ່ງໃໝ່ກ່ອນ)
  useEffect(() => {
    if (animate) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)))
    return () => cancelAnimationFrame(id)
  }, [animate])

  const onPointerDown = (e) => {
    if (count < 2) return
    drag.current = { x: e.clientX, y: e.clientY, active: false, id: e.pointerId }
    setPaused(true)
  }

  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.active) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) {
        // ເລື່ອນໜ້າຂຶ້ນລົງ → ບໍ່ແມ່ນການປັດຮູບ
        drag.current = null
        setPaused(false)
        return
      }
      if (Math.abs(dx) < 6) return
      d.active = true
      e.currentTarget.setPointerCapture?.(d.id)
      // ຮູບທຳອິດ ແລະ ສຳເນົາທ້າຍເປັນຮູບດຽວກັນ: ເລືອກອັນທີ່ມີຮູບຂ້າງໆໃຫ້ລາກໄປຫາ
      if (dx > 0 && indexRef.current === 0) setIdx(count)
      else if (dx < 0 && indexRef.current === count) setIdx(0)
    }
    d.dx = dx
    setAnimate(false)
    setDragPx(dx)
  }

  const endDrag = () => {
    const d = drag.current
    drag.current = null
    setPaused(false)
    if (!d?.active) return
    const width = viewportRef.current?.offsetWidth || 1
    const ratio = d.dx / width
    const cur = indexRef.current
    setDragPx(0)
    setAnimate(true)
    if (ratio < -SWIPE_THRESHOLD) setIdx(Math.min(cur + 1, count))
    else if (ratio > SWIPE_THRESHOLD) setIdx(Math.max(cur - 1, 0))
  }

  const items = count > 1 ? [...slides, slides[0]] : slides
  const active = index % count

  return (
    <section
      className="banner"
      aria-roledescription="carousel"
      aria-label="ข่าวสารกองทุน"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="banner-viewport"
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className={`banner-track${animate ? ' is-animating' : ''}`}
          style={{ transform: `translateX(calc(${-index * 100}% + ${dragPx}px))` }}
          onTransitionEnd={onTransitionEnd}
        >
          {items.map((s, i) => (
            <div
              className="banner-slide"
              key={i}
              aria-hidden={i % count !== active || i === count}
              role="group"
              aria-roledescription="slide"
              aria-label={`${(i % count) + 1} / ${count}`}
            >
              <img src={s.src} alt={s.alt} draggable="false" loading={i === 0 ? 'eager' : 'lazy'} />
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="banner-dots">
          {slides.map((s, i) => (
            <button
              key={i}
              type="button"
              className={`banner-dot${i === active ? ' active' : ''}`}
              aria-label={`ไปที่ภาพที่ ${i + 1}`}
              aria-current={i === active}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
