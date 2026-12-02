import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { generateCourse } from '../../src/core/course'
import { THEMES } from '../../src/core/theme'
import { buildScenery } from '../../src/render/scenery'

const course = generateCourse({ difficulty: 'medium', seed: 7 })

describe('buildScenery', () => {
  it('builds the same number of props for the same course', () => {
    const countMeshes = (root: THREE.Object3D): number => {
      let n = 0
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) n += o.count
      })
      return n
    }
    const a = buildScenery(course, THEMES.grassland)
    const b = buildScenery(course, THEMES.grassland)
    expect(countMeshes(a.group)).toBeGreaterThan(0)
    expect(countMeshes(a.group)).toBe(countMeshes(b.group))
  })

  it('moves the distant forest band with the camera by its parallax factor', () => {
    const scenery = buildScenery(course, THEMES.grassland)
    const forest = scenery.group.children[0]
    scenery.update(100, 10)
    const x1 = forest.position.x
    scenery.update(200, 10)
    expect(x1).toBeGreaterThan(0)
    expect(x1).toBeLessThan(100)
    expect(forest.position.x).toBeCloseTo(x1 * 2, 10)
  })
})
