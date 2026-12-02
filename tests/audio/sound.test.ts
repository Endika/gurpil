import { describe, it, expect } from 'vitest'
import {
  engineFreq,
  engineGain,
  engineTone,
  fallScreamFreqHz,
  finishSchedule,
} from '../../src/audio/sound'

describe('engineFreq', () => {
  it.each([
    [0, 55],
    [0.5, 122.5],
    [1, 190],
    [-1, 55],
    [2, 190],
  ])('maps speed fraction %f to %f Hz', (fraction, hz) => {
    expect(engineFreq(fraction)).toBeCloseTo(hz, 10)
  })
})

describe('engineGain', () => {
  it.each([
    [0, 0.012],
    [0.5, 0.0335],
    [1, 0.055],
    [-5, 0.012],
    [5, 0.055],
  ])('maps speed fraction %f to gain %f', (fraction, gain) => {
    expect(engineGain(fraction)).toBeCloseTo(gain, 10)
  })
})

describe('engineTone', () => {
  it('puts the sub oscillator an octave down and at 60% of the loudness', () => {
    const tone = engineTone(1)
    expect(tone.freqHz).toBeCloseTo(190, 10)
    expect(tone.subFreqHz).toBeCloseTo(95, 10)
    expect(tone.gain).toBeCloseTo(0.055, 10)
    expect(tone.subGain).toBeCloseTo(0.033, 10)
  })
})

describe('finishSchedule', () => {
  it('spaces notes 0.21 s apart, in the medal arpeggio', () => {
    const gold = finishSchedule('gold')
    expect(gold.map((n) => n.freqHz)).toEqual([523.25, 659.25, 783.99, 1046.5])
    gold.forEach((note, i) => expect(note.startOffsetSeconds).toBeCloseTo(i * 0.21, 10))
  })

  it.each([
    ['silver', [523.25, 659.25, 783.99]],
    ['bronze', [261.63, 329.63, 392]],
    ['none', [220, 196]],
  ] as const)('plays the %s arpeggio', (medal, freqs) => {
    expect(finishSchedule(medal).map((n) => n.freqHz)).toEqual(freqs)
  })
})

describe('fallScreamFreqHz', () => {
  it.each([
    [0, 1100],
    [0.5, Math.sqrt(1100 * 160)],
    [1, 160],
    [-1, 1100],
    [5, 160],
  ])('sweeps to %f s at %f Hz', (seconds, hz) => {
    expect(fallScreamFreqHz(seconds)).toBeCloseTo(hz, 8)
  })
})
