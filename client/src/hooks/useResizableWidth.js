import { useCallback, useEffect, useRef, useState } from 'react'

// Space (px) always left for the content beside the resizable panel.
const MIN_CONTENT_WIDTH_PX = 480
const KEYBOARD_STEP_PX = 16
const KEYBOARD_LARGE_STEP_PX = 48

const readStoredWidth = (storageKey) => {
  try {
    const value = Number.parseInt(window.localStorage.getItem(storageKey), 10)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

const storeWidth = (storageKey, width) => {
  try {
    window.localStorage.setItem(storageKey, String(Math.round(width)))
  } catch {
    // Storage can be unavailable (private mode, quota); the width just won't persist.
  }
}

/**
 * Width state for a panel whose right edge can be dragged (pointer or keyboard).
 * The width is clamped so the content beside it keeps at least MIN_CONTENT_WIDTH_PX,
 * and is remembered in localStorage under `storageKey`.
 */
export const useResizableWidth = ({ storageKey, defaultWidth = 320, minWidth = 280, maxWidth = 560 }) => {
  const getMaxWidth = useCallback(() => {
    const viewportLimit = typeof window === 'undefined' ? maxWidth : window.innerWidth - MIN_CONTENT_WIDTH_PX
    return Math.max(minWidth, Math.min(maxWidth, viewportLimit))
  }, [maxWidth, minWidth])
  const clamp = useCallback((value) => Math.min(getMaxWidth(), Math.max(minWidth, Math.round(value))), [getMaxWidth, minWidth])

  const [width, setWidth] = useState(() => clamp(readStoredWidth(storageKey) ?? defaultWidth))
  const [isResizing, setIsResizing] = useState(false)
  const [maxAllowed, setMaxAllowed] = useState(getMaxWidth)
  const widthRef = useRef(width)
  const dragRef = useRef(null)

  const applyWidth = useCallback((value, { persist = false } = {}) => {
    const next = clamp(value)
    widthRef.current = next
    setWidth(next)
    if (persist) storeWidth(storageKey, next)
  }, [clamp, storageKey])

  // Keep the panel inside the viewport when the window shrinks, and grow back to the
  // user's chosen (stored) width when it widens again. Not persisted: it's not a user choice.
  useEffect(() => {
    const handleResize = () => {
      if (dragRef.current) return
      setMaxAllowed(getMaxWidth())
      const next = clamp(readStoredWidth(storageKey) ?? defaultWidth)
      if (next !== widthRef.current) applyWidth(next)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [applyWidth, clamp, defaultWidth, getMaxWidth, storageKey])

  // While dragging, keep the resize cursor everywhere and stop text from being selected.
  useEffect(() => {
    if (!isResizing) return undefined
    const { cursor, userSelect } = document.body.style
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.body.style.cursor = cursor
      document.body.style.userSelect = userSelect
    }
  }, [isResizing])

  const endDrag = (event) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setIsResizing(false)
    storeWidth(storageKey, widthRef.current)
  }

  const handleProps = {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': 'vertical',
    'aria-valuenow': width,
    'aria-valuemin': minWidth,
    'aria-valuemax': maxAllowed,
    onPointerDown: (event) => {
      if (event.button !== 0) return
      event.preventDefault()
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // The pointer may already be gone; the drag still works while it stays over the handle.
      }
      dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startWidth: widthRef.current }
      setMaxAllowed(getMaxWidth())
      setIsResizing(true)
    },
    onPointerMove: (event) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      applyWidth(drag.startWidth + (event.clientX - drag.startX))
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: endDrag,
    onDoubleClick: () => applyWidth(defaultWidth, { persist: true }),
    onKeyDown: (event) => {
      const step = event.shiftKey ? KEYBOARD_LARGE_STEP_PX : KEYBOARD_STEP_PX
      const targets = {
        ArrowLeft: widthRef.current - step,
        ArrowRight: widthRef.current + step,
        Home: minWidth,
        End: getMaxWidth(),
      }
      if (!(event.key in targets)) return
      event.preventDefault()
      applyWidth(targets[event.key], { persist: true })
    },
  }

  return { width, isResizing, handleProps }
}
