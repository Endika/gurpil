/**
 * Pure rules of the draw box: classifying a finished stroke, mapping pointer
 * positions onto the canvas, and sizing the recognised-shape label.
 */

import { classifyStroke } from '../core/classifyStroke'
import type { Point } from '../core/classifyStroke'
import type { ShapeId } from '../core/shapes'

/** Minimum number of points required to attempt classification. */
const MIN_POINTS = 2

/** Recognised-shape label font size as a fraction of the canvas height. */
const FEEDBACK_FONT_SIZE_RATIO = 0.22

/** Max label width as a fraction of the canvas width. */
const FEEDBACK_MAX_WIDTH_RATIO = 0.88

/** Classify a stroke of normalised 0..1 points, or null if it is too short. */
export function strokeToShape(points: Point[]): ShapeId | null {
  if (points.length < MIN_POINTS) return null
  return classifyStroke(points)
}

/** Canvas backing-store size in device pixels for a CSS-pixel box at `dpr`. */
export function backingSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): { width: number; height: number } {
  return { width: Math.round(cssWidth * dpr), height: Math.round(cssHeight * dpr) }
}

/** Normalised 0..1 box coordinates of a pointer at (clientX, clientY), given the
 *  canvas's on-screen rect and its backing-store size. */
export function pointerToNorm(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
  dpr: number,
  canvas: { width: number; height: number },
): Point {
  return {
    x: ((clientX - rect.left) * dpr) / canvas.width,
    y: ((clientY - rect.top) * dpr) / canvas.height,
  }
}

/** Starting font size (px) of the recognised-shape label. */
export function feedbackFontPx(canvasHeight: number): number {
  return Math.round(canvasHeight * FEEDBACK_FONT_SIZE_RATIO)
}

/** Widest the recognised-shape label may be (px). */
export function feedbackMaxWidth(canvasWidth: number): number {
  return canvasWidth * FEEDBACK_MAX_WIDTH_RATIO
}

/** Shrink `fontPx` so a label measuring `measuredWidth` fits `maxWidth`. */
export function fitFontPx(fontPx: number, measuredWidth: number, maxWidth: number): number {
  return Math.min(fontPx, Math.floor((fontPx * maxWidth) / measuredWidth))
}

/** Outline thickness (px) of the recognised-shape label. */
export function feedbackOutlineWidth(fontPx: number): number {
  return Math.max(2, fontPx * 0.12)
}
