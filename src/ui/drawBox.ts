/**
 * DrawBox — finger/mouse draw-box UI component.
 *
 * A self-contained DOM component: a container <div> holding a <canvas>.
 * The player draws a wheel shape on the canvas; on stroke-end the stroke is
 * classified via classifyStroke and the resulting ShapeId is forwarded to the
 * provided callback.
 *
 * Design choices:
 * - Pointer Events API (pointerdown/pointermove/pointerup/pointercancel) covers
 *   both touch and mouse in one code path.
 * - The pure rules (classification, pointer mapping, label sizing) live in strokeInput.ts.
 * - No Three.js / physics imports — only classifyStroke + shapes types + DOM.
 * - Static visual styling (size, position, colors, safe-area insets) lives in
 *   the `.draw-box` rule in src/ui/styles.css; only the container's
 *   class name is set here. Dynamic feedback (border flash color) stays
 *   inline since it depends on the classified shape at runtime.
 */

import type { Point } from '../core/classifyStroke'
import { SHAPES } from '../core/shapes'
import { hexToCss } from '../core/color'
import {
  backingSize,
  feedbackFontPx,
  feedbackMaxWidth,
  feedbackOutlineWidth,
  fitFontPx,
  pointerToNorm,
  strokeToShape,
} from './strokeInput'
import type { ShapeId } from '../core/shapes'
import { t } from './i18n'
import type { MessageKey } from './i18n'

// ─── Tunable constants ────────────────────────────────────────────────────────

/** Live stroke line width in CSS pixels (scaled by DPR internally). */
const STROKE_WIDTH_PX = 3

/** Feedback flash duration in milliseconds. */
const FEEDBACK_DURATION_MS = 600

/** Stroke colour while drawing. */
const LIVE_STROKE_COLOR = 'rgba(255,255,255,0.9)'

/** Border color while idle (no feedback flash in progress) — matches styles.css. */
const IDLE_BORDER_COLOR = 'rgba(255,255,255,0.4)'

// ─── Public API ───────────────────────────────────────────────────────────────

export interface DrawBox {
  el: HTMLElement
}

/**
 * Create a draw-box component.
 *
 * @param onShape  Called with the classified ShapeId after each valid stroke.
 * @returns        `{ el }` — append `el` to the DOM and position it via CSS.
 */
export function createDrawBox(onShape: (id: ShapeId) => void): DrawBox {
  // ── Container ────────────────────────────────────────────────────────────────
  // Sizing/position/colors come from the `.draw-box` rule in styles.css.
  const container = document.createElement('div')
  container.className = 'draw-box'

  // ── Canvas ───────────────────────────────────────────────────────────────────
  // Sizing comes from the `.draw-box canvas` rule in styles.css.
  const canvas = document.createElement('canvas')
  container.appendChild(canvas)

  // ── Backing store sizing (DPR-aware) ─────────────────────────────────────────
  // Read the device pixel ratio at call time (not once at construction) so the
  // canvas stays correct if the window moves to a monitor with a different DPR.
  const currentDpr = (): number => window.devicePixelRatio ?? 1

  function syncCanvasSize(): void {
    const dpr = currentDpr()
    const rect = canvas.getBoundingClientRect()
    const { width, height } = backingSize(rect.width, rect.height, dpr)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
  }

  // Resize observer keeps backing store correct if the container is resized by CSS.
  const resizeObserver = new ResizeObserver(() => {
    syncCanvasSize()
  })
  resizeObserver.observe(container)

  // ── Drawing state ─────────────────────────────────────────────────────────────
  const ctx = canvas.getContext('2d')!
  let points: Point[] = []
  let isDrawing = false
  let feedbackTimer: ReturnType<typeof setTimeout> | null = null

  // ── Coordinate helpers ────────────────────────────────────────────────────────

  function recordPoint(e: PointerEvent): void {
    points.push(
      pointerToNorm(e.clientX, e.clientY, canvas.getBoundingClientRect(), currentDpr(), canvas),
    )
  }

  function cancelFeedback(): void {
    if (feedbackTimer === null) return
    clearTimeout(feedbackTimer)
    feedbackTimer = null
    container.style.borderColor = IDLE_BORDER_COLOR
  }

  // ── Live drawing ──────────────────────────────────────────────────────────────

  function clearCanvas(): void {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  function drawLiveStroke(): void {
    if (points.length < 2) return
    clearCanvas()
    ctx.save()
    ctx.strokeStyle = LIVE_STROKE_COLOR
    ctx.lineWidth = STROKE_WIDTH_PX * currentDpr()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    // Points are normalized 0..1; scale back to canvas pixels for drawing.
    ctx.moveTo(points[0].x * canvas.width, points[0].y * canvas.height)
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x * canvas.width, points[i].y * canvas.height)
    }
    ctx.stroke()
    ctx.restore()
  }

  // ── Feedback ──────────────────────────────────────────────────────────────────

  function showFeedback(id: ShapeId): void {
    cancelFeedback()

    const cssColor = hexToCss(SHAPES[id].colorHex)

    container.style.borderColor = cssColor

    // Also draw the shape label briefly on the canvas (i18n — no hardcoded copy).
    const label = t(SHAPES[id].labelKey as MessageKey).toUpperCase()
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Shrink the font until the (possibly long) word fits the box width, so
    // labels like "CUADRADO" / "TRIÁNGULO" don't overflow and become unreadable.
    const maxWidth = feedbackMaxWidth(canvas.width)
    ctx.font = `bold ${feedbackFontPx(canvas.height)}px sans-serif`
    const fontPx = fitFontPx(feedbackFontPx(canvas.height), ctx.measureText(label).width, maxWidth)
    ctx.font = `bold ${fontPx}px sans-serif`

    const cx = canvas.width / 2
    const cy = canvas.height / 2
    // Dark outline for contrast against any terrain/stroke color behind it.
    ctx.lineWidth = feedbackOutlineWidth(fontPx)
    ctx.strokeStyle = 'rgba(0,0,0,0.65)'
    ctx.lineJoin = 'round'
    ctx.strokeText(label, cx, cy, maxWidth)
    ctx.fillStyle = cssColor
    ctx.fillText(label, cx, cy, maxWidth)
    ctx.restore()

    feedbackTimer = setTimeout(() => {
      container.style.borderColor = IDLE_BORDER_COLOR
      clearCanvas()
      feedbackTimer = null
    }, FEEDBACK_DURATION_MS)
  }

  // ── Pointer handlers ──────────────────────────────────────────────────────────

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    cancelFeedback()

    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    syncCanvasSize()
    clearCanvas()

    isDrawing = true
    points = []

    recordPoint(e)
  })

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (!isDrawing) return
    e.preventDefault()

    recordPoint(e)
    drawLiveStroke()
  })

  function endStroke(): void {
    if (!isDrawing) return
    isDrawing = false

    const result = strokeToShape(points)
    clearCanvas()

    if (result !== null) {
      showFeedback(result)
      onShape(result)
    }

    points = []
  }

  canvas.addEventListener('pointerup', (e: PointerEvent) => {
    e.preventDefault()
    endStroke()
  })

  canvas.addEventListener('pointercancel', (e: PointerEvent) => {
    e.preventDefault()
    endStroke()
  })

  return { el: container }
}
