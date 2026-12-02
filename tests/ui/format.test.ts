import { describe, it, expect } from 'vitest'
import { formatTime, formatCountdown, formatDistance, gaugeFillStyle } from '../../src/ui/format'

describe('formatTime', () => {
  it('formats multi-second values', () => {
    expect(formatTime(12345)).toBe('12.345 s')
  })
})

describe('formatCountdown', () => {
  it('formats a whole-second budget to one decimal', () => {
    expect(formatCountdown(20000)).toBe('20.0 s')
  })
})

describe('formatDistance', () => {
  it('formats whole metres', () => {
    expect(formatDistance(123)).toBe('123 m')
  })
})

describe('gaugeFillStyle', () => {
  it.each([[2, '25.0%', 'hsl(30, 85%, 50%)']])(
    'speed %f fills %s in %s',
    (speed, height, background) => {
      expect(gaugeFillStyle(speed)).toEqual({ height, background })
    },
  )
})
