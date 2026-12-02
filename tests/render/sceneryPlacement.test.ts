import { describe, it, expect } from 'vitest'
import {
  lerpRange,
  pickFromHash,
  scatterAlongCourse,
  scatterAroundCourse,
  sceneryHash,
  spacingForBudget,
  splitForestCanopies,
  splitGrassAndFlowers,
} from '../../src/render/sceneryPlacement'

describe('sceneryHash', () => {
  it.each([
    [0, 0],
    [1, 0.5462177020381205],
    [2, 0.5326541093818378],
    [0.5, 0.9641548858489841],
    [-3, 0.7937328401594641],
  ])('hashes %f to a fixed value', (seed, expected) => {
    expect(sceneryHash(seed)).toBeCloseTo(expected, 12)
  })

  it('stays in [0, 1) for any seed', () => {
    for (const seed of [-1e6, -5, -0.001, 3.3, 100.25, 9999, 1e6]) {
      const h = sceneryHash(seed)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
  })
})

describe('lerpRange', () => {
  it.each([
    [0, 2, 10, 2],
    [0.5, 2, 10, 6],
    [0.25, -4, 4, -2],
  ])('maps hash %f over [%f, %f] to %f', (hash, min, max, expected) => {
    expect(lerpRange(hash, min, max)).toBeCloseTo(expected, 12)
  })
})

describe('pickFromHash', () => {
  const items = ['a', 'b', 'c', 'd']

  it.each([
    [0, 'a'],
    [0.24, 'a'],
    [0.25, 'b'],
    [0.5, 'c'],
    [0.99, 'd'],
    [1, 'd'],
  ])('picks by hash %f', (hash, expected) => {
    expect(pickFromHash(hash, items)).toBe(expected)
  })
})

describe('spacingForBudget', () => {
  it('keeps the base spacing when the count fits, including exactly at the budget', () => {
    expect(spacingForBudget(100, 10, 10)).toBe(10)
    expect(spacingForBudget(100, 10, 20)).toBe(10)
  })

  it('widens the spacing so the count equals the budget', () => {
    expect(spacingForBudget(100, 10, 5)).toBe(20)
    expect(spacingForBudget(1000, 2, 40)).toBe(25)
  })

  it.each([
    [0, 10, 5],
    [-50, 10, 5],
    [100, 10, 0],
    [100, 10, -1],
  ])('falls back to the base spacing for (%f, %f, %f)', (range, base, max) => {
    expect(spacingForBudget(range, base, max)).toBe(base)
  })
})

describe('scatterAlongCourse', () => {
  it('jitters each grid slot by its own hash and records the variety hash', () => {
    const points = scatterAlongCourse(0, 20, 10, 1)
    expect(points).toHaveLength(3)
    expect(points[0].x).toBeCloseTo(0.32352391426684335, 10)
    expect(points[0].hash).toBeCloseTo(0.11667607882554876, 10)
    expect(points[1].x).toBeCloseTo(8.264685193120386, 10)
    expect(points[1].hash).toBeCloseTo(0.30359572627639864, 10)
    expect(points[2].x).toBeCloseTo(21.248505434843537, 10)
    expect(points[2].hash).toBeCloseTo(0.4944797151547391, 10)
  })

  it('includes a grid slot that lands exactly on the end', () => {
    expect(scatterAlongCourse(0, 10, 10, 1)).toHaveLength(2)
  })

  it('is deterministic and seed-dependent', () => {
    expect(scatterAlongCourse(0, 100, 7, 5)).toEqual(scatterAlongCourse(0, 100, 7, 5))
    expect(scatterAlongCourse(0, 100, 7, 5)).not.toEqual(scatterAlongCourse(0, 100, 7, 6))
  })

  it.each([
    [10, 10, 5],
    [10, 0, 5],
    [0, 10, 0],
    [0, 10, -2],
  ])('is empty for (%f, %f, spacing %f)', (start, end, spacing) => {
    expect(scatterAlongCourse(start, end, spacing, 1)).toEqual([])
  })
})

describe('scatterAroundCourse', () => {
  it('covers the course plus a 40 m margin each side', () => {
    expect(scatterAroundCourse({ startX: 100, finishX: 140 }, 20, 100, 3)).toEqual(
      scatterAlongCourse(60, 180, 20, 3),
    )
  })

  it('widens the spacing to respect the instance budget', () => {
    const points = scatterAroundCourse({ startX: 100, finishX: 1020 }, 5, 100, 3)
    expect(points).toEqual(scatterAlongCourse(60, 1060, 10, 3))
    expect(points.length).toBeLessThanOrEqual(101)
  })
})

describe('splitForestCanopies', () => {
  it('assigns a slot to blobs when its hash is below the fraction', () => {
    expect(splitForestCanopies(8, 11, 0.5)).toEqual({
      cones: [0, 2],
      blobs: [1, 3, 4, 5, 6, 7],
    })
  })

  it('treats a hash equal to the fraction as a cone', () => {
    expect(splitForestCanopies(1, 11, sceneryHash(11 + 0 * 2.7 + 6.6))).toEqual({
      cones: [0],
      blobs: [],
    })
  })

  it('is empty for no slots', () => {
    expect(splitForestCanopies(0, 11, 0.5)).toEqual({ cones: [], blobs: [] })
  })
})

describe('splitGrassAndFlowers', () => {
  const points = [
    { x: 0, hash: 0.1 },
    { x: 1, hash: 0.18 },
    { x: 2, hash: 0.5 },
  ]

  it('makes a point a flower when its hash is below the chance, in order', () => {
    expect(splitGrassAndFlowers(points, 0.18)).toEqual({
      flowers: [points[0]],
      grass: [points[1], points[2]],
    })
    expect(splitGrassAndFlowers(points, 0.2).flowers).toEqual([points[0], points[1]])
  })
})
