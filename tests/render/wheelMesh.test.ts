/** wheelMesh: the wheel geometry builds for every shape and agrees with its declared bounds. */

import { describe, it, expect } from 'vitest'
import {
  wheelGeometry,
  wheelTriangleData,
  wheelGeometryBounds,
  WHEEL_VISUAL_RADIUS,
} from '../../src/render/wheelMesh'
import { SHAPE_IDS } from '../../src/core/shapes'

const r = WHEEL_VISUAL_RADIUS

describe('wheelGeometry', () => {
  it.each(SHAPE_IDS)('builds a fresh, non-empty %s geometry matching its declared bounds', (id) => {
    const geo = wheelGeometry(id)
    geo.computeBoundingBox()
    const box = geo.boundingBox!
    const bounds = wheelGeometryBounds(id, r)
    expect(geo.getAttribute('position').count).toBeGreaterThan(0)
    expect(box.max.x - box.min.x).toBeCloseTo(bounds.width, 3)
    expect(box.max.y - box.min.y).toBeCloseTo(bounds.height, 3)
    expect(box.max.z - box.min.z).toBeCloseTo(bounds.depth, 3)
    expect(wheelGeometry(id)).not.toBe(geo)
  })

  it('makes the line a wider, thinner roller than the circle', () => {
    const line = wheelGeometryBounds('line', r)
    const circle = wheelGeometryBounds('circle', r)
    expect(line.width).toBeCloseTo(r * 6, 5)
    expect(line.height).toBeCloseTo(r, 5)
    expect(line.width).toBeGreaterThan(circle.width)
    expect(line.height).toBeLessThan(circle.height)
  })
})

describe('wheelTriangleData', () => {
  it('lays out a prism: front and back triangles, apex up, 8 triangles', () => {
    const { positions, indices } = wheelTriangleData(r, 1)
    expect(Array.from(positions.slice(0, 3))).toEqual(
      [-r, -r, 0.5].map((v) => expect.closeTo(v, 5)),
    )
    expect(positions[6]).toBeCloseTo(0, 5)
    expect(positions[7]).toBeCloseTo(r, 5)
    expect(positions[11]).toBeCloseTo(-0.5, 5)
    expect(positions).toHaveLength(18)
    expect(indices).toHaveLength(24)
    expect(Math.max(...indices)).toBe(5)
  })
})
