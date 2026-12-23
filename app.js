{
const D = window.DATA, S = D.series, N = D.n, $ = id => document.getElementById(id);
const st = {mode:'level', win:60, hide:new Set(['BTCX']), kind:'', bub:null, aiLong:true, real:false, tfp:2, sort:2020};
const ix = (y, m) => (y - 1926) * 12 + m - 7;                       // month index; 0 = July 1926
const ym = i => [1926 + Math.floor((i + 6) / 12), ((i + 6) % 12 + 12) % 12];
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const lab = i => `${MON[ym(i)[1]]} ${ym(i)[0]}`;
const pct = (x, d = 0) => x == null || !isFinite(x) ? '–' : (x < 0 && +(x * 100).toFixed(d) !== 0 ? '−' : '') + Math.abs(x * 100).toFixed(d) + '%';
const sgn = (x, d = 0) => x == null ? '–' : (x > 0 ? '+' : '') + pct(x, d);
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const yrs = m => { const y = m / 12; return y < 10 ? y.toFixed(1) : String(Math.round(y)); };
const el = (tag, a = {}, ...kids) => { const n = document.createElement(tag); for (const k in a) k === 'style' || k.includes('-') || k === 'class' || k === 'colspan' ? n.setAttribute(k, a[k]) : n[k] = a[k]; n.append(...kids.filter(k => k != null)); return n; };

// ---------- return math ----------
const infl = i => D.cpi[i + 1] / D.cpi[i];
S.BTCX = S.BTC.map((v, i) => v == null ? null : v - S.RF[i]);
const spread = new Set([...FACTORS, CRYPTO].map(f => f.k)), shown = () => BUBBLES.filter(b => !st.kind || b.kind === st.kind || b.kind === 'both'), pb = (k, y) => D.pb[k][y].toFixed(1), kindTag = b => el('span', {className:'tag ' + b.kind, textContent:b.kind === 'both' ? 'Price and earnings' : b.kind === 'price' ? 'Price bubble' : 'Earnings bubble'});
// monthly growth multiple, or null; long-only series can be deflated
const growth = (k, real = st.real) => S[k].map((v, i) => v == null ? null : (1 + v / 1e4) / (real && !spread.has(k) ? infl(i) : 1));
const ind = (k) => k in S ? k : 'i:' + k;
const average = ks => { const g = ks.map(k => growth(ind(k))); return g[0].map((_, i) => { const v = g.map(s => s[i]).filter(x => x != null); return v.length ? d3.mean(v) : null; }); };
const annual = (g, a, b) => { let p = 1; for (let i = a; i < b; i++) { if (g[i] == null) return null; p *= g[i]; } return p ** (12 / (b - a)) - 1; };
const rolling = (g, w) => { const out = Array(N).fill(null); let s = 0, miss = w; for (let i = 0; i < N; i++) { miss = g[i] == null ? w : miss - 1; s += g[i] == null ? 0 : Math.log(g[i]); if (i >= w && g[i - w] != null) s -= Math.log(g[i - w]); if (miss <= 0) out[i] = Math.exp(s * 12 / w) - 1; } return out; };
const index = (g, a, b) => { const o = Array(N).fill(null); let p = 100; if (a > 0) o[a - 1] = 100; for (let i = a; i <= b; i++) o[i] = p *= g[i] ?? 1; return o; };
const stats = g => { const a = g.findIndex(x => x != null), v = g.slice(a); let p = 1, hi = 1, dd = 0, under = 0, longest = 0, run = 0; for (const x of v) { p *= x; if (p >= hi) { hi = p; run = 0; } else run++; longest = Math.max(longest, run); dd = Math.min(dd, p / hi - 1); } return {a, cagr:annual(g, a, N), mean:(d3.mean(v) - 1) * 12, vol:d3.deviation(v) * Math.sqrt(12), dd, longest, open:run === longest && run > 0}; };
const fed = D.fed.map(x => x / 100);
const market = () => growth('Mkt');
// Trailing chip profit by month: a quarter's total holds until the next one is in.
const monthly = (src, hold) => { let last = null; return d3.range(N).map(i => { const [y, m] = ym(i), v = src[`${y}-${String(m + 1).padStart(2, '0')}`] ?? null; if (v != null) last = v; return hold ? last : v; }); };
const chipProfit = monthly(window.AI.profit, true), profit10 = monthly(window.AI.profit10, true), chipSales = monthly(window.AI.sales), sox = monthly(window.AI.sox), cape = monthly(window.AI.cape);
const chipFact = () => { const b = BUBBLES.find(q => q.id === 'ai'), a = ix(...b.s) - 1, p = index(growth('i:Chips'), a + 1, N - 1)[N - 1] / 100, e = chipProfit[N - 1] / chipProfit[a] / (st.real ? D.cpi[N] / D.cpi[a + 1] : 1); return `From September 2022 to October 2026 chip stocks rose to ${p.toFixed(1)} times their starting value, while yearly operating profit at 13 big chipmakers rose to ${e.toFixed(1)} times, from $${Math.round(chipProfit[a])} billion to $${Math.round(chipProfit[N - 1])} billion${st.real ? ' before inflation' : ''}.`; };
// ---------- capital cycle ----------
const INV = {info:['Tech investment', 'US investment in computers, software and network gear'], drill:['Drilling', 'US investment in drilling and mining exploration'], homes:['Homebuilding', 'US investment in homebuilding and home improvement']};
const qn = i => { const [y, m] = ym(i); return y * 4 + Math.floor(m / 3); }, ql = i => `Q${qn(i) % 4 + 1} ${Math.floor(qn(i) / 4)}`, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const chip = (k, y, m) => D.chips[k][ix(y, m) - ix(...D.chips.from.split('-').map(Number))], BIG = window.AI.big, BQ = Object.keys(BIG.capex), gdp4 = k => { const g = Object.keys(D.gdpq), i = g.indexOf(k); return d3.mean(g.slice(i - 3, i + 1), q => D.gdpq[q]); };
const fitTag = b => el('span', {className:`tag fit ${b.cap.fit}`, textContent:`${b.cap.fit[0].toUpperCase() + b.cap.fit.slice(1)} capital cycle fit${b.open ? ', unfinished' : ''}`});
// Where investment peaked and what followed. Each month carries its quarter's figure.
function cycle(b, r = bubble(b)) {
  const v = D.inv[b.cap.inv]; if (!v) return null;
  let p = ix(...b.cap.w[0]); for (let i = p; i <= ix(...b.cap.w[1]); i++) if (v[i] > v[p]) p = i;
  let low = p; if (b.cap.lo) for (let i = p; i <= ix(...b.cap.lo); i++) if (v[i] < v[low]) low = i;
  return {v, p, low, gap:qn(p) - qn(r.P)};
}
function cycleFacts(b, r) {
  const z = cycle(b, r), share = v => pct(v / 100, v < 2 ? 2 : 1), n = z && Math.abs(z.gap), w0 = (a, z) => D.homeStarts.slice(ix(a, 1), ix(z, 1)), hi = d3.max(w0(2003, 2008)), lo = d3.min(w0(2008, 2012)), lo0 = D.homeStarts.indexOf(lo, ix(2008, 1)), back = D.homeStarts.findIndex((v, i) => i > lo0 && v >= 1500), last = BQ.at(-1);
  return {...(z && {from:share(z.v[r.s]), peak:share(z.v[z.p]), pq:ql(z.p), low:share(z.v[z.low]), lq:ql(z.low), now:share(z.v[N - 1]), nq:ql(ix(...Object.keys(D.gdpq).at(-1).split('-').map(Number))), when:z.gap ? `${NUM[n] || n} quarter${n > 1 ? 's' : ''} ${z.gap > 0 ? 'after' : 'before'} the stock peak` : 'the same quarter as the stock peak'}),
    at:(k, y, m) => share(D.inv[k][ix(y, m)]), dot:share(d3.max(D.inv.info.slice(ix(1997, 1), ix(2003, 1)))), use:(y, m) => pct(chip('use', y, m) / 100), grew:pct(chip('cap', 2024, 9) / chip('cap', 2021, 7) - 1), starts:[(hi / 1000).toFixed(1), (lo / 1000).toFixed(1), lab(back)],
    big:`Microsoft, Alphabet, Amazon, Meta and Oracle spent $${Math.round(BIG.capex[last])} billion in the year to ${lab(ix(...last.split('-').map(Number)))}, against $${Math.round(BIG.capex['2022-09'])} billion in the year to Sep 2022, when this run began.`};
}
function drawInvest(host, b, r, x0, x1) {
  const z = cycle(b, r), [n, title] = INV[b.cap.inv]; host.children[0].textContent = title + ', share of GDP';
  lineChart(host.children[1], {label:title + ' as a share of GDP, with the stock peak marked', x0, x1, h:170, ends:true, series:[{n, c:'var(--s3)', w:2.6, v:z.v.map(v => v == null ? null : v / 100)}], fmt:v => pct(v, 2), yf:v => pct(v, z.v[z.p] < 2 ? 1 : 0),
    marks:[{i:r.P, line:'Stock peak'}, {i:z.p, v:z.v[z.p] / 100, t:b.open ? `Latest, ${ql(z.p)}` : `Investment peak, ${ql(z.p)}`, dy:-8, past:r.P, c:'var(--s3)'}], top:24});
}
// Big tech spending for the AI chapter. Quarterly points; every figure is a total for the year to that quarter.
function drawCapex(box) {
  const T = BIG.capex, C = BIG.cash, last = BQ.at(-1), at = k => { const [y, m] = k.split('-').map(Number); return ix(y, m); }, n = BQ.length - 1, bn = v => v >= 1000 ? `$${(v / 1000).toFixed(1)}T` : `$${Math.round(v)}B`, share = BQ.map(k => T[k] / gdp4(k)), peak = (k, a, z) => d3.max(D.inv[k].slice(ix(a, 1), ix(z, 1))) / 100, dot = peak('info', 1997, 2003), oil = peak('drill', 2009, 2016);
  const c0 = ix(1995, 1), off = ix(1990, 1), long = k => [...Array(off).fill(null), ...D.chips[k]], cap = long('cap'), use = long('use').map(v => v == null ? null : v / 100), e = cap.length - 1, prior = BQ.at(-9);
  if (!box.children.length) box.append(el('h3', {textContent:'AI capital spending: where are we now?'}), el('dl'), el('p', {class:'txt'}), el('div', {class:'quad'}, ...['Yearly capital spending by five AI builders', 'The same spending as a share of US GDP', 'Spending against the cash these companies earn', 'US chip capacity, and how much is in use'].map(t => el('div', {}, el('h4', {textContent:t}), el('div')))));
  const [, dl, p, grid] = box.children, host = i => grid.children[i].lastChild, X = {x0:0, x1:n, h:270, every:4, ends:true, xname:'Year to', xl:i => lab(at(BQ[i])), xt:small => BQ.map((k, i) => [i, k.slice(0, 4), k]).filter(q => q[2].endsWith('-12') && (+q[1]) % (small ? 4 : 2) === 0).map(q => [q[0], q[1]])};
  dl.replaceChildren(...[[bn(T[last]), `spent in the year to ${lab(at(last))}`], [pct(share[n], 1), 'as a share of US GDP'], [pct(T[last] / C[last]), 'of their operating cash flow'], [pct(use[e]), `of US chip capacity in use, ${lab(e)}`]].map(([v, t]) => el('div', {}, el('dt', {textContent:t}), el('dd', {textContent:v}))));
  p.textContent = `In capital cycle terms this is the first step, money rushing in, with the second step, capacity arriving, under way. Two years earlier the five companies spent ${bn(T[prior])}, or ${pct(T[prior] / C[prior])} of their operating cash flow. US chip capacity grew ${pct(cap[e] / cap[e - 12] - 1)} in the past year, and ${pct(use[e])} of it is in use, against ${pct(d3.max(use.slice(ix(1999, 1), ix(2001, 1))))} at the 2000 high.`;
  lineChart(host(0), {...X, label:'Yearly capital spending by Microsoft, Alphabet, Amazon, Meta and Oracle', series:[...Object.entries(BIG.firms).map(([f, d], j) => ({n:f, c:`var(--s${j + 1})`, v:BQ.map(k => d[k]), w:2})), {n:'All five', c:'var(--ink)', v:BQ.map(k => T[k]), w:3}], fmt:bn, note:'Dollars of the day. Each point adds up the latest four quarters.'});
  lineChart(host(1), {...X, label:'Five-company capital spending as a share of US GDP, with the dot-com and shale investment peaks', series:[{n:'Dot-com peak', c:'var(--s2)', v:BQ.map(() => dot), dash:'7 4'}, {n:'Shale peak', c:'var(--s4)', v:BQ.map(() => oil), dash:'2 4', w:2.4}, {n:'Five AI builders', c:'var(--ink)', v:share, w:3}], fmt:v => pct(v, 2), yf:v => pct(v), note:'Not the same measure. The solid line is worldwide spending reported by five companies. The dashed peaks are all US investment in technology (dot-com) and in drilling (shale), from the national accounts. Compare the scale, not the exact gap.'});
  lineChart(host(2), {...X, label:'Five-company capital spending against operating cash flow', series:[{n:'Operating cash', c:'var(--s1)', v:BQ.map(k => C[k]), w:2.6}, {n:'Capital spending', c:'var(--ink)', v:BQ.map(k => T[k]), w:3}], fmt:bn, note:'When the lines meet, spending uses all the cash the businesses bring in, before dividends, buybacks and debt.'});
  lineChart(host(3), {label:'US chip capacity and the share of it in use since 1995', x0:c0, x1:e, h:150, sh:90, ends:true, series:[{n:'Capacity', c:'var(--s3)', v:cap, w:2.6}], fmt:v => v.toFixed(0), strip:{title:'Share of capacity in use', n:'In use', v:use, c:'var(--ink)', fmt:v => pct(v, 1)}, note:`Federal Reserve estimates to ${lab(e)}; 100 is the level of output in 2017. They cover chips and other electronic parts made in the US, not chips made abroad.`});
}
// Schematic for the explainer: returns lead, capacity follows a little over a quarter-cycle later.
function drawCycle() {
  const X = d3.range(0, 1001, 10), W = lag => d3.line().x(x => x).y(x => 46 - 32 * Math.cos((x - lag) / 1000 * 2 * Math.PI)).curve(d3.curveBasis)(X);
  document.querySelectorAll('.cycle li').forEach((li, i) => { const s = d3.select(li).insert('svg', ':first-child').attr('viewBox', `${i * 250} 0 250 92`).attr('preserveAspectRatio', 'none').attr('aria-hidden', 'true'); for (const [lag, c, d] of [[90, 'var(--s1)', null], [430, 'var(--s2)', '7 4']]) s.append('path').attr('d', W(lag)).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 3).attr('stroke-dasharray', d).attr('vector-effect', 'non-scaling-stroke'); });
  const g = growth('CMA'), m = q => pct(d3.mean(q.filter(x => x != null), x => x - 1) * 12, 1), at = ix(2009, 1);
  $('cma').textContent = `From July ${ym(g.findIndex(x => x != null))[0]} to 2008, when the pattern was published, slow growers beat fast growers by ${m(g.slice(0, at))} a year. Since then the gap has been ${m(g.slice(at))}.`;
}
function bubble(b, k = b.lead) {
  const g = growth(ind(k)), s = ix(...b.s), x = index(g, s, N - 1);
  let P = ix(...b.p[0]); for (let i = P; i <= ix(...b.p[1]); i++) if (x[i] > x[P]) P = i;
  let rec = null; for (let i = P + 1; i < N; i++) if (x[i] >= x[P]) { rec = i; break; }
  let T = P; for (let i = P; i < (rec ?? N); i++) if (x[i] < x[T]) T = i;
  return {s, P, T, rec, run:x[P] / 100 - 1, dd:x[T] / x[P] - 1, wait:rec == null ? null : rec - P, mkt:index(market(), s, N - 1)[P] / 100 - 1};
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(title, rows, x, y) {
  tip.replaceChildren(el('strong', {textContent:title}), ...rows.map(r => el('div', {}, r.c ? el('i', {style:`background:${r.c}`}) : null, el('b', {textContent:r.v}), el('span', {textContent:r.n}))));
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.transform = `translate(${Math.max(6, x + 16 + w > innerWidth ? x - w - 16 : x + 16)}px,${Math.max(6, Math.min(y - 20, innerHeight - h - 6))}px)`;
}
const hideTip = () => tip.hidden = true;

// ---------- line chart: one y scale; an optional strip below has its own panel ----------
const observer = new ResizeObserver(es => es.forEach(e => { const c = e.target._chart; if (c && Math.abs(c.w - e.contentRect.width) > 1) c.draw(); }));
function lineChart(host, o) {
  let old = host._chart;
  if (!old) {
    host.append(host._svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    host._det = el('details', {}, el('summary', {textContent:'View as table'}), el('div', {class:'tv scroll', tabIndex:0}));
    host._det.ontoggle = () => host._det.open && host._chart.table();
    host.append(host._note = el('p', {class:'sub'}), host._det); observer.observe(host);
  }
  host._note.textContent = o.note || ''; host._note.hidden = !o.note;
  const c = host._chart = {w:0, draw, table}, svg = d3.select(host._svg);
  const xl = o.xl || lab, all = [...o.series, ...(o.strip ? [o.strip, ...(o.strip.also || [])] : [])];
  function table() {
    const rows = [];
    for (let i = o.x0; i <= o.x1; i++) if (o.every ? (i - o.x0) % o.every === 0 || i === o.x1 : ym(i)[1] === 11 || i === o.x1) rows.push(el('tr', {}, el('td', {textContent:xl(i)}), ...all.map(s => el('td', {textContent:s.v[i] == null ? '–' : s.fmtAt ? s.fmtAt(i) : (s.fmt || o.fmt)(s.v[i])}))));
    host._det.lastChild.replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, el('th', {textContent:o.xname || 'Date'}), ...all.map(s => el('th', {textContent:s.n})))), el('tbody', {}, ...rows)));
  }
  function draw() {
    const w = c.w = host.clientWidth; if (!w) return;
    const small = w < 560, m = {t:o.top ?? 14, r:o.ends ? (small ? 86 : 132) : 10, b:26, l:46}, h = small ? Math.min(o.h, 330) : o.h, sh = o.strip ? (o.sh || 62) : 0, gap = o.strip ? 30 : 0, H = m.t + h + gap + sh + m.b;
    svg.attr('height', H).attr('viewBox', `0 0 ${w} ${H}`).attr('role', 'img').attr('tabindex', 0).attr('aria-label', o.label + '. Use the arrow keys to read values, or open the table below.').selectAll('*').remove();
    const x = d3.scaleLinear([o.x0, o.x1], [m.l, w - m.r]);
    const vals = o.series.flatMap(s => s.v.slice(o.x0, o.x1 + 1)).filter(v => v != null);
    let [lo, hi] = o.dom || d3.extent(vals); if (!o.log && o.zero !== false) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    const y = (o.log ? d3.scaleLog() : d3.scaleLinear()).domain([lo, hi]).range([m.t + h, m.t]); if (!o.dom) o.log ? y.domain([lo * .93, hi * 1.07]) : y.nice(6);
    const line = (Y, v) => d3.line().defined(i => v[i] != null).x(i => x(i)).y(i => Y(v[i])).curve(o.step ? d3.curveStepAfter : d3.curveLinear)(d3.range(o.x0, o.x1 + 1));
    const g = svg.append('g');
    for (const b of o.bands || []) { const a = Math.max(b.a, o.x0), z = Math.min(b.b, o.x1); if (z > a) g.append('rect').attr('x', x(a)).attr('y', m.t).attr('width', x(z) - x(a)).attr('height', h + gap + sh).attr('fill', b.hot ? 'var(--hot)' : 'var(--sky)').attr('opacity', b.hot ? .2 : .14); }
    const yt = o.log ? (() => { const [a, b] = y.domain(), out = []; for (let e = -1; e < 10; e++) for (const k of b / a > 60 ? [1] : b / a > 8 ? [1, 2, 5] : [1, 1.5, 2, 3, 4, 5, 7]) { const v = k * 10 ** e; if (v >= a && v <= b) out.push(v); } return out; })() : y.ticks(small ? 5 : 6);
    for (const v of yt) { g.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', v === 0 ? 'var(--mute)' : 'var(--grid)'); g.append('text').attr('x', m.l - 7).attr('y', y(v) + 4).attr('text-anchor', 'end').text((o.yf || o.fmt)(v)); }
    const xt = o.xt ? o.xt(small) : (() => { const [a] = ym(o.x0), [b] = ym(o.x1), n = (w - m.l - m.r) / 62, st = [1, 2, 5, 10, 20, 50].find(s => (b - a) / s <= n) || 50; return d3.range(Math.ceil(a / st) * st, b + 1, st).map(Y => [ix(Y, 1), Y]).filter(t => t[0] >= o.x0 && t[0] <= o.x1); })();
    for (const [i, t] of xt) g.append('text').attr('x', x(i)).attr('y', H - 6).attr('text-anchor', x(i) < m.l + 12 ? 'start' : x(i) > w - 16 ? 'end' : 'middle').text(t);
    if (o.strip) {
      const sv = [o.strip, ...(o.strip.also || [])].flatMap(s => s.v.slice(o.x0, o.x1 + 1)).filter(v => v != null);
      const y2 = d3.scaleLinear([Math.min(0, d3.min(sv) * 1.1), d3.max(sv) * 1.1], [H - m.b, H - m.b - sh]);
      g.append('text').attr('x', m.l).attr('y', H - m.b - sh - 9).attr('class', 'em').text(o.strip.title || o.strip.n);
      for (const v of y2.ticks(2)) { g.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y2(v)).attr('y2', y2(v)).attr('stroke', 'var(--grid)'); g.append('text').attr('x', m.l - 7).attr('y', y2(v) + 4).attr('text-anchor', 'end').text(pct(v)); }
      g.append('path').attr('d', d3.area().x(i => x(i)).y0(y2(0)).y1(i => y2(o.strip.v[i]))(d3.range(o.x0, o.x1 + 1))).attr('fill', 'var(--ink)').attr('opacity', .1);
      g.append('path').attr('d', line(y2, o.strip.v)).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 2);
      for (const s of o.strip.also || []) g.append('path').attr('d', line(y2, s.v)).attr('fill', 'none').attr('stroke', s.c).attr('stroke-width', 2.5);
    }
    if (o.join && D.fedJoin > o.x0 && D.fedJoin < o.x1) { const j = x(D.fedJoin), Y = o.strip ? H - m.b - sh : m.t; g.append('line').attr('x1', j).attr('x2', j).attr('y1', Y).attr('y2', H - m.b).attr('stroke', 'var(--mute)').attr('stroke-dasharray', '2 3'); if (!small && o.joinText) g.append('text').attr('x', j + 5).attr('y', H - m.b - 7).text('Fed funds rate from here'); }
    const ends = [];
    for (const s of o.series) {
      g.append('path').attr('class', 'ln').attr('data-n', s.n).attr('d', line(y, s.v)).attr('fill', 'none').attr('stroke', s.c).attr('stroke-width', s.w || 2).attr('stroke-dasharray', s.dash || null).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('opacity', s.o ?? 1);
      let e = o.x1; while (e > o.x0 && s.v[e] == null) e--; if (s.v[e] != null) { ends.push({n:s.n, y:y(s.v[e]), x:x(e), c:s.c}); if (o.ends) g.append('circle').attr('cx', x(e)).attr('cy', y(s.v[e])).attr('r', 4).attr('fill', s.c).attr('stroke', 'var(--card)').attr('stroke-width', 2); }
    }
    if (o.ends) {
      ends.sort((a, b) => a.y - b.y); ends.forEach((e, i) => e.t = i ? Math.max(e.y, ends[i - 1].t + 16) : e.y);
      const over = ends.length ? ends.at(-1).t - (m.t + h) : 0; if (over > 0) for (let i = ends.length - 1, lim = m.t + h; i >= 0; i--) { ends[i].t = Math.min(ends[i].t, lim); lim = ends[i].t - 16; }
      for (const e of ends) { const X = w - m.r; g.append('path').attr('d', `M${e.x + 6},${e.y}L${X + 14},${e.t}`).attr('stroke', e.c).attr('fill', 'none'); g.append('text').attr('x', X + 18).attr('y', e.t + 4).text(small ? {Semiconductors:'Chips', 'Chip profits':'Profits', 'Chip sales':'Sales', 'Shiller CAPE':'CAPE', 'All five':'All five', 'Operating cash':'Cash', 'Capital spending':'Spending', 'Five AI builders':'AI five', Homebuilding:'Homes'}[e.n] || e.n.split(/[ ,]/)[0] : e.n); }
    }
    for (const k of o.marks || []) if (k.i >= o.x0 && k.i <= o.x1) {
      const X = x(k.i), v = k.v == null ? null : y(k.v);
      if (k.line) { g.append('line').attr('x1', X).attr('x2', X).attr('y1', m.t - 6).attr('y2', m.t + h).attr('stroke', 'var(--hot)').attr('stroke-width', 2).attr('stroke-dasharray', '3 3'); g.append('text').attr('x', X).attr('y', m.t - 11).attr('text-anchor', X > w - 60 ? 'end' : 'middle').text(k.line); }
      else if (k.num) { g.append('circle').attr('cx', X).attr('cy', k.row * 21 + 11).attr('r', 10).attr('fill', 'var(--ink)'); g.append('text').attr('x', X).attr('y', k.row * 21 + 15).attr('text-anchor', 'middle').style('fill', 'var(--bg)').style('font-weight', 600).text(k.num); g.append('line').attr('x1', X).attr('x2', X).attr('y1', k.row * 21 + 21).attr('y2', H - m.b).attr('stroke', 'var(--axis)'); }
      else if (k.pub) { const Y = 14 + k.row * 17; g.append('line').attr('x1', X).attr('x2', X).attr('y1', Y - 4).attr('y2', m.t + h).attr('stroke', k.c).attr('stroke-dasharray', '1 4'); g.append('circle').attr('cx', X).attr('cy', Y - 4).attr('r', 4).attr('fill', k.c); if (!small) g.append('text').attr('x', X > w - 130 ? X - 8 : X + 8).attr('text-anchor', X > w - 130 ? 'end' : 'start').attr('y', Y).text(k.pub); }
      else { g.append('circle').attr('cx', X).attr('cy', v).attr('r', 5).attr('fill', k.c || 'var(--hot)').attr('stroke', 'var(--card)').attr('stroke-width', 2); const right = X > w - m.r - 90; g.append('text').attr('class', 'em').attr('x', right ? X - 9 : 9 + (k.past > k.i && x(k.past) - X < 160 ? x(k.past) : X)).attr('y', v + (k.dy || 0)).attr('text-anchor', right ? 'end' : 'start').text(k.t); }
    }
    const cross = g.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--ink)').attr('opacity', 0);
    let cur = o.x1;
    const point = (i, px, py) => { cur = Math.max(o.x0, Math.min(o.x1, i)); cross.attr('x1', x(cur)).attr('x2', x(cur)).attr('opacity', .6); showTip(xl(cur), all.filter(s => s.v[cur] != null).map(s => ({c:s.c || 'var(--ink)', v:s.fmtAt ? s.fmtAt(cur) : (s.fmt || o.fmt)(s.v[cur]), n:s.n})), px, py); };
    const off = () => { cross.attr('opacity', 0); hideTip(); };
    const node = svg.node(), keyed = i => { const r = node.getBoundingClientRect(); point(i, r.left + x(Math.max(o.x0, Math.min(o.x1, i))), r.top + 40); };
    svg.on('pointermove pointerdown', e => point(Math.round(x.invert(d3.pointer(e)[0])), e.clientX, e.clientY)).on('pointerleave blur', off)
      .on('keydown', e => { const d = {ArrowLeft:-1, ArrowRight:1, PageUp:-12, PageDown:12}[e.key]; if (d) { e.preventDefault(); keyed(cur + d * (e.shiftKey ? 12 : 1)); } if (e.key === 'Escape') off(); });
    if (host._det.open) table();
  }
  draw();
}

