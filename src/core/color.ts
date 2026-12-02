/** Convert a 0xRRGGBB number to a `#rrggbb` CSS string; bits above 24 are ignored. */
export function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`
}
