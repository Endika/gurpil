import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDrawBox } from '../../src/ui/drawBox'
import type { ShapeId } from '../../src/core/shapes'

type Handler = (e: unknown) => void

/** A minimal hand-rolled DOM: just enough surface for the draw box to run. */
function installFakeDom(): { fire(type: string, x: number, y: number): void } {
  const handlers = new Map<string, Handler>()
  const ctx = new Proxy(
    { measureText: (): { width: number } => ({ width: 10 }) },
    { get: (target, key): unknown => (target as Record<string | symbol, unknown>)[key] ?? vi.fn() },
  )
  const canvas = {
    width: 100,
    height: 100,
    getBoundingClientRect: (): object => ({ left: 0, top: 0, width: 100, height: 100 }),
    getContext: (): unknown => ctx,
    setPointerCapture: vi.fn(),
    addEventListener: (type: string, fn: Handler): void => {
      handlers.set(type, fn)
    },
  }
  const container = { className: '', style: {}, appendChild: vi.fn() }
  vi.stubGlobal('document', {
    createElement: (tag: string): object => (tag === 'canvas' ? canvas : container),
  })
  vi.stubGlobal('window', { devicePixelRatio: 1 })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
    },
  )
  return {
    fire: (type, x, y): void =>
      handlers.get(type)?.({ clientX: x, clientY: y, pointerId: 1, preventDefault: vi.fn() }),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function drawLine(dom: ReturnType<typeof installFakeDom>, to: number): void {
  dom.fire('pointerdown', 5, 50)
  for (let x = 5; x <= to; x += 5) dom.fire('pointermove', x, 50)
  dom.fire('pointerup', to, 50)
}

describe('createDrawBox', () => {
  it('reports the recognised shape when a stroke ends', () => {
    vi.useFakeTimers()
    const dom = installFakeDom()
    const onShape = vi.fn<(id: ShapeId) => void>()
    createDrawBox(onShape)
    drawLine(dom, 95)
    expect(onShape).toHaveBeenCalledExactlyOnceWith('line')
  })

  it('ignores a tap that never forms a stroke', () => {
    const dom = installFakeDom()
    const onShape = vi.fn()
    createDrawBox(onShape)
    dom.fire('pointerdown', 50, 50)
    dom.fire('pointerup', 50, 50)
    expect(onShape).not.toHaveBeenCalled()
  })
})
