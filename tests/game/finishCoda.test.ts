import { describe, it, expect } from 'vitest'
import {
  hasFallenOffEdge,
  INITIAL_FINISH_CODA,
  postFinishThrottle,
  stepFinishCoda,
  type FinishCoda,
} from '../../src/game/finishCoda'

describe('hasFallenOffEdge', () => {
  it.each([[-6, false]])('chassis at y=%f gives %s', (y, fallen) => {
    expect(hasFallenOffEdge(y)).toBe(fallen)
  })
})

describe('postFinishThrottle', () => {
  it.each([
    [0, 1],
    [900, 0],
  ])('throttle %i ms after the finish is %i', (ms, throttle) => {
    expect(postFinishThrottle(ms)).toBe(throttle)
  })
})

describe('stepFinishCoda', () => {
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
})
