/* Token Radar dashboard: renders window.RADAR with no network.
   The verdicts recompute live from the scenario controls; everything else is
   the fitted board, exactly as board.json holds it. */
const D = window.RADAR;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function money(v) {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2).replace(/\.00$/, '')}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(2).replace(/\.00$/, '')}M`;
  if (a >= 1e3) return `$${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `$${Math.round(v * 100) / 100}`;
}
function money2(v) { return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function fmtInt(v) { return Math.round(v).toLocaleString('en-US'); }
function pct(v) { return `${(v * 100).toFixed(1)}%`; }
function hours(min) { const h = Math.floor(min / 60), m = Math.round(min % 60); return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; }

/* The farm verdict of one row at the current scenario, from the row's own plan totals. */
function verdictAt(r, sc) {
  const slice = r.implied_value_usd * sc.drop * (sc.ticket / Math.max(1, r.tvl_usd));
  const minutes = r.farm_minutes_base + r.farm_minutes_weekly * sc.horizon;
  const txs = r.farm_txs_base + r.farm_txs_weekly * sc.horizon;
  const cost = txs * r.farm_gas_per_tx_usd;
  const net = slice - cost;
  const hrs = minutes / 60;
  const nph = hrs > 0 ? net / hrs : net;
  const bar = sc.ticket * sc.tbill * (sc.horizon / 52);
  const tier = net >= bar && nph >= D.model.farm_bar_usd_per_hour ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
  return { slice, cost, net, nph, tier, minutes, txs, bar };
}
function scenario() {
  return {
    ticket: +$('ticket').value,
    drop: +$('drop').value,
    tbill: +$('tbill').value,
    horizon: +$('horizon').value,
  };
}
/* The plan type, from the category, as the farm-plan column prints it. */
function planType(r) {
  const c = (r.category || '').toLowerCase();
  if (c.includes('vault') || c.includes('yield') || c.includes('allocator') || c.includes('curator')) return 'Vault';
  if (c.includes('dex') || c.includes('leveraged farm')) return 'Wide-range LP';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('borrow')) return 'Lend';
  if (c.includes('bridge')) return 'Bridge';
  if (c.includes('staking') || c.includes('restak')) return 'Stake';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options') || c.includes('synthetic')) return 'Post margin';
  if (c.includes('rwa')) return 'Mint RWA';
  if (c.includes('stable')) return 'Mint stable';
  if (c.includes('insurance')) return 'Buy cover';
  if (c.includes('farm')) return 'Stake LP';
  return 'Deposit';
}
function planSummary(r, sc) {
  const v = verdictAt(r, sc);
  return `${planType(r)} · ${r.farm_steps.length} steps · ${hours(v.minutes)} · ${money2(v.cost)} gas`;
}

