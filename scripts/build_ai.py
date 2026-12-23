#!/usr/bin/env python3
"""Write data/ai.js: chipmaker profits, big tech capital spending, world chip sales, the PHLX Semiconductor index and the Shiller CAPE.

Usage: build_ai.py CACHE_DIR   (needs xlrd: pip install xlrd). Delete the cache to refresh.
Profits come from company filings on SEC EDGAR; each quarter is placed in the calendar quarter it mostly covers.
"""
import datetime as dt, io, json, os, re, sys, time, urllib.request, zipfile
import xml.etree.ElementTree as ET
import xlrd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "factor-page-builder/1.0"}
FIRMS = {"NVDA": 1045810, "AVGO": 1730168, "AMD": 2488, "INTC": 50863, "QCOM": 804328, "TXN": 97476, "MU": 723125,
         "ADI": 6281, "MCHP": 827054, "NXPI": 1413447, "ON": 1097864, "MRVL": 1835632, "MPWR": 1280452}
LONG = [t for t in FIRMS if t not in ("AVGO", "NXPI", "MRVL")]  # firms with filings back to 2010
SOX = "https://query1.finance.yahoo.com/v8/finance/chart/%5ESOX?period1=0&period2=4000000000&interval=1mo"
SEC = "https://data.sec.gov/api/xbrl/companyconcept/CIK%010d/us-gaap/%s.json"
# Capital spending. Alphabet filed as Google Inc. (1288776) until 2015. Amazon changed its capital spending tag in 2017.
PPE, ASSETS = "PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"
CASH = "NetCashProvidedByUsedInOperatingActivities"
CASH2 = CASH + "ContinuingOperations"
SPENDERS = {"Microsoft": ([(789019, PPE)], [(789019, CASH), (789019, CASH2)]),
            "Alphabet": ([(1652044, PPE), (1288776, PPE)], [(1652044, CASH), (1288776, CASH)]),
            "Amazon": ([(1018724, ASSETS), (1018724, PPE)], [(1018724, CASH)]),
            "Meta": ([(1326801, PPE)], [(1326801, CASH)]),
            "Oracle": ([(1341439, PPE)], [(1341439, CASH), (1341439, CASH2)])}


def get(name, url, cache):
    path = os.path.join(cache, name)
    if not os.path.exists(path):
        body = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read()
        open(path, "wb").write(body)
        time.sleep(0.15)
    return open(path, "rb").read()


