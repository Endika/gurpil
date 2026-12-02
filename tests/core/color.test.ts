import { describe, it, expect } from 'vitest'
import { hexToCss } from '../../src/core/color'

describe('hexToCss', () => {
  it.each([[0, '#000000']])('formats %i as %s', (hex, css) => {
    expect(hexToCss(hex)).toBe(css)
  })
})
