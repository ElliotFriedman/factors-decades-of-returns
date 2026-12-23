// "Where markets think the Fed goes next": the rate path implied by fed funds futures.
// window.drawForward(host) renders into any element; calling it again on the same element only redraws the chart.
{
const F = window.FORWARD, tip = document.getElementById('tip');
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a in e && a !== 'style' ? e[a] = v : e.setAttribute(a, v); e.append(...k.filter(x => x != null)); return e; };
const D = s => new Date(s + 'T12:00:00'), day = d3.timeFormat('%b %-d, %Y'), P = (v, d = 2) => v.toFixed(d) + '%', pc = v => Math.round(v * 100) + '%';
const now = F.actual[F.actual.length - 1], M = F.meetings, end = M[M.length - 1], diff = end.after - now[1], hikes = Math.abs(diff) / .25;
const odds = m => { const lo = Math.floor(m.move), f = m.move - lo; let up = 0, dn = 0, no = 0; for (const [s, p] of [[lo, 1 - f], [lo + 1, f]]) s > 0 ? up += p : s < 0 ? dn += p : no += p; return {up, no, dn}; };
const range = k => `${(F.target[0] + k * .25).toFixed(2)}% to ${(F.target[1] + k * .25).toFixed(2)}%`;
const likely = m => { const [k, p] = Object.entries(m.tree).reduce((a, b) => b[1] > a[1] ? b : a); return `${range(+k)} (${pc(p)})`; };
const peak = M.reduce((a, b) => b.after > a.after ? b : a), n = Math.round(hikes * 10) / 10;
const word = diff > 0 ? 'higher' : 'lower', table = (h, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...h.map(x => el('th', {textContent:x})))), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(x => el('td', {textContent:x}))))));
const forward = [[F.date, now[1]], ...M.map(m => [m.d, m.after]), ['2027-12-31', end.after]];
const drift = Math.abs(diff) < .125 ? 'roughly steady rates' : `${word} rates`;

