import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../../src/core/prng'

describe('mulberry32', () => {
  it.each([
    [0, [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197]],
    [12345, [0.9797282677609473, 0.3067522644996643, 0.484205421525985]],
  ])('yields the fixed stream for seed %s', (seed, expected) => {
    const rng = mulberry32(seed)
    expect([rng(), rng(), rng()]).toEqual(expected)
  })

  it('wraps the seed to 32 bits', () => {
    expect(mulberry32(2 ** 32 + 1)()).toBe(mulberry32(1)())
  })
})
