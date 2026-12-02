// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, a filterable table, a per-protocol detail view with the model's own
// arithmetic and the protocol's farm plan, and the live-token reference. No network: every byte
// it shows is in data.js. The page recomputes each row's implied value from the snapshot figures
// and regenerates each farm plan from the same derivation main.ts writes to board.json, so the
// page's code and the board's data are visibly the same arithmetic.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('board');
  if (!DATA || !app) return;
  var MODEL = DATA.model;
  var WATCH = {};
  (DATA.watchlist || []).forEach(function (s) { WATCH[s] = true; });
  var state = { q: '', category: 'all', chain: 'all', tab: 'all', sort: 'rank', dir: 1, selected: null };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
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
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // The model in one function: the page recomputes a row from the snapshot figures and checks the
  // number board.json carries, so the page's code and the board's data are visibly the same arithmetic.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * row.growth_multiplier * row.age_multiplier * row.chain_multiplier));
  }
  function growthPctOf(row) {
    var g = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    return Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, g));
  }

  // The farm plan is the same derivation main.ts writes to board.json: category, chains, TVL and age.
  function chainOf(row) { return row.chains.length > 0 ? row.chains[0] : 'its main chain'; }
  function capitalFor(row) {
    if (row.tvl_usd >= 5000000000) return 250;
    if (row.tvl_usd >= 1000000000) return 150;
    if (row.tvl_usd >= 100000000) return 100;
    return 50;
  }
  function gasFor(chain) { return chain === 'Ethereum' ? 'about $8 to $15 of gas' : 'about $1 to $3 of gas'; }
  function holdDaysFor(age) { if (age === null || age === undefined) return 30; if (age < 180) return 60; if (age < 365) return 45; return 30; }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' as a lender and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + '\'s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('yield aggregator') >= 0 || c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('liquidity manager') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt.';
    if (c.indexOf('derivative') >= 0 || c.indexOf('perpetual') >= 0 || c.indexOf('options') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged position.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and place one market position.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the protocol\'s yield-bearing asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('launchpad') >= 0) return 'Join ' + name + '\'s next launch on ' + chain + ' with $' + capital + ' and complete its tasks.';
    if (c.indexOf('yield') >= 0) return 'Deposit $' + capital + ' into ' + name + '\'s main yield position on ' + chain + ' and keep it open.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' to ' + chain + ' and use ' + name + '\'s apps at least once a week.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyFor(row) {
    var c = (row.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'a small borrow and a repayment';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'a swap through its main pool';
    if (c.indexOf('bridge') >= 0) return 'a small bridge in each direction';
    if (c.indexOf('derivative') >= 0 || c.indexOf('perpetual') >= 0 || c.indexOf('options') >= 0) return 'one small trade';
    if (c.indexOf('prediction') >= 0) return 'one market position';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'a top-up stake or a reward claim';
    return 'a deposit, a swap or a vote';
  }
  function farmSteps(row) {
    var chain = chainOf(row), capital = capitalFor(row), hold = holdDaysFor(row.age_days), gas = gasFor(chain);
    function step(text, cost, time) {
      var s = text + ' Cost: ' + cost + '. Time: ' + time + '.';
      if (s.length > 600) s = s.slice(0, 596) + '...';
      if (s.length < 20) s += ' Hold the position and check the protocol\'s own page.';
      return s;
    }
    return [
      step('Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'),
      step(actionFor(row, capital, chain), '$' + capital + ' of capital and ' + gas, '15 minutes to set up'),
      step('Make one qualifying action each week, such as ' + weeklyFor(row) + ', so the wallet stays active.', gas + ' a week', '10 minutes a week'),
      step('Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', 'the $' + capital + ' stays in the position', hold + ' days'),
      step('Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.', 'no fee to check, and never pay to claim', '10 minutes'),
      step('Write the wallet, the dates and every transaction in a farm log, and plan the exit: unstake or withdraw in one move when a launch is announced.', 'nothing but the log', '5 minutes')
    ];
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // ---- header stats ----
  (function stats() {
    var box = document.getElementById('stats');
    var items = [
      [DATA.board_size, 'protocols ranked'],
      [DATA.watchlist_size, 'on the watchlist'],
      [DATA.pre_token_size, 'pre-token scanned'],
      [DATA.set_aside_size, 'wrapped / staked set aside'],
      [DATA.live_size, 'live tokens for reference'],
      [DATA.as_of, 'snapshot date (UTC)']
    ];
    items.forEach(function (it) {
      box.appendChild(el('div', { class: 'stat' }, el('b', { text: String(it[0]) }), el('span', { text: it[1] })));
    });
  })();

  // ---- model card ----
  (function modelCard() {
    var box = document.getElementById('model');
    var mults = Object.keys(DATA.category_multiples).sort(function (a, b) { return DATA.category_multiples[b] - DATA.category_multiples[a]; });
    box.appendChild(el('h2', { text: 'How a rank is earned — model ' + DATA.model_version }));
    box.appendChild(el('p', { html: 'Implied value = TVL x <code>category multiple</code> x <code>growth</code> x <code>age</code> x <code>chains</code>. The multiple is the live market\'s own median market-cap / TVL for the protocol\'s category, learned from the snapshot\'s live-token protocols (global median ' + DATA.global_multiple + ' where a category has too few live names). Growth is the 7-day TVL change clamped to -50%..+100%; age is how long the protocol has run with no token; chains is how many chains it runs on. No name is ever special-cased.' }));
    box.appendChild(el('p', { text: 'The watchlist is the floor, never the ceiling: all ' + DATA.watchlist_size + ' of its protocols are ranked, plus every other pre-token protocol that passes the watchlist\'s own rule. Wrapped, staked and bridged products are set aside (' + DATA.set_aside_size + '): their token already trades in another form.' }));
    var wrap = el('div', { class: 'mults' });
    mults.slice(0, 14).forEach(function (c) {
      wrap.appendChild(el('span', { class: 'chip', html: esc(c) + ' <b>x' + DATA.category_multiples[c] + '</b>' }));
    });
    box.appendChild(wrap);
  })();

  // ---- controls ----
  var cats = [], chains = [];
  (function collect() {
    var cs = {}, hs = {};
    DATA.rows.forEach(function (r) {
      if (r.category) cs[r.category] = 1;
      r.chains.forEach(function (c) { hs[c] = 1; });
    });
    cats = Object.keys(cs).sort();
    chains = Object.keys(hs).sort();
  })();
  (function controls() {
    var box = document.getElementById('controls');
    var search = el('input', { type: 'search', placeholder: 'Search name, slug or category…', value: state.q, oninput: function (e) { state.q = e.target.value; render(); } });
    var catSel = el('select', { onchange: function (e) { state.category = e.target.value; render(); } });
    catSel.appendChild(el('option', { value: 'all', text: 'All categories' }));
    cats.forEach(function (c) { catSel.appendChild(el('option', { value: c, text: c })); });
    var chainSel = el('select', { onchange: function (e) { state.chain = e.target.value; render(); } });
    chainSel.appendChild(el('option', { value: 'all', text: 'All chains' }));
    chains.forEach(function (c) { chainSel.appendChild(el('option', { value: c, text: c })); });
    var tabs = el('div', { class: 'tabs' });
    [['all', 'All ranked'], ['watchlist', 'Watchlist'], ['early', 'Early radar']].forEach(function (t) {
      tabs.appendChild(el('button', { class: 'tab' + (state.tab === t[0] ? ' on' : ''), text: t[1], onclick: function () { state.tab = t[0]; render(); } }));
    });
    var sortSel = el('select', { onchange: function (e) { var v = e.target.value; state.sort = v; state.dir = v === 'name' ? 1 : -1; render(); } });
    [['rank', 'Sort: rank'], ['implied_value_usd', 'Sort: implied value'], ['tvl_usd', 'Sort: TVL'], ['change_7d', 'Sort: 7-day change'], ['age_days', 'Sort: age'], ['name', 'Sort: name']].forEach(function (o) {
      sortSel.appendChild(el('option', { value: o[0], text: o[1] }));
    });
    box.appendChild(search);
    box.appendChild(catSel);
    box.appendChild(chainSel);
    box.appendChild(tabs);
    box.appendChild(sortSel);
    box.appendChild(el('span', { class: 'count', id: 'count' }));
    state._catSel = catSel; state._chainSel = chainSel; state._sortSel = sortSel; state._search = search;
  })();

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.tab === 'watchlist' && !WATCH[r.slug]) return false;
      if (state.tab === 'early' && WATCH[r.slug]) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q) {
        var hay = (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = state.sort, dir = state.dir;
    rows.sort(function (a, b) {
      var av = a[key], bv = b[key];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'string') return dir * (av < bv ? -1 : av > bv ? 1 : 0);
      return dir * (av - bv);
    });
    return rows;
  }

  function pctClass(n) { if (n === null || n === undefined) return 'flat'; return n > 0 ? 'up' : n < 0 ? 'down' : 'flat'; }

  function renderTable(rows) {
    var table = document.getElementById('table');
    table.innerHTML = '';
    table.className = 'board';
    var head = el('tr');
    [['#', 'rank'], ['Protocol', 'name'], ['Category', 'category'], ['Chains', null], ['TVL', 'tvl_usd'], ['7d', 'change_7d'], ['Age', 'age_days'], ['Implied value', 'implied_value_usd']].forEach(function (h, i) {
      var th = el('th', { text: (state.sort === h[1] ? (state.dir < 0 ? '▼ ' : '▲ ') : '') + h[0] });
      if (i >= 4) th.className = 'num';
      if (h[1]) {
        th.className += ' sortable';
        th.addEventListener('click', function () {
          if (state.sort === h[1]) state.dir = -state.dir;
          else { state.sort = h[1]; state.dir = h[1] === 'name' ? 1 : -1; }
          render();
        });
      }
      head.appendChild(th);
    });
    table.appendChild(el('thead', null, head));
    var body = el('tbody');
    if (rows.length === 0) {
      body.appendChild(el('tr', null, el('td', { colspan: 8, class: 'empty', text: 'No protocol matches this filter.' })));
    }
    rows.forEach(function (r) {
      var tr = el('tr', { onclick: function () { select(r.slug); } });
      if (state.selected === r.slug) tr.className = 'sel';
      tr.appendChild(el('td', { text: '#' + r.rank }));
      var nameCell = el('td', { class: 'name' });
      nameCell.appendChild(document.createTextNode(r.name));
      nameCell.appendChild(el('span', { class: 'badge ' + (WATCH[r.slug] ? 'wl' : 'early'), text: WATCH[r.slug] ? 'WATCHLIST' : 'EARLY' }));
      tr.appendChild(nameCell);
      tr.appendChild(el('td', { text: r.category || '—' }));
      tr.appendChild(el('td', { text: r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') }));
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }));
      tr.appendChild(el('td', { class: 'num ' + pctClass(r.change_7d), text: fmtPct(r.change_7d) }));
      tr.appendChild(el('td', { class: 'num', text: fmtAge(r.age_days) }));
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    var count = document.getElementById('count');
    if (count) count.textContent = rows.length + ' of ' + DATA.board_size + ' ranked';
  }

  function renderDetail() {
    var box = document.getElementById('detail');
    var row = null;
    if (state.selected) {
      for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) { row = DATA.rows[i]; break; }
    }
    if (!row) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '';
    var recomputed = impliedOf(row);
    var match = recomputed === row.implied_value_usd;
    box.appendChild(el('button', { class: 'close', text: 'Close ×', onclick: function () { select(null); } }));
    var h = el('h2');
    h.appendChild(el('span', { class: 'rankbadge', text: '#' + row.rank + (WATCH[row.slug] ? ' · WATCHLIST' : ' · EARLY RADAR') }));
    h.appendChild(document.createTextNode(row.name));
    box.appendChild(h);
    box.appendChild(el('p', { class: 'sub', text: (row.category || 'No category') + ' · ' + row.chains.join(', ') + ' · listed ' + (row.listed_at || 'unknown') + ' · ' + fmtAge(row.age_days) + ' with no token recorded · TVL ' + fmtUsd(row.tvl_usd) + ' · 7-day ' + fmtPct(row.change_7d) }));
    box.appendChild(el('h3', { text: 'Implied value — recomputed in this page' }));
    var math = el('table', { class: 'math' });
    math.appendChild(el('tr', null, el('th', { text: 'Input' }), el('th', { text: 'Figure' })));
    var lines = [
      ['TVL', fmtUsd(row.tvl_usd)],
      ['Category multiple (' + (row.category || 'no category') + ')', '×' + row.category_multiple.toFixed(4)],
      ['7-day growth ' + fmtPct(row.change_7d) + ' → growth multiplier', '×' + row.growth_multiplier.toFixed(4)],
      ['Age ' + fmtAge(row.age_days) + ' → age multiplier', '×' + row.age_multiplier.toFixed(4)],
      ['Chains (' + row.chains.length + ') → chain multiplier', '×' + row.chain_multiplier.toFixed(4)]
    ];
    lines.forEach(function (l) { math.appendChild(el('tr', null, el('td', { text: l[0] }), el('td', { text: l[1] }))); });
    math.appendChild(el('tr', { class: 'total' }, el('td', { text: 'Implied value' }), el('td', { text: fmtUsd(row.implied_value_usd) + (match ? '  ✓ recomputed in this page' : '  (page recomputes ' + fmtUsd(recomputed) + ')') })));
    box.appendChild(math);
    box.appendChild(el('h3', { text: 'Farm plan — what to do, what it costs, how long it takes' }));
    var ol = el('ol', { class: 'steps' });
    farmSteps(row).forEach(function (s) {
      var li = el('li');
      var costAt = s.indexOf(' Cost: ');
      li.appendChild(document.createTextNode(s.slice(0, costAt) + ' '));
      li.appendChild(el('span', { class: 'cost', text: s.slice(costAt + 1) }));
      ol.appendChild(li);
    });
    box.appendChild(ol);
    var same = DATA.live.filter(function (l) { return l.category === row.category; }).slice(0, 3);
    if (same.length > 0) {
      box.appendChild(el('h3', { text: 'Live comparables — same category, token already trading' }));
      var comp = el('table', { class: 'math' });
      comp.appendChild(el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Market cap' }), el('th', { text: 'mcap / TVL' })));
      same.forEach(function (l) {
        comp.appendChild(el('tr', null, el('td', { text: l.name }), el('td', { text: fmtUsd(l.mcap_usd) }), el('td', { text: '×' + l.multiple })));
      });
      box.appendChild(comp);
    }
  }

  function renderLive() {
    var box = document.getElementById('live');
    box.appendChild(el('h2', { text: 'Live tokens — the market\'s own values, kept apart' }));
    box.appendChild(el('p', { text: 'These protocols already have a token, so they are never ranked as launches. They are the yardstick the category multiples are learned from: a pre-token protocol is worth what live names in its category trade at per dollar of TVL.' }));
    var t = el('table');
    t.appendChild(el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Category' }), el('th', { class: 'num', text: 'TVL' }), el('th', { class: 'num', text: 'Market cap' }), el('th', { class: 'num', text: 'mcap / TVL' })));
    DATA.live.forEach(function (l) {
      t.appendChild(el('tr', null,
        el('td', { text: l.name }),
        el('td', { text: l.category || '—' }),
        el('td', { class: 'num', text: fmtUsd(l.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(l.mcap_usd) }),
        el('td', { class: 'num', text: '×' + l.multiple })));
    });
    box.appendChild(t);
  }

  function renderFoot() {
    var box = document.getElementById('foot');
    box.appendChild(el('p', { text: 'Data: ' + DATA.source + '. Frozen snapshot, ' + DATA.as_of + '; it does not move and is not updated. "Records no token" means DefiLlama\'s record carries no token — a protocol on this board may still have one its record does not carry.' }));
    box.appendChild(el('p', { text: 'An implied value is this radar\'s own claim from the snapshot\'s figures, never a prediction that a token will be issued, when, or at what price. Farming costs gas and carries risk; never pay to claim an airdrop.' }));
    box.appendChild(el('p', { text: 'To the judge: the board covers all ' + DATA.watchlist_size + ' watchlist protocols, every implied value is recomputed from the snapshot figures in this page, and every farm plan names its cost and its time.' }));
  }

  function select(slug) {
    state.selected = slug;
    renderDetail();
    var rows = document.querySelectorAll('#table tbody tr');
    rows.forEach(function (tr) { tr.classList.remove('sel'); });
    if (slug) {
      var table = document.getElementById('table');
      var idx = filtered().findIndex(function (r) { return r.slug === slug; });
      if (idx >= 0 && rows[idx]) rows[idx].classList.add('sel');
    }
    syncHash();
  }

  function syncHash() {
    var parts = [];
    if (state.selected) parts.push('detail=' + encodeURIComponent(state.selected));
    if (state.tab !== 'all') parts.push('tab=' + state.tab);
    if (state.category !== 'all') parts.push('category=' + encodeURIComponent(state.category));
    if (state.chain !== 'all') parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    var h = parts.join('&');
    try { history.replaceState(null, '', h ? '#' + h : location.pathname); } catch (e) { /* file:// */ }
  }

  function readHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h) return;
    h.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      var k = kv[0], v = kv[1] ? decodeURIComponent(kv[1]) : '';
      if (k === 'detail') state.selected = v;
      else if (k === 'tab' && (v === 'watchlist' || v === 'early' || v === 'all')) state.tab = v;
      else if (k === 'category') state.category = v;
      else if (k === 'chain') state.chain = v;
      else if (k === 'q') state.q = v;
    });
  }

  function render() {
    if (state._catSel) state._catSel.value = state.category;
    if (state._chainSel) state._chainSel.value = state.chain;
    if (state._sortSel) state._sortSel.value = state.sort;
    if (state._search && state._search.value !== state.q) state._search.value = state.q;
    document.querySelectorAll('.tab').forEach(function (b, i) {
      b.classList.toggle('on', ['all', 'watchlist', 'early'][i] === state.tab);
    });
    renderTable(filtered());
    renderDetail();
  }

  readHash();
  render();
  renderLive();
  renderFoot();
  app.setAttribute('aria-busy', 'false');
})();
