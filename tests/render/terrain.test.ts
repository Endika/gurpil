/**
 * Terrain builder: the colour and vertex-layout behaviour worth guarding. The
 * pure ground maths lives in groundProfile.ts (see groundProfile.test.ts).
 */

import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  terrainColorAt,
  terrainColorForKind,
  buildTerrainStrip,
  TERRAIN_FRONT_Z,
  APRON_RUN,
  APRON_DROP,
} from '../../src/render/terrain'
import { THEMES } from '../../src/core/theme'
import type { TerrainKind } from '../../src/core/course'

const theme = THEMES.grassland

describe('terrain colours', () => {
  it('gives every terrain kind a distinct themed colour', () => {
    const kinds: TerrainKind[] = [
      'flat',
      'rocky',
      'uphill',
      'mud',
      'ice',
      'eggs',
      'ramp',
      'water',
      'bridge',
    ]
    const colors = kinds.map((k) => terrainColorForKind(k, theme))
    expect(new Set(colors).size).toBe(kinds.length)
  })

  it('falls back to the x-based colour when no zone lookup is supplied, and uses the zone kind when it is', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]
    const fallback = new THREE.Color(terrainColorAt(0, theme))
    const water = new THREE.Color(terrainColorForKind('water', theme))
    expect(buildTerrainStrip(pts, theme).colors[0]).toBeCloseTo(fallback.r, 5)
    expect(buildTerrainStrip(pts, theme, () => 'water').colors[0]).toBeCloseTo(water.r, 5)
  })
})

describe('buildTerrainStrip', () => {
  it('is empty below two points', () => {
    expect(buildTerrainStrip([{ x: 0, y: 0 }], theme).positions).toHaveLength(0)
  })

  it('emits 5 vertices per point and 18 indices per segment, all in range', () => {
    const pts = Array.from({ length: 4 }, (_, i) => ({ x: i, y: i }))
    const { positions, colors, indices } = buildTerrainStrip(pts, theme)
    expect(positions).toHaveLength(pts.length * 5 * 3)
    expect(colors).toHaveLength(pts.length * 5 * 3)
    expect(indices).toHaveLength((pts.length - 1) * 18)
    expect(Math.max(...indices)).toBeLessThan(pts.length * 5)
  })

  it('drops the apron below and in front of the surface edge', () => {
    const { positions } = buildTerrainStrip(
      [
        { x: 5, y: 3 },
        { x: 10, y: 7 },
      ],
      theme,
    )
    expect([positions[0], positions[1]]).toEqual([5, 3])
    expect(positions[2]).toBeCloseTo(TERRAIN_FRONT_Z, 5)
    expect([positions[12], positions[13]]).toEqual([5, 3 - APRON_DROP])
    expect(positions[14]).toBeCloseTo(TERRAIN_FRONT_Z + APRON_RUN, 5)
  })
})
