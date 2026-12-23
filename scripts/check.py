#!/usr/bin/env python3
"""Check data/data.js against the raw sources. Usage: check.py CACHE_DIR [AI_CACHE_DIR] (the folders given to the two build scripts)

Compounded monthly returns must match the ANNUAL tables published in the same French files,
which build_data.py never reads.
"""
import json, os, re, sys, time, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data as b

cache = sys.argv[1]
D = json.loads(open(os.path.join(b.ROOT, "data", "data.js")).read().split("window.DATA=")[1].rstrip(";\n"))
S = D["series"]


def annual_table(name):
    z = zipfile.ZipFile(os.path.join(cache, name + ".zip"))
    lines = z.read(z.namelist()[0]).decode("latin-1").splitlines()
    first = next(i for i, l in enumerate(lines) if re.match(r"^\s*\d{4}\s*,", l))
    cols = [c.strip() for c in lines[first - 1].split(",")[1:]]
    out = {}
    for l in lines[first:]:
        c = [x.strip() for x in l.split(",")]
        if not re.fullmatch(r"\d{4}", c[0]):
            break
        out[int(c[0])] = dict(zip(cols, map(float, c[1:])))
    return out


def year(key, y):
    v = S[key][(y - 1926) * 12 - 6:][:12]
    if None in v:
        return None
    p = 1
    for x in v:
        p *= 1 + x / 1e4
    return (p - 1) * 100


n = worst = 0
jobs = [(b.IND, {c[2:]: c for c in S if c.startswith("i:")}), (b.SIZE, {"Lo 30": "Small", "Med 40": "Mid", "Hi 30": "Large"}), (b.SIX, {"BIG LoBM": "BigGrowth"})]
for name, cols in jobs:
    for y, row in annual_table(name).items():
        if not 1927 <= y <= 2025:
            continue
        for col, key in cols.items():
            mine = year(key, y)
            if row[col] > -99 and mine is not None:
                n, gap = n + 1, abs(mine - row[col])
                worst = max(worst, gap)
                assert gap < 0.15, (name, col, y, mine, row[col])
mkt = annual_table(b.F3)
for y in range(1927, 2026):
    assert abs(year("Mkt", y) - mkt[y]["Mkt-RF"] - mkt[y]["RF"]) < 0.15, y
print(f"annual returns: {n} industry, size and growth years match, worst gap {worst:.3f} points; market 1927-2025 matches")

assert len({len(v) for v in S.values()} | {len(D["fed"]), len(D["oil"]), len(D["rec"]), len(D["cpi"]) - 1, D["n"]}) == 1
assert not any(v is not None and v <= -9900 for s in S.values() for v in s), "missing-value code leaked in"
assert S["i:Softw"][0] is None and S["RMW"][0] is None
btc = {}
for p in json.load(open(os.path.join(cache, "btc.json")))["values"]:
    btc[time.strftime("%Y%m", time.gmtime(p["x"]))] = p["y"]
i = lambda y, m: (y - 1926) * 12 + m - 7
p = 1
for x in S["BTC"][i(2020, 1):i(2021, 1)]:
    p *= 1 + x / 1e4
assert abs(p - btc["202012"] / btc["201912"]) < 0.01 and S["BTC"][i(2010, 1)] is None
eth, m2, gdp = (b.fred(open(os.path.join(cache, f), "rb").read()) for f in ("CBETHUSD.csv", "M2SL.csv", "GDP.csv"))
p = 1
for x in S["ETH"][i(2020, 1):i(2021, 1)]:
    p *= 1 + x / 1e4
assert abs(p - eth[202012] / eth[201912]) < 0.01
assert abs(D["liq"][i(2021, 2)] - 100 * (m2[202102] / m2[202002] - gdp[202101] / gdp[202001])) < 0.01
print("crypto returns and excess liquidity match the raw prices")
j = D["fedJoin"]
assert (D["fed"][j - 1], D["fed"][j]) == (1.5, 0.8), D["fed"][j - 1:j + 1]
assert D["tfp"][0][0] == "1947:Q2"
q = {r[0]: r[1] for r in D["tfp"]}
bls = dict(map(tuple, D["bls"]))
f = sum(q[f"{y}:Q{k}"] for y in range(1990, 2000) for k in range(1, 5)) / 4
print(f"missing values, lengths and rate join OK; 1990s raw TFP gain {f:.1f}% (SF Fed, Q4 to Q4) vs {(bls[1999] / bls[1989] - 1) * 100:.1f}% (BLS, yearly averages)")
f = sum(q[f"{y}:Q{k}"] for y in range(2020, 2026) for k in range(1, 5)) / 4
print(f"2020-25 raw TFP gain {f:.1f}% (SF Fed) vs {(bls[2025] / bls[2019] - 1) * 100:.1f}% (BLS)")

