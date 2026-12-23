// "How prices and earnings feed each other": reflexivity and circular financing in the current AI boom.
{
const R = window.REFLEX, host = document.getElementById('reflexivity');
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a in e && a !== 'style' ? e[a] = v : e.setAttribute(a, v); e.append(...k.filter(x => x != null)); return e; };
const link = ([t, u]) => el('a', {href:u, textContent:t}), rich = h => el('p', {innerHTML:h});
const usd = v => (v < 0 ? '−\u2060$' : '$') + Math.abs(v).toFixed(1) + 'B', big = v => v >= 1000 ? `$${(v / 1000).toFixed(2)}T` : `$${v}B`;
const table = (head, rows, w = []) => el('table', {}, el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', {textContent:h, className:w.includes(i) ? 'w' : ''})))), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((v, i) => el('td', {textContent:v, className:w.includes(i) ? 'w' : ''}))))));
const more = t => el('details', {}, el('summary', {textContent:'View as table'}), el('div', {class:'scroll', tabIndex:0}, t));
const S = {
  e:['Series E', 'https://www.anthropic.com/news/anthropic-raises-series-e-at-usd61-5b-post-money-valuation'], f:['Series F', 'https://www.anthropic.com/news/anthropic-raises-series-f-at-usd183b-post-money-valuation'],
  g:['Series G', 'https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation'], h:['Series H', 'https://www.anthropic.com/news/series-h'],
  hist:['Anthropic round history (Luminix)', 'https://www.useluminix.com/reports/company-overviews/anthropic-valuation-history'], open:['OpenAI rounds (Pinggy)', 'https://pinggy.io/blog/openai_anthropic_funding_history/'],
  pros:['Anthropic prospectus, read by AI.info', 'https://ai.info/industries/anthropic-ipo-prospectus-ai-economics-compute-bet'], sec:['SEC company filings data', 'https://www.sec.gov/search-filings/edgar-application-programming-interfaces'],
  amzn:['Amazon markups (Trefis)', 'https://finance.yahoo.com/markets/stocks/articles/amazon-stock-266-much-profit-120222001.html'], goog:['Alphabet Q3 (CNBC)', 'https://www.cnbc.com/2026/10/28/alphabet-googl-earnings-q3-2026.html'], cash:['Amazon Q3 (CNBC)', 'https://www.cnbc.com/2026/10/29/amazon-amzn-q3-earnings-report-2026.html'],
  capex:['AI deals (Capexcat)', 'https://capexcat.substack.com/p/follow-the-money-the-ai-build-out'], cross:['AI deals (Crossframe)', 'https://crossframeresearch.substack.com/p/circularity-in-ai-infrastructure'], rule:['ASC 321-10-35-2, quoted in FASB Update 2020-01','https://storage.fasb.org/ASU%202020-01,0.pdf'], amznq:['Amazon 10-Q, Sept 2026','https://www.sec.gov/Archives/edgar/data/0001018724/000101872426000040/amzn-20260930.htm'], soros:['Reflexivity', 'https://en.wikipedia.org/wiki/Reflexivity_(social_theory)'],
};
// [company, date, value $B, yearly revenue pace $B, how solid the revenue figure is]
const ROUNDS = [['Anthropic', 'Mar 2025', 61.5, null, 'press estimate', 58], ['Anthropic', 'Sep 2025', 183, 5, 'company: "over $5 billion"'], ['Anthropic', 'Feb 2026', 380, 14, 'company'], ['OpenAI', 'Mar 2026', 852, 25, 'press'], ['Anthropic', 'May 2026', 965, 47, 'company'], ['Anthropic', 'Nov 2026, first day', 1760, 81, 'prospectus, end of October']]
  .map(([n, d, v, r, s, m]) => ({n, d, v, r, s, m:m || v / r}));
const DEALS = [
  ['Amazon', 'Anthropic', '$18B so far', 'At least $110B of Amazon cloud, 2026 to 2036'],
  ['Amazon', 'OpenAI', '$50B', '$138B of Amazon cloud over seven to eight years'],
  ['Google', 'Anthropic', 'About $10B in the November 2026 private placement, plus earlier stakes', 'At least $121B of Google cloud, plus an estimated $125B to $150B of its chips'],
  ['Microsoft', 'OpenAI', '$13B pledged, for a stake of roughly a quarter', '$250B of Microsoft cloud'],
  ['Microsoft', 'Anthropic', 'Up to $5B, plus about $1B in the private placement', '$47B to $49B of Microsoft cloud, to 2033'],
  ['Nvidia', 'OpenAI', '$30B. An earlier $100B plan was never binding', 'Nvidia systems, mostly through cloud companies; no total disclosed'],
  ['Nvidia', 'Anthropic', 'Up to $10B, plus about $10B in the private placement', 'Up to 1 gigawatt of Nvidia systems; no dollar value given'],
  ['AMD', 'OpenAI', 'No cash: rights to buy up to 160 million AMD shares at one cent', 'Up to 6 gigawatts of AMD chips'],
];
const y26 = R.q.map((q, i) => q.startsWith('2026') ? i : -1).filter(i => i >= 0), sum = (n, k) => d3.sum(y26, i => R.firms[n][k][i]);
const share = Object.fromEntries(Object.keys(R.firms).map(n => [n, sum(n, 'other') / (sum(n, 'op') + sum(n, 'other'))]));
const allOther = d3.sum(Object.keys(R.firms), n => sum(n, 'other')), allPre = allOther + d3.sum(Object.keys(R.firms), n => sum(n, 'op')), p0 = v => Math.round(v * 100) + '%';
const last = R.q.length - 1, F = ROUNDS[1], H = ROUNDS[4];

const steps = [['Investors pay more for the labs', 'Anthropic went from $61.5 billion in March 2025 to $965 billion in May 2026.'], ['Shareholders book the rise as profit', `When a new funding round sets a higher price, US accounting rule <a href="${S.rule[1]}">ASC 321-10-35-2</a> has shareholders like Amazon and Alphabet mark up their stakes and report the paper gain as income.`],
  ['Bigger earnings support more spending', 'Higher profits help support share prices, and make it easier to keep building and investing.'], ['Money goes back into the labs', 'Amazon, Google, Microsoft and Nvidia all put cash in.'], ['The labs buy cloud and chips', 'Often from the same companies that invested. That becomes real sales for them, and new models that lift the labs\' revenue.']];

const multiples = el('div'), profits = el('div', {class:'rx-firms'}), tip = document.getElementById('tip');
const top = d3.max(ROUNDS, r => r.m);
for (const r of ROUNDS) multiples.append(el('div', {class:'rx-row'}, el('span', {}, el('b', {textContent:r.n}), ` ${r.d}`), el('i', {style:`width:${r.m / top * 100}%;background:var(--s${r.n === 'OpenAI' ? 2 : 1})`}), el('strong', {textContent:`${Math.round(r.m)}x`})));

function drawProfits() {
  const names = Object.keys(R.firms), hi = d3.max(names, n => d3.max(R.q, (_, i) => R.firms[n].op[i] + Math.max(0, R.firms[n].other[i]))), lo = d3.min(names, n => d3.min(R.firms[n].other));
  for (const n of names) {
    let box = profits.querySelector(`[data-n="${n}"]`);
    if (!box) profits.append(box = el('article', {'data-n':n}, el('h4', {textContent:n}), el('p', {class:'sub', textContent:`${p0(share[n])} of 2026 pre-tax profit came from outside the business`}), document.createElementNS('http://www.w3.org/2000/svg', 'svg')));
    const svg = d3.select(box.lastChild), w = box.clientWidth, h = 210, f = R.firms[n];
    const x = d3.scaleBand(R.q, [34, w]).paddingInner(.22), y = d3.scaleLinear([Math.min(0, lo), hi], [h - 26, 8]).nice(4);
    svg.attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', `${n}: quarterly operating profit and other income, in billions of dollars. Values are in the table below.`).selectAll('*').remove();
    for (const t of y.ticks(4)) { svg.append('line').attr('x1', 34).attr('x2', w).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t ? 'var(--grid)' : 'var(--axis)'); svg.append('text').attr('x', 28).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t); }
    R.q.forEach((q, i) => {
      const o = f.op[i], m = f.other[i], g = svg.append('g');
      g.append('rect').attr('x', x(q)).attr('width', x.bandwidth()).attr('y', y(o)).attr('height', y(0) - y(o)).attr('fill', 'var(--s1)');
      if (Math.abs(y(m) - y(0)) > 2.5) g.append('rect').attr('x', x(q)).attr('width', x.bandwidth()).attr('y', m > 0 ? y(o + m) : y(0) + 2).attr('height', Math.abs(y(m) - y(0)) - 2).attr('fill', 'var(--s2)');
      g.append('rect').attr('x', x(q) - 2).attr('width', x.step()).attr('y', 0).attr('height', h - 20).attr('fill', 'transparent').on('pointermove', e => {
        tip.replaceChildren(el('strong', {textContent:`${n}, ${q.slice(4)} ${q.slice(0, 4)}`}), ...[['var(--s1)', o, 'Operating profit'], ['var(--s2)', m, 'Investment gains and other income']].map(([c, v, l]) => el('div', {}, el('i', {style:`background:${c}`}), el('b', {textContent:usd(v)}), el('span', {textContent:l}))));
        tip.hidden = false; tip.style.transform = `translate(${Math.min(e.clientX + 14, Math.max(6, innerWidth - tip.offsetWidth - 6))}px,${Math.max(6, e.clientY - 70)}px)`; }).on('pointerleave', () => tip.hidden = true);
      if (q.endsWith('Q1')) svg.append('text').attr('x', x(q)).attr('y', h - 4).text(q.slice(0, 4));
    });
  }
}
host.append(el('div', {class:'in'},
  el('h2', {textContent:'The AI bubble: how prices and earnings feed each other'}),
  el('p', {class:'txt', innerHTML:'So far this page has sorted bubbles into price or earnings. The AI boom blurs that line, because rising prices have become part of earnings. George Soros called this <b>reflexivity</b>: prices do not only reflect the business, they also change it. <b>Circular financing</b> is one way that happens here: companies invest in AI labs, and the labs spend much of their money with those same companies.'}),
  el('ol', {class:'rx-loop'}, ...steps.map(([t, d]) => el('li', {}, el('b', {textContent:t}), el('span', {innerHTML:d})))),
  el('p', {class:'sub', textContent:'Steps 1, 2, 4 and 5 are visible in filings and announcements. Step 3 is an interpretation: nobody can measure how much spending depends on paper gains.'}),
  el('h3', {textContent:'1. The price: what investors paid for each dollar of revenue'}),
  el('div', {class:'rx-split'}, el('div', {}, multiples, el('p', {class:'sub', textContent:'Company value divided by its yearly revenue pace at the time. September 2025 is an upper limit, because revenue was "over" $5 billion. November 2026 counts all share awards.'}),
      more(table(['Lab', 'When', 'Value', 'Yearly revenue pace', 'Multiple', 'Revenue figure from'], ROUNDS.map(r => [r.n, r.d, big(r.v), r.r ? big(r.r) : 'about $1B', Math.round(r.m) + 'x', r.s]), [5]))),
    el('div', {}, rich(`<b>These were bubble-like prices.</b> Anthropic's March 2025 round works out at about 58 times revenue. It was a private deal, so most investors never saw a market price or full accounts until the company listed in November 2026.`),
      rich(`<b>But the multiple then fell while the price soared.</b> From September 2025 to May 2026 Anthropic's value rose ${(H.v / F.v).toFixed(1)} times and its revenue pace rose about ${(H.r / F.r).toFixed(0)} times. That is revenue growing into the price, which a pure price bubble does not do. The open question is how much of that revenue depends on the boom itself.`),
      rich('<b>Revenue pace flatters.</b> It takes a recent month and multiplies it up to a year. The two labs also count sales made through cloud partners differently, so compare them with care.'))),
  el('h3', {textContent:'2. The pass-through: lab prices became big tech earnings'}),
  el('p', {class:'txt', textContent:`In the first nine months of 2026, ${usd(allOther)} of the ${usd(allPre)} pre-tax profit at these four companies, or ${p0(allOther / allPre)}, came from investment gains and other income instead of their operations.`}),
  el('div', {class:'leg'}, el('span', {}, el('i', {style:'background:var(--s1)'}), 'Operating profit'), el('span', {}, el('i', {style:'background:var(--s2)'}), 'Investment gains and other income')), profits,
  el('p', {class:'sub', textContent:'Billions of dollars per quarter, before tax. The orange part also includes interest and gains on other holdings, so it is not all AI labs. Nvidia\'s quarters end about a month later.'}),
  more(table(['Quarter', ...Object.keys(R.firms).flatMap(n => [n + ' operating', n + ' other'])], R.q.map((q, i) => [`${q.slice(4)} ${q.slice(0, 4)}`, ...Object.values(R.firms).flatMap(f => [usd(f.op[i]), usd(f.other[i])])]))),
  el('div', {class:'two'}, el('ul', {}, el('li', {innerHTML:'<b>Amazon</b> marked up its Anthropic stake by $62.8 billion in those nine months.'}), el('li', {innerHTML:'<b>Alphabet</b> gained $99 billion on shareholdings in the second quarter alone. CNBC credits SpaceX as well as Anthropic, and I found no split.'}), el('li', {innerHTML:'<b>Microsoft</b> looks different because it accounts for OpenAI another way: through most of 2025 it booked a share of OpenAI\'s losses.'})),
    el('ul', {}, el('li', {innerHTML:'<b>Anthropic shows the mirror image.</b> It lost $104 billion in the same nine months, of which $94 billion was a paper charge because its own value went up. That charge used no cash.'}), el('li', {innerHTML:`<b>The effect can reverse.</b> In the third quarter of 2026 other income was ${usd(R.firms.Alphabet.other[last])} at Alphabet and ${usd(R.firms.Amazon.other[last])} at Amazon. Gains need ever-higher prices to repeat.`}), el('li', {innerHTML:'<b>Chip profits elsewhere on this page are not inflated this way.</b> They are operating profits, which leave out markups. They are exposed to step 5 instead: the labs\' spending.'}))),
  el('h4', {class:'rx-rule', textContent:'The accounting rule behind it'}),
  el('p', {class:'txt', innerHTML:`Private shares have no daily market price. Under <a href="${S.rule[1]}">ASC 321-10-35-2</a>, a company can choose to carry them at cost. It must then reset the value whenever it sees a price change in an orderly sale of the same or a similar investment in that company, such as a new funding round. The change goes through net income, up or down, even though nothing was sold.`}),
  el('p', {class:'txt', innerHTML:`The rule covers shares, not loans. Amazon also holds Anthropic convertible notes, and their $140.3 billion unrealized gain sits <a href="${S.amznq[1]}">outside net income</a>, in a part of the balance sheet called other comprehensive income. So reported profit shows only part of Amazon's paper gain.`}),
  el('h3', {textContent:'3. The circle: who invests, and what the labs buy back'}),
  el('div', {class:'scroll', tabIndex:0}, table(['Investor', 'Lab', 'Money in', 'What the lab agreed to buy'], DEALS, [2, 3])),
  el('p', {class:'sub', textContent:'Amounts are totals over many years, taken from filings, announcements and analysts\' readings of them. "Up to" means it may never be spent in full.'}),
  el('div', {class:'two'}, el('ul', {}, el('li', {innerHTML:'<b>Promises dwarf sales.</b> Anthropic has agreed to spend about $901 billion on computing, against $33 billion of revenue in the first nine months of 2026.'}), el('li', {innerHTML:`<b>Those promises sit in order books.</b> Signed work not yet delivered stands at ${Object.entries(R.backlog).map(([n, [, v]]) => `$${Math.round(v)} billion at ${n}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Oracle did not invest, but its OpenAI contract is reported at $300 billion.`})),
    el('ul', {}, el('li', {innerHTML:'<b>Suppliers also lend.</b> Broadcom can lend Anthropic up to $42 billion to pay rent on Broadcom equipment. Nvidia guarantees up to $105 billion on an OpenAI data center lease.'}), el('li', {innerHTML:'<b>Cash is getting tighter.</b> Amazon spent $42.4 billion more than it brought in over the year to September 2026, after its investments in buildings and equipment.'}))),
  el('h3', {textContent:'So which kind of bubble is it?'}),
  el('p', {class:'txt', innerHTML:'<b>Both, joined together.</b> Lab prices lifted reported earnings, and the spending they encouraged lifted sales at cloud and chip companies.'}),
  el('div', {class:'two'}, el('div', {}, el('h4', {textContent:'Signs it is more than a circle'}), el('ul', {}, el('li', {textContent:'Operating profit, which ignores markups, also grew at all four companies.'}), el('li', {textContent:'Anthropic\'s day-to-day operations brought in $6.6 billion of cash in the first nine months of 2026.'}), el('li', {textContent:'Investing in a customer is common. It becomes a problem when the customer could not pay without it.'}))),
    el('div', {}, el('h4', {textContent:'What would run it backward'}), el('ul', {}, el('li', {textContent:'Lab share prices fall, so paper gains turn into reported losses.'}), el('li', {textContent:'New funding slows, and the labs cut or renegotiate their orders.'}), el('li', {textContent:'Cloud companies are left with buildings and chips that were sized for those orders.'})))),
  el('p', {class:'src'}, 'Sources: ', ...Object.values(S).flatMap((s, i) => i ? [', ', link(s)] : [link(s)])),
  el('p', {class:'src', textContent:'Disclosure: this page was built with Claude, which is made by Anthropic, one of the companies discussed here.'})));
drawProfits(); let W = innerWidth; addEventListener('resize', () => { if (innerWidth !== W) { W = innerWidth; drawProfits(); } });
}
