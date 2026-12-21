/* SpendWise front end. Talks to the Flask API under /api (which stores everything in MongoDB). */
const $ = id => document.getElementById(id);
const SOURCES = ['Salary', 'Pocket Money', 'Freelance', 'Business', 'Other'];
const CATS = ['Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Bills', 'Other'];
const COLORS = { Food: '#fb923c', Transport: '#3b82f6', Shopping: '#22c55e', Education: '#a855f7', Entertainment: '#ec4899', Health: '#14b8a6', Bills: '#eab308', Other: '#94a3b8',
  Salary: '#22c55e', 'Pocket Money': '#38bdf8', Freelance: '#14b8a6', Business: '#a855f7' };
const EMOJI = { Food: '🍔', Transport: '🚗', Shopping: '🛍️', Education: '📚', Entertainment: '🎬', Health: '💊', Bills: '🧾', Other: '📦' };
const ICONS = {
  dashboard: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  transactions: 'M4 7h14l-3-3M20 17H6l3 3',
  budgets: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z',
  analytics: 'M5 20V11M12 20V4M19 20v-7',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 00-2-1.2L14 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 002 1.2L10 21h4l.4-2.7a7 7 0 002-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z'
};
const PAGES = { dashboard: 'Dashboard', transactions: 'Transactions', budgets: 'Budgets', analytics: 'Analytics', settings: 'Settings' };

const state = { month: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 7),
  dash: null, tx: [], budgets: [], analytics: null, profile: { name: 'Friend' } };
const charts = {};

const money = n => (n < 0 ? '−' : '') + '₹' + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const options = list => list.map(c => `<option>${c}</option>`).join('');
const monthName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const shortMonth = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' });
const prettyDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const svg = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const EDIT = 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', TRASH = 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6';

function toast(text, bad) {
  const t = $('toast');
  t.textContent = text; t.className = bad ? 'bad' : '';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.textContent = ''; }, 4000);
}

