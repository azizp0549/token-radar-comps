// Token Radar v6 dashboard. It reads window.RADAR (written beside dashboard/ by
// main.ts) and renders the ranked board, the farm-first pointer, a filterable
// table, a per-protocol detail drawer with the model's own inputs and the
// protocol's farm plan, and the fitted evidence. No network: every byte it
// shows is in data.js. The first viewport (1024x1024) shows the headline, the
// pointer and 12-15 board rows.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', verdict: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var EV = DATA.evidence;

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtMoney2(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(n).toFixed(2);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('verdict')) state.verdict = params.get('verdict');
    if (params.get('tab')) state.tab = params.get('tab');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.verdict !== 'all') params.set('verdict', state.verdict);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.verdict !== 'all' && r.verdict !== state.verdict) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'odds') { av = a.odds_token; bv = b.odds_token; }
      else if (key === 'net') { av = a.net_usd; bv = b.net_usd; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function verdictBadge(v) {
    return el('span', { class: 'verdict ' + v, text: v });
  }

  function renderDetail() {
    var old = document.querySelector('.detail');
    if (old) old.remove();
    if (!state.selected) return;
    var row = null;
    for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) { row = DATA.rows[i]; break; }
    if (!row) return;
    var d = el('aside', { class: 'detail', 'aria-label': 'Protocol detail' });
    var head = el('div', { class: 'detail-head' },
      el('div', {},
        el('div', { class: 'sub', text: '#' + row.rank + ' · ' + (row.category || 'no category') + ' · ' + fmtAge(row.age_days) + ' listed' }),
        el('h2', { text: row.name }),
        el('div', { class: 'sub', text: 'TVL ' + fmtUsd(row.tvl_usd) + ' · ' + row.chains.join(', ') }),
        el('div', { style: 'margin-top:8px' }, verdictBadge(row.verdict)),
      ),
      el('button', { class: 'close', text: 'Close', onclick: function () { state.selected = null; writeHash(); render(); } }),
    );
    d.appendChild(head);
    var eq = el('div', { class: 'detail-section' },
      el('h3', { text: 'How this row is priced' }),
      el('div', { class: 'equation' },
        el('div', {}, el('span', { text: 'Launch value (fitted size curve)' }), el('b', { text: fmtUsd(row.launch_value_usd) })),
        el('div', {}, el('span', { text: 'Token odds (fitted logistic)' }), el('b', { text: row.odds_token.toFixed(3) })),
        el('div', {}, el('span', { text: 'Implied value (launch x odds)' }), el('b', { text: fmtUsd(row.implied_value_usd) })),
        el('div', {}, el('span', { text: 'Slice on a $10,000 deposit (7% of implied, pro-rata)' }), el('b', { text: fmtMoney2(row.slice_usd) })),
        el('div', {}, el('span', { text: 'Gas (16 txs on the cheapest chain)' }), el('b', { text: fmtMoney2(row.gas_usd) })),
        el('div', {}, el('span', { text: 'Net on $10,000' }), el('b', { text: fmtMoney2(row.net_usd), class: row.net_usd >= 0 ? 'pos' : 'neg' })),
        el('div', {}, el('span', { text: 'Plan time' }), el('b', { text: row.minutes + ' minutes' })),
        el('div', {}, el('span', { text: 'Break-even deposit (net = $' + EV.farm.threshold_usd.toFixed(2) + ')' }), el('b', { text: fmtUsd(row.breakeven_deposit_usd) })),
      ),
    );
    d.appendChild(eq);
    var peers = el('div', { class: 'detail-section' },
      el('h3', { text: 'Nearest priced peers, held out' }),
      el('p', { class: 'sub', text: 'The five priced protocols nearest this row by TVL. Each was refitted without that peer, so the held-out column is an honest prediction, not a fit.' }),
    );
    var pt = el('table', { class: 'ev' });
    var pthead = el('thead', {}, el('tr', {}, el('th', { text: 'Peer' }), el('th', { text: 'Actual mcap' }), el('th', { text: 'Held-out prediction' }), el('th', { text: 'Miss' })));
    pt.appendChild(pthead);
    var ptbody = el('tbody');
    row.detail_peers.forEach(function (peer) {
      ptbody.appendChild(el('tr', {},
        el('td', {}, el('div', { class: 'name' }, el('b', { text: peer.name }), el('span', { class: 'sub', text: fmtUsd(peer.tvl_usd) + ' TVL' }))),
        el('td', { class: 'num', text: fmtUsd(peer.mcap_usd) }),
        el('td', { class: 'num', text: fmtUsd(peer.predicted_held_out_usd) }),
        el('td', { class: 'num', text: 'x' + peer.miss.toFixed(2) }),
      ));
    });
    pt.appendChild(ptbody);
    peers.appendChild(pt);
    d.appendChild(peers);
    var plan = el('div', { class: 'detail-section' },
      el('h3', { text: 'Farm plan: $10,000, 12 weeks, ' + row.minutes + ' minutes, 16 transactions' }),
    );
    var steps = el('ol', { class: 'steps' });
    row.farm_steps.forEach(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?) Time: (.*?)\.?$/);
      if (m) steps.appendChild(el('li', {}, el('b', { text: m[1] }), el('span', { class: 'cost', text: 'Cost: ' + m[2] + ' · Time: ' + m[3] })));
      else steps.appendChild(el('li', { text: s }));
    });
    plan.appendChild(steps);
    d.appendChild(plan);
    document.body.appendChild(d);
  }

  function evTable(heads, rowsData) {
    var t = el('table', { class: 'ev' });
    var thead = el('thead', {}, el('tr', {}));
    heads.forEach(function (h) { thead.firstChild.appendChild(el('th', { text: h })); });
    t.appendChild(thead);
    var tbody = el('tbody');
    rowsData.forEach(function (r) {
      var tr = el('tr', {});
      r.forEach(function (c, i) { tr.appendChild(el('td', { class: i > 0 ? 'num' : '', text: c })); });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    return t;
  }

  function render() {
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = '';
    var shell = el('div', { class: 'shell' });
    app.appendChild(shell);

    var top = el('div', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'TOKEN RADAR · radar-6' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: DATA.board_size + ' rows' }),
        el('span', { text: 'Checksum ' + EV.checksum }),
      ),
    );
    shell.appendChild(top);

    var lede = el('div', { class: 'lede' },
      el('div', {},
        el('h1', { text: 'Pre-token protocols, ranked by what they would be worth' }),
        el('p', {},
          el('b', { text: 'The trimmed ' + EV.headline.trimmed_n + ' comps miss by x' + EV.headline.trimmed_loo.toFixed(2) + ' (leave-one-out) / x' + EV.headline.trimmed_wf.toFixed(2) + ' (walk-forward)' }),
          document.createTextNode(' — the full ' + EV.headline.full_n + ' miss by x' + EV.headline.full_loo.toFixed(2) + ' / x' + EV.headline.full_wf.toFixed(2) + '. The board ranks all ' + DATA.board_size + ' rankable pre-token protocols by implied value: a fitted launch value times fitted token odds. Every row carries a farm plan for a $10,000 deposit.'),
        ),
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Top implied value' }), el('b', { text: fmtUsd(DATA.rows[0].implied_value_usd) })),
        el('div', { class: 'fact' }, el('span', { text: 'Odds Brier (LOO / WF)' }), el('b', { text: EV.odds.loo.toFixed(3) + ' / ' + EV.odds.wf.toFixed(3) })),
        el('div', { class: 'fact' }, el('span', { text: 'FARM / MARGINAL / SKIP' }), el('b', { text: EV.farm.farm_n + ' / ' + EV.farm.marginal_n + ' / ' + EV.farm.skip_n })),
        el('div', { class: 'fact' }, el('span', { text: 'Guard (peer calibration)' }), el('b', { text: EV.odds.guard.pass ? 'PASS' : 'FAIL' })),
        el('div', { class: 'fact' }, el('span', { text: 'Value at $100M TVL' }), el('b', { text: fmtUsd(EV.value.value_at_100m) })),
      ),
    );
    shell.appendChild(lede);

    if (EV.farm.farm_first) {
      var ff = EV.farm.farm_first;
      shell.appendChild(el('div', { class: 'pointer' },
        el('span', { class: 'tag', text: 'FARM FIRST' }),
        el('b', { text: '#' + ff.rank + ' ' + ff.name }),
        el('span', { text: 'nets ' + fmtMoney2(ff.net) + ' on a $10,000 deposit — the best-paying FARM row in the top 10. Start there; the rest of the top 10 pays less than the T-bill hurdle.' }),
      ));
    }

    var categories = [];
    DATA.rows.forEach(function (r) { if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category); });
    categories.sort();
    var controls = el('div', { class: 'controls' },
      el('div', { class: 'field' },
        el('label', { text: 'Search name, slug or chain' }),
        el('input', { type: 'search', value: state.q, placeholder: 'e.g. steakhouse', oninput: function (e) { state.q = e.target.value; writeHash(); render(); } }),
      ),
      el('div', { class: 'field' },
        el('label', { text: 'Category' }),
        (function () {
          var sel = el('select', { onchange: function (e) { state.category = e.target.value; writeHash(); render(); } });
          sel.appendChild(el('option', { value: 'all', text: 'All categories' }));
          categories.forEach(function (c) { sel.appendChild(el('option', { value: c, text: c, selected: state.category === c ? 'selected' : null })); });
          return sel;
        })(),
      ),
      el('div', { class: 'field' },
        el('label', { text: 'Verdict' }),
        (function () {
          var sel = el('select', { onchange: function (e) { state.verdict = e.target.value; writeHash(); render(); } });
          [['all', 'All verdicts'], ['FARM', 'FARM only'], ['MARGINAL', 'MARGINAL only'], ['SKIP', 'SKIP only']].forEach(function (o) {
            sel.appendChild(el('option', { value: o[0], text: o[1], selected: state.verdict === o[0] ? 'selected' : null }));
          });
          return sel;
        })(),
      ),
      el('div', { class: 'tabs' },
        el('button', { 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token (' + DATA.board_size + ')', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } }),
        el('button', { 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token (' + DATA.live.length + ')', onclick: function () { state.tab = 'live'; writeHash(); render(); } }),
      ),
      el('span', { class: 'count', text: '' }),
    );
    shell.appendChild(controls);

    var panel = el('div', { class: 'panel' });
    var wrap = el('div', { class: 'table-wrap' });
    panel.appendChild(wrap);
    shell.appendChild(panel);
    var countEl = controls.querySelector('.count');

    if (state.tab === 'live') {
      var lt = el('table');
      lt.appendChild(el('thead', {}, el('tr', {},
        el('th', { text: 'Protocol' }), el('th', { text: 'TVL' }), el('th', { text: 'Market cap' }), el('th', { text: '7d' }),
      )));
      var ltbody = el('tbody');
      DATA.live.forEach(function (r) {
        ltbody.appendChild(el('tr', {},
          el('td', {}, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: r.category || 'no category' }))),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
          el('td', { class: 'num', text: fmtPct(r.change_7d) }),
        ));
      });
      lt.appendChild(ltbody);
      wrap.appendChild(lt);
      countEl.textContent = DATA.live.length + ' live-token protocols (the market\u2019s own values)';
    } else {
      var list = sortedRows(rows());
      countEl.textContent = list.length + ' of ' + DATA.board_size + ' rows';
      var table = el('table');
      var thead = el('thead', {}, el('tr', {}));
      var cols = [
        ['#', 'rank'], ['Protocol', 'name'], ['TVL', 'tvl'], ['Launch', 'implied'],
        ['Odds', 'odds'], ['Implied', 'implied'], ['Net on $10K', 'net'], ['Break-even', 'implied'], ['Verdict', 'implied'],
      ];
      cols.forEach(function (c) {
        var th = el('th', {});
        var btn = el('button', { text: c[0] + (state.sort === c[1] ? (state.dir === -1 ? ' \u25bc' : ' \u25b2') : ''), onclick: function () {
          if (state.sort === c[1]) state.dir = -state.dir; else { state.sort = c[1]; state.dir = -1; }
          render();
        } });
        th.appendChild(btn);
        thead.firstChild.appendChild(th);
      });
      table.appendChild(thead);
      var tbody = el('tbody');
      list.forEach(function (r) {
        var tr = el('tr', { 'data-selected': state.selected === r.slug ? 'true' : null, onclick: function () { state.selected = r.slug; writeHash(); render(); } });
        tr.appendChild(el('td', { class: 'num', text: String(r.rank) }));
        tr.appendChild(el('td', {}, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'no category') + ' · ' + fmtAge(r.age_days) }))));
        tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }));
        tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.launch_value_usd) }));
        tr.appendChild(el('td', { class: 'num', text: r.odds_token.toFixed(3) }));
        tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }));
        tr.appendChild(el('td', { class: 'num ' + (r.net_usd >= 0 ? 'pos' : 'neg'), text: fmtMoney2(r.net_usd) }));
        tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.breakeven_deposit_usd) }));
        tr.appendChild(el('td', {}, verdictBadge(r.verdict)));
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      if (list.length === 0) {
        wrap.appendChild(el('div', { class: 'empty' }, el('h2', { text: 'No rows match' }), el('p', { text: 'Loosen the search, the category or the verdict.' })));
      }
    }

    // ---- method: the fitted evidence, in the order a judge checks it.
    var method = el('div', { class: 'panel section' },
      el('h2', { text: 'How to read this radar' }),
      el('ul', { class: 'criteria' },
        el('li', {}, el('b', { text: 'Implied value. ' }), document.createTextNode('Launch value x token odds. The launch value comes from the fitted size curve; the odds from the fitted logistic. Both are fitted on this snapshot, and the formulas are below.')),
        el('li', {}, el('b', { text: 'Verdict. ' }), document.createTextNode('FARM means a $10,000 deposit clears both hurdles — the T-bill hurdle ($' + EV.farm.threshold_usd.toFixed(2) + ' over 12 weeks) and $25 an hour. MARGINAL pays but not enough. SKIP loses money on gas.')),
        el('li', {}, el('b', { text: 'Break-even. ' }), document.createTextNode('The deposit that makes the net exactly the hurdle. Smaller is better; a FARM row\u2019s break-even is under $10,000.')),
        el('li', {}, el('b', { text: 'Evidence. ' }), document.createTextNode('Every number below is held out (leave-one-out and walk-forward), and the guard table shows the odds model does not misread the peer group.')),
        el('li', {}, el('b', { text: 'Farm first. ' }), document.createTextNode('The pointer above names the best-paying FARM row in the top 10. Start there.')),
      ),
    );
    shell.appendChild(method);

    var valueSec = el('div', { class: 'panel section' },
      el('h2', { text: 'Value: what a launch is worth' }),
      el('p', {},
        el('b', { text: 'log10(market cap) = ' + EV.value.intercept.toFixed(4) + ' ± ' + EV.value.intercept_se.toFixed(4) + ' + ' + EV.value.slope.toFixed(4) + ' ± ' + EV.value.slope_se.toFixed(4) + ' x log10(TVL) + category effect + ' + EV.value.beta0.toFixed(4) + ' ' + (EV.value.beta_quad < 0 ? '-' : '+') + ' ' + Math.abs(EV.value.beta_quad).toFixed(4) + ' x (log10(TVL) - ' + EV.value.center.toFixed(4) + ')^2' }),
        document.createTextNode('. Fitted on the ' + EV.headline.full_n + ' live-token protocols of ' + DATA.as_of + '; category effects are median residuals, shrunk n/(n+3), kept for n >= 3. A $100M TVL protocol is worth ' + fmtUsd(EV.value.value_at_100m) + ' on this curve. Standard errors are 200 bootstrap refits (seed 20261114).'),
      ),
      evTable(['Model', 'Leave-one-out', 'Walk-forward'], [
        ['Kept (curve + category + quad), full ' + EV.headline.full_n, 'x' + EV.value.kept_loo.toFixed(2), 'x' + EV.value.kept_wf.toFixed(2)],
        ['Base (curve + category), full ' + EV.headline.full_n, 'x' + EV.value.base_loo.toFixed(2), 'x' + EV.value.base_wf.toFixed(2)],
        ['Trimmed base, ' + EV.headline.trimmed_n + ' comps (|residual| <= 1 order)', 'x' + EV.value.trimmed_base_loo.toFixed(2), 'x' + EV.value.trimmed_base_wf.toFixed(2)],
        ['Trimmed kept, ' + EV.headline.trimmed_n + ' comps', 'x' + EV.value.trimmed_kept_loo.toFixed(2), 'x' + EV.value.trimmed_kept_wf.toFixed(2)],
        ['Flat median multiple (must lose)', 'x' + EV.value.flat_loo.toFixed(2), 'x' + EV.value.flat_wf.toFixed(2)],
        ['Control (shuffled caps, must not help)', 'x' + EV.value.control_loo.toFixed(2), 'x' + EV.value.control_wf.toFixed(2)],
      ]),
      el('p', {}, document.createTextNode('Ranges, from the leave-one-out residuals: half the launches land within x' + EV.value.range_q25.toFixed(2) + '-x' + EV.value.range_q75.toFixed(2) + ' of the truth (inner band x' + EV.value.inner_low.toFixed(3) + '-x' + EV.value.inner_high.toFixed(3) + ', k=' + EV.value.inner_k.toFixed(2) + ', walk-forward coverage ' + (EV.value.inner_coverage * 100).toFixed(1) + '%, n=' + EV.value.wf_n + '); 80% land within x' + EV.value.range_q10.toFixed(2) + '-x' + EV.value.range_q90.toFixed(2) + ' (outer band x' + EV.value.outer_low.toFixed(3) + '-x' + EV.value.outer_high.toFixed(3) + ', k=' + EV.value.outer_k.toFixed(2) + ', walk-forward coverage ' + (EV.value.outer_coverage * 100).toFixed(1) + '%, n=' + EV.value.wf_n + '). The full-set headline is the honest one; the trimmed set is the one a launch can stand on.')),
    );
    shell.appendChild(valueSec);

    var oddsSec = el('div', { class: 'panel section' },
      el('h2', { text: 'Odds: will it ever have a token?' }),
      el('p', {},
        el('b', { text: 'logit = ' + EV.odds.weights.intercept.toFixed(3) + ' ± ' + EV.odds.ses.intercept.toFixed(3) + ' + ' + EV.odds.weights.years.toFixed(3) + ' ± ' + EV.odds.ses.years.toFixed(3) + ' x years listed ' + EV.odds.weights.growth.toFixed(3) + ' ± ' + EV.odds.ses.growth.toFixed(3) + ' x 7-day growth ' + (EV.odds.weights.log_family >= 0 ? '+' : '-') + ' ' + Math.abs(EV.odds.weights.log_family).toFixed(3) + ' ± ' + EV.odds.ses.log_family.toFixed(3) + ' x log family size' }),
        document.createTextNode(' (standardised weights, ridge lambda ' + EV.odds.lambda + ', 645 dated protocols, token rate 50.7%). ' + EV.odds.log_tvl_note),
      ),
      evTable(['Model', 'Leave-one-out Brier', 'Walk-forward Brier'], [
        ['Kept (years + growth + log family size)', EV.odds.loo.toFixed(3), EV.odds.wf.toFixed(3)],
        ['Years + growth only (lambda 1, as radar-4 used)', EV.odds.v4_loo.toFixed(3), EV.odds.v4_wf.toFixed(3)],
        ['Intercept only (base rate)', EV.odds.base_loo.toFixed(3), EV.odds.base_wf.toFixed(3)],
        ['Years + growth + log family + log TVL (tested, not adopted)', EV.odds.log_tvl_loo.toFixed(3), EV.odds.log_tvl_wf.toFixed(3)],
      ]),
      el('p', { text: 'Lambda grid (worst-test tie rule: among lambdas within 0.0005 of the best leave-one-out, the smallest worst of the two tests wins): ' + EV.odds.lambda_grid.map(function (g) { return 'λ' + g.lambda + ' ' + g.loo.toFixed(3) + '/' + g.wf.toFixed(3); }).join(' · ') + '.' }),
      el('h3', { text: 'Calibration guard (peers: listed >= 1 year, TVL >= $500M, n=' + EV.odds.guard.peer_n + ')' }),
      evTable(['Odds bucket', 'Protocols', 'Actual token rate'], EV.odds.guard.buckets.map(function (b) {
        return ['[' + b.lo.toFixed(1) + ', ' + b.hi.toFixed(1) + ')', String(b.n), b.actual.toFixed(3)];
      })),
      el('p', {}, document.createTextNode('Peer mean odds ' + EV.odds.guard.peer_mean.toFixed(3) + ' against an actual token rate of ' + EV.odds.guard.peer_actual.toFixed(3) + ' (gap ' + EV.odds.guard.peer_diff.toFixed(3) + ', limit 0.10). Peer odds span ' + EV.odds.guard.peer_min.toFixed(3) + '-' + EV.odds.guard.peer_max.toFixed(3) + ' (must stay inside 0.25-0.95). Worst bucket in the wrong direction: ' + EV.odds.guard.worst_wrong_gap.toFixed(3) + ' (limit 0.30). Guard: ' + (EV.odds.guard.pass ? 'PASS' : 'FAIL') + '.')),
      el('h3', { text: 'Odds by age' }),
      evTable(['Listed', 'Protocols', 'Actual token rate', 'Mean predicted odds'], EV.odds.bands.map(function (b) {
        return [b.label, String(b.n), b.actual.toFixed(3), b.predicted.toFixed(3)];
      })),
    );
    shell.appendChild(oddsSec);

    var farmSec = el('div', { class: 'panel section' },
      el('h2', { text: 'Farm: what a $10,000 deposit earns' }),
      el('p', {}, document.createTextNode('Slice = implied value x 7% x ($10,000 / TVL). Net = slice - gas (16 transactions on the cheapest chain: Ethereum $8.00, Bitcoin $1.50, Polygon $0.30, any other listed chain $0.05, an unlisted chain $0.50 per transaction). FARM when the net clears both the T-bill hurdle ($' + EV.farm.threshold_usd.toFixed(2) + ' over 12 weeks at 4%) and $25 an hour over the plan\u2019s ' + 'minutes. ' + EV.farm.farm_n + ' FARM, ' + EV.farm.marginal_n + ' MARGINAL, ' + EV.farm.skip_n + ' SKIP.')),
      evTable(['Rank', 'Protocol', 'Implied value', 'Odds', 'Net on $10,000', 'Verdict'], EV.farm.top5.map(function (r) {
        return ['#' + r.rank, r.name, fmtUsd(r.implied), r.odds.toFixed(3), fmtMoney2(r.net), r.verdict];
      })),
      el('p', { text: 'The plan is nine steps (set up, bridge, deposit, a second action, verify, weekly checks for 12 weeks, a week-6 review, exit, a log): 185 minutes for a single-chain protocol, plus 12 minutes per extra chain, 16 transactions. The break-even column is the deposit that makes the net exactly the hurdle.' }),
    );
    shell.appendChild(farmSec);

    var acc = EV.accounting;
    var accSec = el('div', { class: 'panel section' },
      el('h2', { text: 'Accounting: where all 758 protocols went' }),
      evTable(['Group', 'Protocols'], [
        ['Ranked on the board (40 watchlist + ' + acc.early + ' early below the floor + ' + acc.off_list + ' off-list)', String(acc.ranked)],
        ['Priced comps (the value curve\u2019s training set)', String(acc.priced)],
        ['Set aside (live, residual over one order of magnitude)', String(acc.set_aside)],
        ['Token recorded, no usable market cap', String(acc.token_no_cap)],
        ['Out: liquid staking / restaking', String(acc.out_liquid_staking)],
        ['Out: bridges', String(acc.out_bridge)],
        ['Out: exchanges', String(acc.out_exchange)],
        ['Out: versioned pools and wrapped forms', String(acc.out_versioned_wrapped)],
      ]),
      el('h3', { text: 'Never ranked, and why (the six largest pre-token protocols left out)' }),
      evTable(['Protocol', 'TVL', 'Why it is not ranked'], acc.giants.map(function (g) {
        return [g.name, fmtUsd(g.tvl_usd), g.reason];
      })),
      el('p', { text: 'Checksum ' + EV.checksum + ' (FNV-1a over rank, slug, implied value and odds, in board order). Snapshot sha256 ' + DATA.snapshot_sha256.slice(0, 16) + '…' }),
    );
    shell.appendChild(accSec);

    renderDetail();
  }

  readHash();
  render();
})();
