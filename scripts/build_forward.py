"""Write data/forward.js: the fed funds path priced into CME 30-day fed funds futures, in the style of CME FedWatch.

Usage: python3 scripts/build_forward.py YYYY-MM-DD [CACHE_DIR]   (the date is the futures closing day to use)
Sources: futures closes from Yahoo Finance, daily effective rate and target range from the New York Fed.
Method: a contract's price is 100 minus the average rate for its month. A month with no Fed meeting gives the rate
between meetings directly; a meeting month is split by days before (meeting day included) and after the decision.
"""
import calendar, datetime as dt, json, os, sys, time, urllib.request

CODES = "FGHJKMNQUVXZ"
# Decision days: https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm (tentative until the prior meeting)
MEETINGS = ["2026-12-09", "2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-07-28", "2027-09-15", "2027-10-27", "2027-11-17"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "forward.js")


def get(name, url, cache):
    path = cache and os.path.join(cache, name)
    if path and os.path.exists(path):
        return json.load(open(path))
    for attempt in range(3):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "factor-page-builder/1.0"}), timeout=20).read()
            break
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1)
    if path:
        open(path, "wb").write(raw)
    return json.loads(raw)


def close(code, day, cache):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/ZQ{code}.CBT?range=1mo&interval=1d"
    r = get(f"zq{code}.json", url, cache)["chart"]["result"][0]
    for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]):
        if c is not None and dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat() == day:
            return round(c, 4)
    raise SystemExit(f"no close for {code} on {day}")


def path(avg, meetings):
    """Expected rate before and after each meeting, working backward from the first later month with no meeting."""
    when, start, out = {m[:7]: m for m in meetings}, {}, {}
    for ym in sorted(avg, reverse=True):
        y, m = map(int, ym.split("-"))
        if ym not in when:
            start[ym] = avg[ym]
            continue
        nxt = f"{y + m // 12}-{m % 12 + 1:02d}"
        days = calendar.monthrange(y, m)[1]
        before = int(when[ym][8:])
        end = start[nxt]
        start[ym] = (avg[ym] - (days - before) / days * end) / (before / days)
        out[when[ym]] = [start[ym], end]
    return out


def tree(moves):
    """Chance of each net number of quarter-point moves after every meeting; each move splits between its two nearest steps."""
    dist, out = {0: 1.0}, []
    for x in moves:
        lo = int(x // 1)
        new = {}
        for k, p in dist.items():
            for step, q in ((lo, 1 - (x - lo)), (lo + 1, x - lo)):
                new[k + step] = new.get(k + step, 0) + p * q
        dist = new
        out.append({k: p for k, p in sorted(dist.items()) if p > 1e-9})
    return out


def main():
    day, cache = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
    months = ["2026-12"] + [f"2027-{m:02d}" for m in range(1, 13)]
    price = {ym: close(CODES[int(ym[5:]) - 1] + ym[2:4], day, cache) for ym in months}
    avg = {ym: 100 - p for ym, p in price.items()}
    rates = path(avg, MEETINGS)
    ahead = [m for m in MEETINGS if m > day]
    moves = [(rates[m][1] - rates[m][0]) / .25 for m in ahead]
    url = f"https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2023-12-01&endDate={day}"
    actual = sorted((r["effectiveDate"], r["percentRate"], r["targetRateFrom"], r["targetRateTo"]) for r in get("effr.json", url, cache)["refRates"])
    step = [a for i, a in enumerate(actual) if i in (0, len(actual) - 1) or a[1] != actual[i - 1][1]]
    meet = [{"d": m, "before": round(rates[m][0], 4), "after": round(rates[m][1], 4), "move": round(x, 4),
             "tree": {k: round(p, 4) for k, p in t.items()}} for m, x, t in zip(ahead, moves, tree(moves))]
    data = {"date": day, "target": actual[-1][2:], "actual": [a[:2] for a in step], "price": price, "meetings": meet}
    open(OUT, "w").write("window.FORWARD=" + json.dumps(data, separators=(",", ":")) + ";\n")
    print(day, "target", data["target"], "effective", actual[-1][:2], "Dec 2026 check", [round(v, 3) for v in rates[MEETINGS[0]]])
    for m in meet:
        print(m["d"], m["before"], m["after"], m["move"], m["tree"])


if __name__ == "__main__":
    main()