async function api(url, method = 'GET', body) {
  let response;
  try {
    response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  } catch (e) { throw new Error('Cannot reach the Flask server. Is "python app.py" running?'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed (' + response.status + ')');
  return data;
}

async function load() {
  const m = '?month=' + state.month;
  try {
    const [dash, tx, budgets, analytics, profile] = await Promise.all([
      api('/api/dashboard' + m), api('/api/transactions'), api('/api/budgets' + m), api('/api/analytics' + m), api('/api/settings')]);
    Object.assign(state, { dash, tx, budgets, analytics, profile });
    render();
  } catch (e) { toast(e.message, true); }
}

/* ---------- rendering ---------- */
function sparkline(values, color, id) {
  const w = 200, h = 52, max = Math.max(...values, 1), min = Math.min(...values, 0);
  const pts = values.map((v, i) => [i / (values.length - 1) * w, h - 8 - (v - min) / ((max - min) || 1) * (h - 22)]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const mx = (pts[i - 1][0] + pts[i][0]) / 2; d += ` C${mx},${pts[i - 1][1]} ${mx},${pts[i][1]} ${pts[i][0]},${pts[i][1]}`; }
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="stroke:${color};stroke-width:2;fill:none"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w},${h} L0,${h} Z" fill="url(#g${id})" stroke="none"/><path d="${d}"/></svg>`;
}

function delta(p) {
  if (p === null || p === undefined) return '';
  return `<span class="delta ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '↑' : '↓'} ${p > 0 ? '+' : ''}${p}%</span>`;
}

function txRow(x) {
  const inc = x.type === 'income';
  return `<div class="tx"><span class="date muted" data-cat="${esc(x.category)}">${prettyDate(x.date)}</span><span class="desc" title="${esc(x.description)}">${esc(x.description)}</span>
    <span class="cat"><span class="pill" style="background:${COLORS[x.category] || '#64748b'}">${esc(x.category)}</span></span>
    <span class="amt ${inc ? 'in' : 'out'}">${inc ? '+' : '−'}${money(x.amount)}</span>
    <span class="acts"><button data-edit="${x.id}" aria-label="Edit ${esc(x.description)}">${svg(EDIT)}</button><button data-del="${x.id}" aria-label="Delete ${esc(x.description)}">${svg(TRASH)}</button></span></div>`;
}
const txHead = '<div class="tx head"><span>Date</span><span>Description</span><span>Category</span><span style="text-align:right">Amount</span><span></span></div>';

function budgetColor(p) { return p > 100 ? 'var(--red)' : p >= 80 ? 'var(--amber)' : 'var(--green)'; }

function render() {
  const d = state.dash, name = state.profile.name;
  $('avatar').textContent = (name[0] || 'S').toUpperCase();
  $('pname').value = $('pname') === document.activeElement ? $('pname').value : name;
  $('month').value = state.month;
  route(true);
  const net = d.cashflow.income.map((v, i) => v - d.cashflow.expenses[i]);
  const balSeries = net.reduce((a, v) => (a.push((a.at(-1) || 0) + v), a), []);
  const rateSeries = net.map((v, i) => d.cashflow.income[i] ? Math.max(0, v / d.cashflow.income[i] * 100) : 0);
  const card = (cls, color, bg, emoji, label, value, ch, series) => `<div class="stat ${cls}"><div class="stat-top"><span class="ico" style="background:${bg}">${emoji}</span><span class="label">${label}</span></div><div class="val">${value}${delta(ch)}</div>${sparkline(series, color, cls)}</div>`;
  $('cards').innerHTML =
    card('balance', '#9b6dff', '#5b3fd0', '👛', 'Total Balance', money(d.balance), d.changes.balance, balSeries) +
    card('income', '#22d3a0', '#16a870', '⬆', 'Total Income', money(d.income), d.changes.income, d.cashflow.income) +
    card('expense', '#ff6b8a', '#d63a5c', '⬇', 'Total Expenses', money(d.expenses), d.changes.expenses, d.cashflow.expenses) +
    card('rate', '#9b6dff', '#b8862b', '⭐', 'Savings Rate', d.savings_rate + '%', null, rateSeries);

  $('recent').innerHTML = d.recent.length ? txHead + d.recent.map(txRow).join('') : '<p class="empty">No transactions in ' + monthName(state.month) + ' yet.</p>';
  $('budgetMini').innerHTML = state.budgets.length ? state.budgets.slice(0, 4).map(budgetItem).join('') : '<p class="empty">No budgets yet. <a href="#budgets" style="color:#cfc8ff">Create one</a>.</p>';
  $('blist').innerHTML = state.budgets.map(budgetCard).join('') || '<p class="empty card">No budgets yet. Pick a category above and set a monthly limit.</p>';
  $('subtitle').textContent = location.hash === '#dashboard' || !location.hash ? 'Here\'s your financial overview for ' + monthName(state.month) + '.' : monthName(state.month);
  renderList(); renderAnalyticsStats(); renderBell(); drawCharts();
  $('exportLink').href = '/api/export';
}

function budgetItem(b) {
  const p = Math.min(b.percent, 100);
  return `<div class="bitem"><span class="e">${EMOJI[b.category] || '📦'}</span><b>${esc(b.category)} <small>${money(b.spent)} / ${money(b.limit)}</small></b><span class="pc" style="color:${budgetColor(b.percent)}">${b.percent}%</span>
    <div class="meter"><div style="width:${p}%;background:${budgetColor(b.percent)}"></div></div></div>`;
}
function budgetCard(b) {
  const left = b.limit - b.spent;
  return `<div class="card bcard"><div class="top"><b>${EMOJI[b.category] || '📦'} ${esc(b.category)}</b><span class="acts"><button data-bedit="${b.id}" data-cat="${esc(b.category)}" data-limit="${b.limit}" aria-label="Edit ${esc(b.category)} budget">${svg(EDIT)}</button><button data-bdel="${b.id}" aria-label="Delete ${esc(b.category)} budget">${svg(TRASH)}</button></span></div>
    <span class="muted">${money(b.spent)} of ${money(b.limit)} this month</span>
    <div class="meter"><div style="width:${Math.min(b.percent, 100)}%;background:${budgetColor(b.percent)}"></div></div>
    <span style="color:${budgetColor(b.percent)};font-weight:700">${left < 0 ? 'Over budget by ' + money(-left) : money(left) + ' left'} · ${b.percent}%</span></div>`;
}

function renderList() {
  const q = $('q').value.trim().toLowerCase(), cat = $('fc').value, type = $('ft').value, all = $('fm').value === 'all';
  let list = state.tx.filter(x => (all || x.date.startsWith(state.month)) && (!q || x.description.toLowerCase().includes(q))
    && (!cat || x.category === cat) && (!type || x.type === type));
  const sort = $('sort').value;
  if (sort === 'old') list = [...list].reverse(); else if (sort === 'high') list = [...list].sort((a, b) => b.amount - a.amount);
  $('list').innerHTML = list.length ? txHead + list.map(txRow).join('') : '<p class="empty">No transactions match. Try another month or filter.</p>';
}

function renderAnalyticsStats() {
  const a = state.analytics, d = state.dash;
  $('astats').innerHTML = `<div class="card"><span class="muted">Biggest expense</span><h3>${a.biggest ? money(a.biggest.amount) : '—'}</h3><span class="muted">${a.biggest ? esc(a.biggest.description) + ' · ' + esc(a.biggest.category) : 'No expenses this month'}</span></div>
    <div class="card"><span class="muted">Average expense</span><h3>${money(a.average_expense)}</h3><span class="muted">per transaction in ${monthName(a.month)}</span></div>
    <div class="card"><span class="muted">Savings rate</span><h3>${d.savings_rate}%</h3><span class="muted">of income kept this month</span></div>`;
}

function renderBell() {
  const alerts = state.budgets.filter(b => b.percent >= 80);
  $('badge').hidden = !alerts.length; $('badge').textContent = alerts.length;
  $('pop').innerHTML = '<h4>Budget alerts</h4>' + (alerts.map(b => `<div class="note">${EMOJI[b.category] || ''} <b>${esc(b.category)}</b> is at ${b.percent}% of its budget${b.percent > 100 ? ' — over by ' + money(b.spent - b.limit) : ''}.</div>`).join('') || '<div class="note">All budgets are on track. 🎉</div>');
}

function drawCharts() {
  if (!window.Chart || !state.dash) return;
  Chart.defaults.color = '#a49fd0'; Chart.defaults.font.family = 'Manrope, system-ui, sans-serif';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (id, config) => {
    if (charts[id]) charts[id].destroy();
    const el = $(id); if (!el || !el.offsetParent) return; // skip hidden pages; drawn when shown
    config.options = Object.assign({ maintainAspectRatio: false, animation: calm ? false : { duration: 500 }, devicePixelRatio: Math.min(window.devicePixelRatio, 2) }, config.options);
    charts[id] = new Chart(el, config);
  };
  const grid = { grid: { color: '#2c256088' }, border: { display: false } };
  const rupee = { ticks: { callback: v => v >= 1000 ? v / 1000 + 'k' : v } };
  const d = state.dash, a = state.analytics, noLegend = { plugins: { legend: { display: false } } };
  make('cashflow', { type: 'bar', data: { labels: d.cashflow.months.map(shortMonth), datasets: [
    { label: 'Income', data: d.cashflow.income, backgroundColor: '#8b5cf6', borderRadius: 6 }, { label: 'Expenses', data: d.cashflow.expenses, backgroundColor: '#ec4899', borderRadius: 6 }] },
    options: { ...noLegend, scales: { y: { ...grid, ...rupee, beginAtZero: true }, x: { grid: { display: false }, border: { display: false } } } } });
  const cats = Object.entries(d.categories), sum = cats.reduce((s, c) => s + c[1], 0);
  make('donut', { type: 'doughnut', data: { labels: cats.map(c => c[0]), datasets: [{ data: cats.map(c => c[1]), backgroundColor: cats.map(c => COLORS[c[0]]), borderColor: '#17133a', borderWidth: 3 }] },
    options: { cutout: '68%', ...noLegend } });
  $('donutMid').innerHTML = sum ? `<b>${money(sum)}</b><span>Total</span>` : '<span>No expenses</span>';
  $('donutLegend').innerHTML = cats.map(c => `<li><i style="background:${COLORS[c[0]]}"></i>${esc(c[0])}<b>${Math.round(c[1] / sum * 100)}%</b></li>`).join('');
  make('bars', { type: 'bar', data: { labels: a.months.map(shortMonth), datasets: [{ label: 'Income', data: a.income, backgroundColor: '#8b5cf6', borderRadius: 6 }, { label: 'Expenses', data: a.expenses, backgroundColor: '#ec4899', borderRadius: 6 }] },
    options: { scales: { y: { ...grid, ...rupee, beginAtZero: true }, x: { grid: { display: false } } } } });
  const days = Object.keys(a.daily);
  make('line', { type: 'line', data: { labels: days.map(x => x.slice(8)), datasets: [{ label: 'Spent', data: days.map(x => a.daily[x]), borderColor: '#ec4899', backgroundColor: '#ec489922', fill: true, tension: .35, pointRadius: 3 }] },
    options: { ...noLegend, scales: { y: { ...grid, ...rupee, beginAtZero: true }, x: { grid: { display: false } } } } });
}

/* ---------- add / edit transaction dialog ---------- */
const dlg = $('txDialog'), form = $('txForm');
function setKind(kind) {
  form.dataset.kind = kind;
  form.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.kind === kind));
  const keep = form.elements.category.value;
  form.elements.category.innerHTML = options(kind === 'income' ? SOURCES : CATS);
  if ([...form.elements.category.options].some(o => o.value === keep)) form.elements.category.value = keep;
}
function openTx(kind, item) {
  form.reset(); $('txErr').textContent = '';
  form.dataset.id = item ? item.id : '';
  setKind(kind);
  form.elements.date.value = today();
  if (item) ['category', 'amount', 'date', 'description'].forEach(k => form.elements[k].value = item[k]);
  $('txHeading').textContent = item ? 'Edit transaction' : 'Add transaction';
  dlg.showModal();
}
form.querySelectorAll('.seg button').forEach(b => b.onclick = () => setKind(b.dataset.kind));
$('txCancel').onclick = () => dlg.close();
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('txSave'); if (button.disabled) return;
  button.disabled = true; $('txErr').textContent = '';
  const id = form.dataset.id;
  try {
    const body = { ...Object.fromEntries(new FormData(form)), type: form.dataset.kind };
    await api('/api/transactions' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', body);
    dlg.close(); toast(id ? 'Transaction updated.' : (body.type === 'income' ? 'Income saved.' : 'Expense saved.'));
    await load();
  } catch (e) { $('txErr').textContent = e.message; }
  button.disabled = false;
});

