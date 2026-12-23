#!/usr/bin/env python3
"""Download public return, rate and productivity data and write data/data.js.

Standard library only. Usage: python3 scripts/build_data.py [--cache DIR]
With --cache, files already in DIR are reused and new downloads are kept there.
"""
import argparse, concurrent.futures as cf, csv, datetime, io, json, os, re, urllib.request, zipfile
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRENCH = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/%s_CSV.zip"
FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=%s"
FERNALD = "https://www.frbsf.org/wp-content/uploads/quarterly_tfp.xlsx"
F3, F5 = "F-F_Research_Data_Factors", "F-F_Research_Data_5_Factors_2x3"
IND, SIZE, BETA, SIX = "49_Industry_Portfolios", "Portfolios_Formed_on_ME", "Portfolios_Formed_on_BETA", "6_Portfolios_2x3"
FILES = {f + ".zip": FRENCH % f for f in (F3, F5, IND, SIZE, BETA, SIX)}
FILES |= {s + ".csv": FRED % s for s in ("FEDFUNDS", "M13009USM156NNBR", "CPIAUCNS", "WTISPLC", "USREC", "MFPNFBS")}
FILES["tfp.xlsx"] = FERNALD
FILES |= {s + ".csv": FRED % s for s in ("M2SL", "GDP", "CBETHUSD")}
# Investment (billions, annual rate), housing starts (thousands), and Fed chip capacity and use.
INVEST = {"homes": "PRFI", "drill": "E318RC1Q027SBEA", "info": "A679RC1Q027SBEA"}
FILES |= {s + ".csv": FRED % s for s in (*INVEST.values(), "HOUST", "CAPG3344S", "CAPUTLG3344S")}
FILES["btc.json"] = "https://api.blockchain.info/charts/market-price?timespan=all&format=json&sampled=false"
START = (1926, 7)


def fetch(name, url, cache):
    path = os.path.join(cache, name) if cache else None
    if path and os.path.exists(path):
        return name, open(path, "rb").read()
    for attempt in range(3):
        try:
            body = urllib.request.urlopen(url, timeout=15).read()
            break
        except OSError:
            if attempt == 2:
                raise RuntimeError(f"could not download {url}")
    if path:
        open(path, "wb").write(body)
    return name, body


def french(raw):
    """First monthly table in a French file: {column: {yyyymm: percent or None}}."""
    z = zipfile.ZipFile(io.BytesIO(raw))
    lines = z.read(z.namelist()[0]).decode("latin-1").splitlines()
    head = next(i for i, l in enumerate(lines) if l.startswith(",") and re.match(r"^\s*\d{6}\s*,", lines[i + 1]))
    cols = [c.strip() for c in lines[head].split(",")[1:]]
    out = {c: {} for c in cols}
    for line in lines[head + 1:]:
        cells = [c.strip() for c in line.split(",")]
        if not re.fullmatch(r"\d{6}", cells[0]):
            break
        for c, v in zip(cols, cells[1:]):
            v = float(v)
            out[c][int(cells[0])] = None if v <= -99 else v
    return out


def fred(raw):
    rows = list(csv.reader(io.StringIO(raw.decode())))[1:]
    return {int(d[:4]) * 100 + int(d[5:7]): float(v) for d, v in rows if v not in ("", ".")}


def price_to_book(raw):
    """Industry market value over book value: {industry: {year-end: multiple}}. French dates row t at December t-1."""
    z = zipfile.ZipFile(io.BytesIO(raw))
    lines = z.read(z.namelist()[0]).decode("latin-1").splitlines()
    i = next(i for i, l in enumerate(lines) if "Sum of BE / Sum of ME" in l)
    cols, out = [c.strip() for c in lines[i + 1].split(",")[1:]], {}
    for line in lines[i + 2:]:
        cells = [c.strip() for c in line.split(",")]
        if not re.fullmatch(r"\d{4}", cells[0]):
            break
        for c, v in zip(cols, cells[1:]):
            if float(v) > 0:
                out.setdefault(c, {})[int(cells[0]) - 1] = round(1 / float(v), 2)
    return out


def coin(prices):
    """Monthly percent changes from month-end prices."""
    ks = sorted(k for k, v in prices.items() if v)
    return {b: (prices[b] / prices[a] - 1) * 100 for a, b in zip(ks, ks[1:])}


