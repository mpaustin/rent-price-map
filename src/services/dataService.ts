/// <reference types="vite/client" />
import type { FeatureCollection } from 'geojson'
import acs from '../data/acs.json'
import market from '../data/market.json'
import counties from '../data/counties.geojson?url'
import ct from '../data/ct.geojson?url'

const series = { acs, market }
export type Mode = keyof typeof series

export function snapshot(mode: Mode) {
  const { vintage, rows } = series[mode]
  const date = mode === 'acs' ? `${Number(vintage) - 4}–${vintage}` :
    new Date(vintage).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return { date, rows: rows as Record<string, (number | null)[]> }
}

async function boundaries(url: string): Promise<FeatureCollection> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Boundary download failed')
  return response.json()
}

let maps: Promise<Record<Mode, FeatureCollection>> | undefined
export function loadMaps() {
  return maps ??= Promise.all([boundaries(counties), boundaries(ct)]).then(([acs, legacy]) => ({
    acs,
    market: {
      type: 'FeatureCollection' as const,
      features: [...acs.features.filter(f => !String(f.id).startsWith('09')), ...legacy.features],
    },
  }))
}
