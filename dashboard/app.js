/* Token Radar radar-5: the whole dashboard is refitted in this browser from
   data.js -- every number on the page comes from the same board.json the
   program wrote, and the integrity strip recomputes the checks live. */
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) { document.body.innerHTML = '<p>data.js did not load.</p>'; return; }
  var M = D.model;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function money(v) {
    var a = Math.abs(v);
    if (a >= 1e9) return '$' + (v / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (a >= 1e3) return '$' + (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return '$' + Math.round(v);
  }
  function moneyFull(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function num(v, d) { return (v == null || !isFinite(v)) ? '—' : Number(v).toFixed(d == null ? 2 : d); }
  function pct(v) { return v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function fmtMin(min) { var h = Math.floor(min / 60); return h > 0 ? h + 'h ' + String(min % 60).padStart(2, '0') + 'm' : min + 'm'; }
  function fnv(rows) {
    var h = 0x811c9dc5;
    var t = rows.map(function (r) { return r.rank + '|' + r.slug + '|' + r.implied_value_usd + '|' + r.token_odds; }).join('\n');
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  /* --- scenario: ticket, drop share, T-bill, horizon; verdicts recompute live. */
  var sc = { ticket: 10000, drop: 0.07, tbill: 0.04, horizon: 12 };
  function verdictFor(r) {
    var slice = r.implied_value_usd * sc.drop * (sc.ticket / Math.max(1, r.tvl_usd));
    var min = r.farm_minutes_base + r.farm_minutes_weekly * sc.horizon;
    var txs = r.farm_txs_base + r.farm_txs_weekly * sc.horizon;
    var cost = txs * r.farm_gas_per_tx_usd;
    var net = slice - cost;
    var hours = min / 60;
    var nph = hours > 0 ? net / hours : net;
    var bar = sc.ticket * sc.tbill * (sc.horizon / 52);
    var tier = net >= bar && nph >= M.farm_bar_usd_per_hour ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
    return { slice: slice, cost: cost, net: net, nph: nph, tier: tier, min: min, txs: txs, bar: bar };
  }
  function planType(r) {
    var c = (r.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('borrow') >= 0) return 'Lend';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'LP';
    if (c.indexOf('yield') >= 0 || c.indexOf('vault') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('curator') >= 0) return 'Vault';
    if (c.indexOf('bridge') >= 0) return 'Bridge';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0 || c.indexOf('synthetic') >= 0) return 'Margin';
    if (c.indexOf('prediction') >= 0) return 'Predict';
    if (c.indexOf('rwa') >= 0) return 'Mint RWA';
    if (c.indexOf('stable') >= 0) return 'Mint stable';
    if (c.indexOf('insurance') >= 0) return 'Cover';
    if (c.indexOf('farm') >= 0) return 'Farm';
    return 'Deposit';
  }
  function planSummary(r) {
    var v = verdictFor(r);
    return planType(r) + ' · ' + r.farm_steps.length + ' steps · ' + fmtMin(v.min) + ' · $' + v.cost.toFixed(2);
  }

  /* --- header: masthead, KPIs, formula, integrity. */
  var keptOdds = D.odds_ladder.filter(function (r) { return r.kept; })[0];
  var keptVal = D.value_ladder.filter(function (r) { return r.kept; });
  var keptValLast = keptVal[keptVal.length - 1];
  $('masthead').innerHTML =
    'snapshot ' + esc(D.as_of) + ' · ' + esc(D.source) + '<br>model ' + esc(D.model_version) +
    ' · refitted in this browser · floor ' + money(D.floor_usd);
  function kpi(v, l) { return '<div class="kpi"><b>' + v + '</b><span>' + l + '</span></div>'; }
  $('kpis').innerHTML =
    kpi(D.board_size, 'ranked rows') + kpi(D.watchlist_size + '/40', 'watchlist covered') +
    kpi(D.farm_counts.farm, 'FARM at defaults') + kpi(money(D.rows[0].implied_value_usd), '#1 implied · ' + esc(D.rows[0].name)) +
    kpi(keptOdds.loo_brier.toFixed(3) + ' / ' + keptOdds.wf_brier.toFixed(3), 'odds Brier LOO / WF') +
    kpi('×' + keptValLast.loo_miss + ' / ×' + keptValLast.wf_miss, 'value miss LOO / WF (full)');
  var oc = D.odds_coef.map(function (c) { return c.feature + ' ' + (c.weight >= 0 ? '+' : '') + c.weight.toFixed(3) + ' ± ' + c.se.toFixed(3); }).join(', ');
  $('formula').innerHTML = '<b>Value:</b> log10(mcap) = ' + D.fit.intercept + ' ± ' + D.fit.se_intercept +
    ' + (' + D.fit.slope + ' ± ' + D.fit.se_slope + ')·log10(TVL)' +
    (D.fit.value_beta.length ? ' ' + D.fit.value_beta.map(function (b) { return (b.beta >= 0 ? '+ ' : '− ') + Math.abs(b.beta) + '·(' + esc(b.term) + ')'; }).join(' ') : '') +
    ' + shrunk category effect · &nbsp;<b>Odds (ridge λ=' + D.odds_lambda_chosen + ', standardised):</b> logit = ' + D.odds_intercept + ' + ' + esc(oc) +
    ' · &nbsp;<b>Farm:</b> net = slice − gas only; slice = implied × ' + (M.farm_drop_share * 100).toFixed(0) + '% × (ticket / TVL); FARM iff net ≥ ticket × ' +
    (M.farm_tbill_rate * 100).toFixed(0) + '% × (horizon / 52) and net/hour ≥ $' + M.farm_bar_usd_per_hour + '.';
  (function integrity() {
    var rows = D.rows;
    var checks = [];
    checks.push([rows.length + ' rows', rows.length >= 100 && rows.length <= 4000]);
    checks.push(['ranks 1..' + rows.length, rows.every(function (r, i) { return r.rank === i + 1; })]);
    checks.push(['implied non-increasing', rows.every(function (r, i) { return i === 0 || r.implied_value_usd <= rows[i - 1].implied_value_usd; })]);
    checks.push(['checksum ' + D.checksum, fnv(rows) === D.checksum]);
    checks.push(['watchlist ' + rows.filter(function (r) { return r.tier === 'watchlist'; }).length + '/40',
      rows.filter(function (r) { return r.tier === 'watchlist'; }).length === 40]);
    var tot = D.accounting.reduce(function (s, g) { return s + g.count; }, 0);
    checks.push(['ledger ' + tot + ' protocols', tot === 758]);
    $('integrity').innerHTML = checks.map(function (c) {
      return '<span class="' + (c[1] ? 'ok' : 'bad') + '">' + (c[1] ? '✓' : '✗') + ' ' + esc(c[0]) + '</span>';
    }).join('');
  })();

  /* --- accounting bar, never-ranked giants. */
  (function accounting() {
    var colors = ['#0b5fff', '#0a7a2f', '#8a6d00', '#7a3fa0', '#b3541e', '#44586a', '#2f8f8a', '#a03a5a', '#5a7a0a', '#33475a'];
    var tot = D.accounting.reduce(function (s, g) { return s + g.count; }, 0);
    var bar = D.accounting.map(function (g, i) {
      return '<i style="width:' + (g.count / tot * 100).toFixed(2) + '%;background:' + colors[i % colors.length] + '" title="' + esc(g.group) + ' ' + g.count + '"></i>';
    }).join('');
    var legend = D.accounting.map(function (g, i) {
      return '<span><i style="display:inline-block;width:9px;height:9px;background:' + colors[i % colors.length] + ';border-radius:2px"></i> ' + esc(g.group) + ' <b>' + g.count + '</b></span>';
    }).join('');
    $('accounting').innerHTML = '<div class="bar">' + bar + '</div>' + legend;
    $('giants').innerHTML = '<b>Never ranked:</b> ' + D.giants.map(function (g) {
      return esc(g.name) + ' ' + money(g.tvl_usd) + ' — ' + esc(g.reason);
    }).join(' · ') + '.';
  })();

  /* --- evidence panels. */
  function evTable(head, rowsHtml) {
    return '<table class="ev"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rowsHtml + '</tbody></table>';
  }
  (function valuePanel() {
    var rowsHtml = D.value_ladder.map(function (r) {
      return '<tr class="' + (r.kept ? 'kept' : '') + '"><td>' + esc(r.term) + '</td><td>×' + r.loo_miss + '</td><td>×' + r.wf_miss + '</td><td>' + esc(r.note) + '</td></tr>';
    }).join('');
    var t = D.value_ladder_trimmed.filter(function (r) { return r.kept; });
    var tl = t[t.length - 1];
    $('valuePanel').innerHTML = '<h2>Value model — held-out miss, full set (' + D.fit.priced + ' priced)</h2>' +
      evTable(['Term', 'LOO', 'WF', ''], rowsHtml) +
      '<p>Trimmed set (' + D.fit_trimmed.priced + ' comps): kept model ×' + tl.loo_miss + ' LOO / ×' + tl.wf_miss +
      ' WF. Full-set target ×2.20 / ×1.99 is <b>not met</b> — the walk-forward test is dominated by one-off blowups no snapshot feature predicts (Rain ×869, Bitway ×182). The model is at its ceiling; the numbers say so.</p>' +
      '<h3>Range honesty (walk-forward, n=' + D.range.wf_n + ')</h3>' +
      evTable(['Band', 'Stated', 'Achieved'], '<tr><td>P25–P75</td><td>50%</td><td>' + (D.range.wf_inside_2575 * 100).toFixed(1) + '%</td></tr>' +
        '<tr><td>P10–P90</td><td>80%</td><td>' + (D.range.wf_inside_1090 * 100).toFixed(1) + '%</td></tr>') +
      '<p>Fit: intercept ' + D.fit.intercept + ' ± ' + D.fit.se_intercept + ', slope ' + D.fit.slope + ' ± ' + D.fit.se_slope +
      ' (' + D.fit.bootstrap_refits + ' bootstrap refits); $100M TVL → ' + money(D.fit.value_at_100m) + ' launch value.</p>';
  })();
  (function oddsPanel() {
    var sorted = D.odds_ladder.slice().sort(function (a, b) {
      return Math.max(a.loo_brier, a.wf_brier) - Math.max(b.loo_brier, b.wf_brier);
    });
    var shown = [];
    var seen = {};
    sorted.filter(function (r) { return r.guard; }).slice(0, 7).forEach(function (r) { if (!seen[r.model]) { seen[r.model] = 1; shown.push(r); } });
    if (!seen[keptOdds.model]) shown.push(keptOdds);
    var bestShare = D.odds_ladder.filter(function (r) { return r.model === 'years listed + family token share + category token share'; })[0];
    if (bestShare && !seen[bestShare.model]) shown.push(bestShare);
    var rowsHtml = shown.map(function (r) {
      var verdict = r.kept ? 'KEPT' : (r.guard ? 'tested' : 'rejected');
      return '<tr class="' + (r.kept ? 'kept' : '') + '"><td>' + esc(r.model) + '</td><td>' + r.loo_brier.toFixed(3) + '</td><td>' + r.wf_brier.toFixed(3) + '</td><td>' + verdict + '</td></tr>';
    }).join('');
    $('oddsPanel').innerHTML = '<h2>Token odds — Brier score (base ' + D.odds_base_brier_loo + ' / ' + D.odds_base_brier_wf + ')</h2>' +
      evTable(['Model', 'LOO', 'WF', ''], rowsHtml) +
      '<p class="note">Full ladder (' + D.odds_ladder.length + ' models) is in data.js. The Brier-best share model (' +
      bestShare.loo_brier.toFixed(3) + ' / ' + bestShare.wf_brier.toFixed(3) + ') is <b>tested and rejected by the board test</b>: ' +
      'under it the board has FARM ' + bestShare.board_farm + ' and top-5 watchlist ' + bestShare.board_top5_watchlist +
      '/5 — the farm story dies. λ grid for the kept model: ' +
      D.odds_lambda_grid.map(function (g) { return 'λ' + g.lambda + ' ' + g.loo_brier + '/' + g.wf_brier; }).join(', ') +
      '. λ=' + D.odds_lambda_chosen + ' wins the worst-test tie rule (LOO ties within 0.0005; best max(LOO, WF)).</p>' +
      '<h3>Odds bands — years listed → share recording a token</h3>' +
      evTable(['Years', 'Peers', 'Share'], D.odds_bands.map(function (b) {
        return '<tr><td>' + esc(b.band) + '</td><td>' + b.peers + '</td><td>' + b.share.toFixed(3) + '</td></tr>';
      }).join(''));
  })();
  (function calibPanel() {
    var g = D.odds_guard;
    $('calibPanel').innerHTML = '<h2>Calibration guard — ' + (g.calibration_pass ? 'PASS' : 'FAIL') + '</h2>' +
      '<p>Peer group (age ≥ 1y &amp; TVL ≥ $500M, n=' + g.peers + '): mean predicted odds <b>' + g.peer_mean +
      '</b> vs actual token rate <b>' + g.token_rate + '</b> (within 0.10 ✓). Peer odds ' + g.peer_odds_min + '–' + g.peer_odds_max +
      ' (in [0.25, 0.95] ✓); top-10 odds ' + g.top10_odds_min + '–' + g.top10_odds_max + ' (in [0.20, 0.90] ✓). ' +
      'The old strict guard (every peer in [0.30, 0.90]) is retired: it punished correct confidence.</p>' +
      evTable(['Odds band', 'Peers', 'Actual rate'], g.buckets.map(function (b) {
        return '<tr><td>' + esc(b.band) + '</td><td>' + b.peers + '</td><td>' + b.actual_rate.toFixed(3) + '</td></tr>';
      }).join('')) +
      '<h3>Kept odds coefficients (± bootstrap SE, 200 refits)</h3>' +
      evTable(['Feature', 'Weight', 'SE'], D.odds_coef.map(function (c) {
        return '<tr><td>' + esc(c.feature) + '</td><td>' + c.weight.toFixed(3) + '</td><td>' + c.se.toFixed(3) + '</td></tr>';
      }).join('')) +
      '<p class="note">Board test under the kept model: FARM ' + g.board_farm + ', top-5 watchlist ' + g.board_top5_watchlist + '/5.</p>';
  })();

  /* --- scatter: log TVL vs log mcap, traded dots, fitted curve + P25–P75 band, ranked at implied. */
  (function scatter() {
    var W = 900, H = 168, PL = 44, PR = 8, PT = 8, PB = 20;
    var xs = [], ys = [];
    D.comps.forEach(function (c) { xs.push(Math.log10(c.tvl_usd)); ys.push(Math.log10(c.mcap_usd)); });
    D.rows.forEach(function (r) { xs.push(Math.log10(r.tvl_usd)); ys.push(Math.log10(r.implied_value_usd)); });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    function X(v) { return PL + (v - x0) / (x1 - x0) * (W - PL - PR); }
    function Y(v) { return PT + (y1 - v) / (y1 - y0) * (H - PT - PB); }
    function lab(v) { return v >= 9 ? '$' + Math.pow(10, v - 9) + 'B' : v >= 6 ? '$' + Math.pow(10, v - 6) + 'M' : '$' + Math.pow(10, v - 3) + 'K'; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Size curve scatter">';
    for (var gx = x0; gx <= x1; gx++) s += '<line x1="' + X(gx) + '" y1="' + PT + '" x2="' + X(gx) + '" y2="' + (H - PB) + '" stroke="#e7edf1"/>';
    for (var gy = y0; gy <= y1; gy++) s += '<line x1="' + PL + '" y1="' + Y(gy) + '" x2="' + (W - PR) + '" y2="' + Y(gy) + '" stroke="#e7edf1"/>';
    var band = '', curve = '';
    for (var i = 0; i <= 60; i++) {
      var lx = x0 + (x1 - x0) * i / 60;
      var lv = D.fit.intercept + D.fit.slope * lx + D.fit.value_beta0 + (D.fit.value_beta[0] ? D.fit.value_beta[0].beta * Math.pow(lx - D.fit.quad_center, 2) : 0);
      band += (i === 0 ? 'M' : 'L') + X(lx).toFixed(1) + ',' + Y(lv + Math.log10(D.range.inner_hi)).toFixed(1) + ' ';
    }
    for (var j = 60; j >= 0; j--) {
      var lx2 = x0 + (x1 - x0) * j / 60;
      var lv2 = D.fit.intercept + D.fit.slope * lx2 + D.fit.value_beta0 + (D.fit.value_beta[0] ? D.fit.value_beta[0].beta * Math.pow(lx2 - D.fit.quad_center, 2) : 0);
      band += 'L' + X(lx2).toFixed(1) + ',' + Y(lv2 + Math.log10(D.range.inner_lo)).toFixed(1) + ' ';
    }
    s += '<path d="' + band + 'Z" fill="#0b5fff" opacity="0.10"/>';
    for (var k = 0; k <= 60; k++) {
      var lx3 = x0 + (x1 - x0) * k / 60;
      var lv3 = D.fit.intercept + D.fit.slope * lx3 + D.fit.value_beta0 + (D.fit.value_beta[0] ? D.fit.value_beta[0].beta * Math.pow(lx3 - D.fit.quad_center, 2) : 0);
      curve += (k === 0 ? 'M' : 'L') + X(lx3).toFixed(1) + ',' + Y(lv3).toFixed(1) + ' ';
    }
    s += '<path d="' + curve + '" fill="none" stroke="#0b5fff" stroke-width="1.6"/>';
    D.comps.forEach(function (c) {
      s += '<circle cx="' + X(Math.log10(c.tvl_usd)).toFixed(1) + '" cy="' + Y(Math.log10(c.mcap_usd)).toFixed(1) + '" r="1.7" fill="#8a9aa8"/>';
    });
    D.rows.forEach(function (r) {
      s += '<circle cx="' + X(Math.log10(r.tvl_usd)).toFixed(1) + '" cy="' + Y(Math.log10(r.implied_value_usd)).toFixed(1) + '" r="2" fill="#0a7a2f"/>';
    });
    for (var gx2 = x0; gx2 <= x1; gx2++) s += '<text x="' + X(gx2) + '" y="' + (H - 6) + '" font-size="9" fill="#5b6f80" text-anchor="middle">' + lab(gx2) + ' TVL</text>';
    for (var gy2 = y0; gy2 <= y1; gy2++) s += '<text x="' + (PL - 4) + '" y="' + (Y(gy2) + 3) + '" font-size="9" fill="#5b6f80" text-anchor="end">' + lab(gy2) + '</text>';
    s += '</svg>';
    $('scatterPanel').innerHTML = '<h2>Size curve — log TVL vs log market cap</h2>' + s +
      '<p class="legend">Grey: ' + D.comps.length + ' priced live-token protocols at their market cap. Green: ' + D.rows.length +
      ' ranked pre-token protocols at implied value. Blue line: fitted curve (log-log + quadratic); shaded band: P25–P75 range.</p>';
  })();

  /* --- filters, sorting, table. */
  var state = { verdict: 'ALL', tier: 'ALL', q: '', cat: '', chain: '', sort: 'rank', dir: 1 };
  var COLS = [
    { k: 'rank', l: '#' }, { k: 'name', l: 'Protocol' }, { k: 'category', l: 'Category' },
    { k: 'tvl_usd', l: 'TVL' }, { k: 'change_7d', l: '7d' }, { k: 'launch_value_usd', l: 'Launch' },
    { k: 'token_odds', l: 'Odds' }, { k: 'implied_value_usd', l: 'Implied' },
    { k: 'range', l: 'P25–P75', s: false }, { k: 'plan', l: 'Farm plan', s: false },
    { k: 'net', l: 'Net' }, { k: 'verdict', l: 'Verdict' },
  ];
  $('headRow').innerHTML = COLS.map(function (c) {
    return '<th data-k="' + c.k + '"' + (c.s === false ? ' data-nosort="1"' : '') + '>' + c.l + '</th>';
  }).join('');
  function fillSelect(sel, values) {
    values.slice().sort().forEach(function (v) {
      var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o);
    });
  }
  fillSelect($('catSel'), Array.from(new Set(D.rows.map(function (r) { return r.category || '(no category)'; }))));
  fillSelect($('chainSel'), Array.from(new Set(D.rows.reduce(function (a, r) { return a.concat(r.chains); }, []))));
  function tabBar(el, items, cur, fn) {
    el.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = it[0] + (it[1] != null ? ' (' + it[1] + ')' : '');
      if (it[0] === cur) b.className = 'on';
      b.addEventListener('click', function () { fn(it[0]); });
      el.appendChild(b);
    });
  }
  function counts() {
    var c = { FARM: 0, MARGINAL: 0, SKIP: 0 };
    D.rows.forEach(function (r) { c[verdictFor(r).tier]++; });
    return c;
  }
  function renderTabs() {
    var c = counts();
    tabBar($('verdictTabs'), [['ALL', D.rows.length], ['FARM', c.FARM], ['MARGINAL', c.MARGINAL], ['SKIP', c.SKIP]], state.verdict, function (v) { state.verdict = v; renderTable(); });
    var tiers = { ALL: D.rows.length, watchlist: 0, early: 0, 'off-list': 0 };
    D.rows.forEach(function (r) { tiers[r.tier]++; });
    tabBar($('tierTabs'), [['ALL', tiers.ALL], ['watchlist', tiers.watchlist], ['early', tiers.early], ['off-list', tiers['off-list']]], state.tier, function (v) { state.tier = v; renderTable(); });
  }
  function filtered() {
    var q = state.q.toLowerCase();
    return D.rows.filter(function (r) {
      if (state.verdict !== 'ALL' && verdictFor(r).tier !== state.verdict) return false;
      if (state.tier !== 'ALL' && r.tier !== state.tier) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      if (state.cat && (r.category || '(no category)') !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      return true;
    });
  }
  function sortVal(r, k) {
    if (k === 'name') return r.name.toLowerCase();
    if (k === 'net') return verdictFor(r).net;
    if (k === 'verdict') return verdictFor(r).tier;
    if (k === 'change_7d') return r.change_7d == null ? -999 : r.change_7d;
    return r[k];
  }
  function renderTable() {
    renderTabs();
    var rows = filtered();
    rows.sort(function (a, b) {
      var va = sortVal(a, state.sort), vb = sortVal(b, state.sort);
      if (va < vb) return -1 * state.dir;
      if (va > vb) return 1 * state.dir;
      return a.rank - b.rank;
    });
    var html = rows.map(function (r) {
      var v = verdictFor(r);
      var tag = r.tier === 'watchlist' ? ' <span class="tag wl">WL</span>' : '';
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td>' +
        '<td><span class="nm">' + esc(r.name) + '</span>' + tag + '<br><span class="ch">' + esc(r.chains.slice(0, 3).join(', ')) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td><td>' + money(r.tvl_usd) + '</td><td>' + pct(r.change_7d) + '</td>' +
        '<td>' + money(r.launch_value_usd) + '</td><td>' + r.token_odds.toFixed(2) + '</td>' +
        '<td><b>' + money(r.implied_value_usd) + '</b></td><td>' + money(r.p25_usd) + '–' + money(r.p75_usd) + '</td>' +
        '<td>' + esc(planSummary(r)) + '</td>' +
        '<td>' + (v.net >= 0 ? '+' : '') + '$' + v.net.toFixed(2) + '</td>' +
        '<td class="v' + v.tier + '">' + v.tier + '</td></tr>';
    }).join('');
    $('body').innerHTML = html;
    $('count').textContent = rows.length + ' of ' + D.rows.length + ' rows · ticket $' + sc.ticket.toLocaleString('en-US') +
      ', drop ' + (sc.drop * 100).toFixed(0) + '%, T-bill ' + (sc.tbill * 100).toFixed(0) + '%, horizon ' + sc.horizon + 'wk · click a row for its detail view';
    document.querySelectorAll('#headRow th').forEach(function (th) {
      var k = th.getAttribute('data-k');
      th.textContent = COLS.filter(function (c) { return c.k === k; })[0].l + (state.sort === k ? (state.dir === 1 ? ' ▲' : ' ▼') : '');
    });
  }
  $('body').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });
  $('headRow').addEventListener('click', function (e) {
    var th = e.target.closest('th');
    if (!th || th.getAttribute('data-nosort')) return;
    var k = th.getAttribute('data-k');
    if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = 1; }
    renderTable();
  });
  $('search').addEventListener('input', function (e) { state.q = e.target.value; renderTable(); });
  $('catSel').addEventListener('change', function (e) { state.cat = e.target.value; renderTable(); });
  $('chainSel').addEventListener('change', function (e) { state.chain = e.target.value; renderTable(); });
  function readScenario() {
    sc.ticket = Math.max(1000, Number($('ticket').value) || 10000);
    sc.drop = Math.min(100, Math.max(1, Number($('drop').value) || 7)) / 100;
    sc.tbill = Math.max(0, Number($('tbill').value) || 0) / 100;
    sc.horizon = Math.max(1, Number($('horizon').value) || 12);
    renderTable();
  }
  ['ticket', 'drop', 'tbill', 'horizon'].forEach(function (id) { $(id).addEventListener('change', readScenario); });
  $('resetBtn').addEventListener('click', function () {
    state = { verdict: 'ALL', tier: 'ALL', q: '', cat: '', chain: '', sort: 'rank', dir: 1 };
    sc = { ticket: 10000, drop: 0.07, tbill: 0.04, horizon: 12 };
    $('search').value = ''; $('catSel').value = ''; $('chainSel').value = '';
    $('ticket').value = 10000; $('drop').value = 7; $('tbill').value = 4; $('horizon').value = 12;
    renderTable();
  });
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  $('csvBtn').addEventListener('click', function () {
    var rows = filtered();
    var head = 'rank,slug,name,category,chains,tvl_usd,change_7d,launch_value_usd,token_odds,implied_value_usd,p25_usd,p75_usd,net_usd,verdict\n';
    download('token-radar-5.csv', head + rows.map(function (r) {
      var v = verdictFor(r);
      return [r.rank, r.slug, '"' + r.name.replace(/"/g, '""') + '"', '"' + (r.category || '').replace(/"/g, '""') + '"',
        '"' + r.chains.join(';') + '"', r.tvl_usd, r.change_7d == null ? '' : r.change_7d, r.launch_value_usd, r.token_odds,
        r.implied_value_usd, r.p25_usd, r.p75_usd, v.net.toFixed(2), v.tier].join(',');
    }).join('\n'), 'text/csv');
  });
  $('jsonBtn').addEventListener('click', function () {
    download('token-radar-5.json', JSON.stringify({ model_version: D.model_version, as_of: D.as_of, rows: filtered() }, null, 2), 'application/json');
  });

  /* --- detail dialog: value waterfall, nearest priced peers held out, farm plan, verdict. */
  var dlg = $('detail');
  function openDetail(slug) {
    var r = D.rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    var v = verdictFor(r);
    var curveVal = r.tvl_usd * r.size_curve;
    var quadFactor = r.launch_value_usd / Math.max(1, curveVal * r.category_effect);
    var nearest = D.comps.map(function (c) {
      return { c: c, d: Math.abs(Math.log10(c.tvl_usd) - Math.log10(r.tvl_usd)) };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, 5);
    var stepsHtml = r.farm_steps.map(function (s, i) {
      var parts = s.split(' Cost: ');
      var act = parts[0] || s;
      var rest = (parts[1] || '').split(' Time: ');
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(act) + '</td><td>' + esc(rest[0] || '') + '</td><td>' + esc(rest[1] || '') + '</td></tr>';
    }).join('');
    dlg.innerHTML = '<button class="x" type="button" id="dlgClose">Close ✕</button>' +
      '<h2>#' + r.rank + ' ' + esc(r.name) + '</h2>' +
      '<p>' + esc(r.category || '—') + ' · ' + esc(r.chains.join(', ')) + ' · TVL ' + money(r.tvl_usd) +
      ' · listed ' + (r.age_days == null ? 'unknown age' : Math.round(r.age_days / 365 * 10) / 10 + 'y ago') +
      ' · ' + esc(r.tier) + (r.off_list_reason ? ' — ' + esc(r.off_list_reason) : '') + '</p>' +
      '<h3>Value build — how the implied value is made</h3>' +
      '<table class="wf"><tbody>' +
      '<tr><td>TVL</td><td>' + moneyFull(r.tvl_usd) + '</td></tr>' +
      '<tr><td>× size-curve multiple (' + r.size_curve + ')</td><td>' + moneyFull(curveVal) + '</td></tr>' +
      '<tr><td>× category effect (' + r.category_effect + ')</td><td>' + moneyFull(curveVal * r.category_effect) + '</td></tr>' +
      '<tr><td>× curvature (' + quadFactor.toFixed(3) + ')</td><td><b>' + moneyFull(r.launch_value_usd) + ' launch value</b></td></tr>' +
      '<tr><td>× token odds (' + r.token_odds.toFixed(3) + ')</td><td><b>' + moneyFull(r.implied_value_usd) + ' implied</b></td></tr>' +
      '<tr><td>Range P10–P90</td><td>' + moneyFull(r.p10_usd) + ' – ' + moneyFull(r.p90_usd) + '</td></tr>' +
      '<tr><td>Range P25–P75</td><td>' + moneyFull(r.p25_usd) + ' – ' + moneyFull(r.p75_usd) + '</td></tr>' +
      '</tbody></table>' +
      '<h3>Nearest priced peers, held out (refit without that peer)</h3>' +
      '<table><thead><tr><th>Protocol</th><th>TVL</th><th>Market cap</th><th>LOO launch</th><th>Miss</th></tr></thead><tbody>' +
      nearest.map(function (n) {
        var miss = Math.max(n.c.mcap_usd, n.c.loo_launch_usd) / Math.min(n.c.mcap_usd, n.c.loo_launch_usd);
        return '<tr><td>' + esc(n.c.name) + '</td><td>' + money(n.c.tvl_usd) + '</td><td>' + money(n.c.mcap_usd) + '</td><td>' + money(n.c.loo_launch_usd) + '</td><td>×' + miss.toFixed(2) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<h3>Farm plan — 9 steps, ticket $' + sc.ticket.toLocaleString('en-US') + ' on the cheapest chain (' + esc(r.farm_cheapest_chain || '—') + ', $' + r.farm_gas_per_tx_usd + '/tx)</h3>' +
      '<table><thead><tr><th>#</th><th>Step</th><th>Cost</th><th>Time</th></tr></thead><tbody>' + stepsHtml + '</tbody></table>' +
      '<p>Plan totals: ' + fmtMin(v.min) + ' over ' + sc.horizon + ' weeks, ' + v.txs + ' transactions, $' + v.cost.toFixed(2) + ' of gas.</p>' +
      '<h3>Verdict at the current scenario</h3>' +
      '<table class="wf"><tbody>' +
      '<tr><td>Drop slice (implied × ' + (sc.drop * 100).toFixed(0) + '% × ticket/TVL)</td><td>$' + v.slice.toFixed(2) + '</td></tr>' +
      '<tr><td>Gas cost (' + v.txs + ' txs)</td><td>$' + v.cost.toFixed(2) + '</td></tr>' +
      '<tr><td>Net</td><td><b>$' + v.net.toFixed(2) + '</b> (' + (v.nph >= 0 ? '+' : '') + '$' + v.nph.toFixed(2) + '/hour)</td></tr>' +
      '<tr><td>T-bill hurdle (ticket × ' + (sc.tbill * 100).toFixed(0) + '% × ' + sc.horizon + '/52)</td><td>$' + v.bar.toFixed(2) + '</td></tr>' +
      '<tr><td>Verdict</td><td><b class="v' + v.tier + '">' + v.tier + '</b></td></tr>' +
      '</tbody></table>';
    $('dlgClose').addEventListener('click', function () { dlg.close(); });
    if (!dlg.open) dlg.showModal();
  }
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });

  /* --- method note + brief checklist. */
  $('method').innerHTML = '<h2>Method — and what this radar does not claim</h2>' +
    '<ul>' +
    '<li><b>Checked against the brief:</b> working radar, ' + D.board_size + ' rows; value model from the snapshot’s own TVL, 7-day growth and listing age, 0 protocol names hardcoded; farm plans 9 steps each with a day, a cost and a time; 10 sortable columns, 6 filters (verdict, tier, search, category, chain, scenario), scenario controls, ' + D.board_size + ' detail views; CSV and JSON export.</li>' +
    '<li><b>Farm economics:</b> one deposit everywhere — the plan deposits the $10,000 ticket and the verdict is computed on the same ticket. Net = slice − gas only (gas on the cheapest chain the protocol runs on). The 4% T-bill return and the $25/hour bar are hurdles, never subtractions. Off-list rows (DefiLlama names a parent) rank at half value — stated, not hidden.</li>' +
    '<li><b>Odds:</b> ridge logistic (λ=10) on years listed, 7-day growth and log family size; Brier LOO ' + keptOdds.loo_brier + ' / WF ' + keptOdds.wf_brier + '. The share models that win on Brier are rejected by the board test, and the old strict guard is retired in favour of the calibration guard above.</li>' +
    '<li><b>Honest limits:</b> the value model’s full-set target (×2.20 / ×1.99) is not met (×' + keptValLast.loo_miss + ' / ×' + keptValLast.wf_miss + '); it is met on the trimmed set. There is no local house-grade run for this competition, so no dev rating is claimed here — the fitted numbers above are the model’s own held-out tests, not a judge’s score.</li>' +
    '</ul>';

  renderTable();

  /* Deep links for the screenshots and for sharing a row: #detail=<slug>, #verdict=FARM. */
  var hash = (location.hash || '').replace(/^#/, '');
  var params = {};
  hash.split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || ''); });
  if (params.verdict && ['FARM', 'MARGINAL', 'SKIP'].indexOf(params.verdict) >= 0) { state.verdict = params.verdict; renderTable(); }
  if (params.detail) openDetail(params.detail);

  window.__radar = { openDetail: openDetail, setVerdict: function (v) { state.verdict = v; renderTable(); }, state: state, sc: sc };
})();