// ---------- header ----------
function drawBubs() {
  $('bubs').replaceChildren(...shown().map(b => { const r = bubble(b);
    const btn = el('button', {}, el('b', {textContent:b.n}), kindTag(b), fitTag(b), el('small', {textContent:`${NAMES[b.lead] || 'Large growth stocks'}, up ${pct(r.run)} by ${lab(r.P)}`}), el('strong', {textContent:b.open ? 'Not settled' : pct(r.dd)}), el('small', {textContent:b.open ? `${pct(r.dd)} from the peak when data end` : r.wait == null ? 'Peak not regained' : `${yrs(r.wait)} years to get even`}));
    btn.setAttribute('aria-pressed', st.bub === b.id);
    btn.onclick = () => { st.bub = st.bub === b.id ? null : b.id; drawBubs(); drawMain(); };
    return btn; }));
  const done = BUBBLES.filter(b => !b.open).map(b => bubble(b).wait), ok = done.filter(x => x != null);
  $('headline').textContent = `${NUM[done.length][0].toUpperCase() + NUM[done.length].slice(1)} bubbles burst. Buyers at the top waited ${Math.round(d3.min(ok) / 12)} to ${ok.length < done.length ? 'more than ' : ''}${Math.round(d3.max(ok) / 12)} years to get even${st.real ? ' after inflation' : ''}.`;
}
function drawMain() {
  const w = st.win, b = BUBBLES.find(q => q.id === st.bub), r = b && bubble(b), gap = st.mode === 'gap', wn = w / 12 === 1 ? 'one' : {3:'three', 5:'five', 10:'ten'}[w / 12];
  const x0 = b ? Math.max(0, r.s - 36) : 0, x1 = b ? Math.min(N - 1, Math.max(r.T + 60, r.s + 120)) : N - 1;
  const series = [...FACTORS, CRYPTO].map(f => { const g = growth(f.k); let v = rolling(g, w); if (gap) { const m = stats(g).cagr; v = v.map(q => q == null ? null : q - m); } return {n:f.n, k:f.k, c:`var(--s${f.c})`, v, w:1.8}; }).filter(s => !st.hide.has(s.k));
  const avg = d3.mean(fed); if (!st.hide.has('FED')) series.push({n:'Fed rate', c:'var(--ink)', v:gap ? fed.map(q => q - avg) : fed, w:3});
  $('mainTitle').textContent = gap ? 'How far each factor strayed from its own average' : 'What each factor paid, and what the Fed charged';
  $('mainSub').textContent = (gap ? `Yearly return over the past ${wn} year${w > 12 ? 's' : ''}, minus that factor's average since its data began. Zero is normal; lines keep crossing back.` : `Yearly return over the past ${wn} year${w > 12 ? 's' : ''}, with the Fed's rate on the same percentage scale.`) + ' Dots along the top mark when each factor was published. Shaded spans run from the start of each bubble to its low. Point at a name to single it out, or click to hide it.';
  $('reset').hidden = !b;
  lineChart($('mainChart'), {label:'Rolling factor returns and the Federal Reserve rate', x0, x1, h:400, top:58, series, fmt:v => gap ? sgn(v, 1) : pct(v, 1), yf:v => pct(v), join:true, joinText:true,
    bands:shown().map(q => { const z = bubble(q); return {a:z.s, b:z.T, hot:q.id === st.bub}; }),
    marks:[...FACTORS, CRYPTO].filter(f => !st.hide.has(f.k)).map(f => ({i:ix(f.pub, 7), pub:`${f.n} ${f.pub}`, c:`var(--s${f.c})`, row:{LOWB:1, RMW:1, BTCX:2}[f.k] || 0}))});
}
const focusLine = n => { for (const p of $('mainChart').querySelectorAll('path.ln')) p.style.opacity = !n || p.dataset.n === n || p.dataset.n === 'Fed rate' ? 1 : .12; };
$('leg').append(...[...FACTORS, CRYPTO, {k:'FED', n:'Fed rate'}].map(f => { const q = el('button', {title:f.what || 'New York Fed discount rate, then fed funds'}, el('i', {style:`background:${f.c ? `var(--s${f.c})` : 'var(--ink)'}`}), f.n); q.setAttribute('aria-pressed', !st.hide.has(f.k)); q.onclick = () => { st.hide.has(f.k) ? st.hide.delete(f.k) : st.hide.add(f.k); q.setAttribute('aria-pressed', !st.hide.has(f.k)); drawMain(); }; q.onpointerenter = q.onfocus = () => focusLine(st.hide.has(f.k) ? null : f.n); q.onpointerleave = q.onblur = () => focusLine(); return q; }));
const seg = (id, fn) => $(id).addEventListener('click', e => { const v = e.target.dataset.v; if (v == null) return; for (const q of $(id).children) q.setAttribute('aria-pressed', q === e.target); fn(v); });
for (const box of document.querySelectorAll('.kind')) box.onclick = e => { const v = e.target.dataset.v; if (v == null) return; st.kind = v; for (const q of document.querySelectorAll('.kind button')) q.setAttribute('aria-pressed', q.dataset.v === v); if (!shown().some(b => b.id === st.bub)) st.bub = null; drawBubs(); drawMain(); drawChapters(); };
seg('mode', v => { st.mode = v; drawMain(); }); seg('win', v => { st.win = +v; drawMain(); });
$('reset').onclick = () => { st.bub = null; drawBubs(); drawMain(); };