def fernald(raw):
    """Quarterly raw and utilization-adjusted TFP growth, annualized log percent."""
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    z = zipfile.ZipFile(io.BytesIO(raw))
    rows = []
    for row in ET.fromstring(z.read("xl/worksheets/sheet2.xml")).iter(ns + "row"):
        rows.append({re.match("[A-Z]+", c.get("r"))[0]: "".join(t.text or "" for t in c.iter() if t.tag in (ns + "v", ns + "t")) for c in row})
    head = next(r for r in rows if r.get("A") == "date")
    col = {v: k for k, v in head.items()}
    return [[r["A"], round(float(r[col["dtfp"]]), 4), round(float(r[col["dtfp_util"]]), 4)]
            for r in rows if re.fullmatch(r"\d{4}:Q\d", r.get("A", "")) and r.get(col["dtfp"])]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache")
    cache = ap.parse_args().cache
    if cache:
        os.makedirs(cache, exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex:
        raw = dict(ex.map(lambda kv: fetch(*kv, cache), FILES.items()))
    f3, f5, ind, size, beta, six = (french(raw[f + ".zip"]) for f in (F3, F5, IND, SIZE, BETA, SIX))
    last = max(f3["Mkt-RF"])
    months, (y, m) = [], START
    while y * 100 + m <= last:
        months.append(y * 100 + m)
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)

    def bps(d):
        return [None if d.get(k) is None else round(d[k] * 100) for k in months]

    def sub(a, b, sign=1):
        return {k: a[k] + sign * b[k] for k in a if a.get(k) is not None and b.get(k) is not None}

    s = {"RF": bps(f3["RF"]), "Mkt": bps(sub(f3["Mkt-RF"], f3["RF"])), "MktRF": bps(f3["Mkt-RF"]),
         "SMB": bps(f3["SMB"]), "HML": bps(f3["HML"]),
         "RMW": bps(f5["RMW"]), "CMA": bps(f5["CMA"]), "LOWB": bps(sub(beta["Lo 20"], beta["Hi 20"], -1)),
         "Small": bps(size["Lo 30"]), "Mid": bps(size["Med 40"]), "Large": bps(size["Hi 30"]),
         "BigGrowth": bps(six["BIG LoBM"])}
    for name, d in ind.items():
        s["i:" + name] = bps(d)
    ff, disc, cpi, oil, rec = (fred(raw[k + ".csv"]) for k in ("FEDFUNDS", "M13009USM156NNBR", "CPIAUCNS", "WTISPLC", "USREC"))
    # Effective fed funds begins July 1954; before that, the New York Fed discount rate.
    fed = {k: ff[k] if k >= 195407 else disc[k] for k in months}
    prev = lambda k: k - 1 if k % 100 > 1 else k - 89
    # October 2025 CPI was never published (shutdown): carry an interpolated value.
    cpi_f, known = {}, sorted(cpi)
    for k in [prev(months[0])] + months:
        if k in cpi:
            cpi_f[k] = cpi[k]
        else:
            a, b = max(x for x in known if x < k), min(x for x in known if x > k)
            cpi_f[k] = (cpi[a] * cpi[b]) ** .5
            print("interpolated CPI", k)
    btc = {}
    for p in json.loads(raw["btc.json"])["values"]:
        d = datetime.datetime.fromtimestamp(p["x"], datetime.timezone.utc)
        btc[d.year * 100 + d.month] = p["y"]  # days are in order, so the last one wins
    s["BTC"], s["ETH"] = bps(coin(btc)), bps(coin(fred(raw["CBETHUSD.csv"])))
    # Excess liquidity: yearly M2 growth minus yearly growth in nominal GDP (latest quarter carried forward).
    m2, gdp = fred(raw["M2SL.csv"]), fred(raw["GDP.csv"])
    quarter = lambda k: max(q for q in gdp if q <= k)
    m2g = [None if k < 196001 else round((m2[k] / m2[k - 100] - 1) * 100, 2) for k in months]
    gdpg = [None if k < 196001 else round((gdp[quarter(k)] / gdp[quarter(k) - 100] - 1) * 100, 2) for k in months]
    liq = [None if a is None else round(a - b, 2) for a, b in zip(m2g, gdpg)]
    example = {str(k): [m2[k - 100], m2[k], gdp[quarter(k) - 100], gdp[quarter(k)]] for k in (202102, last)}
    # Investment as a percent of GDP; each month carries its quarter's figure.
    spend = {n: fred(raw[f + ".csv"]) for n, f in INVEST.items()}
    inv = {n: [None if k < min(v) else round(v[quarter(k)] / gdp[quarter(k)] * 100, 3) for k in months] for n, v in spend.items()}
    starts, cap, use = (fred(raw[f + ".csv"]) for f in ("HOUST", "CAPG3344S", "CAPUTLG3344S"))
    chips = {"from": "1990-01", "cap": [round(v, 1) for k, v in sorted(cap.items()) if k >= 199001],
             "use": [round(v, 1) for k, v in sorted(use.items()) if k >= 199001]}
    pb = price_to_book(raw[IND + ".zip"])
    data = {"liq": liq, "m2g": m2g, "gdpg": gdpg, "liqExample": example, "inv": inv, "chips": chips, "homeStarts": [starts.get(k) for k in months],
            "gdpq": {f"{k // 100}-{k % 100 + 2:02d}": v for k, v in sorted(gdp.items()) if k >= 201001}, "pb": {k: pb[k] for k in ("ElcEq", "Softw", "Oil", "Chips", "Cnstr")}, "start": "1926-07", "end": f"{last // 100}-{last % 100:02d}", "n": len(months), "series": s,
            "fed": [round(fed[k], 2) for k in months], "fedJoin": months.index(195407),
            "cpi": [round(cpi_f[k], 3) for k in [prev(months[0])] + months],
            "oil": [oil.get(k) for k in months], "rec": [int(rec[k]) for k in months],
            "tfp": fernald(raw["tfp.xlsx"]),
            "bls": [[k // 100, round(v, 3)] for k, v in sorted(fred(raw["MFPNFBS.csv"]).items())]}
    out = os.path.join(ROOT, "data", "data.js")
    with open(out, "w") as fh:
        fh.write("// Generated by scripts/build_data.py. Returns are monthly, in hundredths of a percent.\nwindow.DATA=")
        json.dump(data, fh, separators=(",", ":"))
        fh.write(";\n")
    print(out, os.path.getsize(out) // 1024, "KB", months[0], "to", last)


if __name__ == "__main__":
    main()
