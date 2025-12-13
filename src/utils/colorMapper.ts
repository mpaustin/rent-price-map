/**
 * Threshold for rent/price ratio (0.7% = 0.007)
 * Below this threshold = red (unfavorable)
 * Above this threshold = green (favorable)
 */
const THRESHOLD = 0.007; // 0.7%

/**
 * Minimum ratio for color scaling (0%)
 */
const MIN_RATIO = 0.0;

/**
 * Maximum ratio for color scaling (2% = 0.02)
 * Values above this will be maximum green
 */
const MAX_RATIO = 0.02;

/**
 * Maps a rent/price ratio to a color based on a fixed threshold
 * Below 0.7% threshold: red shades (darker red for lower values)
 * Above 0.7% threshold: green shades (darker green for higher values)
 * 
 * @param ratio The rent/price ratio (annual rent / property value)
 * @returns Hex color string
 */
export function getColorForRatio(ratio: number): string {
  if (ratio < THRESHOLD) {
    // Below threshold: red shades
    // Scale from 0 (darkest red) to THRESHOLD (lightest red/neutral)
    const normalized = Math.max(0, Math.min(1, ratio / THRESHOLD));
    // Dark red to light red/orange
    const red = 255;
    const green = Math.round(100 * normalized);
    const blue = Math.round(50 * normalized);
    return `#${red.toString(16).padStart(2, '0')}${green.toString(16).padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`;
  } else {
    // Above threshold: green shades
    // Scale from THRESHOLD (lightest green/neutral) to MAX_RATIO (darkest green)
    const range = MAX_RATIO - THRESHOLD;
    const normalized = Math.max(0, Math.min(1, (ratio - THRESHOLD) / range));
    // Light green to dark green
    const red = Math.round(100 * (1 - normalized));
    const green = 255;
    const blue = Math.round(50 * (1 - normalized));
    return `#${red.toString(16).padStart(2, '0')}${green.toString(16).padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`;
  }
}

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

