import { describe, it, expect } from 'vitest'
import { followAxis, requiredCameraDistance } from '../../src/render/cameraRig'

const tanHalfFov = Math.tan((17 * Math.PI) / 180)

describe('requiredCameraDistance', () => {
  it('is set by the height minimum in landscape', () => {
    expect(requiredCameraDistance(2)).toBeCloseTo(6 / tanHalfFov, 10)
    expect(requiredCameraDistance(7 / 6)).toBeCloseTo(6 / tanHalfFov, 10)
  })

  it('is pushed back by the width minimum in portrait', () => {
    expect(requiredCameraDistance(0.5)).toBeCloseTo(14 / tanHalfFov, 10)
    expect(requiredCameraDistance(1)).toBeCloseTo(7 / tanHalfFov, 10)
  })
})

describe('followAxis', () => {
  it('moves a tenth of the way to the target', () => {
    expect(followAxis(0, 10)).toBeCloseTo(1, 10)
    expect(followAxis(20, 10)).toBeCloseTo(19, 10)
    expect(followAxis(5, 5)).toBe(5)
  })
})