// ---------- dot rows (used for mean reversion and rate regimes) ----------
function dotRows(host, rows, keys, label) {
  host.replaceChildren();
  host.append(el('div', {class:'leg static'}, ...keys.map(k => el('span', {}, el('i', {style:`background:${k.c};width:10px;height:10px;border-radius:5px`}), k.n))));
  const box = el('div'); host.append(box);
  const c = box._chart = {w:0, draw() {
    const w = c.w = box.clientWidth; if (!w) return; box.replaceChildren();
    const L = w < 560 ? 104 : 160, rh = 34, H = rows.length * rh + 30, svg = d3.select(box).append('svg').attr('height', H).attr('viewBox', `0 0 ${w} ${H}`).attr('role', 'img').attr('aria-label', label);
    const x = d3.scaleLinear(d3.extent([0, ...rows.flatMap(r => r.v)]), [L + 12, w - 14]).nice();
    for (const t of x.ticks(w < 560 ? 4 : 8)) { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', 0).attr('y2', H - 24).attr('stroke', t === 0 ? 'var(--mute)' : 'var(--grid)'); svg.append('text').attr('x', x(t)).attr('y', H - 6).attr('text-anchor', 'middle').text(pct(t)); }
    rows.forEach((r, i) => { const Y = i * rh + 17, g = svg.append('g').attr('tabindex', 0).attr('aria-label', `${r.n}: ` + keys.map((k, j) => `${k.n} ${pct(r.v[j], 1)}`).join(', '));
      g.append('rect').attr('width', w).attr('y', Y - rh / 2).attr('height', rh).attr('fill', 'transparent');
      g.append('text').attr('class', 'em').attr('y', Y + 4).text(r.n);
      g.append('line').attr('x1', x(d3.min(r.v))).attr('x2', x(d3.max(r.v))).attr('y1', Y).attr('y2', Y).attr('stroke', 'var(--axis)').attr('stroke-width', 2);
      r.v.forEach((v, j) => g.append('circle').attr('cx', x(v)).attr('cy', Y).attr('r', 6).attr('fill', keys[j].c).attr('stroke', 'var(--bg)').attr('stroke-width', 2));
      const on = (X, Q) => showTip(r.n, keys.map((k, j) => ({c:k.c, v:pct(r.v[j], 1), n:k.n})), X, Q);
      g.on('pointermove pointerdown', e => on(e.clientX, e.clientY)).on('focus', e => { const q = e.target.getBoundingClientRect(); on(q.left + L, q.top); }).on('pointerleave blur', hideTip); });
  }};
  observer.observe(box); c.draw();
  host.append(el('details', {}, el('summary', {textContent:'View as table'}), el('div', {class:'scroll'}, table(['', ...keys.map(k => k.n)], rows.map(r => [r.n, ...r.v.map(v => pct(v, 1))])))));
}
const table = (head, rows, cls = []) => el('table', {}, el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', {textContent:h, className:cls[i] || ''})))), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((v, i) => el('td', {textContent:v, className:cls[i] || ''}))))));
function drawRevert() {
  const rows = FACTORS.map(f => { const R = rolling(growth(f.k), 60), p = []; for (let i = 0; i + 60 < N; i++) if (R[i] != null) p.push([R[i], R[i + 60]]); p.sort((a, b) => a[0] - b[0]); const n = Math.floor(p.length / 5); return {n:f.n, v:[d3.mean(p.slice(0, n), q => q[1]), d3.mean(p.slice(-n), q => q[1])]}; });
  dotRows($('revertChart'), rows, [{n:'After its worst five-year stretches', c:'var(--s1)'}, {n:'After its best', c:'var(--s2)'}], 'Returns in the five years after the best and worst stretches');
  $('factorTable').replaceChildren(el('div', {class:'scroll'}, table(['Factor', 'What it buys', 'Published', 'Before', 'After', 'Volatility', 'Worst fall', 'Longest wait'],
    FACTORS.map(f => { const g = growth(f.k), z = stats(g), p = ix(f.pub, 12) + 1, m = q => (d3.mean(q.filter(x => x != null)) - 1) * 12; return [f.n, `${f.what}. Data from ${ym(z.a)[0]}`, `${f.pub}, ${f.who}`, pct(m(g.slice(0, p)), 1), pct(m(g.slice(p)), 1), pct(z.vol), pct(z.dd), `${yrs(z.longest)} years${z.open ? ', so far' : ''}`]; }), ['', 'w', 'w'])));
}

// ---------- bubble chapters ----------
function drawChapters() {
  const root = $('chapters');
  if (!root.children.length) root.append(...BUBBLES.map(b => { const c = el('div', {class:'chart'}, el('div'), b.id === 'ai' ? el('div', {class:'fwd'}) : null, b.cap.inv ? el('div', {class:'inv'}, el('h4'), el('div')) : null); return el('article', {class:'chap', id:'c-' + b.id}, el('div', {class:'tx'}), c, b.id === 'ai' ? el('div', {class:'now', id:'capex'}) : null); }));
  for (const b of BUBBLES) {
    const r = bubble(b), art = $('c-' + b.id); art.hidden = !shown().includes(b); if (art.hidden) continue;
    const end = ix(...b.to), col = art.children[1], z = stats(growth(ind(b.lead)).slice(r.s, end + 1));
    const dl = [[pct(r.run), 'run-up'], [pct(r.mkt), 'market, same time'], [pct(r.dd), b.open ? 'since peak' : 'peak to low'], [b.open ? 'Open' : r.wait == null ? 'Not yet' : yrs(r.wait), 'years to recover'], [pct(z.vol), 'volatility']];
    art.firstChild.replaceChildren(el('h3', {textContent:b.n}), el('div', {class:'tags'}, kindTag(b), fitTag(b)),
      el('dl', {}, ...dl.map(([v, t]) => el('div', {}, el('dt', {textContent:t}), el('dd', {textContent:v})))),
      el('p', {}, el('b', {textContent:'Price or earnings? '}), b.why(pb, chipFact), b.id === 'ai' ? el('a', {href:'#reflexivity', textContent:' See how the two feed each other.'}) : ''), el('p', {innerHTML:`<b>Capital cycle.</b> ${b.cap.text(cycleFacts(b, r))}`}), el('p', {}, el('b', {textContent:'What drove it. '}), b.drove), el('p', {}, el('b', {textContent:b.open ? 'What could break it. ' : 'What broke it. '}), b.broke), el('p', {}, el('b', {textContent:'What to know. '}), b.left),
      el('p', {}, el('b', {textContent:'The Fed. '}), `Its rate was ${pct(fed[r.s], 1)} when the run began, ${pct(fed[r.P], 1)} at the peak and ${pct(fed[r.T], 1)} at ${b.open ? 'the end of the data' : 'the low'}.`),
      el('p', {class:'src'}, 'Sources: ', ...b.src.flatMap(([t, u], i) => [i ? ', ' : '', el('a', {href:u, textContent:t})])));
    if (b.cap.inv) drawInvest(col.lastChild, b, r, b.id === 'ai' && st.aiLong ? ix(1989, 12) : r.s - 1, end);
    if (b.id === 'ai') { window.drawForward?.(col.querySelector('.fwd')); drawCapex($('capex')); drawChips(col.firstChild, r); if (st.aiLong) continue; }
    const host = b.id === 'ai' ? col.firstChild.lastChild : col.firstChild;
    const name = k => k === 'Chips' ? chipName(b.s[0]) : NAMES[k] || 'Large growth', ks = [b.lead, ...b.also], x0 = Math.max(r.s - 1, 0);
    const series = [{n:'Market', c:'var(--mute)', v:index(market(), r.s, end)}, ...ks.map((k, j) => ({n:name(k), c:`var(--s${j + 1})`, v:index(growth(ind(k)), r.s, end), w:j ? 1.8 : 3}))].reverse();
    if (b.id === 'ai') {
      const a = r.s - 1, rel = (src, i, real) => src[i] == null || i < a || i > end ? null : src[i] / src[a] * 100 / (real ? D.cpi[i + 1] / D.cpi[a + 1] : 1);
      series.push({n:'Chip profits', c:'var(--s4)', w:3, v:d3.range(N).map(i => rel(chipProfit, i, st.real)), dash:'7 4', fmtAt:i => `$${Math.round(chipProfit[i])}B a year`}, {n:'Shiller CAPE', c:'var(--s5)', w:2.4, v:d3.range(N).map(i => rel(cape, i)), dash:'2 4', fmtAt:i => cape[i].toFixed(1)});
    }
    const lead = series.find(s => s.n === name(b.lead)).v;
    lineChart(host, {label:`${b.n}: value of 100 invested, with the Fed rate below`, x0, x1:end, h:b.id === 'ai' ? 400 : 330, note:b.id === 'ai' ? 'Dashed yellow: profits of 13 chipmakers. Dotted pink: Shiller CAPE. Both start at 100 so growth compares with prices; point at the chart for actual values.' : '', log:true, ends:true, series, fmt:v => v < 10 ? v.toFixed(1) : d3.format(',.0f')(v), strip:{n:'Fed rate', v:fed, c:'var(--ink)', fmt:v => pct(v, 1)},
      marks:[{i:r.P, v:lead[r.P], t:`Peak, ${lab(r.P)}`, dy:-8}, ...(b.open ? [] : [{i:r.T, v:lead[r.T], t:'Low', dy:16}])]});
  }
}

// Semiconductors since 1990: everything indexed to 100 in December 1989; later series join another line's level.
function drawChips(box, r) {
  if (!box.children.length) {
    const sg = el('div', {class:'seg', role:'group'}, el('button', {textContent:'Semiconductors since 1990'}), el('button', {textContent:'This run only'}));
    [...sg.children].forEach((q, i) => { q.onclick = () => { st.aiLong = !i; drawChapters(); }; }); box.append(sg, el('div'));
  }
  [...box.firstChild.children].forEach((q, i) => q.setAttribute('aria-pressed', st.aiLong === !i));
  if (!st.aiLong) return;
  const a = ix(1989, 12), end = N - 1, semis = index(growth('i:Chips'), a + 1, end), real = i => st.real ? D.cpi[i + 1] / D.cpi[a + 1] : 1;
  const join = (src, onto, adj = true) => { const s = Math.max(a, src.findIndex(v => v != null)), at = onto ? onto[s] : 100; return src.map((v, i) => i < s || v == null ? null : v / src[s] * at * (adj ? real(s) / real(i) : 1)); };
  const sales = join(chipSales);
  lineChart(box.lastChild, {label:'Semiconductor stocks, sales and profits since 1990 with the Shiller CAPE and Fed rate', x0:a, x1:end, h:430, log:true, ends:true, join:false,
    series:[{n:'Market', c:'var(--mute)', v:index(market(), a + 1, end), w:1.8}, {n:'Shiller CAPE', c:'var(--s5)', v:join(cape, null, false), w:2.2, dash:'2 4', fmtAt:i => cape[i].toFixed(1)}, {n:'Chip sales', c:'var(--s3)', v:sales, w:2.4, dash:'7 4', fmtAt:i => `$${Math.round(chipSales[i])}B a year`},
      {n:'Chip profits', c:'var(--s4)', v:join(profit10, sales), w:2.6, dash:'7 4', fmtAt:i => `$${Math.round(profit10[i])}B a year`}, {n:'SOX index', c:'var(--s2)', v:join(sox, semis), w:2, fmtAt:i => d3.format(',.0f')(sox[i])}, {n:'Semiconductors', c:'var(--s1)', v:semis, w:2.6}],
    fmt:v => v < 10 ? v.toFixed(1) : d3.format(',.0f')(v), yf:v => d3.format('~s')(v), strip:{n:'Fed rate', v:fed, c:'var(--ink)', fmt:v => pct(v, 1)}, bands:BUBBLES.filter(q => ['dotcom', 'covid', 'ai'].includes(q.id)).map(q => { const z = bubble(q); return {a:z.s, b:z.T, hot:q.id === 'ai'}; }),
    note:'December 1989 = 100. The SOX index (prices only, from May 1994) joins at the semiconductor line. Chip sales are worldwide. Free company filings only support a steady group of 10 chipmakers from 2011, so chip profits start there, at the sales line. Point at the chart for actual values. Shading marks the dot-com, COVID and AI runs.'});
}

// ---------- decades ----------
const DEC = d3.range(1920, 2030, 10), span = d => [Math.max(0, ix(d, 1)), Math.min(N, ix(d + 10, 1))], IND = Object.keys(NAMES);
function drawDecades() {
  const R = {}, M = {}; for (const d of DEC) M[d] = annual(market(), ...span(d));
  for (const k of IND) { const g = growth('i:' + k); R[k] = Object.fromEntries(DEC.map(d => [d, annual(g, ...span(d))])); }
  const max = d3.max(DEC, d => d3.max(IND, k => R[k][d]));
  $('decs').replaceChildren(...DEC.map(d => { const top = IND.filter(k => R[k][d] != null).sort((a, b) => R[b][d] - R[a][d]); const cut = top.splice(5), semi = cut.indexOf('Chips'), extra = TECH_DECADES.includes(d) && semi >= 0; if (extra) top.push('Chips'); const count = top.length + cut.length - (extra ? 1 : 0), nm = k => k === 'Chips' ? chipName(d) + (extra ? `, ${ord(semi + 6)} of ${count}` : '') : NAMES[k];
    return el('article', {}, el('h3', {textContent:d + 's'}), el('p', {class:'sub', textContent:`Market ${pct(M[d], 1)} a year, average Fed rate ${pct(d3.mean(fed.slice(...span(d))), 1)}`}),
      ...top.map(k => el('div', {class:'bar'}, el('span', {textContent:nm(k)}), el('i', {class:k === 'Chips' && d >= 1950 ? 'semi' : '', style:`width:${Math.max(1, R[k][d] / max * 100)}%`}), el('b', {textContent:pct(R[k][d])}))), el('p', {textContent:DECADES[d]})); }));
  const shade = q => { const t = Math.min(1, Math.abs(q) / .16); return `background:color-mix(in oklab,var(${q > 0 ? '--s1' : '--neg'}) ${Math.round(t * 62)}%,var(--mid))`; };
  const cell = (v, m) => el('td', v == null ? {textContent:'–'} : {textContent:pct(v), style:m == null ? '' : shade(v - m), title:m == null ? '' : `${sgn(v - m, 1)} a year against the market`});
  const rows = [...IND].sort((a, b) => (R[b][st.sort] ?? -9) - (R[a][st.sort] ?? -9));
  $('heat').replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, el('th', {textContent:'Industry'}), ...DEC.map(d => { const b = el('button', {textContent:d + 's'}); b.onclick = () => { st.sort = d; drawDecades(); $('heat').querySelector('[aria-sort] button').focus(); }; const h = el('th', {}, b); if (d === st.sort) h.setAttribute('aria-sort', 'descending'); return h; }))),
    el('tbody', {}, el('tr', {}, el('td', {}, el('b', {textContent:'Whole market'})), ...DEC.map(d => cell(M[d]))), ...rows.map(k => el('tr', {}, el('td', {textContent:NAMES[k]}), ...DEC.map(d => cell(R[k][d], M[d])))))));
}

