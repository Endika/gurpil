import { describe, it, expect } from 'vitest'
import { hexToCss } from '../../src/core/color'

describe('hexToCss', () => {
  it.each([
    [0xff8040, '#ff8040'],
    [0x00ff00, '#00ff00'],
    [0x0000ab, '#0000ab'],
    [0, '#000000'],
    [0x1ff8040, '#ff8040'],
  ])('formats %i as %s', (hex, css) => {
    expect(hexToCss(hex)).toBe(css)
  })
})