function build(svgHost) { return el('div', {class:'fwd', style:'margin-top:28px'},
  el('h4', {textContent:'Where markets think the Fed goes next', style:'font:600 18px/1.2 Outfit,Inter,sans-serif;margin:0'}),
  el('p', {innerHTML:`Futures prices put the Fed's rate at about <b>${P(end.after)}</b> at the end of 2027, ${Math.abs(diff).toFixed(2)} points ${word} than today's ${P(now[1])}. That is worth about ${n} quarter-point ${diff > 0 ? 'hikes' : 'cuts'}. The path peaks at ${P(peak.after)} after the ${d3.timeFormat('%B')(D(peak.d))} meeting. So markets are pricing in ${drift} for this AI run in 2027.`}),
  el('div', {class:'leg'}, el('span', {}, el('i', {style:'background:var(--ink)'}), 'Actual rate'), el('span', {}, el('i', {style:'background:repeating-linear-gradient(90deg,var(--s2) 0 6px,transparent 6px 9px)'}), 'Priced by futures'), el('span', {}, el('i', {style:'background:var(--s1);opacity:.3;height:12px'}), `Fed target range now, ${range(0)}`)),
  svgHost,
  el('p', {class:'sub', textContent:`Market pricing at the close on ${day(D(F.date))}, not a forecast. Prices change daily and include a premium for risk, so they can sit above or below what traders really expect. Dots mark Fed meetings.`}),
  el('details', {}, el('summary', {textContent:'View meeting-by-meeting odds'}), el('div', {class:'scroll', tabIndex:0}, table(['2027 meeting', 'Rate after', 'Hike', 'Hold', 'Cut', 'Most likely target range'], M.map(m => { const o = odds(m); return [d3.timeFormat('%b %-d')(D(m.d)), P(m.after), pc(o.up), pc(o.no), pc(o.dn), likely(m)]; }))),
    el('p', {class:'sub', textContent:'Hike, hold and cut are the chances of a move at that one meeting. The last column adds up all meetings so far. The method allows only the two outcomes nearest to the price, so 0% means "not priced on average", not impossible. Meeting dates are tentative.'})),
  el('details', {}, el('summary', {textContent:'View futures prices as table'}), el('div', {class:'scroll', tabIndex:0}, table(['Contract month', 'Price', 'Average rate for the month'], Object.entries(F.price).map(([k, v]) => [d3.timeFormat('%b %Y')(D(k + '-15')), v.toFixed(4), P(100 - v, 3)])))),
  el('p', {class:'src'}, 'Sources: ', ...[['Futures closes, Yahoo Finance', 'https://finance.yahoo.com/quote/ZQF27.CBT/'], ['Effective rate, New York Fed', 'https://www.newyorkfed.org/markets/reference-rates/effr'], ['Meeting dates, Federal Reserve', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'], ['Method: CME FedWatch', 'https://www.cmegroup.com/articles/2023/understanding-the-cme-group-fedwatch-tool-methodology.html']].flatMap(([t, u], i) => [i ? ', ' : '', el('a', {href:u, textContent:t})]))); }

function draw(host, svgHost) {
  const w = host.clientWidth;
  if (!w) return;
  const h = 300, phone = w < 600, L = 48, r = phone ? 14 : 80, svg = d3.select(svgHost);
  const x = d3.scaleTime([D(F.actual[0][0]), D('2027-12-31')], [L, w - r]), all = [...F.actual, ...forward].map(d => d[1]);
  const y = d3.scaleLinear([Math.floor(d3.min(all) * 2 - .5) / 2, Math.ceil(d3.max(all) * 2) / 2], [h - 28, 14]);
  svg.attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', 'Fed funds rate since December 2023 and the path priced by futures to the end of 2027. Values are in the tables below.').selectAll('*').remove();
  for (const t of y.ticks(5)) { svg.append('line').attr('x1', L).attr('x2', w - r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', 'var(--grid)'); svg.append('text').attr('x', L - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').text(P(t, 1)); }
  for (const t of d3.timeYear.range(x.domain()[0], x.domain()[1])) svg.append('text').attr('x', x(t)).attr('y', h - 6).attr('text-anchor', 'middle').text(t.getFullYear());
  const x0 = x(D(F.date));
  svg.append('rect').attr('x', x0).attr('width', w - r - x0).attr('y', y(F.target[1])).attr('height', y(F.target[0]) - y(F.target[1])).attr('fill', 'var(--s1)').attr('opacity', .16);
  svg.append('line').attr('x1', x0).attr('x2', x0).attr('y1', 14).attr('y2', h - 28).attr('stroke', 'var(--axis)');
  svg.append('text').attr('class', 'em').attr('x', x0 - 6).attr('y', 24).attr('text-anchor', 'end').text(day(D(F.date)));
  const line = d3.line(d => x(D(d[0])), d => y(d[1])).curve(d3.curveStepAfter), ln = (d, c) => svg.append('path').attr('d', line(d)).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2.4);
  ln(F.actual, 'var(--ink)'); ln(forward, 'var(--s2)').attr('stroke-dasharray', '6 3');
  svg.append('g').selectAll('circle').data(M).join('circle').attr('cx', m => x(D(m.d))).attr('cy', m => y(m.after)).attr('r', phone ? 3.5 : 4.5).attr('fill', 'var(--s2)').attr('stroke', 'var(--bg)').attr('stroke-width', 2);
  if (!phone) svg.append('text').attr('class', 'em').attr('x', w - r + 8).attr('y', y(end.after) + 4).text(P(end.after));
  const cross = svg.append('line').attr('y1', 14).attr('y2', h - 28).attr('stroke', 'var(--mute)').attr('visibility', 'hidden');
  svg.append('rect').attr('x', L).attr('width', w - r - L).attr('height', h - 28).attr('fill', 'transparent').on('pointermove', e => {
    const px = d3.pointer(e)[0], t = x.invert(px), fut = t > D(F.date), src = fut ? forward : F.actual, i = Math.max(0, d3.bisector(d => D(d[0])).right(src, t) - 1);
    const rows = [[fut ? 'var(--s2)' : 'var(--ink)', P(src[i][1]), fut ? 'priced by futures' : 'actual rate']];
    const m = fut && [...M].reverse().find(q => D(q.d) <= t);
    if (m) { const o = odds(m); rows.push([null, pc(o.up), `chance of a hike on ${d3.timeFormat('%b %-d')(D(m.d))}`]); if (o.dn >= .005) rows.push([null, pc(o.dn), 'chance of a cut']); }
    tip.replaceChildren(el('strong', {textContent:day(t)}), ...rows.map(([c, v, s]) => el('div', {}, c && el('i', {style:`background:${c}`}), el('b', {textContent:v}), el('span', {textContent:s}))));
    tip.hidden = false; tip.style.transform = `translate(${Math.max(6, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 6))}px,${Math.max(6, e.clientY - 80)}px)`; cross.attr('x1', px).attr('x2', px).attr('visibility', 'visible');
  }).on('pointerleave', () => { tip.hidden = true; cross.attr('visibility', 'hidden'); });
}
window.drawForward = host => {
  if (!host._fwd || !host.contains(host._fwd.block)) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), block = build(svg);
    host._fwd?.watch.disconnect(); host.append(block);
    let w = 0; const watch = new ResizeObserver(() => { if (host.clientWidth !== w) { w = host.clientWidth; draw(host, svg); } });
    host._fwd = {block, svg, watch}; watch.observe(host);
  }
  draw(host, host._fwd.svg);
};
}
