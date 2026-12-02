import { describe, expect, it } from 'vitest'
import { parseStoredJson } from '../../src/core/storedJson'

describe('parseStoredJson', () => {
  it.each([
    ['an absent key', null, null],
    ['invalid JSON', 'not json{{{', null],
    ['an object', '{"a":1}', { a: 1 }],
    ['a number', '5', 5],
  ])('reads %s', (_name, raw, expected) => {
    expect(parseStoredJson(raw)).toEqual(expected)
  })
})
