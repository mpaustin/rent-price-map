import { useEffect, useState } from 'react'
import { MapContainer, GeoJSON } from 'react-leaflet'
import { loadMaps, snapshot, type Mode } from '../services/dataService'
import { gradient, ticks, getColorForRatio, NO_PAIR } from '../utils/colorMapper'
import './Map.css'

export default function CountyMap() {
  const [mode, setMode] = useState<Mode>('acs')
  const [maps, setMaps] = useState<Awaited<ReturnType<typeof loadMaps>>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => { loadMaps().then(setMaps).catch(() => setFailed(true)) }, [])

  const benchmark = mode === 'acs'
  const { date, rows } = snapshot(mode)
  const dollars = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: benchmark ? 0 : 2,
  })
  const rentLabel = benchmark ? 'Median gross rent' : 'Typical asking rent'
  const valueLabel = benchmark ? 'Median owner-occupied value' : 'Modeled typical home value'
  if (failed) return <p>County boundaries unavailable. <button onClick={() => location.reload()}>Retry</button></p>
  if (!maps) return <p>Loading county boundaries…</p>

  return <main>
    <header>
      <div>
        <h1>County rent / value</h1>
        <nav aria-label="Data source">
          <button aria-pressed={benchmark} onClick={() => setMode('acs')}>County benchmark</button>
          <button aria-pressed={!benchmark} onClick={() => setMode('market')}>Current market</button>
        </nav>
      </div>
      <div>
        <strong>{benchmark
          ? <a href="https://www.census.gov/programs-surveys/acs">Census ACS · 5-year</a>
          : <><a href="https://www.zillow.com/research/data/">Zillow Research</a> · <a href="https://www.zillow.com/research/market-data/">ZORI / ZHVI</a></>}
          {' · '}{date} · {Object.keys(rows).length.toLocaleString('en-US')} of {maps[mode].features.length.toLocaleString('en-US')} counties
        </strong>
        <p>{benchmark
          ? 'Median gross rent includes applicable utilities. Values cover owner-occupied homes.'
          : 'Asking rents and modeled values cover different housing stock. Connecticut uses former counties.'}</p>
        <p>Annual gross yield proxy = monthly ratio × 12. This excludes expenses and measures neither cap rate nor return.</p>
      </div>
    </header>
    {/* Let each wheel frame update the canvas without waiting for a CSS zoom transition. */}
    <MapContainer
      bounds={[[24, -125], [50, -66]]}
      minZoom={2}
      maxZoom={12}
      zoomSnap={0}
      zoomDelta={0.5}
      wheelPxPerZoomLevel={45}
      wheelDebounceTime={16}
      zoomAnimation={false}
      preferCanvas
      attributionControl={false}
    >
      <GeoJSON key={mode} data={maps[mode]} style={feature => {
        const [rent, value] = rows[String(feature?.id)] ?? []
        return {
          color: '#fbf8f1', weight: 0.65, fillOpacity: 1,
          fillColor: rent && value ? getColorForRatio(rent / value) : NO_PAIR,
        }
      }} onEachFeature={(feature, layer) => {
        const [rent, value] = rows[String(feature.id)] ?? []
        const title = `<b>${feature.properties.NAMELSAD}, ${feature.properties.STUSPS}</b> · ${date}`
        let detail = 'No paired data'
        if (rent && value) {
          const ratio = rent / value
          detail = [
            `${rentLabel}: ${dollars.format(rent)}/mo`,
            `${valueLabel}: ${dollars.format(value)}`,
            `Monthly rent / value: <b>${(ratio * 100).toFixed(2)}%</b>`,
            `Annual gross yield proxy: ${(ratio * 1200).toFixed(2)}%`,
          ].join('<br>')
        }
        const html = title + '<br>' + detail
        layer.bindPopup(html, { maxWidth: 265 })
        layer.bindTooltip(html, { className: 'county-tooltip' })
      }} />
    </MapContainer>
    <footer>
      <b>Monthly rent / value</b>
      <div className="scale" style={{ background: gradient }}>
        {ticks.map(({ left, label, threshold }) =>
          <span key={label} style={{ left }}>
            {threshold ? <strong aria-label={label + ' threshold'}>{label}</strong> : label}
          </span>
        )}
      </div>
      <span className="missing"><i style={{ background: NO_PAIR }} />No pair</span>
      <small>Boundaries · U.S. Census Bureau</small>
    </footer>
  </main>
}