// ---------- productivity ----------
function drawTfp() {
  const Q = Object.fromEntries(D.tfp.map(r => [r[0], r])), last = D.tfp.at(-1)[0], nq = 40, tech = average(['Hardw', 'Softw', 'Chips']), mk = market();
  const mkv = y0 => { const t = [0], r = [100], f = [fed[ix(y0, 1) - 1]]; for (let q = 0; q < nq; q++) { const k = `${y0 + (q >> 2)}:Q${q % 4 + 1}`, a = ix(y0, 1) + q * 3; if (k > last) { t.push(null); r.push(null); f.push(null); continue; } t.push(t[q] + Q[k][st.tfp] / 400); let p = r[q]; for (let i = a; i < a + 3; i++) p *= tech[i] / mk[i]; r.push(p); f.push(fed[a + 2]); } return {t:t.map(v => v == null ? null : Math.exp(v) - 1), r, f}; };
  const A = mkv(1990), B = mkv(2020), n = B.t.findLastIndex(v => v != null);
  const host = $('tfp'), specs = [['Total Factor Productivity, total gain', 't', v => pct(v, 1), {}], ['Tech stocks against the market, start = 100', 'r', v => v.toFixed(0), {log:true}], ['Fed rate', 'f', v => pct(v, 1), {}]];
  if (!host.children.length) host.append(...specs.map(s => el('div', {}, el('h3', {textContent:s[0]}), el('div'))));
  specs.forEach(([t, k, fmt, x], i) => lineChart(host.children[i].lastChild, {label:t + ', 1990s and 2020s', x0:0, x1:nq, h:250, ends:true, every:1, xname:'Quarter', series:[{n:'1990s', c:'var(--s1)', v:A[k], w:2.5}, {n:'2020s', c:'var(--s2)', v:B[k], w:2.5}], fmt, yf:k === 'r' ? fmt : v => pct(v), xl:q => q ? `Year ${Math.ceil(q / 4)}, quarter ${(q - 1) % 4 + 1}` : 'Start', xt:() => [0, 2, 4, 6, 8, 10].map(y => [y * 4, y ? 'Yr ' + y : 'Start']), ...x}));
  const li = a => el('ul', {}, ...a.map(t => el('li', {textContent:t}))), yr = B.t[n] - B.t[n - 4];
  $('tfpText').replaceChildren(
    el('div', {}, el('h3', {textContent:'Where they match'}), li([
      `Stocks ran ahead of the data. By this point (${lastName(last)} and its 1990s equivalent, ${lastName(back(last))}), tech had beaten the market by ${pct(A.r[n] / 100 - 1)} in the 1990s and ${pct(B.r[n] / 100 - 1)} in the 2020s.`,
      'Heavy business spending on new technology came first. In the 1990s it was computers and networks; now it is AI.',
      'Early readings were mixed in both. San Francisco Fed researchers say recent patterns resemble the start of the 1990s surge, and that the surge was only recognized well after it began.'])),
    el('div', {}, el('h3', {textContent:'Where they differ'}), li([
      `Timing. The 1990s had gained ${pct(A.t[n], 1)} by this point and ended at ${pct(A.t[nq], 1)}, with most of it after 1996. The 2020s stand at ${pct(B.t[n], 1)}, but only ${pct(yr, 1)} of that came in the past year.`,
      `Rates. The Fed's rate fell from ${pct(A.f[0], 1)} in late 1989 to near 3% by 1993, then held around 5%. In the 2020s it went to zero, then above 5%, and is now rising again.`,
      'Distortion. Lockdowns and reopening moved hours, output and factory use violently in 2020 to 2022, so the early 2020s gain may owe much to the pandemic. Recent quarters are provisional and get revised.'])),
    el('p', {class:'src'}, 'Sources: ', el('a', {href:'https://www.frbsf.org/research-and-insights/data-and-indicators/total-factor-productivity-tfp/', textContent:'San Francisco Fed TFP'}), ', ', el('a', {href:'https://www.frbsf.org/research-and-insights/publications/economic-letter/2026/05/have-we-entered-era-of-high-productivity-growth/', textContent:'Economic Letter, May 2026'})));
}
const lastName = q => `Q${q.slice(-1)} ${q.slice(0, 4)}`, back = q => `${+q.slice(0, 4) - 30}${q.slice(4)}`;
seg('tfpMode', v => { st.tfp = +v; drawTfp(); });