function confirmDelete(text) {
  $('confirmText').textContent = text;
  return new Promise(resolve => { const c = $('confirmDialog'); c.returnValue = ''; c.onclose = () => resolve(c.returnValue === 'yes'); c.showModal(); });
}

document.addEventListener('click', async event => {
  const t = event.target.closest('button, a');
  if (!t) return;
  const { edit, del, add, bedit, bdel } = t.dataset;
  try {
    if (add) openTx(add);
    if (edit) { const x = state.tx.find(i => i.id === edit); if (x) openTx(x.type, x); }
    if (del && await confirmDelete('Delete this transaction?')) { await api('/api/transactions/' + del, 'DELETE'); toast('Transaction deleted.'); await load(); }
    if (bdel && await confirmDelete('Delete this budget?')) { await api('/api/budgets/' + bdel, 'DELETE'); toast('Budget deleted.'); await load(); }
    if (bedit) { $('bc').value = t.dataset.cat; $('ba').value = t.dataset.limit; $('ba').focus(); location.hash = 'budgets'; }
  } catch (e) { toast(e.message, true); }
});

/* ---------- budgets, settings, filters ---------- */
$('bform').addEventListener('submit', async event => {
  event.preventDefault();
  try { await api('/api/budgets', 'POST', { category: $('bc').value, limit: $('ba').value }); event.target.reset(); toast('Budget saved.'); await load(); }
  catch (e) { toast(e.message, true); }
});
$('pform').addEventListener('submit', async event => {
  event.preventDefault();
  try { await api('/api/settings', 'PUT', { name: $('pname').value }); toast('Name saved.'); await load(); } catch (e) { toast(e.message, true); }
});
$('seed').onclick = async () => { try { const r = await api('/api/seed', 'POST'); toast('Added ' + r.added + ' demo transactions.'); await load(); } catch (e) { toast(e.message, true); } };
$('wipe').onclick = async () => {
  if (!await confirmDelete('Delete ALL transactions and budgets?')) return;
  try { await api('/api/data', 'DELETE'); toast('All data deleted.'); await load(); } catch (e) { toast(e.message, true); }
};
$('reload').onclick = () => { load(); checkHealth(); };
async function checkHealth() {
  try { const h = await api('/api/health'); $('dbstatus').textContent = '● Database: ' + h.database; $('dbstatus').className = 'status ok'; }
  catch (e) { $('dbstatus').textContent = '● ' + e.message; $('dbstatus').className = 'status bad'; }
}
let typing;
$('filters').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(renderList, 120); });
$('gsearch').addEventListener('input', () => { $('q').value = $('gsearch').value; if (location.hash !== '#transactions') location.hash = 'transactions'; renderList(); });
$('month').addEventListener('change', () => { if ($('month').value) { state.month = $('month').value; load(); } });

