export const NO_PAIR = '#aaa9a3'
const THRESHOLD = 0.007
const stops: [number, number[]][] = [
  [0.002, [104, 8, 41]],
  [0.003, [166, 20, 41]],
  [0.004, [214, 50, 36]],
  [0.005, [240, 103, 34]],
  [0.006, [250, 168, 37]],
  [THRESHOLD, [255, 228, 82]],
  [0.008, [176, 204, 63]],
  [0.009, [87, 163, 64]],
  [0.012, [5, 77, 49]],
]

const min = stops[0][0]
const max = stops[stops.length - 1][0]
const position = (ratio: number) => `${100 * (ratio - min) / (max - min)}%`
const rgb = (channels: number[]) => `rgb(${channels.join(', ')})`

export function getColorForRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return NO_PAIR
  const clipped = Math.max(min, Math.min(max, ratio))
  const upper = stops.findIndex(([value]) => value >= clipped)
  if (!upper) return rgb(stops[0][1])
  const [low, start] = stops[upper - 1]
  const [high, end] = stops[upper]
  const fraction = (clipped - low) / (high - low)
  return rgb(start.map((v, i) => Math.round(v + (end[i] - v) * fraction)))
}

const colors = stops.map(([value, color]) => `${rgb(color)} ${position(value)}`)
export const gradient = `linear-gradient(to right, ${colors.join(', ')})`
export const ticks = stops.map(([value]) => ({
  left: position(value),
  threshold: value === THRESHOLD,
  label: `${value === min ? '≤' : value === max ? '≥' : ''}${(100 * value).toFixed(1)}%`,
}))

/**
 * Calculates min and max ratios from a dataset
 */
export function getRatioRange(ratios: number[]): { min: number; max: number } {
  if (ratios.length === 0) {
    return { min: 0, max: 1 };
  }
  
  return {
    min: Math.min(...ratios),
    max: Math.max(...ratios),
  };
}
