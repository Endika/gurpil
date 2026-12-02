import { describe, expect, it } from 'vitest'
import { parseStoredJson } from '../../src/core/storedJson'

describe('parseStoredJson', () => {
  it.each([['invalid JSON', 'not json{{{', null]])('reads %s', (_name, raw, expected) => {
    expect(parseStoredJson(raw)).toEqual(expected)
  })
})
