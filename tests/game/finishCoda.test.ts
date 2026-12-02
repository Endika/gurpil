import { describe, it, expect } from 'vitest'
import {
  hasFallenOffEdge,
  INITIAL_FINISH_CODA,
  postFinishThrottle,
  stepFinishCoda,
  type FinishCoda,
} from '../../src/game/finishCoda'

describe('hasFallenOffEdge', () => {
  it.each([
    [-6.01, true],
    [-6, false],
    [-5.99, false],
    [0, false],
    [2, false],
  ])('chassis at y=%f gives %s', (y, fallen) => {
    expect(hasFallenOffEdge(y)).toBe(fallen)
  })
})

describe('postFinishThrottle', () => {
  it.each([
    [0, 1],
    [899, 1],
    [900, 0],
    [5000, 0],
  ])('throttle %i ms after the finish is %i', (ms, throttle) => {
    expect(postFinishThrottle(ms)).toBe(throttle)
  })
})

describe('stepFinishCoda', () => {
  it('accumulates time and holds the overlay back while the car is still on the track', () => {
    const step = stepFinishCoda(INITIAL_FINISH_CODA, 16, 0)
    expect(step).toEqual({
      coda: { msSinceFinish: 16, screamPlayed: false, revealOverlay: false },
      playScream: false,
    })
    expect(stepFinishCoda(step.coda, 20, 0).coda.msSinceFinish).toBe(36)
  })

  it('screams once on the frame the car goes over the edge, and reveals the overlay', () => {
    const fell = stepFinishCoda(INITIAL_FINISH_CODA, 16, -7)
    expect(fell.playScream).toBe(true)
    expect(fell.coda).toEqual({ msSinceFinish: 16, screamPlayed: true, revealOverlay: true })
    expect(stepFinishCoda(fell.coda, 16, -20).playScream).toBe(false)
  })

  it('reveals the overlay after the timeout even if the car never falls', () => {
    const before: FinishCoda = { ...INITIAL_FINISH_CODA, msSinceFinish: 3983 }
    expect(stepFinishCoda(before, 16, 0).coda.revealOverlay).toBe(false)
    const at = stepFinishCoda(before, 17, 0)
    expect(at.coda.revealOverlay).toBe(true)
    expect(at.playScream).toBe(false)
  })

  it('keeps the overlay revealed once shown', () => {
    const shown: FinishCoda = { msSinceFinish: 10, screamPlayed: false, revealOverlay: true }
    expect(stepFinishCoda(shown, 16, 0).coda.revealOverlay).toBe(true)
  })
})
