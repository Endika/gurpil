import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLocalStorageStore } from '../../src/ui/localStorageStore'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createLocalStorageStore', () => {
  it('reads and writes through window.localStorage, leaving no probe key behind', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string): string | null => data.get(k) ?? null,
        setItem: (k: string, v: string): void => void data.set(k, v),
        removeItem: (k: string): void => void data.delete(k),
      },
    })
    const store = createLocalStorageStore()
    store.set('a', '1')
    expect(data.get('a')).toBe('1')
    expect(store.get('a')).toBe('1')
    expect(store.get('missing')).toBeNull()
    expect([...data.keys()]).toEqual(['a'])
  })

  it('keeps values in memory when localStorage is unusable', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (): never => {
          throw new Error('denied')
        },
        setItem: (): never => {
          throw new Error('denied')
        },
        removeItem: (): void => undefined,
      },
    })
    const store = createLocalStorageStore()
    store.set('a', '1')
    expect(store.get('a')).toBe('1')
    expect(store.get('b')).toBeNull()
  })

  it('keeps values in memory where there is no window', () => {
    const store = createLocalStorageStore()
    store.set('a', '2')
    expect(store.get('a')).toBe('2')
  })
})