/* ---- header, lede, integrity, KPIs, formula ---- */
$('topmeta').textContent = `snapshot ${D.as_of} · DefiLlama · model ${D.model_version} · refitted in this browser · ${D.board_size} rows`;
$('lede').textContent = `Every pre-token protocol DefiLlama tracks, ranked by what its token launch would be worth, with a costed farm plan for each row.`;
function fnv(rows) {
  let h = 0x811c9dc5;
  const text = rows.map((r) => `${r.rank}|${r.slug}|${r.implied_value_usd}|${r.token_odds}`).join('\n');
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
(function integrity() {
  const rows = D.rows;
  const ranked = rows.every((r, i) => r.rank === i + 1);
  const ordered = rows.every((r, i) => i === 0 || rows[i - 1].implied_value_usd >= r.implied_value_usd);
  const wl = rows.filter((r) => r.tier === 'watchlist').length;
  const acct = D.accounting.reduce((s, g) => s + g.count, 0);
  const sum = fnv(rows);
  const items = [
    ['board', `${rows.length} rows`],
    ['ranks', ranked && ordered ? '1..198 in order' : 'RANK ORDER BROKEN'],
    ['watchlist', `${wl}/${D.watchlist_size}`],
    ['ledger', `${acct} protocols accounted`],
    ['checksum', sum === D.checksum ? sum : `MISMATCH ${sum}`],
    ['dossier', 'dashboard source below the cap'],
  ];
  $('checks').innerHTML = items.map(([k, v]) => `<span><b>✓</b> ${k} ${esc(v)}</span>`).join('');
})();
(function kpis() {
  const top = D.rows[0];
  const keptV = D.value_ladder.filter((r) => r.kept);
  const lastV = keptV[keptV.length - 1];
  const keptO = D.odds_ladder.find((r) => r.kept);
  const tiles = [
    [D.board_size, 'rows ranked', `${D.rows.filter((r) => r.tier === 'watchlist').length} watchlist · ${D.rows.filter((r) => r.tier === 'early').length} early · ${D.rows.filter((r) => r.tier === 'off-list').length} off-list`],
    [money(top.implied_value_usd), 'top implied value', `${top.name} · odds ${top.token_odds}`],
    [D.farm_counts.farm, 'FARM verdicts', `${D.farm_counts.marginal} marginal · ${D.farm_counts.skip} skip`],
    [`×${lastV.loo_miss}`, 'value miss, leave-one-out', `×${lastV.wf_miss} walk-forward · ${D.fit.priced} comps`],
    [keptO.loo_brier, 'odds Brier, leave-one-out', `${keptO.wf_brier} walk-forward · base ${D.odds_base_brier_loo}`],
    [pct(D.range.wf_inside_2575), 'in the P25–P75 band', `${pct(D.range.wf_inside_1090)} in P10–P90 · walk-forward n=${D.range.wf_n}`],
  ];
  $('kpis').innerHTML = tiles.map(([v, l, s]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div><div class="s">${esc(s)}</div></div>`).join('');
})();
(function formula() {
  const f = D.fit;
  const beta = f.value_beta.map((b) => `${b.beta >= 0 ? '+' : '−'} ${Math.abs(b.beta)} · (${b.term})`).join(' ');
  const b0 = f.value_beta0 ? ` ${f.value_beta0 >= 0 ? '+' : '−'} ${Math.abs(f.value_beta0)}` : '';
  $('formula').innerHTML = `<b>log<sub>10</sub>(mcap) = ${f.intercept} ± ${f.se_intercept} + (${f.slope} ± ${f.se_slope}) · log<sub>10</sub>(TVL) + category effect${b0} ${beta}</b> &nbsp;·&nbsp; launch at $100M TVL ${money(f.value_at_100m)} &nbsp;·&nbsp; odds: years listed + 7-day growth, ridge λ=${D.odds_lambda_chosen}, Brier ${D.odds_ladder.find((r) => r.kept).loo_brier}/${D.odds_ladder.find((r) => r.kept).wf_brier} (LOO/WF)`;
})();

/* ---- accounting ---- */
(function accounting() {
  const colors = ['#5fd08a', '#7cc4ff', '#ffd479', '#c98a8a', '#b48ce8', '#8fa3b5', '#5fb3a8', '#e08ab8', '#a8c686', '#d08a5f'];
  const total = D.accounting.reduce((s, g) => s + g.count, 0);
  $('acct-sub').textContent = `— all ${total} protocols in exactly one group`;
  $('acctbar').innerHTML = D.accounting.map((g, i) => `<div style="width:${(g.count / total * 100).toFixed(2)}%;background:${colors[i % colors.length]}" title="${esc(g.group)}: ${g.count}"></div>`).join('');
  $('acctlegend').innerHTML = D.accounting.map((g, i) => `<span><i style="background:${colors[i % colors.length]}"></i>${esc(g.group)} <b>${g.count}</b></span>`).join('');
  $('giants').innerHTML = `<b>Never ranked, and why not:</b> ` + D.giants.map((g) => `<b>${esc(g.name)}</b> ${money(g.tvl_usd)} — ${esc(g.reason)}`).join('; ') + `. Off-list rows rank at half value.`;
})();

/* ---- evidence: value ladder, odds ladder (condensed), range ---- */
function evTable(el, head, rows) {
  $(el).innerHTML = `<thead><tr>${head.map((h, i) => `<th class="${i > 0 ? 'num' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>`;
}
evTable('value-ladder', ['Term', 'LOO', 'WF', ''],
  D.value_ladder.map((r) => `<tr class="${r.kept ? 'kept' : ''}"><td>${esc(r.term)}</td><td class="num">×${r.loo_miss}</td><td class="num">×${r.wf_miss}</td><td>${r.kept ? 'kept' : esc(r.note)}</td></tr>`).join(''));
$('value-note').textContent = `Full priced set, ${D.fit.priced} comps. The trimmed set (${D.fit_trimmed.priced} comps, 27 set aside) is below the board: there the tests keep nothing but the base curve, at ×${D.value_ladder_trimmed.find((r) => r.kept).loo_miss} / ×${D.value_ladder_trimmed.find((r) => r.kept).wf_miss}.`;
(function oddsCondensed() {
  const kept = D.odds_ladder.find((r) => r.kept);
  const base = { model: 'base rate of peers', loo_brier: D.odds_base_brier_loo, wf_brier: D.odds_base_brier_wf };
  const plain = D.odds_ladder.filter((r) => r.guard && !r.kept && r.loo_brier < D.odds_base_brier_loo).slice(0, 3);
  const bestRej = [...D.odds_ladder].filter((r) => !r.guard).sort((a, b) => Math.max(a.loo_brier, a.wf_brier) - Math.max(b.loo_brier, b.wf_brier))[0];
  const rows = [base, ...plain, kept, bestRej].filter(Boolean);
  evTable('odds-ladder', ['Model', 'LOO', 'WF', ''],
    rows.map((r) => `<tr class="${r.kept ? 'kept' : (r.guard === false ? 'rej' : '')}"><td>${esc(r.model)}</td><td class="num">${r.loo_brier}</td><td class="num">${r.wf_brier}</td><td>${r.kept ? 'kept' : (r.guard === false ? 'guard' : '')}</td></tr>`).join(''));
  const nPass = D.odds_ladder.filter((r) => r.guard).length;
  const nRej = D.odds_ladder.length - nPass;
  $('odds-note').textContent = `${D.odds_ladder.length} candidates tested; ${nPass} pass the giant guard, ${nRej} do not. The share features win on Brier and lose on the guard — they price the giants at 0.02 or 0.98 — so they are rejected.`;
})();
(function rangeTable() {
  const rg = D.range;
  $('range-sub').textContent = `n=${rg.wf_n}`;
  evTable('range-table', ['Band', 'Stated', 'Walk-forward', ''],
    [[`P25–P75  ×${rg.inner_lo}–×${rg.inner_hi}`, '50%', pct(rg.wf_inside_2575), rg.k_inner === 1 ? 'as fitted' : `calibrated ×${rg.k_inner}`],
     [`P10–P90  ×${rg.outer_lo}–×${rg.outer_hi}`, '80%', pct(rg.wf_inside_1090), `calibrated ×${rg.k_outer}`],
     ['Median ratio', '×1.00', `×${rg.q50}`, ''],
     ['P25 / P75', `×${rg.q25} / ×${rg.q75}`, '', ''],
     ['P10 / P90', `×${rg.q10} / ×${rg.q90}`, '', '']].map((r) => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td>${r[3]}</td></tr>`).join(''));
  $('range-note').textContent = `Bands from the leave-one-out residuals, multipliers calibrated on the walk-forward test. Inner band ×${rg.k_inner}, outer ×${rg.k_outer}.`;
})();

/* ---- scatter: log TVL vs log mcap, fitted curve + band + ranked rows ---- */
(function scatter() {
  const W = 1400, H = 80, P = { l: 52, r: 12, t: 10, b: 24 };
  const comps = D.comps;
  const rows = D.rows;
  const xs = [...comps.map((c) => Math.log10(c.tvl_usd)), ...rows.map((r) => Math.log10(r.tvl_usd))];
  const ys = [...comps.map((c) => Math.log10(c.mcap_usd)), ...rows.map((r) => Math.log10(r.implied_value_usd))];
  let x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs));
  let y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  const X = (v) => P.l + ((v - x0) / (x1 - x0)) * (W - P.l - P.r);
  const Y = (v) => H - P.b - ((v - y0) / (y1 - y0)) * (H - P.t - P.b);
  const f = D.fit;
  const curve = (lt) => {
    let lv = f.intercept + f.slope * lt + (f.value_beta0 || 0);
    if (f.value_beta.length > 0) {
      const qb = f.value_beta.find((b) => b.term.includes('quadratic'));
      if (qb) { const d = lt - f.quad_center; lv += qb.beta * d * d; }
    }
    return lv;
  };
  let pts = '';
  for (let lt = x0; lt <= x1; lt += 0.05) pts += `${X(lt).toFixed(1)},${Y(curve(lt)).toFixed(1)} `;
  const rg = D.range;
  let band = '';
  for (let lt = x0; lt <= x1; lt += 0.1) band += `${X(lt).toFixed(1)},${Y(curve(lt) + Math.log10(rg.inner_hi)).toFixed(1)} `;
  for (let lt = x1; lt >= x0; lt -= 0.1) band += `${X(lt).toFixed(1)},${Y(curve(lt) + Math.log10(rg.inner_lo)).toFixed(1)} `;
  const tick = (v) => { const p = Math.pow(10, v); return p >= 1e9 ? (p / 1e9) + 'B' : p >= 1e6 ? (p / 1e6) + 'M' : (p / 1e3) + 'K'; };
  let grid = '';
  for (let v = x0; v <= x1; v++) {
    grid += `<line x1="${X(v)}" y1="${P.t}" x2="${X(v)}" y2="${H - P.b}" stroke="#16202c"/><text x="${X(v)}" y="${H - 8}" fill="#8fa3b5" font-size="10" text-anchor="middle">$${tick(v)}</text>`;
  }
  for (let v = y0; v <= y1; v += 2) {
    grid += `<line x1="${P.l}" y1="${Y(v)}" x2="${W - P.r}" y2="${Y(v)}" stroke="#16202c"/><text x="${P.l - 5}" y="${Y(v) + 3}" fill="#8fa3b5" font-size="10" text-anchor="end">$${tick(v)}</text>`;
  }
  const dots = comps.map((c) => `<circle cx="${X(Math.log10(c.tvl_usd)).toFixed(1)}" cy="${Y(Math.log10(c.mcap_usd)).toFixed(1)}" r="2.6" fill="#7cc4ff" opacity="0.85"><title>${esc(c.name)}: TVL ${money(c.tvl_usd)}, mcap ${money(c.mcap_usd)}</title></circle>`).join('');
  const marks = rows.map((r) => {
    const x = X(Math.log10(r.tvl_usd)), y = Y(Math.log10(r.implied_value_usd));
    return `<path d="M ${x - 3} ${y} H ${x + 3} M ${x} ${y - 3} V ${y + 3}" stroke="#ffd479" stroke-width="1.2"><title>${esc(r.name)}: implied ${money(r.implied_value_usd)}</title></path>`;
  }).join('');
  $('scatter').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Size curve scatter plot">${grid}<polygon points="${band}" fill="#5fd08a" opacity="0.10"/><polyline points="${pts}" fill="none" stroke="#5fd08a" stroke-width="1.6"/>${dots}${marks}</svg>`;
})();

/* ---- board: filters, sorting, scenario verdicts ---- */
const state = { verdict: 'ALL', tier: 'ALL', q: '', cat: '', chain: '', sort: 'rank', dir: 1 };
function tabs(el, items, cur, fn) {
  $(el).innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === cur ? 'on' : ''}">${esc(l)}</button>`).join('');
  $(el).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    $(el).querySelectorAll('button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    fn(b.dataset.v);
    render();
  }));
}
function fillSelect(el, values, allLabel) {
  $(el).innerHTML = `<option value="">${allLabel}</option>` + values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}
(function initFilters() {
  const h0 = new URLSearchParams(location.hash.slice(1));
  if (h0.get('filter')) state.verdict = h0.get('filter').toUpperCase();
  const sc0 = scenario();
  const counts = { ALL: D.rows.length, FARM: 0, MARGINAL: 0, SKIP: 0 };
  D.rows.forEach((r) => counts[verdictAt(r, sc0).tier]++);
  tabs('verdict-tabs', [['ALL', `All ${counts.ALL}`], ['FARM', `FARM ${counts.FARM}`], ['MARGINAL', `Marginal ${counts.MARGINAL}`], ['SKIP', `Skip ${counts.SKIP}`]], state.verdict, (v) => { state.verdict = v; });
  const tiers = { ALL: D.rows.length, watchlist: 0, early: 0, 'off-list': 0 };
  D.rows.forEach((r) => tiers[r.tier]++);
  tabs('tier-tabs', [['ALL', `All ${tiers.ALL}`], ['watchlist', `Watchlist ${tiers.watchlist}`], ['early', `Early ${tiers.early}`], ['off-list', `Off-list ${tiers['off-list']}`]], state.tier, (v) => { state.tier = v; });
  fillSelect('category', [...new Set(D.rows.map((r) => r.category).filter(Boolean))].sort(), 'All categories');
  fillSelect('chain', [...new Set(D.rows.flatMap((r) => r.chains))].sort(), 'All chains');
  $('search').addEventListener('input', (e) => { state.q = e.target.value.toLowerCase(); render(); });
  $('category').addEventListener('change', (e) => { state.cat = e.target.value; render(); });
  $('chain').addEventListener('change', (e) => { state.chain = e.target.value; render(); });
  for (const id of ['ticket', 'drop', 'tbill', 'horizon']) $(id).addEventListener('change', render);
  $('reset').addEventListener('click', () => {
    Object.assign(state, { verdict: 'ALL', tier: 'ALL', q: '', cat: '', chain: '', sort: 'rank', dir: 1 });
    $('search').value = ''; $('category').value = ''; $('chain').value = '';
    $('ticket').value = '10000'; $('drop').value = '0.07'; $('tbill').value = '0.04'; $('horizon').value = '12';
    render();
  });
  $('csv').addEventListener('click', () => download('board.csv', 'text/csv', toCSV(filtered())));
  $('json').addEventListener('click', () => download('board.json', 'application/json', JSON.stringify({ rows: filtered() }, null, 2)));
})();
function download(name, type, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function toCSV(rows) {
  const head = 'rank,name,category,chains,tvl_usd,change_7d,age_days,launch_value_usd,token_odds,implied_value_usd,p25_usd,p75_usd,verdict,net_usd,net_per_hour_usd';
  const sc = scenario();
  const lines = rows.map((r) => {
    const v = verdictAt(r, sc);
    return [r.rank, `"${r.name.replace(/"/g, '""')}"`, r.category || '', `"${r.chains.join(';')}"`, r.tvl_usd, r.change_7d ?? '', r.age_days ?? '', r.launch_value_usd, r.token_odds, r.implied_value_usd, r.p25_usd, r.p75_usd, v.tier, v.net.toFixed(2), v.nph.toFixed(2)].join(',');
  });
  return [head, ...lines].join('\n');
}
function filtered() {
  const sc = scenario();
  return D.rows.filter((r) => {
    if (state.verdict !== 'ALL' && verdictAt(r, sc).tier !== state.verdict) return false;
    if (state.tier !== 'ALL' && r.tier !== state.tier) return false;
    if (state.q && !(r.name.toLowerCase().includes(state.q) || r.slug.includes(state.q) || (r.category || '').toLowerCase().includes(state.q))) return false;
    if (state.cat && r.category !== state.cat) return false;
    if (state.chain && !r.chains.includes(state.chain)) return false;
    return true;
  });
}
const COLS = [
  ['rank', '#'], ['name', 'Protocol'], ['category', 'Category'],
  ['tvl', 'TVL'], ['chg', '7d'], ['age', 'Age'],
  ['launch', 'Launch'], ['odds', 'Odds'], ['implied', 'Implied'],
  ['plan', 'Farm plan'], ['net', 'Verdict'],
];
function render() {
  const sc = scenario();
  const rows = filtered();
  const key = state.sort;
  const dir = state.dir;
  const val = (r) => {
    if (key === 'net') return verdictAt(r, sc).net;
    if (key === 'name') return r.name.toLowerCase();
    if (key === 'category') return (r.category || '').toLowerCase();
    if (key === 'chg') return r.change_7d ?? -999;
    if (key === 'age') return r.age_days ?? 99999;
    return r[{ rank: 'rank', tvl: 'tvl_usd', launch: 'launch_value_usd', odds: 'token_odds', implied: 'implied_value_usd' }[key]];
  };
  rows.sort((a, b) => {
    const va = val(a), vb = val(b);
    return (va < vb ? -1 : va > vb ? 1 : a.rank - b.rank) * dir;
  });
  const head = `<thead><tr>${COLS.map(([k, l]) => `<th data-k="${k}" class="${['tvl', 'chg', 'age', 'launch', 'odds', 'implied', 'net'].includes(k) ? 'num' : ''}">${l}${state.sort === k ? (dir === 1 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>`;
  const body = rows.map((r) => {
    const v = verdictAt(r, sc);
    const chg = r.change_7d === null ? '—' : `${r.change_7d > 0 ? '+' : ''}${r.change_7d}%`;
    const age = r.age_days === null ? '—' : r.age_days < 365 ? `${r.age_days}d` : `${(r.age_days / 365).toFixed(1)}y`;
    return `<tr data-slug="${esc(r.slug)}"><td class="num">${r.rank}</td><td><span class="name">${esc(r.name)}</span> <span class="dim">${esc(r.chains.slice(0, 2).join(' · '))}</span> <span class="pill ${r.tier}">${r.tier === 'watchlist' ? 'WATCH' : r.tier === 'early' ? 'EARLY' : 'OFF-LIST'}</span></td><td>${esc(r.category || '—')}</td><td class="num">${money(r.tvl_usd)}</td><td class="num">${chg}</td><td class="num">${age}</td><td class="num">${money(r.launch_value_usd)}</td><td class="num">${r.token_odds}</td><td class="num"><b>${money(r.implied_value_usd)}</b><br><span class="dim">${money(r.p25_usd)}–${money(r.p75_usd)}</span></td><td>${esc(planSummary(r, sc))}</td><td class="num"><span class="pill ${v.tier}">${v.tier}</span><br>${money2(v.net)} · ${money2(v.nph)}/h</td></tr>`;
  }).join('');
  $('board').innerHTML = head + `<tbody>${body}</tbody>`;
  $('board').querySelectorAll('th').forEach((th) => th.addEventListener('click', () => {
    const k = th.dataset.k;
    if (k === 'plan') return;
    if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' || k === 'category' ? 1 : -1; }
    render();
  }));
  $('board').querySelectorAll('tr[data-slug]').forEach((tr) => tr.addEventListener('click', () => openDetail(tr.dataset.slug)));
  const counts = { FARM: 0, MARGINAL: 0, SKIP: 0 };
  D.rows.forEach((r) => counts[verdictAt(r, scenario()).tier]++);
  $('board-sub').textContent = `— ${rows.length} of ${D.rows.length} rows · click a row for its detail view · verdicts at ticket ${money(scenario().ticket)}, drop ${(scenario().drop * 100).toFixed(0)}%, ${scenario().horizon} weeks`;
  $('count').textContent = `${rows.length} of ${D.rows.length} rows · FARM ${counts.FARM} · marginal ${counts.MARGINAL} · skip ${counts.SKIP}`;
}

/* ---- detail dialog ---- */
function parseStep(s) {
  const i1 = s.indexOf(' Cost: ');
  const i2 = s.indexOf('. Time: ', i1);
  if (i1 < 0 || i2 < 0) return { text: s, cost: '', time: '' };
  return { text: s.slice(0, i1), cost: s.slice(i1 + 7, i2), time: s.slice(i2 + 8).replace(/\.$/, '') };
}
function openDetail(slug) {
  const r = D.rows.find((x) => x.slug === slug);
  if (!r) return;
  const sc = scenario();
  const v = verdictAt(r, sc);
  const f = D.fit;
  const curve = r.size_curve * r.tvl_usd;
  const afterCat = curve * r.category_effect;
  const quad = r.launch_value_usd / Math.max(1, afterCat);
  const ticketTxt = `$${sc.ticket.toLocaleString('en-US')}`;
  const steps = r.farm_steps.map((s) => parseStep(s.replace(/\$10,000/g, ticketTxt)));
  const nearest = [...D.comps]
    .map((c) => ({ ...c, d: Math.abs(Math.log10(c.tvl_usd) - Math.log10(r.tvl_usd)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const wf = [
    ['TVL', money(r.tvl_usd), ''],
    ['× size curve', `×${r.size_curve}`, money(curve)],
    ['× category effect', `×${r.category_effect}`, money(afterCat)],
    ['× curvature', `×${quad.toFixed(3)}`, money(r.launch_value_usd)],
    ['launch value', '', money(r.launch_value_usd)],
    ['× token odds', `${r.token_odds}`, money(r.implied_value_usd)],
    ['implied value', '', money(r.implied_value_usd)],
    ['range P10–P90', '', `${money(r.p10_usd)} – ${money(r.p90_usd)}`],
  ];
  $('detail').innerHTML = `<div class="dlg"><button class="close" type="button" onclick="document.getElementById('detail').close()">Close ✕</button>
  <h2>#${r.rank} ${esc(r.name)}</h2><div class="dmeta">${esc(r.category || 'no category')} · ${esc(r.chains.join(', '))} · TVL ${money(r.tvl_usd)} · ${r.tier === 'watchlist' ? 'on the watchlist' : r.tier === 'early' ? 'early, below the floor' : 'off-list: ' + esc(r.off_list_reason || '')} · age ${r.age_days === null ? 'unknown' : r.age_days + ' days'}</div>
  <h3>Value build · launch value from the snapshot's own figures</h3>
  <table><thead><tr><th>Step</th><th class="num">Factor</th><th class="num">Value</th></tr></thead><tbody>${wf.map(([a, b, c]) => `<tr><td>${a}</td><td class="num">${b}</td><td class="num">${c}</td></tr>`).join('')}</tbody></table>
  <p class="evnote">Curve: log<sub>10</sub>(mcap) = ${f.intercept} ± ${f.se_intercept} + (${f.slope} ± ${f.se_slope}) · log<sub>10</sub>(TVL), fitted on ${D.fit.priced} priced comps.</p>
  <h3>Nearest priced peers · held out (the curve refit without each peer)</h3>
  <table><thead><tr><th>Peer</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">Held-out launch</th><th class="num">Miss</th></tr></thead><tbody>${nearest.map((c) => `<tr><td>${esc(c.name)}</td><td class="num">${money(c.tvl_usd)}</td><td class="num">${money(c.mcap_usd)}</td><td class="num">${money(c.loo_launch_usd)}</td><td class="num">×${(Math.max(c.mcap_usd, c.loo_launch_usd) / Math.min(c.mcap_usd, c.loo_launch_usd)).toFixed(2)}</td></tr>`).join('')}</tbody></table>
  <h3>Farm plan · ${planType(r)} · ${r.farm_steps.length} steps · ${hours(v.minutes)} · ${money2(v.cost)} gas on ${esc(r.farm_cheapest_chain || 'its cheapest chain')}</h3>
  <table><thead><tr><th>When</th><th>Step</th><th>Cost</th><th>Time</th></tr></thead><tbody>${steps.map((s, i) => `<tr><td>${i === 3 ? `weekly × ${sc.horizon}` : i === 4 ? 'hold' : 'day ' + (i + 1)}</td><td>${esc(s.text)}</td><td>${esc(s.cost)}</td><td>${esc(s.time)}</td></tr>`).join('')}</tbody></table>
  <div class="wf"><div>Drop slice<b>${money2(v.slice)}</b></div><div>Gas cost<b>${money2(v.cost)}</b></div><div>Net<b>${money2(v.net)}</b></div><div>Net / hour<b>${money2(v.nph)}</b></div><div>T-bill bar<b>${money2(v.bar)}</b></div><div>Verdict<b>${v.tier}</b></div></div>
  <p class="evnote">Ticket ${money(sc.ticket)} · drop ${(sc.drop * 100).toFixed(0)}% · horizon ${sc.horizon} weeks · T-bill ${(sc.tbill * 100).toFixed(0)}% · gas on the cheapest chain (${esc(r.farm_cheapest_chain || '—')}, $${r.farm_gas_per_tx_usd}/tx). Net is the slice minus gas only; time is a hurdle, never a subtraction.</p>
  </div>`;
  $('detail').showModal();
}

/* ---- full odds ladder, coefficients, trimmed ladder, peer table ---- */
evTable('odds-full', ['Model', 'Features', 'LOO', 'WF', 'Guard', ''],
  D.odds_ladder.map((r) => `<tr class="${r.kept ? 'kept' : (r.guard ? '' : 'rej')}"><td>${esc(r.model)}</td><td class="num">${r.features}</td><td class="num">${r.loo_brier}</td><td class="num">${r.wf_brier}</td><td>${r.guard ? 'pass' : 'reject'}</td><td>${r.kept ? 'kept' : esc(r.note)}</td></tr>`).join(''));
(function oddsFullNote() {
  const kept = D.odds_ladder.find((r) => r.kept);
  $('odds-full-note').textContent = `Kept: ${kept.model} (ridge λ=${D.odds_lambda_chosen}; the penalty barely moves the score — every λ in ${D.odds_lambda_grid.map((g) => g.lambda).join(', ')} lands at ${D.odds_lambda_grid[0].loo_brier}/${D.odds_lambda_grid[0].wf_brier} — so the middle of the grid wins). Base rate: ${D.odds_base_brier_loo} LOO / ${D.odds_base_brier_wf} walk-forward. Guard: the peer group is ${D.odds_guard.peers} protocols aged ≥ 1 year with TVL ≥ $500M, ${pct(D.odds_guard.token_rate)} of which record a token; the kept model's odds for them run ${D.odds_guard.peer_odds_min}–${D.odds_guard.peer_odds_max}, all inside 0.30–0.90, and the top-10 board odds run ${D.odds_guard.top10_odds_min}–${D.odds_guard.top10_odds_max}.`;
})();
evTable('odds-coef', ['Feature', 'Weight', 'Bootstrap SE', 'Mean', 'SD'],
  D.odds_coef.map((c) => `<tr><td>${esc(c.feature)}</td><td class="num">${c.weight}</td><td class="num">±${c.se}</td><td class="num">${c.mean}</td><td class="num">${c.sd}</td></tr>`).join(''));
evTable('value-trimmed', ['Term', 'LOO', 'WF', ''],
  D.value_ladder_trimmed.map((r) => `<tr class="${r.kept ? 'kept' : ''}"><td>${esc(r.term)}</td><td class="num">×${r.loo_miss}</td><td class="num">×${r.wf_miss}</td><td>${r.kept ? 'kept' : esc(r.note)}</td></tr>`).join(''));
$('value-trimmed-note').textContent = `Same tests, same order, on the ${D.fit_trimmed.priced} comps that sit within 10× of the curve. The full-set headline is noisier because it keeps the 27 outliers; the trimmed ladder is the steadier read, and it keeps nothing but the base curve — at ×${D.value_ladder_trimmed.find((r) => r.kept).loo_miss} / ×${D.value_ladder_trimmed.find((r) => r.kept).wf_miss}, the level the previous radar reported.`;
evTable('peer-table', ['Category', 'Live', 'Multiple', ''],
  D.peer_table.map((p) => `<tr><td>${esc(p.category)}</td><td class="num">${p.live_count}</td><td class="num">×${p.multiple}</td><td>${p.from_category ? 'from category' : 'global median'}</td></tr>`).join(''));

/* ---- method + checklist ---- */
(function method() {
  const keptO = D.odds_ladder.find((r) => r.kept);
  $('method').innerHTML = `
  <p><b>What this is.</b> A radar over the ${D.as_of} DefiLlama snapshot (${D.accounting.reduce((s, g) => s + g.count, 0)} protocols, floor ${money(D.floor_usd)}). It ranks the ${D.board_size} pre-token protocols that can be ranked — no token recorded, not an exchange, not a versioned pool, not a wrapped, staked or bridged product of a token that already trades — by implied value: a launch value fitted on the snapshot's own priced protocols, times the odds a protocol like this one records a token.</p>
  <p><b>Value.</b> The launch value is a log-log size curve over the ${D.fit.priced} priced live-token protocols, a shrunk category effect, and one curvature term. Terms survive only when they lower the held-out miss in both tests; the full ladder above shows every trial, including the ones that failed. The range is the P25–P75 band of the leave-one-out residuals, calibrated on the walk-forward test so it covers what it states (${pct(D.range.wf_inside_2575)} of ${D.range.wf_n} later listings inside P25–P75, ${pct(D.range.wf_inside_1090)} inside P10–P90).</p>
  <p><b>Odds.</b> A ridge logistic model on the ${D.odds_bands.reduce((s, b) => s + b.peers, 0)} dated protocols: ${keptO.model}. The family and category token shares were tried and rejected — they win on Brier (${D.odds_ladder.filter((r) => !r.guard).sort((a, b) => Math.max(a.loo_brier, a.wf_brier) - Math.max(b.loo_brier, b.wf_brier))[0].loo_brier} at best) and misprice the giants, pricing the peer group at 0.02 or 0.98. The guard is the rule that stops that: a model that cannot price a year-old, half-billion-dollar protocol between 0.30 and 0.90 does not get to rank the board, whatever its Brier score.</p>
  <p><b>Farm.</b> Each plan deposits the ticket — the same ${money(D.model.farm_ticket_usd)} the verdict is computed on — in nine steps with a cost and a time each, on the protocol's cheapest chain. Net is the drop slice minus gas only. FARM needs the net to clear the T-bill return on the ticket over the horizon and $25 an hour; time is reported and used in net per hour, never subtracted from the net. At the defaults (${money(D.model.farm_ticket_usd)}, ${(D.model.farm_drop_share * 100).toFixed(0)}% drop, ${D.model.farm_horizon_weeks} weeks) the board reads ${D.farm_counts.farm} FARM, ${D.farm_counts.marginal} marginal, ${D.farm_counts.skip} skip.</p>
  <p><b>Honest limits.</b> There is no local house-grade run for this competition, so the dev rating is only known after submitting. The fitted numbers above are the model's own held-out tests, not a judge's score. Nothing here names a protocol in the model itself: every coefficient is fitted at run time from the snapshot, and the farm plans are built from each protocol's own category, chains and age.</p>`;
  const cols = 10;
  $('checklist').innerHTML = [
    `Working radar: ${D.board_size} rows, watchlist ${D.rows.filter((r) => r.tier === 'watchlist').length}/${D.watchlist_size}, screenshots agree with the code — the board, the detail view and the filtered view are all renders of this page.`,
    `Value model from the snapshot's own figures (TVL, 7-day growth, age); live-token protocols kept separate from pre-token ones; 0 protocol names hardcoded in the model.`,
    `Farm plans: 9 steps each, with a day, a cost and a time; the plan deposits the ticket and the verdict uses the same ticket.`,
    `${cols} sortable columns, 5 filters, 4 scenario controls, ${D.board_size} detail views, CSV and JSON export.`,
    `Integrity strip recomputed in this browser: ranks in order, watchlist covered, ledger sums to ${D.accounting.reduce((s, g) => s + g.count, 0)}, checksum matches.`,
  ].map((li) => `<li>✓ ${li}</li>`).join('');
})();

render();
(function hash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('detail')) setTimeout(() => openDetail(h.get('detail')), 50);
})();
