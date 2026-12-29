const THRESHOLD = 0.007
const MAX_RATIO = 0.02
export const NO_PAIR = '#aaa9a3'

function blend(start: number[], end: number[], fraction: number) {
  const channels = start.map((v, i) => Math.round(v + (end[i] - v) * fraction))
  return `rgb(${channels.join(', ')})`
}

// Monthly ratios run from brick to peach, then sage to forest green.
export function getColorForRatio(ratio: number): string {
  return ratio < THRESHOLD
    ? blend([143, 47, 38], [239, 176, 146], Math.max(0, ratio / THRESHOLD))
    : blend([148, 180, 127], [32, 88, 65], Math.min(1, (ratio - THRESHOLD) / (MAX_RATIO - THRESHOLD)))
}

export const belowScale = `linear-gradient(to right, ${getColorForRatio(0)}, ${getColorForRatio(THRESHOLD - Number.EPSILON)})`
export const aboveScale = `linear-gradient(to right, ${getColorForRatio(THRESHOLD)}, ${getColorForRatio(MAX_RATIO)})`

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
