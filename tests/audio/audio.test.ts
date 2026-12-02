import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAudio } from '../../src/audio/audio'

interface FakeOscillator {
  frequency: { value: number }
}

function fakeAudioContext(oscillators: FakeOscillator[]): new () => unknown {
  const param = (): Record<string, unknown> => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  })
  return class {
    currentTime = 0
    state = 'running'
    destination = {}
    createOscillator(): unknown {
      const osc = { frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() }
      oscillators.push(osc as unknown as FakeOscillator)
      return osc
    }
    createGain(): unknown {
      return { gain: param(), connect: vi.fn() }
    }
  }
}

function stubWindow(storage: Map<string, string>, oscillators: FakeOscillator[] = []): void {
  vi.stubGlobal('window', {
    AudioContext: fakeAudioContext(oscillators),
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createAudio', () => {
  it('stays silent and never throws where Web Audio is unavailable', () => {
    const audio = createAudio()
    expect(() => {
      audio.unlock()
      audio.setEngine(0.5)
      audio.blip()
      audio.finish('gold')
      audio.fallScream()
    }).not.toThrow()
  })

  it('remembers the mute choice across sessions', () => {
    const storage = new Map<string, string>()
    stubWindow(storage)
    const first = createAudio()
    expect(first.isMuted()).toBe(false)
    first.setMuted(true)
    expect(storage.get('gurpil.audio.muted')).toBe('1')
    expect(createAudio().isMuted()).toBe(true)
    first.setMuted(false)
    expect(storage.get('gurpil.audio.muted')).toBe('0')
    expect(createAudio().isMuted()).toBe(false)
  })

  it('plays the shape blip only while unmuted', () => {
    const oscillators: FakeOscillator[] = []
    stubWindow(new Map(), oscillators)
    const audio = createAudio()
    audio.unlock()
    const engineOscillators = oscillators.length
    audio.blip()
    expect(oscillators).toHaveLength(engineOscillators + 1)
    expect(oscillators[engineOscillators].frequency.value).toBe(880)
    audio.setMuted(true)
    audio.blip()
    expect(oscillators).toHaveLength(engineOscillators + 1)
  })
})