# Capital cycle: peaks and GDP shares again, straight from the downloaded files.
def quarterly(name):
    rows = [l.strip().split(",") for l in open(os.path.join(cache, name + ".csv"))][1:]
    return {(int(d[:4]), (int(d[5:7]) + 2) // 3): float(v) for d, v in rows if v not in ("", ".")}


def stock_peak(key, start, first, last):
    level, best = 1, (0, None)
    for m in range(i(*start), i(*last) + 1):
        level *= 1 + S[key][m] / 1e4
        if m >= i(*first):
            best = max(best, (level, m))
    return 1926 + (best[1] + 6) // 12, (best[1] + 6) % 12 + 1


output = quarterly("GDP")
for name, key, f, ind, start, a, z, want, stock in (
        ("dot-com", "info", "A679RC1Q027SBEA", "Softw", (1995, 1), 1997, 2002, (2000, 4), (2000, 3)),
        ("housing", "homes", "PRFI", "Cnstr", (2003, 1), 2003, 2007, (2005, 4), (2006, 1)),
        ("shale", "drill", "E318RC1Q027SBEA", "Oil", (2009, 3), 2009, 2015, (2014, 4), (2014, 6)),
        ("AI", "info", "A679RC1Q027SBEA", "Chips", (2022, 10), 2023, 2026, (2026, 3), (2026, 9))):
    share = {k: 100 * v / output[k] for k, v in quarterly(f).items()}
    top = max((k for k in share if a <= k[0] <= z), key=share.get)
    peak = stock_peak("i:" + ind, start, (max(a, start[0] + 1), 1), min((z, 12), (2026, 10)))
    assert top == want and peak == stock, (name, top, peak)
    assert all(abs(D["inv"][key][i(y, q * 3)] - v) < 0.001 for (y, q), v in share.items() if (y, q * 3) <= (2026, 9))
    print(f"{name}: investment peaked at {share[top]:.2f}% of GDP in Q{top[1]} {top[0]}; stocks peaked {peak[1]}/{peak[0]}")

if len(sys.argv) > 2:
    # Big tech: the yearly totals companies report themselves must equal four of our quarters.
    A = json.loads(open(os.path.join(b.ROOT, "data", "ai.js")).read().split("window.AI=")[1].rstrip(";\n"))["big"]
    ppe, n = "PaymentsToAcquirePropertyPlantAndEquipment", 0
    firms = {"Microsoft": [f"789019-{ppe}"], "Alphabet": [f"1288776-{ppe}", f"1652044-{ppe}"], "Meta": [f"1326801-{ppe}"],
             "Amazon": ["1018724-PaymentsToAcquireProductiveAssets"], "Oracle": [f"1341439-{ppe}"]}
    for firm, files in firms.items():
        years = {}
        for f in files:
            for r in sorted(json.load(open(os.path.join(sys.argv[2], f + ".json")))["units"]["USD"], key=lambda r: r["filed"]):
                if r["form"].startswith("10-K") and 350 < (time.mktime(time.strptime(r["end"], "%Y-%m-%d")) - time.mktime(time.strptime(r["start"], "%Y-%m-%d"))) / 86400 < 380:
                    years[r["end"]] = r["val"] / 1e9
        for end, v in years.items():
            y, m = int(end[:4]), int(end[5:7]) + (firm == "Oracle")
            mine = A["firms"][firm].get(f"{y}-{m:02d}")
            if mine is not None and not (firm == "Amazon" and y < 2017):
                n += 1
                assert abs(mine - v) < 0.02 * v, (firm, end, mine, v)
    last = max(A["capex"])
    g = [output[k] for k in sorted(output) if k <= (int(last[:4]), int(last[5:]) // 3)][-4:]
    assert all(abs(sum(d[k] for d in A["firms"].values()) - t) < 0.05 for k, t in A["capex"].items())
    print(f"big tech: {n} company fiscal years match; {last}: ${A['capex'][last]:.0f}bn, {400 * A['capex'][last] / sum(g):.2f}% of GDP, {100 * A['capex'][last] / A['cash'][last]:.0f}% of operating cash")
