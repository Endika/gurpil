import { describe, it, expect } from 'vitest'
import {
  backingSize,
  feedbackFontPx,
  feedbackMaxWidth,
  feedbackOutlineWidth,
  fitFontPx,
  pointerToNorm,
  strokeToShape,
} from '../../src/ui/strokeInput'
import type { Point } from '../../src/core/classifyStroke'

// ─── Stroke generators (mirrors classifyStroke.test.ts) ───────────────────────

/** Horizontal line from (0.05, 0.5) to (0.95, 0.5). */
function makeHorizontalLine(n = 40): Point[] {
  return Array.from({ length: n }, (_, i) => ({
    x: 0.05 + (i / (n - 1)) * 0.9,
    y: 0.5,
  }))
}

/**
 * Square: four vertices with points sampled along each edge, closed.
 */
function makeSquare(n = 80): Point[] {
  const vertices: Point[] = [
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 },
    { x: 0.1, y: 0.9 },
    { x: 0.1, y: 0.1 },
  ]
  return sampleAlongSegments(vertices, n)
}

/** Circle sampled around its full circumference. */
function makeCircle(n = 48): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const angle = (i / n) * 2 * Math.PI
    const r = 0.35
    return { x: 0.5 + r * Math.cos(angle), y: 0.5 + r * Math.sin(angle) }
  })
}

function sampleAlongSegments(verts: Point[], n: number): Point[] {
  const lengths: number[] = [0]
  for (let i = 1; i < verts.length; i++) {
    const dx = verts[i].x - verts[i - 1].x
    const dy = verts[i].y - verts[i - 1].y
    lengths.push(lengths[i - 1] + Math.sqrt(dx * dx + dy * dy))
  }
  const total = lengths[lengths.length - 1]
  const pts: Point[] = []
  let segIdx = 0
  for (let i = 0; i < n; i++) {
    const target = (i / (n - 1)) * total
    while (segIdx < verts.length - 2 && lengths[segIdx + 1] < target) segIdx++
    const segLen = lengths[segIdx + 1] - lengths[segIdx]
    const t = segLen < 1e-12 ? 0 : (target - lengths[segIdx]) / segLen
    pts.push({
      x: verts[segIdx].x + t * (verts[segIdx + 1].x - verts[segIdx].x),
      y: verts[segIdx].y + t * (verts[segIdx + 1].y - verts[segIdx].y),
    })
  }
  return pts
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('strokeToShape', () => {
  it.each([[[]], [[{ x: 0.5, y: 0.5 }]]])('is null below two points (%j)', (points) => {
    expect(strokeToShape(points)).toBeNull()
  })

  it('classifies a two-point stroke', () => {
    expect(
      strokeToShape([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.9 },
      ]),
    ).not.toBeNull()
  })

  it.each([
    ['line', makeHorizontalLine()],
    ['square', makeSquare()],
    ['circle', makeCircle()],
  ] as const)('classifies a %s stroke', (shape, points) => {
    expect(strokeToShape(points)).toBe(shape)
  })
})

describe('backingSize', () => {
  it.each([
    [300, 200, 1, 300, 200],
    [300.4, 199.6, 2, 601, 399],
    [100, 50, 1.5, 150, 75],
  ])('sizes a %f x %f box at dpr %f', (w, h, dpr, width, height) => {
    expect(backingSize(w, h, dpr)).toEqual({ width, height })
  })
})

describe('pointerToNorm', () => {
  it('maps a pointer inside the rect onto 0..1 of the backing store', () => {
    const rect = { left: 10, top: 20 }
    expect(pointerToNorm(60, 70, rect, 2, { width: 200, height: 400 })).toEqual({ x: 0.5, y: 0.25 })
    expect(pointerToNorm(10, 20, rect, 2, { width: 200, height: 400 })).toEqual({ x: 0, y: 0 })
  })
})

describe('recognised-shape label sizing', () => {
  it('starts at 22% of the height, capped at 88% of the width', () => {
    expect(feedbackFontPx(200)).toBe(44)
    expect(feedbackFontPx(201)).toBe(44)
    expect(feedbackMaxWidth(200)).toBeCloseTo(176, 10)
  })

  it('keeps a label that fits and shrinks one that does not', () => {
    expect(fitFontPx(44, 100, 176)).toBe(44)
    expect(fitFontPx(44, 176, 176)).toBe(44)
    expect(fitFontPx(44, 352, 176)).toBe(22)
    expect(fitFontPx(44, 300, 176)).toBe(25)
  })

  it('outlines at 12% of the font, at least 2 px', () => {
    expect(feedbackOutlineWidth(100)).toBeCloseTo(12, 10)
    expect(feedbackOutlineWidth(10)).toBe(2)
  })
})
