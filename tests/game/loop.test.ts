import { describe, it, expect } from 'vitest'
import { advanceAccumulator } from '../../src/game/loop'
import { PHYSICS_TIMESTEP } from '../../src/physics/world'

const STEP_MS = PHYSICS_TIMESTEP * 1000 // ~16.667 ms

describe('advanceAccumulator', () => {
  describe('sub-step accumulation', () => {
    it('emits 1 step once two sub-step frames accumulate past stepMs', () => {
      const halfStep = STEP_MS / 2
      // First frame: 0 steps, carry = halfStep
      const first = advanceAccumulator(0, halfStep, STEP_MS, 5)
      expect(first.steps).toBe(0)
      expect(first.accumulatorMs).toBeCloseTo(halfStep, 10)

      // Second frame: halfStep carry + halfStep frame = stepMs → 1 step, carry ≈ 0
      const second = advanceAccumulator(first.accumulatorMs, halfStep, STEP_MS, 5)
      expect(second.steps).toBe(1)
      expect(second.accumulatorMs).toBeCloseTo(0, 10)
    })
  })
})
