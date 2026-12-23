"""Write data/reflex.js: quarterly operating profit and other income for four AI investors, plus cloud order backlogs.

Usage: python3 scripts/build_reflex.py [CACHE_DIR]     Source: SEC company facts (XBRL), no key needed.
Quarters are calendar quarters; Nvidia's end about a month later and are placed in the quarter they mostly cover.
"""
import datetime as dt, json, os, sys, time, urllib.request

FIRMS = {"Alphabet": 1652044, "Amazon": 1018724, "Nvidia": 1045810, "Microsoft": 789019}
BACKLOG = {"Microsoft": 789019, "Oracle": 1341439, "Alphabet": 1652044}
FIRST = "2024Q1"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "reflex.js")


def facts(cik, cache):
    path = cache and os.path.join(cache, f"facts-{cik}.json")
    if path and os.path.exists(path):
        return json.load(open(path))["facts"]["us-gaap"]
    url = f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json"
    for attempt in range(3):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "factor-page-builder/1.0"}), timeout=45).read()
            break
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2)
    if path:
        open(path, "wb").write(raw)
    return json.loads(raw)["facts"]["us-gaap"]


def quarters(tag):
    """Quarterly values in billions by period end; a missing quarter is derived from year-to-date figures."""
    day, spans, out = dt.date.fromisoformat, {}, {}
    for x in sorted(tag["units"]["USD"], key=lambda x: x["filed"]):
        spans[(x["start"], x["end"])] = x["val"]
    for (s, e), v in spans.items():
        if 80 <= (day(e) - day(s)).days <= 100:
            out[e] = v
    for (s, e), v in spans.items():
        if e not in out and (day(e) - day(s)).days > 170:
            for (s2, e2), v2 in spans.items():
                if s2 == s and 80 <= (day(e) - day(e2)).days <= 100:
                    out[e] = v - v2
    named = {}
    for e, v in out.items():
        mid = day(e) - dt.timedelta(days=45)
        named[f"{mid.year}Q{(mid.month - 1) // 3 + 1}"] = round(v / 1e9, 2)
    return named


def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else None
    if cache:
        os.makedirs(cache, exist_ok=True)
    rows = {}
    for name, cik in FIRMS.items():
        f = facts(cik, cache)
        op, other = quarters(f["OperatingIncomeLoss"]), quarters(f["NonoperatingIncomeExpense"])
        rows[name] = {"op": op, "other": other}
    common = sorted(set.intersection(*[set(r[k]) for r in rows.values() for k in r]))
    qs = [q for q in common if q >= FIRST]
    data = {"q": qs, "firms": {n: {k: [r[k][q] for q in qs] for k in r} for n, r in rows.items()}, "backlog": {}}
    for name, cik in BACKLOG.items():
        x = max(facts(cik, cache)["RevenueRemainingPerformanceObligation"]["units"]["USD"], key=lambda x: (x["end"], x["filed"]))
        data["backlog"][name] = [x["end"], round(x["val"] / 1e9, 1)]
    open(OUT, "w").write("window.REFLEX=" + json.dumps(data, separators=(",", ":")) + ";\n")
    print(qs, data["backlog"])


if __name__ == "__main__":
    main()
