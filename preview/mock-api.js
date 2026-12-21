/* Browser-only stand-in for the Flask + MongoDB API, used ONLY by the standalone preview page.
   It answers the same /api routes with the same JSON shapes, saving data in localStorage.
   The real app does not use this file. */
(() => {
  const KEY = 'spendwise-preview-v1';
  const SOURCES = ['Salary', 'Pocket Money', 'Freelance', 'Business', 'Other'];
  const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Bills', 'Other'];
  const TEMPLATE = [[1, 'income', 'Salary', 'Salary', 45000], [20, 'income', 'Freelance', 'Freelance Work', 8000], [3, 'expense', 'Bills', 'Rent share', 6500],
    [4, 'expense', 'Food', 'Groceries', 2500], [6, 'expense', 'Transport', 'Metro card recharge', 1200], [8, 'expense', 'Shopping', 'New headphones', 2200],
    [11, 'expense', 'Food', 'Dinner with friends', 1800], [13, 'expense', 'Entertainment', 'Movie night', 900], [15, 'expense', 'Education', 'Online course', 1500],
    [18, 'expense', 'Food', 'Weekend groceries', 1900], [21, 'expense', 'Health', 'Pharmacy', 650], [24, 'expense', 'Transport', 'Cab rides', 1600]];
  const BUDGETS = { Food: 10000, Transport: 5000, Shopping: 5000, Entertainment: 3000 };
  const r2 = n => Math.round(n * 100) / 100;
  const nowMonth = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 7);
  const shift = (m, d) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + d; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16);
  const total = (l, k) => r2(l.filter(t => t.type === k).reduce((s, t) => s + t.amount, 0));
  const inMonth = (l, m) => l.filter(t => t.date.startsWith(m));
  const byCat = l => Object.fromEntries(Object.entries(l.filter(t => t.type === 'expense').reduce((a, t) => (a[t.category] = r2((a[t.category] || 0) + t.amount), a), {})).sort((a, b) => b[1] - a[1]));
  const pct = (n, b) => b ? Math.round((n - b) / Math.abs(b) * 100) : null;
  const sortTx = l => [...l].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  function sample() {
    const rows = [], today = new Date(), day = today.getDate();
    for (let back = 0; back < 4; back++) {
      const month = shift(nowMonth(), -back), scale = 1 + (back % 2) * 0.1 - back * 0.04;
      for (const [d, type, category, description, amount] of TEMPLATE) {
        if (back === 0 && d > day) continue;
        rows.push({ id: uid(), type, category, description, amount: r2(type === 'income' ? amount : amount * scale), date: month + '-' + String(d).padStart(2, '0'), created_at: new Date().toISOString() });
      }
    }
    return rows;
  }
  function read() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch (e) { /* ignore */ }
    const fresh = { tx: sample(), budgets: Object.entries(BUDGETS).map(([category, limit]) => ({ id: uid(), category, limit })), profile: { name: 'Macha' } };
    write(fresh); return fresh;
  }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { window.__spendwiseMem = s; } }
  let mem = null;
  const db = () => mem || (mem = read());
  const save = () => write(mem);

  function validate(d) {
    if (!d || typeof d !== 'object') return ['Send the transaction as JSON.'];
    if (!['income', 'expense'].includes(d.type)) return ['Type must be income or expense.'];
    if (!(d.type === 'income' ? SOURCES : CATEGORIES).includes(d.category)) return ['Choose a valid source or category.'];
    const amount = r2(Number(d.amount));
    if (d.amount === '' || d.amount === null || !isFinite(amount)) return ['Enter a valid amount.'];
    if (amount <= 0) return ['Amount must be greater than zero.'];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) || isNaN(new Date(d.date + 'T00:00:00'))) return ['Enter a valid date.'];
    const description = String(d.description || '').trim();
    if (!description || description.length > 80) return ['Description is required (up to 80 characters).'];
    return [null, { type: d.type, category: d.category, amount, date: d.date, description }];
  }
  const res = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  const err = (m, s = 400) => res({ error: m }, s);

  function handle(url, method, body) {
    const u = new URL(url, location.href), path = u.pathname.replace(/^\/api/, ''), q = u.searchParams, s = db();
    const month = /^\d{4}-\d{2}$/.test(q.get('month') || '') ? q.get('month') : nowMonth();
    let m;
    if (path === '/health') return res({ status: 'ok', database: 'PREVIEW MODE – browser storage, not MongoDB', mode: 'preview' });
    if (path === '/transactions' && method === 'GET') return res(sortTx(s.tx));
    if (path === '/transactions' && method === 'POST') { const [e, c] = validate(body); if (e) return err(e); const t = { ...c, id: uid(), created_at: new Date().toISOString() }; s.tx.push(t); save(); return res(t, 201); }
    if ((m = path.match(/^\/transactions\/(.+)$/))) {
      const i = s.tx.findIndex(t => t.id === m[1]); if (i < 0) return err('Transaction not found.', 404);
      if (method === 'DELETE') { s.tx.splice(i, 1); save(); return res({ deleted: m[1] }); }
      const [e, c] = validate(body); if (e) return err(e); Object.assign(s.tx[i], c); save(); return res({ id: m[1], ...c });
    }
    if (path === '/dashboard') {
      const items = sortTx(s.tx), cur = inMonth(items, month), prev = inMonth(items, shift(month, -1));
      const income = total(cur, 'income'), expenses = total(cur, 'expense'), balance = r2(total(items, 'income') - total(items, 'expense'));
      const months = [-3, -2, -1, 0].map(b => shift(month, b));
      return res({ month, balance, income, expenses, savings_rate: Math.max(income ? Math.round((income - expenses) / income * 100) : 0, 0),
        changes: { balance: pct(balance, r2(balance - (income - expenses))), income: pct(income, total(prev, 'income')), expenses: pct(expenses, total(prev, 'expense')) },
        cashflow: { months, income: months.map(x => total(inMonth(items, x), 'income')), expenses: months.map(x => total(inMonth(items, x), 'expense')) },
        categories: byCat(cur), recent: cur.slice(0, 5) });
    }
    if (path === '/analytics') {
      const months = [-5, -4, -3, -2, -1, 0].map(b => shift(month, b)), cur = inMonth(s.tx, month), ex = cur.filter(t => t.type === 'expense'), daily = {};
      ex.forEach(t => { daily[t.date] = r2((daily[t.date] || 0) + t.amount); });
      const big = ex.reduce((a, t) => (!a || t.amount > a.amount ? t : a), null);
      return res({ month, months, income: months.map(x => total(inMonth(s.tx, x), 'income')), expenses: months.map(x => total(inMonth(s.tx, x), 'expense')), categories: byCat(cur),
        daily: Object.fromEntries(Object.entries(daily).sort()), biggest: big && { description: big.description, amount: big.amount, category: big.category, date: big.date },
        average_expense: ex.length ? r2(ex.reduce((a, t) => a + t.amount, 0) / ex.length) : 0 });
    }
    if (path === '/budgets' && method === 'GET') {
      const spent = byCat(inMonth(s.tx, month));
      return res([...s.budgets].sort((a, b) => a.category.localeCompare(b.category)).map(b => ({ ...b, spent: spent[b.category] || 0, percent: Math.round((spent[b.category] || 0) / b.limit * 100) })));
    }
    if (path === '/budgets' && method === 'POST') {
      const limit = Number(body && body.limit);
      if (!CATEGORIES.includes(body && body.category) || !isFinite(limit) || limit <= 0 || body.limit === '') return err('Choose a category and a limit above zero.');
      const ex = s.budgets.find(b => b.category === body.category);
      if (ex) ex.limit = r2(limit); else s.budgets.push({ id: uid(), category: body.category, limit: r2(limit) });
      save(); return res({ category: body.category, limit: r2(limit) }, 201);
    }
    if ((m = path.match(/^\/budgets\/(.+)$/)) && method === 'DELETE') {
      const i = s.budgets.findIndex(b => b.id === m[1]); if (i < 0) return err('Budget not found.', 404);
      s.budgets.splice(i, 1); save(); return res({ deleted: m[1] });
    }
    if (path === '/settings' && method === 'GET') return res(s.profile);
    if (path === '/settings' && method === 'PUT') { const n = String((body && body.name) || '').trim(); if (!n || n.length > 30) return err('Name must be 1 to 30 characters.'); s.profile.name = n; save(); return res(s.profile); }
    if (path === '/seed') { const rows = sample(); s.tx.push(...rows); Object.entries(BUDGETS).forEach(([category, limit]) => { const b = s.budgets.find(x => x.category === category); if (b) b.limit = limit; else s.budgets.push({ id: uid(), category, limit }); }); save(); return res({ added: rows.length }, 201); }
    if (path === '/data' && method === 'DELETE') { const r = { transactions: s.tx.length, budgets: s.budgets.length }; s.tx = []; s.budgets = []; save(); return res(r); }
    if (path === '/export') {
      const esc = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      const lines = ['date,type,category,description,amount', ...sortTx(s.tx).map(t => [t.date, t.type, t.category, (/^[=+\-@]/.test(t.description) ? "'" : '') + t.description, t.amount].map(x => esc(String(x))).join(','))];
      return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/csv' } });
    }
    return err('Not found.', 404);
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!/^(https?:\/\/[^/]+)?\/api\//.test(url)) return realFetch(input, init);
    let body; try { body = init.body ? JSON.parse(init.body) : undefined; } catch (e) { body = undefined; }
    return Promise.resolve(handle(url, (init.method || 'GET').toUpperCase(), body));
  };

  // The CSV link is a normal <a download>, so give it a real downloadable blob in preview mode
  document.addEventListener('click', async e => {
    const a = e.target.closest('#exportLink'); if (!a) return;
    e.preventDefault();
    if (window.top !== window) { const t = document.getElementById('toast'); t.textContent = 'CSV download works in the full Flask app and in the downloaded preview file.'; setTimeout(() => { t.textContent = ''; }, 4000); return; }
    const blob = await (await window.fetch('/api/export')).blob(), l = document.createElement('a');
    l.href = URL.createObjectURL(blob); l.download = 'spendwise-transactions.csv'; l.click();
  });
  window.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('div');
    b.textContent = 'PREVIEW MODE · data lives in this browser only (no Flask/MongoDB here)';
    b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:200;background:#fbbf24;color:#1b1500;font:700 11px Manrope,sans-serif;text-align:center;padding:3px 8px';
    document.body.appendChild(b); document.body.style.paddingTop = '22px';
  });
})();