// ---------- shocks ----------
function drawShocks() {
  const g = market(), I = IND.map(k => [NAMES[k], growth('i:' + k)]), oil = D.oil.map((v, i) => v == null ? null : st.real ? v * D.cpi[N] / D.cpi[i + 1] : v);
  $('oilUnit').textContent = st.real ? 'October 2026' : 'current';
  let prev = -99, row = 0; const marks = EVENTS.map((e, i) => { const x = ix(...e.d); row = x - prev < 48 ? (row + 1) % 3 : 0; prev = x; return {i:x, num:i + 1, row}; });
  lineChart($('oilChart'), {label:'Oil price and the Federal Reserve rate since 1935', x0:ix(1935, 1), x1:N - 1, h:290, top:72, sh:130, log:true, join:true, series:[{n:'Oil, $ a barrel', c:'var(--s2)', v:oil}], fmt:v => '$' + v.toFixed(v < 10 ? 2 : 0), yf:v => '$' + v, strip:{n:'Fed rate', v:fed, c:'var(--ink)', fmt:v => pct(v, 1)}, marks});
  $('events').replaceChildren(...EVENTS.map((e, i) => { const a = ix(...e.d), b = Math.min(N, a + 12), full = b - a === 12, tot = s => { let p = 1; for (let j = a; j < b; j++) { if (s[j] == null) return null; p *= s[j]; } return p - 1; };
    const r = I.map(([n, s]) => [n, tot(s)]).filter(q => q[1] != null).sort((p, q) => q[1] - p[1]), o = oil[a - 1] ? oil[b - 1] / oil[a - 1] - 1 : null, li = (t, v) => el('li', {}, el('span', {textContent:t}), el('b', {textContent:v}));
    return el('article', {class:'ev'}, el('b', {textContent:i + 1}), el('div', {}, el('h3', {textContent:`${e.n}, ${e.d[0]}`}), el('p', {}, e.t + ' ', el('a', {href:e.u, textContent:e.s}))),
      el('ul', {}, li(full ? 'Market, next 12 months' : `Market, ${b - a} months so far`, sgn(tot(g))), li('Oil', sgn(o)), li('Fed rate', `${pct(fed[a - 1], 1)} to ${pct(fed[b - 1], 1)}`), li('Best industry', `${r[0][0]} ${sgn(r[0][1])}`), li('Worst industry', `${r.at(-1)[0]} ${sgn(r.at(-1)[1])}`))); }));
}

