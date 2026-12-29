"""Refresh paired county observations, independent of the frontend build."""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import math
from pathlib import Path
import re
from urllib.error import HTTPError
from urllib.request import Request, urlopen

DATA = Path("src/data")
CACHE = Path(".refresh")
CATALOG = "https://api.census.gov/data.json"
ZILLOW = "https://files.zillowstatic.com/research/public_csvs/"
MARKET = [ZILLOW + "zori/County_zori_uc_sfrcondomfr_sm_month.csv",
          ZILLOW + "zhvi/County_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv"]


def save(path, content):
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(content)
    tmp.replace(path)


def download(url):
    # Validators and their response bodies stay together in the local cache.
    path = CACHE / url.split("/")[-1]
    meta = path.with_suffix(".headers")
    headers = json.loads(meta.read_text()) if meta.exists() and path.exists() else {}
    try:
        with urlopen(Request(url, headers=headers), timeout=120) as response:
            body = response.read()
            validators = {k: response.headers[v] for k, v in
                          [('If-None-Match', 'ETag'), ('If-Modified-Since', 'Last-Modified')]
                          if response.headers.get(v)}
    except HTTPError as exc:
        if exc.code == 304 and headers:
            return path.read_bytes()
        raise
    meta.unlink(missing_ok=True)
    save(path, body)
    save(meta, json.dumps(validators).encode())
    return body


def positive(raw):
    if raw is None:
        raise ValueError("Truncated row")
    if raw.strip() in ("", "NA", "N/A", "null"):
        return None
    number = float(raw)
    return number if math.isfinite(number) and number > 0 else None


def table(body, delimiter=","):
    return csv.DictReader(io.StringIO(body.decode("utf-8-sig")), delimiter=delimiter)


def observations(reader, column, moe=None):
    result = {}
    for row in reader:
        if moe:
            match = re.fullmatch(r"0500000US([0-9]{5})", row["GEO_ID"])
            if not match:
                continue
            key = match[1]
        else:
            state, county = row["StateCodeFIPS"], row["MunicipalCodeFIPS"]
            if not re.fullmatch("[0-9]{1,2}", state) or not re.fullmatch("[0-9]{1,3}", county):
                raise ValueError("Malformed FIPS")
            key = state.zfill(2) + county.zfill(3)
        if key in result:
            raise ValueError(f"Duplicate county {key}")
        result[key] = (positive(row[column]), positive(row[moe]) if moe else None)
    return result


def common_month(readers):
    dates = set.intersection(*(set(r.fieldnames) for r in readers))
    latest = max(dt.date.fromisoformat(s) for s in dates if re.fullmatch(r"\d{4}-\d\d-\d\d", s))
    if (latest + dt.timedelta(days=1)).day != 1 or latest > dt.date.today():
        raise ValueError("Invalid observation month")
    return latest.isoformat()


def paired(rents, values, acs):
    rows = {}
    for key in sorted(rents.keys() & values.keys()):
        rent, rm = rents[key]
        value, vm = values[key]
        if rent and value:
            rows[key] = [round(rent, 2), round(value, 2)] + ([rm, vm] if acs else [])
    return rows


def validate(rows, acs, old):
    features = json.loads((DATA / "counties.geojson").read_text())["features"]
    ids = {f["id"] for f in features}
    if not acs:
        ids = {k for k in ids if not k.startswith("09")}
        ids.update(f["id"] for f in json.loads((DATA / "ct.geojson").read_text())["features"])
    missing = rows.keys() - ids
    if missing or len(rows) < max(3100 if acs else 1100, len(old) * .9):
        raise ValueError(f"Review coverage: {len(rows)} pairs, unmatched {sorted(missing)}")
    if any(not (0 < r < 50000 and 1000 < v < 50000000) for r, v, *_ in rows.values()):
        raise ValueError("Unexpected dollar amounts")
    print(len(rows), "pairs on", len(ids), "boundaries")


def refresh(mode, today, manual=False):
    acs = mode == "acs"
    path = DATA / (mode + ".json")
    old = json.loads(path.read_text()) if path.exists() else {}
    previous = old.get("vintage", "")
    period = today.strftime("%Y" if acs else "%Y-%m")
    stamp = CACHE / (mode + ".checked")
    if not manual and old:
        if stamp.exists() and stamp.read_text() == period:
            return
        if acs and (today.month != 1 or today.day < 22):
            return
        last_month = today.replace(day=1) - dt.timedelta(days=1)
        if not acs and (today.day < 25 or previous >= last_month.isoformat()):
            return

    if acs:
        catalog = json.loads(download(CATALOG))
        vintage = str(max(int(d["c_vintage"]) for d in catalog["dataset"]
                          if d.get("c_dataset") == ["acs", "acs5"]))
        if vintage < previous:
            raise ValueError("Census catalog regressed")
        if vintage == previous:
            save(stamp, period.encode())
            return
        base = (f"https://www2.census.gov/programs-surveys/acs/summary_file/{vintage}/"
                f"table-based-SF/data/5YRData/acsdt5y{vintage}-")
        tables = ["B25064", "B25077"]
        sources = [base + t.lower() + ".dat" for t in tables]
        inputs = [observations(table(download(url), "|"), t+"_E001", t+"_M001")
                  for url, t in zip(sources, tables)]
    else:
        sources = MARKET
        readers = [table(download(url)) for url in sources]
        vintage = common_month(readers)
        inputs = [observations(r, vintage) for r in readers]
    print(mode, vintage, "valid inputs", [sum(bool(v[0]) for v in x.values()) for x in inputs])
    rows = paired(*inputs, acs)
    validate(rows, acs, old.get("rows", {}))
    if vintage < previous:
        raise ValueError("Source vintage regressed")
    if vintage > previous:
        snapshot = dict(vintage=vintage, sources=sources, fetchedAt=dt.datetime.now(dt.timezone.utc).isoformat(),
                        version=hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest(), rows=rows)
        save(path, (json.dumps(snapshot, separators=(",", ":")) + "\n").encode())
    save(stamp, period.encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--manual", action="store_true")
    parser.add_argument("--mode", choices=["acs", "market"])
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    for name in [args.mode] if args.mode else ["acs", "market"]:
        refresh(name, dt.datetime.now(dt.timezone.utc).date(), args.manual)
