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

// ─── Stroke generators (mirrors classifyStroke.test.ts) ───────────────────────

/** Horizontal line from (0.05, 0.5) to (0.95, 0.5). */

/**
 * Square: four vertices with points sampled along each edge, closed.
 */

/** Circle sampled around its full circumference. */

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
})

describe('backingSize', () => {
  it.each([[100, 50, 1.5, 150, 75]])(
    'sizes a %f x %f box at dpr %f',
    (w, h, dpr, width, height) => {
      expect(backingSize(w, h, dpr)).toEqual({ width, height })
    },
  )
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