// ---------- sectors and rate regimes ----------
function drawSectors() {
  const root = $('multi'), M = rolling(market(), 60), gs = GROUPS.map(q => q.f ? growth(q.f) : average(q.k));
  if (!root.children.length) root.append(...GROUPS.map(q => el('article', {}, el('h3', {textContent:q.n}), el('p'), el('div'))));
  const R = gs.map(g => rolling(g, 60)), dom = [Math.floor(d3.min([M, ...R].flat().filter(v => v != null)) * 20) / 20, Math.ceil(d3.max([M, ...R].flat()) * 20) / 20];
  GROUPS.forEach((q, i) => { const z = stats(gs[i]), a = root.children[i];
    a.children[1].textContent = `${q.d}. ${pct(z.cagr, 1)} a year, volatility ${pct(z.vol)}, worst fall ${pct(z.dd)}, longest wait to recover ${yrs(z.longest)} years.`;
    lineChart(a.lastChild, {label:`${q.n}: rolling five-year return, market and Fed rate`, x0:59, x1:N - 1, h:190, dom, series:[{n:'Market', c:'var(--mute)', v:M, w:1.5}, {n:'Fed rate', c:'var(--ink)', v:fed, w:1.8}, {n:q.n, c:'var(--s1)', v:R[i], w:2.2}], fmt:v => pct(v, 1), yf:v => pct(v)}); });
  const reg = i => { const d = Math.round((D.fed[i] - D.fed[i - 12]) * 100); return d > 25 ? 0 : d < -25 ? 1 : 2; };
  const row = (n, g) => { const b = [[], [], []]; for (let i = 12; i < N; i++) if (g[i] != null) b[reg(i)].push(g[i]); return {n, v:b.map(q => (d3.mean(q) - 1) * 12)}; };
  dotRows($('rates'), [row('Market', market()), ...GROUPS.map((q, i) => row(q.n, gs[i])), ...FACTORS.slice(1).map(f => row(f.n + ' factor', growth(f.k)))], [{n:'Fed raising', c:'var(--s2)'}, {n:'Fed cutting', c:'var(--s1)'}, {n:'Steady', c:'var(--s3)'}], 'Average yearly returns while the Fed was raising, cutting or holding rates');
}
// ---------- crypto and excess liquidity ----------
function drawCrypto() {
  const liq = D.liq.map(v => v == null ? null : v / 100), a = ix(2010, 9), end = N - 1, L = [['Bitcoin', growth('BTC'), 's2'], ['Ether', growth('ETH'), 's7'], ['Semiconductors', growth('i:Chips'), 's1'], ['Market', market(), 'mute']];
  lineChart($('cryptoChart'), {label:'Bitcoin, Ether, chip stocks and the market, with excess liquidity and the Fed rate below', x0:a - 1, x1:end, h:340, sh:140, log:true, ends:true, series:L.map(([n, g, c]) => ({n, c:`var(--${c})`, v:index(g, Math.max(a, g.findIndex(q => q != null)), end), w:c === 'mute' ? 1.8 : 2.4})), fmt:v => d3.format(',.0f')(v), yf:v => d3.format('~s')(v),
    strip:{title:'Excess liquidity (green) and Fed rate (dark)', n:'Fed rate', v:fed, c:'var(--ink)', fmt:v => pct(v, 1), also:[{n:'Excess liquidity', v:liq, c:'var(--s3)', fmt:v => pct(v, 1)}]}});
  const from = ix(2010, 9), split = g => [q => q > 0, q => q <= 0].map(f => d3.median(d3.range(from, N).filter(i => g[i] != null && f(liq[i])), i => g[i]) - 1);
  dotRows($('liqDots'), [...L.map(([n, g]) => [n, g]), ['Software', growth('i:Softw')], ['Small caps', growth('Small')]].map(([n, g]) => ({n, v:split(g)})), [{n:'Money growing faster than the economy', c:'var(--s3)'}, {n:'Slower', c:'var(--s2)'}], 'Median monthly return by excess liquidity');
  const yr = (k, y) => sgn(annual(growth(k), ix(y, 1), ix(y + 1, 1))), ytd = k => { let p = 1; const g = growth(k); for (let i = ix(2026, 1); i < N; i++) p *= g[i]; return sgn(p - 1); }, sb = stats(growth('BTC')), se = stats(growth('ETH')), li = q => el('ul', {}, ...q.map(t => el('li', {textContent:t})));
  $('cryptoText').replaceChildren(el('div', {}, el('h3', {textContent:'Where it outperformed'}), li([`In 2020, money outgrew the economy by about ${pct(d3.mean(liq.slice(ix(2020, 1), ix(2021, 1))))}. Bitcoin returned ${yr('BTC', 2020)}, Ether ${yr('ETH', 2020)} and the market ${yr('Mkt', 2020)}.`, `When liquidity turned negative and the Fed raised rates in 2022, Bitcoin returned ${yr('BTC', 2022)}, Ether ${yr('ETH', 2022)} and the market ${yr('Mkt', 2022)}.`])),
    el('div', {}, el('h3', {textContent:'Where the story breaks'}), li([`Bitcoin returned ${yr('BTC', 2023)} in 2023 and ${yr('BTC', 2024)} in 2024 with money growing slower than the economy and the Fed's rate above 5% for most of that time. The link rests on a few cycles, so treat it as a pattern, not a rule.`, `The falls are brutal: ${pct(sb.dd)} for Bitcoin and ${pct(se.dd)} for Ether at worst. In 2026 to October they returned ${ytd('BTC')} and ${ytd('ETH')}, against ${ytd('Mkt')} for the market.`])));
}
function drawLiquidity() {
  const p = a => a.map(v => v == null ? null : v / 100), T = v => '$' + (v / 1000).toFixed(1) + ' trillion', E = D.liqExample, key = Object.keys(E).sort(), g = (b, a) => pct(b / a - 1, 1);
  $('liqExample').replaceChildren(...key.map(k => { const [m0, m1, g0, g1] = E[k], when = `${MON[+k.slice(4) - 1]} ${k.slice(0, 4)}`; return el('li', {}, el('b', {textContent:`Worked example, ${when}. `}), `M2 went from ${T(m0)} to ${T(m1)} in a year, ${g(m1, m0)}. GDP went from ${T(g0)} to ${T(g1)}, ${g(g1, g0)}. Excess liquidity: ${pct(m1 / m0 - g1 / g0, 1)}.`); }));
  lineChart($('liqChart'), {label:'Yearly growth in money and in the economy, and the gap between them, since 1960', x0:ix(1960, 1), x1:N - 1, h:320, ends:true, series:[{n:'M2 growth', c:'var(--s1)', v:p(D.m2g), w:1.6}, {n:'GDP growth', c:'var(--s2)', v:p(D.gdpg), w:1.6}, {n:'Excess liquidity', c:'var(--s3)', v:p(D.liq), w:3}], fmt:v => pct(v, 1), yf:v => pct(v),
    note:'Above zero, money is growing faster than the economy. The crypto section below splits months by whether this green line is above or below zero.'});
}
function drawAll() { drawBubs(); drawMain(); drawChapters(); drawDecades(); drawTfp(); drawShocks(); drawSectors(); drawLiquidity(); drawCrypto(); }
seg('real', v => { st.real = v === '1'; drawAll(); });
drawCycle(); drawAll(); drawRevert();
window.PAGE = {st, bubble, cycle, annual, growth, average, rolling, stats, span, ix, drawAll};   // handy in the browser console
}
