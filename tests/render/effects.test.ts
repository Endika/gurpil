import { describe, it, expect } from 'vitest'
import {
  confettiCountForMedal,
  detectLanding,
  isSparking,
  isSplashing,
  MAX_CONFETTI_COUNT,
  stepLandingDust,
  swapFlashProgress,
  swapPopProgress,
  swapPopScale,
} from '../../src/render/effects'

describe('detectLanding', () => {
  it.each([
    [-4.5, -1.5, true],
    [-6, 0, true],
    [-6, 3, true],
    [-4.49, 0, false],
    [-1, 0, false],
    [-6, -1.51, false],
    [-6, -6, false],
    [0, 0, false],
  ])('prev %f, curr %f gives %s', (prev, curr, expected) => {
    expect(detectLanding(prev, curr)).toBe(expected)
  })
})

describe('stepLandingDust', () => {
  it('bursts on a hard landing once the cooldown is spent and restarts it', () => {
    expect(stepLandingDust(0.1, -6, 0, 0.1)).toEqual({ burst: true, cooldownSec: 0.35 })
    expect(stepLandingDust(0, -6, 0, 0.016)).toEqual({ burst: true, cooldownSec: 0.35 })
  })

  it('holds the burst back while the cooldown is still running, and counts it down', () => {
    const step = stepLandingDust(0.3, -6, 0, 0.1)
    expect(step.burst).toBe(false)
    expect(step.cooldownSec).toBeCloseTo(0.2, 10)
  })

  it('keeps counting down without a landing', () => {
    const step = stepLandingDust(0.5, 0, 0, 0.2)
    expect(step.burst).toBe(false)
    expect(step.cooldownSec).toBeCloseTo(0.3, 10)
  })
})

describe('isSparking', () => {
  it.each([
    [6.5, true],
    [-6.5, true],
    [8, true],
    [6.49, false],
    [-6.49, false],
    [0, false],
  ])('forward speed %f gives %s', (speed, expected) => {
    expect(isSparking(speed)).toBe(expected)
  })
})

describe('isSplashing', () => {
  it.each([
    [true, 0.41, true],
    [true, -0.41, true],
    [true, 0.4, false],
    [true, 0, false],
    [false, 5, false],
  ])('over water %s at speed %f gives %s', (overWater, speed, expected) => {
    expect(isSplashing(overWater, speed)).toBe(expected)
  })
})

describe('confettiCountForMedal', () => {
  it.each([
    ['none', 0],
    ['bronze', 14],
    ['silver', 22],
    ['gold', 36],
  ] as const)('%s earns %i pieces', (medal, count) => {
    expect(confettiCountForMedal(medal)).toBe(count)
  })

  it('sizes the pool for the biggest burst', () => {
    expect(MAX_CONFETTI_COUNT).toBe(36)
  })
})

describe('swap animation', () => {
  it.each([
    [0, 0],
    [0.125, 0.5],
    [0.25, 1],
    [1, 1],
  ])('pop progress after %f s is %f', (elapsed, progress) => {
    expect(swapPopProgress(elapsed)).toBeCloseTo(progress, 10)
  })

  it.each([
    [0, 0],
    [0.09, 0.5],
    [0.18, 1],
    [5, 1],
  ])('flash progress after %f s is %f', (elapsed, progress) => {
    expect(swapFlashProgress(elapsed)).toBeCloseTo(progress, 10)
  })

  it.each([
    [0, 1],
    [0.25, 1.175],
    [0.5, 1.35],
    [0.75, 1.175],
    [1, 1],
  ])('pop scale at progress %f is %f', (progress, scale) => {
    expect(swapPopScale(progress)).toBeCloseTo(scale, 10)
  })
})
