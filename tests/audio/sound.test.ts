import { describe, it, expect } from 'vitest'
import { engineTone, fallScreamFreqHz, finishSchedule } from '../../src/audio/sound'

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
})

describe('fallScreamFreqHz', () => {
  it.each([[0.5, Math.sqrt(1100 * 160)]])('sweeps to %f s at %f Hz', (seconds, hz) => {
    expect(fallScreamFreqHz(seconds)).toBeCloseTo(hz, 8)
  })
})
