/**
 * Tests for classifyStroke.
 *
 * Strokes are generated programmatically using deterministic math so results
 * are stable across runs.  Noise (where present) is a fixed sine offset —
 * no random number generator.
 */

import { describe, it, expect } from 'vitest'
import { classifyStroke } from '../../src/core/classifyStroke'
import type { Point } from '../../src/core/classifyStroke'

// ─── Stroke generators ────────────────────────────────────────────────────────

/** Horizontal line from (0.05, 0.5) to (0.95, 0.5). */
function makeHorizontalLine(n = 40): Point[] {
  return Array.from({ length: n }, (_, i) => ({
    x: 0.05 + (i / (n - 1)) * 0.9,
    y: 0.5,
  }))
}

/** Diagonal line from (0.05, 0.05) to (0.95, 0.95). */
function makeDiagonalLine(n = 40): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    return { x: 0.05 + t * 0.9, y: 0.05 + t * 0.9 }
  })
}

/**
 * Circle sampled around its full circumference with deterministic sine noise.
 * Noise amplitude is small enough that the stroke is still visibly circular.
 */
function makeCircle(n = 48, noiseAmp = 0.02): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const angle = (i / n) * 2 * Math.PI
    // Deterministic "noise": small radial perturbation via a fixed sine pattern
    const noise = noiseAmp * Math.sin(angle * 5)
    const r = 0.35 + noise
    return {
      x: 0.5 + r * Math.cos(angle),
      y: 0.5 + r * Math.sin(angle),
    }
  })
}

/**
 * Triangle: three vertices with points sampled along each edge.
 * Vertices form an upward-pointing equilateral-ish triangle.
 */
function makeTriangle(n = 60): Point[] {
  const vertices: Point[] = [
    { x: 0.5, y: 0.1 }, // top
    { x: 0.9, y: 0.85 }, // bottom-right
    { x: 0.1, y: 0.85 }, // bottom-left
    { x: 0.5, y: 0.1 }, // close back to top
  ]
  return sampleAlongSegments(vertices, n)
}

/**
 * Square: four vertices with points sampled along each edge.
 * Axis-aligned square.
 */
function makeSquare(n = 80): Point[] {
  const vertices: Point[] = [
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 },
    { x: 0.1, y: 0.9 },
    { x: 0.1, y: 0.1 }, // close
  ]
  return sampleAlongSegments(vertices, n)
}

/**
 * Distribute `n` points evenly (by arc length) along the given sequence of
 * segment endpoints.  The input `verts` should include the closing vertex if
 * the shape is closed.
 */
function sampleAlongSegments(verts: Point[], n: number): Point[] {
  // Compute cumulative lengths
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

describe('classifyStroke', () => {
  // ── Line detection ──────────────────────────────────────────────────────────

  describe('line strokes', () => {
    it('classifies a horizontal near-straight stroke as "line"', () => {
      expect(classifyStroke(makeHorizontalLine())).toBe('line')
    })

    it('classifies a diagonal near-straight stroke as "line"', () => {
      expect(classifyStroke(makeDiagonalLine())).toBe('line')
    })
  })

  // ── Circle detection ────────────────────────────────────────────────────────

  describe('circle strokes', () => {
    it('classifies a closed circular stroke (with sine noise) as "circle"', () => {
      expect(classifyStroke(makeCircle())).toBe('circle')
    })

    it('classifies a noiseless closed circle as "circle"', () => {
      expect(classifyStroke(makeCircle(48, 0))).toBe('circle')
    })
  })

  // ── Triangle detection ──────────────────────────────────────────────────────

  describe('triangle strokes', () => {
    it('classifies a 3-corner closed stroke as "triangle"', () => {
      expect(classifyStroke(makeTriangle())).toBe('triangle')
    })
  })

  // ── Square detection ────────────────────────────────────────────────────────

  describe('square strokes', () => {
    it('classifies a 4-corner closed stroke as "square"', () => {
      expect(classifyStroke(makeSquare())).toBe('square')
    })
  })

  // ── Boundaries and fallbacks ────────────────────────────────────────────────

  describe('boundaries and fallbacks', () => {
    const pt = (x: number, y: number): Point => ({ x, y })

    it.each([
      ['two distinct points', [pt(0.1, 0.1), pt(0.9, 0.9)], 'line'],
      ['points an epsilon apart in x', [pt(0, 0), pt(1e-9, 0)], 'line'],
      ['points an epsilon apart in y', [pt(0, 0), pt(0, 1e-9)], 'line'],
      ['points less than an epsilon apart', [pt(0, 0), pt(1e-10, 1e-10)], 'circle'],
      ['points mirrored around the origin in x', [pt(-1, 0), pt(1, 0)], 'line'],
      ['points mirrored around the origin in y', [pt(0, -1), pt(0, 1)], 'line'],
      ['points mirrored around the origin in both', [pt(-1, -1), pt(1, 1)], 'line'],
      ['empty input', [], 'circle'],
      ['identical points', Array(20).fill(pt(0.2, 0.8)), 'circle'],
      ['a single point', [pt(0.5, 0.5)], 'circle'],
      ['an out-and-back stroke along one axis', [pt(0, 0), pt(1, 0), pt(0.1, 0)], 'line'],
      ['an out-and-back stroke along a diagonal', [pt(0, 0), pt(1, 1), pt(0.1, 0.1)], 'circle'],
    ] as const)('%s is a %s', (_name, stroke, expected) => {
      expect(classifyStroke([...stroke])).toBe(expected)
    })

    it('classifies an open half circle as a line', () => {
      const arc = Array.from({ length: 30 }, (_, i) => {
        const angle = (i / 29) * Math.PI
        return pt(Math.cos(angle), Math.sin(angle))
      })
      expect(classifyStroke(arc)).toBe('line')
    })

    it.each([
      [3, [pt(0, 0), pt(1, 2), pt(2, 0), pt(3, 2), pt(4, 0)], 'triangle'],
      [4, [pt(0, 0), pt(1, 2), pt(2, 0), pt(3, 2), pt(4, 0), pt(5, 2), pt(6, 0)], 'square'],
    ] as const)(
      'classifies an open zigzag with %s sharp corners as a %s',
      (_n, stroke, expected) => {
        expect(classifyStroke([...stroke])).toBe(expected)
      },
    )

    it.each([0.01, 100])('classifies a triangle drawn at scale %s as a triangle', (scale) => {
      const scaled = makeTriangle().map((p) => pt(p.x * scale, p.y * scale))
      expect(classifyStroke(scaled)).toBe('triangle')
    })
  })
})
