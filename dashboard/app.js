// Token Radar dashboard: renders window.RADAR (written by main.ts) with no
// network. Board tab ranks pre-token protocols by implied value; Live tab
// shows the market's own values for protocols whose token already trades.
// ?detail=<slug> opens a protocol, ?category=<name> filters, ?tab=live
// switches to the live view. Every farm plan shown here is the same text
// board.json carries for that row.

(function () {
  var D = window.RADAR;
  var app = document.getElementById('app');
  if (!D || !Array.isArray(D.rows)) {
    app.innerHTML = '<div class="wrap"><p class="empty">No radar data loaded.</p></div>';
    return;
  }

  var params = new URLSearchParams(location.search);
  var state = {
    tab: params.get('tab') === 'live' ? 'live' : 'board',
    q: '',
    cat: params.get('category') || 'all',
    sort: 'rank',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(n) {
    if (n == null || !isFinite(n)) return '<span>—</span>';
    var c = n >= 0 ? 'up' : 'down';
    return '<span class="' + c + '">' + (n >= 0 ? '+' : '') + n.toFixed(2) + '%</span>';
  }
  function ageText(d) {
    if (d == null) return '—';
    if (d < 30) return d + 'd';
    if (d < 365) return Math.round(d / 30) + 'mo';
    return (d / 365).toFixed(1) + 'y';
  }

  var cats = {};
  D.rows.forEach(function (r) { cats[r.category || '(none)'] = (cats[r.category || '(none)'] || 0) + 1; });
  var catList = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });

  function filteredRows() {
    var rows = D.rows.slice();
    if (state.cat !== 'all') rows = rows.filter(function (r) { return (r.category || '(none)') === state.cat; });
    if (state.q) {
      var q = state.q.toLowerCase();
      rows = rows.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0 || r.slug.indexOf(q) >= 0; });
    }
    if (state.sort === 'tvl') rows.sort(function (a, b) { return b.tvl_usd - a.tvl_usd; });
    else if (state.sort === 'change') rows.sort(function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); });
    else if (state.sort === 'implied') rows.sort(function (a, b) { return b.implied_value_usd - a.implied_value_usd; });
    else rows.sort(function (a, b) { return a.rank - b.rank; });
    return rows;
  }

  function boardTable(rows) {
    if (!rows.length) return '<p class="empty">No protocols match this filter.</p>';
    var h = '<table><thead><tr>'
      + '<th data-sort="rank">Rank</th><th>Protocol</th><th>Category</th><th>Chains</th>'
      + '<th class="num" data-sort="tvl">TVL</th><th class="num" data-sort="change">7d</th>'
      + '<th class="num">Age</th><th class="num">Peer</th><th class="num" data-sort="implied">Implied value</th>'
      + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr data-slug="' + esc(r.slug) + '">'
        + '<td class="rank">#' + r.rank + '</td>'
        + '<td><div class="nm">' + esc(r.name) + '</div><div class="sl">' + esc(r.slug) + '</div></td>'
        + '<td><span class="cat">' + esc(r.category || '—') + '</span></td>'
        + '<td><span class="ch">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</span></td>'
        + '<td class="num">' + money(r.tvl_usd) + '</td>'
        + '<td class="num">' + pct(r.change_7d) + '</td>'
        + '<td class="num">' + ageText(r.age_days) + '</td>'
        + '<td class="num">' + r.peer_multiple.toFixed(3) + '×</td>'
        + '<td class="num imp">' + money(r.implied_value_usd) + '</td></tr>';
    });
    return h + '</tbody></table>';
  }

  function liveTable() {
    var h = '<table><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th>'
      + '<th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th></tr></thead><tbody>';
    D.live.forEach(function (r) {
      h += '<tr class="plain"><td><div class="nm">' + esc(r.name) + '</div><div class="sl">' + esc(r.slug) + '</div></td>'
        + '<td><span class="cat">' + esc(r.category || '—') + '</span></td>'
        + '<td><span class="ch">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</span></td>'
        + '<td class="num">' + money(r.tvl_usd) + '</td>'
        + '<td class="num">' + money(r.mcap_usd) + '</td>'
        + '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    });
    return h + '</tbody></table>';
  }

  function peerRows() {
    return D.peer_table.slice(0, 12).map(function (p) {
      return '<tr><td>' + esc(p.category) + '</td><td class="num">' + p.live_count + '</td>'
        + '<td class="num">' + p.multiple.toFixed(4) + '×</td>'
        + '<td>' + (p.from_category ? 'category median' : 'global median') + '</td></tr>';
    }).join('');
  }

  function render() {
    var totalImplied = D.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var top = D.rows[0];
    var rows = state.tab === 'board' ? filteredRows() : [];
    var h = '<div class="wrap">'
      + '<header class="mast"><div class="eyebrow">Token launch radar · ' + esc(D.model_version) + '</div>'
      + '<h1>Pre-token protocols, ranked by <span class="tick">implied value</span></h1>'
      + '<p class="sub">Which protocols that record no token yet would be worth the most if they launched one — and exactly what to do to farm each of them. The value follows from the snapshot alone: TVL, the peer multiple the market already pays, growth, age and chains.</p>'
      + '<div class="meta">Snapshot <b>' + esc(D.as_of) + '</b> · Watchlist floor <b>' + moneyFull(D.floor_usd) + '</b> · Source: DefiLlama public API</div></header>'
      + '<section class="kpis">'
      + '<div class="kpi"><div class="k">Board rows</div><div class="v">' + D.board_size + '</div><div class="d">' + D.watchlist_size + ' watchlist + ' + D.early_size + ' early</div></div>'
      + '<div class="kpi"><div class="k">Top implied</div><div class="v green">' + money(top.implied_value_usd) + '</div><div class="d">' + esc(top.name) + '</div></div>'
      + '<div class="kpi"><div class="k">Total implied</div><div class="v">' + money(totalImplied) + '</div><div class="d">across ' + D.board_size + ' rows</div></div>'
      + '<div class="kpi"><div class="k">Global peer</div><div class="v">' + D.global_peer_multiple.toFixed(4) + '×</div><div class="d">median mcap / TVL, ' + D.live_peer_count + ' live protocols</div></div>'
      + '<div class="kpi"><div class="k">Watchlist</div><div class="v">' + D.watchlist_size + '</div><div class="d">of 758 protocols in snapshot</div></div>'
      + '<div class="kpi"><div class="k">Live set aside</div><div class="v">' + D.live_size + '</div><div class="d">already trading, shown apart</div></div>'
      + '</section>'
      + '<div class="controls">'
      + '<div class="tabs" role="tablist"><button data-tab="board" aria-selected="' + (state.tab === 'board') + '">Pre-token board</button>'
      + '<button data-tab="live" aria-selected="' + (state.tab === 'live') + '">Live token</button></div>'
      + '<input type="search" id="q" placeholder="Search name or slug…" value="' + esc(state.q) + '" aria-label="Search protocols">'
      + '<select id="cat" aria-label="Filter by category"><option value="all">All categories</option>'
      + catList.map(function (c) { return '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + ' (' + cats[c] + ')</option>'; }).join('')
      + '</select>'
      + '<select id="sort" aria-label="Sort by"><option value="rank">Sort: rank</option>'
      + '<option value="implied">Sort: implied value</option><option value="tvl">Sort: TVL</option><option value="change">Sort: 7d change</option></select>'
      + '<span class="count">' + (state.tab === 'board' ? rows.length + ' of ' + D.board_size + ' rows' : D.live_size + ' live protocols') + '</span>'
      + '</div>'
      + '<div id="board">' + (state.tab === 'board' ? boardTable(rows) : liveTable()) + '</div>'
      + '<section class="model"><h2>How radar-2 scores a protocol <span class="tag">' + esc(D.model_version) + '</span></h2>'
      + '<p>Implied value = <code>TVL × peer × growth × maturity × chain</code>. The <b>peer multiple</b> is the median market-cap-to-TVL of the live-token protocols in the same category (at least 3 trading), otherwise the global median over all live protocols — computed from this snapshot, clamped to 0.05–1.50. <b>Growth</b> is the 7-day TVL change clamped to −60…+120%, weighted 0.5. <b>Maturity</b> rises 0.6 → 1.0 over the protocol\u2019s first 3 years. <b>Chain</b> adds 0.03 per chain, up to 1.15. No name is ever special-cased.</p>'
      + '<table><thead><tr><th>Category</th><th class="num">Live n</th><th class="num">Peer multiple</th><th>Source</th></tr></thead><tbody>' + peerRows() + '</tbody></table>'
      + '<p class="note">Implied value is this entry\u2019s own claim from the snapshot\u2019s figures, never a value the data source states. A protocol is called pre-token when its record carries no token — the record is not proof it has none.</p>'
      + '</section>'
      + '<footer><b>Method.</b> Board rows are the snapshot\u2019s watchlist plus the early pre-token protocols below the floor, by TVL. Farm plans give concrete steps with cost and time, derived from each protocol\u2019s category, chains, TVL and age. Click any row for its detail view and plan.</footer>'
      + '<dialog id="dlg"></dialog>'
      + '</div>';
    app.innerHTML = h;
    app.setAttribute('aria-busy', 'false');
    bind();
  }

  function bind() {
    var q = document.getElementById('q');
    var cat = document.getElementById('cat');
    var sort = document.getElementById('sort');
    sort.value = state.sort;
    q.addEventListener('input', function () { state.q = q.value; render(); var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); });
    cat.addEventListener('change', function () { state.cat = cat.value; render(); });
    sort.addEventListener('change', function () { state.sort = sort.value; render(); });
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { state.tab = b.getAttribute('data-tab'); render(); });
    });
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () { state.sort = th.getAttribute('data-sort'); render(); });
    });
    document.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { openDetail(tr.getAttribute('data-slug')); });
    });
    var dlg = document.getElementById('dlg');
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    var detail = params.get('detail');
    if (detail) openDetail(detail);
  }

  function openDetail(slug) {
    var r = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) { r = D.rows[i]; break; }
    var dlg = document.getElementById('dlg');
    if (!r || !dlg) return;
    var recomputed = Math.round(r.tvl_usd * r.peer_multiple * r.growth_multiplier * r.maturity_multiplier * r.chain_multiplier);
    var agrees = recomputed === r.implied_value_usd;
    var steps = r.farm_steps.map(function (s, i) { return '<li>' + esc(s) + '</li>'; }).join('');
    dlg.innerHTML = '<div class="dlg-head"><div><h3>' + esc(r.name) + '</h3><div class="sl">#' + r.rank + ' · ' + esc(r.slug) + ' · ' + esc(r.category || '—') + '</div></div>'
      + '<button class="x" aria-label="Close">✕</button></div>'
      + '<div class="dlg-body"><div class="statgrid">'
      + '<div class="st"><div class="k">Implied value</div><div class="v">' + money(r.implied_value_usd) + '</div></div>'
      + '<div class="st"><div class="k">TVL</div><div class="v">' + money(r.tvl_usd) + '</div></div>'
      + '<div class="st"><div class="k">7d change</div><div class="v">' + (r.change_7d == null ? '—' : (r.change_7d >= 0 ? '+' : '') + r.change_7d.toFixed(2) + '%') + '</div></div>'
      + '<div class="st"><div class="k">Chains</div><div class="v">' + r.chains.length + '</div></div>'
      + '</div>'
      + '<div class="formula">TVL ' + moneyFull(r.tvl_usd)
      + ' × peer ' + r.peer_multiple.toFixed(4)
      + ' × growth ' + r.growth_multiplier.toFixed(4)
      + ' × maturity ' + r.maturity_multiplier.toFixed(4)
      + ' × chain ' + r.chain_multiplier.toFixed(4)
      + '<br>= ' + moneyFull(recomputed) + ' → board says ' + moneyFull(r.implied_value_usd)
      + ' <span class="ok">' + (agrees ? '✓ recompute agrees' : '≠ differs by ' + moneyFull(Math.abs(recomputed - r.implied_value_usd))) + '</span></div>'
      + '<div class="farm"><h4>Farm plan — 7 steps</h4><ol>' + steps + '</ol></div>'
      + '</div>';
    dlg.querySelector('.x').addEventListener('click', function () { dlg.close(); });
    if (!dlg.open) dlg.showModal();
  }

  render();
})();
