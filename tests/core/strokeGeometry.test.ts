import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  countSharpCorners,
  isClosedStroke,
  looksLikeLine,
  maxPerpendicularResidual,
  rdpSimplify,
  resamplePolyline,
} from '../../src/core/strokeGeometry'
import type { Point } from '../../src/core/strokeGeometry'

const P = (x: number, y: number): Point => ({ x, y })
const TINY = 1e-9
const SHARP = 1.92

const rounded = (pts: Point[]): Point[] =>
  pts.map((p) => ({ x: Number(p.x.toFixed(9)), y: Number(p.y.toFixed(9)) }))

describe('resamplePolyline', () => {
  it('spaces points evenly by arc length across segments of different length', () => {
    const out = resamplePolyline([P(0, 0), P(1, 0), P(1, 3)], 5)
    expect(rounded(out)).toEqual([P(0, 0), P(1, 0), P(1, 1), P(1, 2), P(1, 3)])
  })

  it('works away from the origin and walks several segments', () => {
    const out = resamplePolyline([P(2, 2), P(4, 2), P(4, 6), P(0, 6)], 5)
    expect(rounded(out)).toEqual([P(2, 2), P(4, 2.5), P(4, 5), P(2.5, 6), P(0, 6)])
  })

  it('skips a zero-length first segment without producing NaN', () => {
    expect(resamplePolyline([P(1, 1), P(1, 1), P(3, 1)], 3)).toEqual([P(1, 1), P(2, 1), P(3, 1)])
  })

  it('interpolates inside a segment of exactly the epsilon length', () => {
    expect(resamplePolyline([P(0, 0), P(TINY, 0)], 3).map((p) => p.x)).toEqual([0, TINY / 2, TINY])
  })
})

describe('boundingBox', () => {
  it('reports diagonal and aspect ratio of an off-origin point set', () => {
    expect(boundingBox([P(1, 5), P(4, 1), P(2, 3)])).toEqual({
      diagonal: 5,
      aspectRatio: 4 / 3,
    })
  })

  it('divides the longer extent by the shorter one whichever axis is longer', () => {
    expect(boundingBox([P(0, 0), P(8, 2)]).aspectRatio).toBe(4)
    expect(boundingBox([P(0, 0), P(2, 8)]).aspectRatio).toBe(4)
  })

  it('is Infinity for a flat set but finite at exactly the epsilon extent', () => {
    expect(boundingBox([P(0, 1), P(3, 1)]).aspectRatio).toBe(Infinity)
    expect(Number.isFinite(boundingBox([P(0, 0), P(1, TINY)]).aspectRatio)).toBe(true)
    expect(boundingBox([P(0, 0), P(1, TINY / 2)]).aspectRatio).toBe(Infinity)
  })
})

describe('looksLikeLine', () => {
  it.each([
    [3.5, 0.119, true],
    [Infinity, 0, true],
    [3.4999, 0, false],
    [3.5, 0.12, false],
    [10, 0.5, false],
    [1, 0.5, false],
  ])('aspect %s with residual %s is %s', (aspect, residual, expected) => {
    expect(looksLikeLine(aspect, residual)).toBe(expected)
  })
})

describe('maxPerpendicularResidual', () => {
  it.each([
    ['horizontal chord', [P(0, 0), P(5, 1), P(10, 0)], 0.1],
    ['vertical chord', [P(0, 0), P(1, 5), P(0, 10)], 0.1],
    ['skewed chord away from the origin', [P(1, 1), P(5, 2), P(4, 5)], 2.6 / 5],
    ['straight stroke', [P(0, 0), P(1, 1), P(3, 3)], 0],
  ])('%s', (_name, pts, expected) => {
    expect(maxPerpendicularResidual(pts)).toBeCloseTo(expected, 12)
  })

  it('uses the distance from the start over the diagonal when the stroke returns to it', () => {
    const pts = [P(1, 1), P(0, 0), P(2, 1), P(1, 1)]
    expect(maxPerpendicularResidual(pts)).toBeCloseTo(Math.SQRT2 / Math.sqrt(5), 12)
  })

  it('divides by a diagonal of exactly epsilon when the stroke returns to its start', () => {
    expect(maxPerpendicularResidual([P(0, 0), P(TINY, 0), P(0, 0)])).toBe(1)
  })

  it('is 0 when every point coincides', () => {
    expect(maxPerpendicularResidual([P(2, 2), P(2, 2), P(2, 2)])).toBe(0)
  })

  it('treats a chord of exactly the epsilon length as a real chord', () => {
    expect(maxPerpendicularResidual([P(0, 0), P(5, 3), P(TINY, 0)])).toBeCloseTo(3e9, -2)
  })
})

