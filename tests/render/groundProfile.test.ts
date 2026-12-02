import { describe, it, expect } from 'vitest'
import {
  bridgePlankPositions,
  findRampPeak,
  groundBackdropExtent,
  ROAD_BACK_EDGE_Z,
  sampleGroundY,
} from '../../src/render/groundProfile'

describe('sampleGroundY', () => {
  const ground = [
    { x: 0, y: 0 },
    { x: 10, y: 10 },
    { x: 20, y: 0 },
  ]

  it('is 0 for an empty polyline', () => {
    expect(sampleGroundY([], 5)).toBe(0)
  })

  it.each([
    [0, 0],
    [10, 10],
    [20, 0],
  ])('returns the exact y at the point x=%i', (x, y) => {
    expect(sampleGroundY(ground, x)).toBe(y)
  })

  it.each([
    [2.5, 2.5],
    [5, 5],
    [15, 5],
    [17.5, 2.5],
  ])('interpolates linearly at x=%f', (x, y) => {
    expect(sampleGroundY(ground, x)).toBeCloseTo(y, 10)
  })

  it.each([
    [-0.001, 0],
    [-100, 0],
    [20.001, 0],
    [1000, 0],
  ])('clamps to the end y beyond the range, x=%f', (x, y) => {
    expect(sampleGroundY(ground, x)).toBe(y)
  })

  it('clamps to the first and last y when they differ', () => {
    const slope = [
      { x: 10, y: 3 },
      { x: 20, y: 7 },
    ]
    expect(sampleGroundY(slope, 0)).toBe(3)
    expect(sampleGroundY(slope, 100)).toBe(7)
  })

  it('keeps the lower-index side at a vertical step', () => {
    const step = [
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 8 },
      { x: 20, y: 8 },
    ]
    expect(sampleGroundY(step, 10)).toBe(5)
    expect(sampleGroundY(step, 15)).toBe(8)
  })
})

describe('findRampPeak', () => {
  const ground = [
    { x: 0, y: 9 },
    { x: 10, y: 2 },
    { x: 20, y: 5 },
    { x: 30, y: 5 },
    { x: 40, y: 9 },
  ]

  it('finds the highest point in range, inclusive at both ends', () => {
    expect(findRampPeak(ground, 10, 30)).toEqual({ x: 20, y: 5 })
    expect(findRampPeak(ground, 0, 40)).toEqual({ x: 0, y: 9 })
    expect(findRampPeak(ground, 10, 40)).toEqual({ x: 40, y: 9 })
    expect(findRampPeak(ground, 0, 10)).toEqual({ x: 0, y: 9 })
  })

  it('keeps the first of equally high points', () => {
    expect(findRampPeak(ground, 15, 35)).toEqual({ x: 20, y: 5 })
  })

  it('is undefined when nothing falls in range', () => {
    expect(findRampPeak(ground, 11, 19)).toBeUndefined()
    expect(findRampPeak([], 0, 10)).toBeUndefined()
  })
})

describe('bridgePlankPositions', () => {
  it('centres evenly spaced elements with no leftover gap', () => {
    expect(bridgePlankPositions(10, 18, 2)).toEqual([11, 13, 15, 17])
  })

  it('rounds the count to the nearest whole number and re-spaces', () => {
    const [a, b, c] = bridgePlankPositions(0, 10, 4)
    expect(a).toBeCloseTo(5 / 3, 10)
    expect(b).toBeCloseTo(5, 10)
    expect(c).toBeCloseTo(25 / 3, 10)
  })

  it('always places at least one element for a positive span', () => {
    expect(bridgePlankPositions(4, 5, 10)).toEqual([4.5])
  })

  it.each([
    [5, 5, 1],
    [6, 5, 1],
    [0, 10, 0],
    [0, 10, -1],
  ])('is empty for span/spacing (%f, %f, %f)', (a, b, spacing) => {
    expect(bridgePlankPositions(a, b, spacing)).toEqual([])
  })
})

describe('groundBackdropExtent', () => {
  it('spans the course plus the margin each side and reaches back behind the road', () => {
    expect(groundBackdropExtent(0, 230)).toEqual({
      width: 750,
      centerX: 115,
      depth: 166.5,
      centerZ: -86.75,
    })
  })

  it('measures the width from the course start, wherever it begins', () => {
    expect(groundBackdropExtent(40, 90).width).toBe(570)
  })

  it('starts at the road back edge', () => {
    const { depth, centerZ } = groundBackdropExtent(40, 90)
    expect(centerZ + depth / 2).toBe(ROAD_BACK_EDGE_Z)
  })
})
