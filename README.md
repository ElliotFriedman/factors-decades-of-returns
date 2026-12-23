# A century of factors

One-page site on US factor returns, bubbles, decades, productivity, oil shocks and crypto, against the Fed's rate. Open `index.html` in a browser; no server is needed.

- `python3 scripts/build_data.py --cache /tmp/factors-raw` downloads the sources and rewrites `data/data.js`. Use a new folder to get fresh data.
- `python3 scripts/build_ai.py /tmp/factors-ai` rewrites `data/ai.js` (chip profits, big tech capital spending and cash flow, chip sales, the SOX index and CAPE). It needs `pip install xlrd`.
- `python3 scripts/build_reflex.py /tmp/factors-reflex` rewrites `data/reflex.js` (operating profit and investment gains at four AI investors, and cloud order backlogs). Lab valuations and deals are typed by hand in `reflex.js`, each with its source.
- `python3 scripts/build_forward.py 2026-12-22 /tmp/factors-forward` rewrites `data/forward.js` (the Fed rate path implied by futures closing prices on that date).
- `python3 scripts/check.py /tmp/factors-raw /tmp/factors-ai` checks the returns against the annual tables the sources publish, and recomputes the investment peaks and big tech spending a second way.
- `content.js` holds the text, bubble dates and event list; `app.js` the calculations and charts.

After a data update, reread the text in `content.js` and `index.html`: some sentences describe the state of things in December 2026.