describe('rdpSimplify', () => {
  it('drops points within tolerance, keeping only the endpoints', () => {
    expect(rdpSimplify([P(0, 0), P(1, 0.1), P(2, 0)], 0.5)).toEqual([P(0, 0), P(2, 0)])
  })

  it('keeps a point exactly at the tolerance out, and one beyond it in', () => {
    expect(rdpSimplify([P(0, 0), P(1, 0.5), P(2, 0)], 0.5)).toEqual([P(0, 0), P(2, 0)])
    expect(rdpSimplify([P(0, 0), P(1, 0.6), P(2, 0)], 0.5)).toEqual([P(0, 0), P(1, 0.6), P(2, 0)])
  })

  it('splits at the first of two equally distant points', () => {
    const trapezoid = [P(0, 0), P(1, 1), P(2, 1), P(3, 0)]
    expect(rdpSimplify(trapezoid, 0.5)).toEqual([P(0, 0), P(1, 1), P(3, 0)])
  })

  it('measures from the start point when the polyline is closed', () => {
    const closed = [P(0, 0), P(2, 0), P(4, 3), P(0, 0)]
    expect(rdpSimplify(closed, 0.5)).toEqual(closed)
  })
})

describe('countSharpCorners', () => {
  const triangle = [P(0, 0), P(4, 0), P(2, 3), P(0, 0)]

  it.each([
    ['zigzag', [P(0, 0), P(1, 2), P(2, 0), P(3, 2), P(4, 0)], false, 3],
    ['collinear points', [P(0, 0), P(1, 1), P(2, 2)], false, 0],
    ['two points', [P(0, 0), P(1, 1)], false, 0],
    ['open triangle misses the wrap-around vertex', triangle, false, 2],
    ['closed triangle counts the wrap-around vertex', triangle, true, 3],
    ['closed two-vertex loop', [P(0, 0), P(1, 0), P(0, 0)], true, 0],
    ['segment shorter than epsilon going in', [P(0, 0), P(1e-10, 0), P(-1, 0.1)], false, 0],
    ['segment of exactly epsilon going in', [P(0, 0), P(TINY, 0), P(-1, 0.1)], false, 1],
    ['segment of exactly epsilon going out', [P(1, 0.1), P(0, 0), P(TINY, 0)], false, 1],
    ['segment shorter than epsilon going out', [P(1, 0.1), P(0, 0), P(1e-10, 0)], false, 0],
  ])('%s', (_name, pts, closed, expected) => {
    expect(countSharpCorners(pts, SHARP, closed)).toBe(expected)
  })

  it('counts a vertex only when its interior angle is strictly below the threshold', () => {
    const rightAngle = [P(0, 0), P(1, 0), P(1, 1)]
    expect(countSharpCorners(rightAngle, Math.PI / 2, false)).toBe(0)
    expect(countSharpCorners(rightAngle, Math.PI / 2 + 1e-9, false)).toBe(1)
  })
})

describe('isClosedStroke', () => {
  it('compares the start-to-end gap with a fraction of the diagonal, strictly', () => {
    const pts = [P(0, 0), P(4, 0), P(1, 0)]
    expect(isClosedStroke(pts, 0.25)).toBe(false)
    expect(isClosedStroke(pts, 0.2500001)).toBe(true)
  })

  it('treats a stroke that never moved as closed', () => {
    expect(isClosedStroke([P(1, 1), P(1, 1)], 0.25)).toBe(true)
  })

  it('does not treat an epsilon-sized stroke as never having moved', () => {
    expect(isClosedStroke([P(0, 0), P(TINY, 0)], 0.25)).toBe(false)
  })
})
