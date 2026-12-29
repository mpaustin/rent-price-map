# County rent / value

Run `npm ci` and `npm run dev`. For production checks run `npm run typecheck`, `npm run build`, then `npm run preview`. No keys or upstream downloads are needed to build or visit the map. Vite fingerprints the local geometry and bundles both snapshots. Serve fingerprinted assets with long-lived caching and revalidate index.html.

## Measures

- **County benchmark** uses [ACS five-year](https://www.census.gov/programs-surveys/acs) B25064 median gross monthly rent (cash rent plus applicable utilities) and B25077 median owner-occupied home value. Each FIPS row contains rent, value, rent margin of error and value margin of error in dollars. Unavailable margins are null.
- **Current market** pairs all-homes smoothed ZORI typical asking rent with all-homes middle-tier smoothed seasonally adjusted ZHVI modeled typical value for the latest common month. Rows contain rent and value rounded to cents. [Zillow Research](https://www.zillow.com/research/data/) describes the downloads as [free for public use](https://www.zillow.com/research/market-data/). This attributed analysis includes only paired observations for one month. No raw series or separate redistribution license is provided.
- Monthly rent divided by value drives the 0.7% cutoff. Annualizing by 12 gives a gross proxy across different housing stocks, without vacancy, expenses or financing. Gray means at least one observation is unavailable. No interpolation or cross-source substitution.
- Census cartographic boundaries include the states, DC and Puerto Rico. The benchmark uses 2024 planning regions in Connecticut. Market mode substitutes the eight 2021 Connecticut counties because Zillow uses their former FIPS. Pan or zoom for areas outside the contiguous US.

## Refresh

Use Python 3.11+ from the project root. Run `python3 scripts/refresh.py --manual` to check both sources or append `--mode acs` or `--mode market`. Run `python3 -m unittest discover -s scripts`. Review the diff and push validated changes directly to `main`. Snapshot metadata records the source URLs, vintage, fetch time and SHA-256 of the sorted rows.

The workflow checks Zillow on the 25th monthly and the official Census dataset catalog each January 25 (after the scheduled January 21, 2027 release). A delayed release can be checked via workflow_dispatch. Local check stamps skip repeated scheduled runs. The ignored .refresh cache reuses raw responses with conditional requests where supported. Actions caches may expire between runs. The catalog determines the newest ACS year before downloading tables. Only a strictly newer vintage replaces a snapshot via atomic rename. Same-vintage revisions are intentionally ignored. Failures stop publication. Review FIPS changes, date regressions or coverage drops over 10% before changing validation.

GitHub Actions needs only `contents: write`. Refresh jobs run one at a time. After validation and tests pass, the workflow stages only the two snapshots and exits without committing if neither changed. It pushes directly to `main` without force. If another commit advances `main` during a refresh, the push fails safely. Rerun the workflow against the latest `main`.

## Rebuild boundaries only when geography changes

Download [2024 counties](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_500k.zip) and [2021 counties](https://www2.census.gov/geo/tiger/GENZ2021/shp/cb_2021_us_county_500k.zip) outside the repo. With mapshaper 0.8.38 and the archives in /tmp run

```sh
mapshaper /tmp/cb_2024_us_county_500k.zip -filter 'Number(STATEFP)<=56 || STATEFP=="72"' -simplify 4% keep-shapes -filter-fields GEOID,NAMELSAD,STUSPS -o force id-field=GEOID precision=0.0001 src/data/counties.geojson
mapshaper /tmp/cb_2021_us_county_500k.zip -filter 'STATEFP=="09"' -simplify 4% keep-shapes -filter-fields GEOID,NAMELSAD,STUSPS -o force id-field=GEOID precision=0.0001 src/data/ct.geojson
```
