import { describe, it, expect } from 'vitest'
import { createRun, startRun, tickRun, resetRun, type RunPhase } from '../../src/core/run'

describe('Run state machine', () => {
  describe('startRun', () => {
    it('is a no-op on a finished run', () => {
      const finished = { phase: 'finished' as RunPhase, elapsedMs: 500 }
      const result = startRun(finished)
      expect(result.phase).toBe('finished')
      expect(result.elapsedMs).toBe(500)
    })
  })

  describe('tickRun', () => {
    it('transitions to finished when vehicleX >= finishX', () => {
      const racing = { phase: 'racing' as RunPhase, elapsedMs: 0 }
      const ticked = tickRun(racing, 16, 100, 100)
      expect(ticked.phase).toBe('finished')
      expect(ticked.elapsedMs).toBe(16)
    })
  })

  describe('Integration: full race lifecycle', () => {
    it('complete race from idle → racing → finished', () => {
      // Start: idle
      let run = createRun()
      expect(run.phase).toBe('idle')

      // Begin race
      run = startRun(run)
      expect(run.phase).toBe('racing')
      expect(run.elapsedMs).toBe(0)

      // Simulate ticks while racing
      run = tickRun(run, 16, 10, 100)
      expect(run.elapsedMs).toBe(16)
      expect(run.phase).toBe('racing')

      run = tickRun(run, 16, 40, 100)
      expect(run.elapsedMs).toBe(32)
      expect(run.phase).toBe('racing')

      // Cross finish line
      run = tickRun(run, 20, 120, 100)
      expect(run.elapsedMs).toBe(52)
      expect(run.phase).toBe('finished')

      // Further ticks don't accumulate
      run = tickRun(run, 16, 150, 100)
      expect(run.elapsedMs).toBe(52)
      expect(run.phase).toBe('finished')

      // Reset
      run = resetRun(run)
      expect(run.phase).toBe('idle')
      expect(run.elapsedMs).toBe(0)
    })
  })
})