/* ---------- navigation ---------- */
$('nav').innerHTML = Object.entries(PAGES).map(([k, n]) => `<a href="#${k}">${svg(ICONS[k])}${n}</a>`).join('');
$('bc').innerHTML = options(CATS);
$('fc').innerHTML = '<option value="">All categories</option>' + options([...new Set([...CATS, ...SOURCES])]);
$('pop').hidden = true;
$('bell').onclick = e => { e.stopPropagation(); $('pop').hidden = !$('pop').hidden; $('bell').setAttribute('aria-expanded', String(!$('pop').hidden)); };
document.addEventListener('click', e => { if (!e.target.closest('.bell-wrap')) $('pop').hidden = true; });
const closeMenu = () => document.body.classList.remove('menu-open');
$('menuBtn').onclick = () => document.body.classList.toggle('menu-open');
$('scrim').onclick = closeMenu;

function route(quiet) {
  const page = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === page));
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + page));
  $('title').textContent = page === 'dashboard' ? 'Welcome back, ' + state.profile.name + '! 👋' : PAGES[page];
  document.title = PAGES[page] + ' – SpendWise';
  closeMenu();
  if (page === 'settings') checkHealth();
  if (!quiet) { $('subtitle').textContent = page === 'dashboard' ? 'Here\'s your financial overview for ' + monthName(state.month) + '.' : monthName(state.month); drawCharts(); }
}
addEventListener('hashchange', () => route());

document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, select, textarea') || document.querySelector('dialog[open]')) return;
  if (event.key === '/') { event.preventDefault(); $('gsearch').focus(); return; }
  const k = event.key.toLowerCase();
  if (k === 'i') openTx('income'); else if (k === 'e') openTx('expense'); else if (k === 'd') location.hash = 'dashboard';
});

route(); load();