def quarters(raw):
    """{calendar quarter index: operating profit}. Fourth quarters are the full year minus nine months."""
    day, spans, ends = dt.date.fromisoformat, {}, {}
    for r in sorted(json.loads(raw)["units"]["USD"], key=lambda r: r["filed"]):  # later filings win
        spans[(day(r["start"]), day(r["end"]))] = r["val"]
    for (a, b), v in spans.items():
        if 80 <= (b - a).days <= 100:
            ends[b] = v
    for (a, b), v in spans.items():
        if (b - a).days > 170 and b not in ends:
            for (a2, b2), v2 in spans.items():
                if a2 == a and 80 <= (b - b2).days <= 100:
                    ends[b] = v - v2
    out = {}
    for b, v in ends.items():
        mid = b - dt.timedelta(days=35)
        out[mid.year * 4 + (mid.month - 1) // 3] = v
    return out


def trailing(firms, first):
    """Sum of the last four quarters for a fixed set of firms, for as long as every firm has reported."""
    out, q = {}, first
    while all(q in f for f in firms):
        if q >= first + 3:
            out[f"{q // 4}-{q % 4 * 3 + 3:02d}"] = round(sum(f[k] for f in firms for k in range(q - 3, q + 1)) / 1e9, 2)
        q += 1
    return out


def cash_quarters(sources, cache, shift):
    """{calendar quarter index: cash flow} from year-to-date, full-year and trailing-year figures.

    Each reported span links two dates; a quarter is the shortest chain of spans, added or subtracted, that joins its
    first day to its last. Earlier sources win; later ones only fill quarters the earlier ones cannot reach.
    shift is how many months before the calendar quarter the company's own quarter starts (Oracle: 1).
    """
    out = {}
    for cik, tag in sources:
        links, spans = {}, {}
        for r in sorted(json.loads(get(f"{cik}-{tag}.json", SEC % (cik, tag), cache))["units"]["USD"], key=lambda r: r["filed"]):
            spans[r["start"], r["end"]] = r["val"]
        for (a, b), v in spans.items():
            a, b = dt.date.fromisoformat(a), dt.date.fromisoformat(b) + dt.timedelta(days=1)
            links.setdefault(a, []).append((b, v))
            links.setdefault(b, []).append((a, -v))
        for q in range(2009 * 4, 2040 * 4):
            first, last = (dt.date(m // 12, m % 12 + 1, 1) for m in (q * 3 - shift, q * 3 + 3 - shift))
            seen, queue = {first: 0}, [first]
            for d in queue:
                for e, v in links.get(d, []):
                    if e not in seen:
                        seen[e] = seen[d] + v
                        queue.append(e)
            if last in seen and first in links:
                out.setdefault(q, seen[last])
    return out


def chip_sales(raw):
    """Trailing-year world chip sales in billions, from the WSTS monthly billings workbook."""
    ns, z = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}", zipfile.ZipFile(io.BytesIO(raw))
    words = ["".join(t.text or "" for t in s.iter(ns + "t")) for s in ET.fromstring(z.read("xl/sharedStrings.xml"))]
    year, months = None, []
    for row in ET.fromstring(z.read("xl/worksheets/sheet1.xml")).iter(ns + "row"):
        c = {}
        for x in row:
            v = x.find(ns + "v")
            if v is not None:
                c[re.match("[A-Z]+", x.get("r"))[0]] = words[int(v.text)] if x.get("t") == "s" else v.text
        a = str(c.get("A", "")).strip()
        if re.fullmatch(r"\d{4}", a):
            year = int(a)
        elif a == "Worldwide" and year:
            months += [(f"{year}-{i + 1:02d}", float(c[l])) for i, l in enumerate("BCDEFGHIJKLM") if float(c.get(l) or 0) > 0]
    return {months[i][0]: round(sum(v for _, v in months[i - 11:i + 1]) / 1e6, 2) for i in range(11, len(months))}


def main():
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    firms = {t: quarters(get(t + ".json", SEC % (c, "OperatingIncomeLoss"), cache)) for t, c in FIRMS.items()}
    profit = trailing(list(firms.values()), 2021 * 4 + 3)
    profit10 = trailing([firms[t] for t in LONG], 2010 * 4 + 1)
    capex, cash = ({n: cash_quarters(s[i], cache, 1 if n == "Oracle" else 0) for n, s in SPENDERS.items()} for i in (0, 1))
    first = max(min(q for q in d if all(j in d for j in range(q, max(d) + 1))) for d in (*capex.values(), *cash.values()))
    big = {"capex": trailing(list(capex.values()), first), "cash": trailing(list(cash.values()), first),
           "firms": {n: trailing([d], first) for n, d in capex.items()}}
    big["firms"] = {n: {k: v for k, v in d.items() if k in big["capex"]} for n, d in big["firms"].items()}
    page = get("wsts.html", "https://www.wsts.org/67/Historical-Billings-Report", cache).decode("utf-8", "ignore")
    sales = chip_sales(get("wsts.xlsx", re.search(r'https://[^"]*Historical-Billings[^"]*\.xlsx', page)[0], cache))
    s = json.loads(get("sox.json", SOX, cache))["chart"]["result"][0]
    sox = {(dt.datetime.fromtimestamp(t, dt.timezone.utc) + dt.timedelta(hours=5)).strftime("%Y-%m"): round(v, 1)
           for t, v in zip(s["timestamp"], s["indicators"]["quote"][0]["close"])}
    page = get("shiller.html", "https://shillerdata.com/", cache).decode("utf-8", "ignore")
    sheet = xlrd.open_workbook(file_contents=get("ie_data.xls", "https:" + re.search(r'//[^" ]*ie_data\.xls[^" ]*', page)[0], cache)).sheet_by_name("Data")
    col, cape = sheet.row_values(7).index("CAPE"), {}
    for i in range(8, sheet.nrows):
        d, v = sheet.cell_value(i, 0), sheet.cell_value(i, col)
        if isinstance(v, float) and re.match(r"\d{4}\.", str(d)) and float(d) >= 1926:
            y, m = f"{float(d):.2f}".split(".")
            cape[f"{y}-{m}"] = round(v, 2)
    with open(os.path.join(ROOT, "data", "ai.js"), "w") as fh:
        fh.write("// Generated by scripts/build_ai.py. Chip profit is a trailing-year total in billions of dollars.\nwindow.AI=")
        json.dump({"profit": profit, "profit10": profit10, "sales": sales, "sox": sox, "cape": cape, "big": big}, fh, separators=(",", ":"))
        fh.write(";\n")
    print(profit, len(cape), [(k, cape[k]) for k in ("1929-09", "1999-12", "2022-09", "2026-10")])
    print("capex", list(big["capex"].items())[::4], list(big["capex"].items())[-1], "cash", list(big["cash"].items())[-1])
    print("sales", sales["1989-12"], sales["2025-12"], list(sales)[-1], "| sox", list(sox.items())[0], "| profit10", list(profit10.items())[0], list(profit10.items())[-1])


if __name__ == "__main__":
    main()
