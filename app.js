(() => {
const E = window.E, $ = s => document.querySelector(s), view = $('#view'), sheet = $('#sheet');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
const n0 = v => Math.round(v || 0).toLocaleString('en-US'), n1 = v => (Math.round((v || 0) * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 });
const r1 = v => Math.round(v * 10) / 10, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => E.iso(new Date()), day = (s, o) => E.at(s).toLocaleDateString('en-US', o);
const short = s => day(s, { month: 'short', day: 'numeric' }), WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h >= 17 && h < 21 ? 'Dinner' : 'Snacks'; };

const P = {
  ok: 'M5 12l5 5 9-11', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M12 8v8M16 8v8', work: 'M6.500 7v10M3.500 9.500v5M17.500 7v10M20.500 9.500v5M6.500 12h11', today: 'M4 6h16M4 12h16M4 18h10', food: 'M3 12.500h18a9 8.500 0 0 1-18 0zM10.500 12.500C6 12.500 4 9.500 4.500 6c4-.5 6.500 2 6 6.500zM13 12.500a3.700 3.700 0 1 1 6.900 0M10.300 7.600C9.800 5 11.300 3 14 2.500c.9 2 .6 4-.6 5.800', trends: 'M3 18l6-7 4 4 8-10M3 21h18', plan: 'M4 7h16M4 12h10M4 17h13M18 10l3 2-3 2', pantry: 'M7 3h10v3H7zM6 6h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM9 12h6',
  pill: 'M10 20a5 5 0 0 1-6-6 5 5 0 0 1 1-2l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-2 1M8.500 8.500l7 7',
  plus: 'M12 5v14M5 12h14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z',
  set: 'M4 7h9M19 7h1M4 17h3M13 17h7M16 7m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M10 17m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0', minus: 'M5 12h14', cam: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 13m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0', label: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', edit: 'M5 19l1-4L16 5l3 3L9 18z', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13' };
const ic = (n, x = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${x}><path d="${P[n]}"/></svg>`;

/* ---------- Saved data ---------- */
const COLS = ['app', 'days', 'weights', 'foods', 'recipes', 'supps', 'workouts', 'sessions'];
const S = Object.fromEntries(COLS.map(c => [c, {}])), got = {}, pend = [], chain = {};
let db = null, sample = null, saver = null, caps = null, mode = 'loading', slow = false, dirty = true, D = {};
const HOSTED = !(window.claude && window.claude.use), KEY = 'intake-v1';
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { toast('This phone’s storage is full, so that wasn’t saved. Back up from Settings.'); } };
const st = { date: today(), rng: 0, left: true, tab: 'Foods', q: '' };
const deep = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? deep(o[k], b[k]) : b[k]; return o; };
const apply = o => { const c = S[o.col]; if (o.how === 'delete') delete c[o.id]; else c[o.id] = o.how === 'merge' ? deep(c[o.id] || {}, o.data) : o.data; };
function save(col, id, data, how = 'set') {
  const o = { col, id, data, how }; apply(o); dirty = true; draw();
  if (HOSTED) persist();
  if (!db) return Promise.resolve();
  pend.push(o); const key = col + '/' + id, ref = db.doc(key), whole = S[col][id];
  const go = () => how === 'delete' ? ref.delete() : how === 'set' ? ref.set(data)
    : ref.update(data).catch(e => { if (e && e.code === 'invalid_argument') return ref.set(whole); throw e; });
  const run = () => go().catch(e => { if (e && e.code === 'unavailable') return new Promise(r => setTimeout(r, 700 + Math.random() * 600)).then(go); throw e; });
  return chain[key] = (chain[key] || Promise.resolve()).then(run).catch(() => toast('That change didn’t save. Check your connection and try again.')).finally(() => pend.splice(pend.indexOf(o), 1));
}
const VER = 29; // keep in step with sw.js
// Look for a new version on every open and return, then reload into it when nothing is being typed
let checkApp = null;
function updates() {
  const sw = navigator.serviceWorker, had = !!sw.controller; let reg = null, ready = false;
  const swap = () => { if (ready && (document.hidden || !($('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)))) { ready = false; syncSess(); location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (had) { ready = true; swap(); } });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; checkApp = () => r.update().catch(() => {}); checkApp(); }).catch(() => {});
  document.addEventListener('visibilitychange', () => { swap(); if (!document.hidden && reg) reg.update().catch(() => {}); });
}
async function boot() {
  const C = window.claude, use = n => C && C.use ? C.use(n).catch(() => null) : Promise.resolve(null);
  if (HOSTED) {
    try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); COLS.forEach(c => { S[c] = o[c] || {}; got[c] = true; }); } catch (_) { COLS.forEach(c => { got[c] = true; }); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if ('serviceWorker' in navigator && location.protocol === 'https:') updates();
    saver = { save: async o => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([o.data])); a.download = o.filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } };
    mode = cfg() ? 'on' : 'new'; draw(); return health();
  }
  use('sample').then(async s => { sample = s; if (s) caps = await s.limits().catch(() => null); });
  use('downloads').then(d => { saver = d; });
  const t = setTimeout(() => { slow = true; draw(); }, 10000);
  db = await use('db');
  if (!db) { clearTimeout(t); mode = 'off'; return draw(); }
  const fail = () => { clearTimeout(t); mode = 'off'; db = null; draw(); };
  for (const col of COLS) {
    const q = col === 'days' || col === 'weights' || col === 'workouts' ? db.collection(col).orderBy('d', 'desc').limit(1000) : db.collection(col).limit(1000);
    q.onSnapshot(s => {
      const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); S[col] = m; pend.filter(o => o.col === col).forEach(apply);
      if (!s.metadata.fromCache || s.docs.length) got[col] = true;
      dirty = true;
      if (got.app && S.app.settings) mode = 'on';
      else if (!s.metadata.fromCache && col === 'app') mode = 'new';
      if (COLS.every(c => got[c])) { clearTimeout(t); slow = false; }
      draw();
    }, fail);
  }
}
const cfg = () => S.app.settings;
const bfOk = v => { v = r1(num(v)); return v >= 3 && v <= 75 ? v : 0; }; // body fat %, or 0 if it can't be right
// Weight handed over by the iPhone Shortcut: #w=195.3 lb&d=2026-12-23
function health() {
  if (!/^#w=/.test(location.hash)) return; const q = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, '', location.pathname + '#today');
  if (!cfg()) return toast('Finish setup first, then open it from your Shortcut again.');
  const raw = q.get('w') || '', v = num(raw), lb = r1(/kg/i.test(raw) ? v * 2.20462 : v), d = /^\d{4}-\d\d-\d\d$/.test(q.get('d') || '') ? q.get('d') : today();
  st.date = today(); if (lb < 60 || lb > 900 || d > today()) { draw(); return toast('Apple Health didn’t send a usable weight.'); }
  const old = S.weights[d] || {}, b = num(q.get('bf')), bf = bfOk(b <= 1 ? b * 100 : b); save('app', 'settings', { hs: Date.now() }, 'merge'); // Apple may give 24.3% as 0.243
  if (old.lb !== lb || (bf && old.bf !== bf)) save('weights', d, { ...old, d, lb, ...(bf ? { bf } : {}), src: 'health' });
  toast(`Synced from Apple Health: ${W(lb)} ${wu()}${bf ? `, ${n1(bf)}% body fat` : ''}`);
}
const recent = () => dirty ? calc() : D;
function calc() {
  const s = cfg(), t = today(); dirty = false; D = { T: {}, F: {}, B: {}, need: {}, lb: 0, burn: 0 };
  if (!s) return D;
  D.T = E.trend(S.weights, s.trendHist, t); D.lb = D.T[t] || s.startLb;
  D.F = E.trend(Object.fromEntries(Object.entries(S.weights).filter(q => q[1] && q[1].bf).map(([d, w]) => [d, { lb: +w.bf }])), null, t); // body fat, smoothed the same way as weight
  const b = E.burn({ seed: s.burn.seed, seedDate: s.burn.date, today: t, days: S.days, weights: S.weights, trend: D.T, target: s.plan.k });
  D.B = b.B; D.need = b.need; D.burn = b.B[t] || s.burn.seed; return D;
}
const target = d => { const x = S.days[d]; if (x && x.tg && d < today()) return x.tg; const s = cfg(); return E.dayPlan(s.plan, s.high, D.lb, s.style, E.dow(d)); };
const kg = () => cfg() && cfg().unit === 'kg', W = lb => n1(kg() ? lb / 2.20462 : lb), W0 = lb => W(lb).replace(/\.0$/, ''), wu = () => kg() ? 'kg' : 'lb', toLb = v => kg() ? num(v) * 2.20462 : num(v);
const putDay = (d, data) => save('days', d, { d, tg: target(d), ...data }, 'merge');

/* ---------- Foods and entries ---------- */
const base = f => ({ s: f.s || '1 serving', g: f.g || 0, k: r1(f.k), p: r1(f.p), f: r1(f.f), c: r1(f.c), fi: r1(f.fi || 0) });
const factor = (o, a, u) => u === 'g' ? a / o.g : u === 'oz' ? a * 28.35 / o.g : a;
const scaled = (o, x) => ({ k: r1(o.k * x), p: r1(o.p * x), f: r1(o.f * x), c: r1(o.c * x), fi: r1((o.fi || 0) * x) });
const entry = (f, a, u, m) => { const o = base(f); return { n: f.n, b: f.b || '', a, u, m, o, ...scaled(o, factor(o, a, u)), t: Date.now() }; };
const amt = x => x.u === 'g' || x.u === 'oz' ? `${n1(x.a).replace(/\.0$/, '')} ${x.u}` : x.a === 1 ? x.o.s : `${+(+x.a).toFixed(2)} × ${x.o.s}`;
const macs = x => `${n0(x.p)}g protein, ${n0(x.f)}g fat, ${n0(x.c)}g carbs`;
function log(list, d, m) {
  const e = {}; list.forEach(x => { e[uid()] = { ...x, m: m || x.m }; }); putDay(d, { e });
  toast(list.length === 1 ? `${list[0].n} added` : `${list.length} foods added`, () => putDay(d, { e: Object.fromEntries(Object.keys(e).map(k => [k, null])) }));
}
function recents() {
  const seen = {}, out = []; Object.keys(S.days).sort().reverse().slice(0, 60).forEach(d => {
    const e = S.days[d].e || {}; Object.values(e).filter(x => x && !x.x).sort((a, b) => b.t - a.t).forEach(x => { const k = x.n + '|' + x.b; if (!seen[k]) { seen[k] = 1; out.push({ id: 'r' + out.length, n: x.n, b: x.b, ...x.o, last: { a: x.a, u: x.u } }); } });
  }); return out;
}
const mine = () => [...Object.entries(S.foods).map(([id, f]) => ({ ...f, id, src: 'foods' })), ...Object.entries(S.recipes).map(([id, f]) => ({ ...f, id, src: 'recipes', s: '1 serving', g: 0 }))];
function find(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), M = mine(), R = recents(), key = f => (f.n + '|' + (f.b || '')).toLowerCase();
  const have = new Set(R.map(key)), byKey = Object.fromEntries(M.map(f => [key(f), f]));
  const all = [...R.map(f => byKey[key(f)] ? { ...byKey[key(f)], last: f.last } : f), ...M.filter(f => !have.has(key(f))).sort((a, b) => !!b.fav - !!a.fav || a.n.localeCompare(b.n))];
  if (!words.length) return all.slice(0, 40);
  const known = new Set(all.map(key)), hit = f => { const s = key(f); return words.every(w => s.includes(w)); };
  const rank = f => (f.n.toLowerCase().startsWith(words[0]) ? 0 : 1) + (f.generic ? 0.5 : 0);
  return [...all, ...window.FOODS.filter(f => !known.has(key(f)))].filter(hit).sort((a, b) => rank(a) - rank(b)).slice(0, 40);
}
let L = [];
const foodRow = (f, i, act = 'pick') => { const x = f.last ? { ...entry(f, f.last.a, f.last.u) } : entry(f, 1, 'serving'); return `<li><button class="food" data-act="${act}" data-i="${i}"><span><b>${esc(f.n)}${f.fav ? ' ♥' : ''}</b><small>${esc([f.b, amt(x)].filter(Boolean).join(', '))}<br>${macs(x)}</small></span><span class="num">${n0(x.k)}</span></button><button class="plus" data-act="quickadd" data-i="${i}" aria-label="Add ${esc(f.n)}">${ic('plus')}</button></li>`; };

/* ---------- Views ---------- */
const V = {};
// Plan: path to the goal with milestone dates
function weightGoal() {
  const s = cfg(), g = s.goal, now = today(); if (g.mode === 'keep' || !g.target || !D.lb) return '';
  const all = Math.abs(s.startLb - g.target), sign = g.mode === 'lose' ? 1 : -1, done = sign * (s.startLb - D.lb), left = Math.max(0, sign * (D.lb - g.target)), pc = all ? Math.max(0, Math.min(100, done / all * 100)) : 100;
  const e = E.eta(D.burn, D.lb, g, now); let svg = '';
  if (e && !e.done) {
    const ks = Object.keys(D.T).sort().filter(d => d >= E.add(now, -Math.min(90, e.weeks * 3))), x0 = ks[0] || now, tot = E.diff(x0, e.date), X = d => 14 + E.diff(x0, d) / tot * 322, vals = ks.map(d => D.T[d]).concat(D.lb, g.target), lo = Math.min(...vals), hi = Math.max(...vals), Y = v => 34 + (hi - v) / (hi - lo || 1) * 118;
    const pts = [[now, D.lb]], st10 = all > 25 ? 10 : 5; for (let v = sign > 0 ? Math.ceil(D.lb / st10) * st10 - st10 : Math.floor(D.lb / st10) * st10 + st10; sign * (v - g.target) > st10 * .4; v -= sign * st10) { if (sign * (D.lb - v) < st10 * .4) continue; const q = E.eta(D.burn, D.lb, { ...g, target: v }, now); if (q && q.date && X(q.date) - X(now) > 48 && X(e.date) - X(q.date) > 30) pts.push([q.date, v]); } pts.push([e.date, g.target]);
    const line = a => a.map(([d, v], i) => (i ? 'L' : 'M') + X(d).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), gy = Y(g.target), nx = X(now), ny = Y(D.lb), up = sign > 0;
    svg = `<svg class="gp" viewBox="0 0 350 186" role="img" aria-label="${W(D.lb)} ${wu()} now, projected to reach ${W0(g.target)} around ${day(e.date, { month: 'long', year: 'numeric' })}"><path d="${line(pts)}V${up ? gy : ny}H${nx}Z" fill="var(--card)"/><path d="M0 ${gy}H350" stroke="var(--ink)" stroke-width="2"/><path d="${line(ks.map(d => [d, D.T[d]]))}" fill="none" stroke="var(--w)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="${line(pts)}" fill="none" stroke="var(--w)" stroke-width="2.500" stroke-dasharray="2 6" stroke-linecap="round"/>${pts.slice(1, -1).map(([d, v]) => `<circle cx="${X(d)}" cy="${Y(v)}" r="4" fill="var(--bg)" stroke="var(--w)" stroke-width="2"/><text class="q" x="${X(d) + (up ? 8 : -8)}" y="${Y(v) - 7}" text-anchor="${up ? 'start' : 'end'}">${W0(v)} · ${day(d, { month: 'short' })}</text>`).join('')}<circle cx="${nx}" cy="${ny}" r="8" fill="var(--w)" stroke="var(--bg)" stroke-width="3"/><text x="${nx + 13}" y="${ny + (up ? -9 : 22)}">${W(D.lb)} now</text><circle cx="${X(e.date)}" cy="${gy}" r="8" fill="var(--bg)" stroke="var(--ink)" stroke-width="4"/><text x="348" y="${gy + (up ? 26 : -14)}" text-anchor="end">Goal ${W0(g.target)}, ${day(e.date, { month: 'short', year: 'numeric' })}</text></svg>`;
  }
  return `<div class="goal"><div class="row sp"><span><span class="num hero">${left < .05 ? 'Goal reached' : W(left) + ' ' + wu() + ' to go'}</span><small>${done < -.05 ? `${W(-done)} ${wu()} from your start, going the other way` : `${W(done)} of ${W(all)} ${wu()} done`}</small></span><span class="num hero">${Math.floor(pc)}%</span></div>${svg}<small>${svg ? 'The dotted path assumes you keep your chosen pace.' : ''}</small></div>`;
}
// Dial: a solid band fills to the value, a needle points at it, a long mark shows the goal
function dial(v, goal, l, r, label, col, band) {
  const P = (q, R) => { const z = Math.PI * (1 - q); return (100 + R * Math.cos(z)).toFixed(1) + ' ' + (104 - R * Math.sin(z)).toFixed(1); }, x = Math.max(0, Math.min(1, v)); let g = '';
  const arc = q => `M${P(0, 82)}A82 82 0 0 1 ${P(q, 82)}`;
  g = `<path d="${arc(1)}" fill="none" stroke="#2b2b2b" stroke-width="18" stroke-linecap="round"/>${band ? `<path d="M${P(band[0], 82)}A82 82 0 0 1 ${P(band[1], 82)}" fill="none" stroke="var(--y)" stroke-width="18"/>` : ''}${x > .004 ? `<path d="${arc(x)}" fill="none" stroke="${col}" stroke-width="18" stroke-linecap="round"/>` : ''}`;
  return `<svg class="dial" viewBox="0 0 200 136" role="img" aria-label="${label}">${g}<path d="M${P(goal, 66)}L${P(goal, 100)}" stroke="var(--bg)" stroke-width="10"/><path d="M${P(goal, 66)}L${P(goal, 100)}" stroke="var(--ink)" stroke-width="5"/>${band ? `<path d="M${P(band[1], 66)}L${P(band[1], 100)}" stroke="var(--bg)" stroke-width="10"/><path d="M${P(band[1], 66)}L${P(band[1], 100)}" stroke="var(--y)" stroke-width="5"/>` : ''}<g class="nd" style="transform:rotate(${(x * 180 - 90).toFixed(1)}deg)"><path d="M96.500 104L99 44H101L103.500 104Z" fill="var(--ink)"/></g><circle cx="100" cy="104" r="8" fill="var(--ink)"/><circle cx="100" cy="104" r="3" fill="var(--bg)"/><text x="18" y="126" text-anchor="middle">${l}</text>${goal < 1 ? '' : `<text x="182" y="126" text-anchor="middle">${r}</text>`}</svg>`;
}
function gauges(t, tg, wt, ex) {
  const s = cfg(), g = s.goal, all = tg.k + ex, L = all - t.k, G1 = Math.min(.8, .95 * tg.k / all), at = k => k / tg.k * G1; let w = '';
  if (wt && g.mode !== 'keep' && g.target && D.lb) {
    const sg = g.mode === 'lose' ? 1 : -1, all = sg * (s.startLb - g.target), done = sg * (s.startLb - D.lb), left = sg * (D.lb - g.target), q = all > 0 ? Math.max(0, Math.min(1, done / all)) : 1;
    w = `<div><h2>Weight goal</h2>${dial(q, 1, W0(s.startLb), W0(g.target), `${Math.floor(q * 100)} percent of the way to ${W0(g.target)} ${wu()}`, 'var(--w)')}<span class="num hero" style="color:var(--w)">${left < .05 ? 'Reached' : W(left) + ' ' + wu()}</span><b>${left < .05 ? 'You hit your goal' : 'to go'}</b><small>${Math.floor(q * 100)}% there, goal ${W0(g.target)}</small></div>`;
  }
  return `<div class="gauges${w ? '' : ' one'}">${w}<div role="button" tabindex="0" data-act="mix" aria-label="Change calorie goal" style="cursor:pointer"><h2>Calorie goal</h2>${dial(at(t.k), G1, '0', '', `${n0(t.k)} of ${n0(all)} calories eaten${ex ? `, including ${n0(ex)} earned from workouts` : ''}`, 'var(--k)', ex ? [G1, at(all)] : null)}<span class="num hero" style="color:var(--k)">${n0(Math.abs(L))}</span><b>${L < -.5 ? 'over goal' : 'left'}</b><small>${n0(t.k)} eaten, goal ${n0(tg.k)}</small>${ex ? `<b style="color:var(--y)">+ ${n0(ex)} workout</b>` : ''}<span style="text-decoration:underline;text-underline-offset:3px;font-weight:600;font-size:15px">Change</span></div></div>`;
}
// Eating windows: the sun crosses the day, and each window is a lit stretch of its path. Times are minutes after midnight.
const WIN = [['Breakfast', '#FF9E6B'], ['Lunch', '#FFD166'], ['Dinner', '#FF6F61']], WIN0 = [450, 540, 660, 840, 1020, 1140];
const wins = () => { const w = cfg().win || WIN0; return WIN.map(([n, c], i) => ({ n, c, a: w[i * 2], z: w[i * 2 + 1] })); };
const clock = (m, ap = true) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''}${ap ? m < 720 ? ' AM' : ' PM' : ''}`;
const hrs = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`, nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function windows() {
  const t = nowMin(), L = wins(), lo = Math.max(0, L[0].a - 90), hi = Math.min(1440, L[2].z + 90), on = L.find(w => t >= w.a && t < w.z), next = L.find(w => t < w.a) || L[0], day = t >= lo && t <= hi;
  const X = m => 14 + (m - lo) / (hi - lo) * 322, Y = m => 124 - 96 * Math.sin(Math.PI * (m - lo) / (hi - lo)), pt = m => X(m).toFixed(1) + ' ' + Y(m).toFixed(1);
  const arc = (a, z) => { let p = 'M' + pt(a); for (let m = a + 10; m < z; m += 10) p += 'L' + pt(m); return p + 'L' + pt(z); };
  const lit = L.map((w, i) => { const o = w === on ? 1 : t >= w.z ? .38 : .7; return `<linearGradient id="ew${i}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${w.c}" stop-opacity="${w === on ? .6 : .3}"/><stop offset="1" stop-color="${w.c}" stop-opacity="0"/></linearGradient><g opacity="${o}"><path d="${arc(w.a, w.z)}L${X(w.z).toFixed(1)} 124L${X(w.a).toFixed(1)} 124Z" fill="url(#ew${i})"/><path d="${arc(w.a, w.z)}" fill="none" stroke="${w.c}" stroke-width="${w === on ? 9 : 6}" stroke-linecap="round" stroke-linejoin="round"/></g>`; }).join('');
  const rays = Array.from({ length: 8 }, (_, i) => { const q = i * Math.PI / 4, c = Math.cos(q), s = Math.sin(q); return `M${(c * 15).toFixed(1)} ${(s * 15).toFixed(1)}L${(c * 20).toFixed(1)} ${(s * 20).toFixed(1)}`; }).join('');
  const body = day ? `<g transform="translate(${pt(t)})">${on ? `<path d="${rays}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` : ''}<circle r="10" fill="${on ? '#fff' : 'var(--bg)'}" stroke="${on ? 'var(--bg)' : '#fff'}" stroke-width="3"/></g>`
    : `<g fill="#fff"><path transform="translate(${t > hi ? 314 : 36} 34)" d="M3-12A12 12 0 1 0 12 5 10 10 0 0 1 3-12Z"/>${[[70, 22, 1.5], [118, 10, 1], [232, 12, 1.5], [276, 30, 1], [178, 6, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity=".7"/>`).join('')}</g>`;
  let at = L.map(w => (X(w.a) + X(w.z)) / 7); if (at[1] - at[0] < 25 || at[2] - at[1] < 25) at = [16.7, 50, 83.3]; // label spots, spread out if they would touch
  const left = on ? on.z - t : (next.a - t + 1440) % 1440, big = on ? `${on.n} is open` : `Next: ${next.n.toLowerCase()}`, sub = on ? `left, until ${clock(on.z)}` : `until ${clock(next.a)}`;
  return `<section class="ew" id="ew" data-t="${t}"><div class="row sp"><span><small>Eating window</small><b class="num">${big}</b></span><span class="r"><b class="num" ${on ? `style="color:${on.c}"` : ''}>${hrs(left)}</b><small>${sub}</small></span></div><div class="sky"><svg viewBox="0 0 350 128" role="img" aria-label="${big}, ${hrs(left)} ${sub}. Windows: ${L.map(w => `${w.n.toLowerCase()} ${clock(w.a)} to ${clock(w.z)}`).join(', ')}"><path d="${[[lo, L[0].a], [L[0].z, L[1].a], [L[1].z, L[2].a], [L[2].z, hi]].filter(([a, z]) => z > a).map(q => arc(...q)).join('')}" fill="none" stroke="#555" stroke-width="2.5" stroke-dasharray="1 7" stroke-linecap="round"/>${lit}<path d="M0 124H350" stroke="#3a3a3a" stroke-width="2"/>${body}</svg><p aria-hidden="true">${L.map((w, i) => `<span class="${w === on ? 'on' : ''}" style="left:${at[i].toFixed(1)}%"><b>${w.n}</b>${clock(w.a, false)}–${clock(w.z)}</span>`).join('')}</p></div><button class="link" id="ew-b" data-act="winset">Change times</button></section>`;
}
const winTick = () => { const e = $('#ew'); if (!e || +e.dataset.t === nowMin()) return; const f = e.contains(document.activeElement); e.outerHTML = windows(); if (f) $('#ew-b').focus({ preventScroll: true }); };
const macroLines = (t, tg, fi) => `<div class="lines">${[['Protein', 'p', tg.p, '--p'], ['Fat', 'f', tg.f, '--f'], ['Carbs', 'c', tg.c, '--c'], ['Fiber', 'fi', fi, '--o']].map(([n, k, g, q]) => `<div><div class="row sp"><span>${n}</span><span><b>${n0(t[k])}</b><small> / ${n0(g)}g</small></span></div><div class="bar"><i style="width:${Math.min(100, g ? t[k] / g * 100 : 0)}%;background:var(${q})"></i></div></div>`).join('')}</div>`;
const MARGIN = .1;
const calState = (d, k, g, ex = 0) => !k ? '' : k > (g + ex) * (1 + MARGIN) ? 'over' : k >= g * (1 - MARGIN) ? 'at' : d === today() ? 'open' : 'under';
const CAL = { at: ['var(--ok)', 'on target'], under: ['var(--lo)', 'under'], over: ['var(--hi)', 'over'], open: ['#8a8a8a', 'still going'] };
function weekBars(ds, sel) {
  const v = ds.map(d => [E.totals(S.days[d]).k, target(d).k, earned(d)]), mx = Math.max(...v.map(q => Math.max(q[0], q[1] + q[2]))) * 1.08;
  return `<div class="wk">${ds.map((z, i) => `<button data-act="day" data-d="${z}" aria-pressed="${z === sel}" aria-label="${day(z, { weekday: 'long', month: 'long', day: 'numeric' })}: ${n0(v[i][0])} of ${n0(v[i][1])} calories${v[i][2] ? ` plus ${n0(v[i][2])} earned` : ''}${v[i][0] ? ', ' + CAL[calState(z, ...v[i])][1] : ''}"><span class="wb"><i style="height:${v[i][0] / mx * 100}%;background:${v[i][0] ? CAL[calState(z, ...v[i])][0] : 'none'}"></i><u style="bottom:${v[i][1] / mx * 100}%"></u>${v[i][2] ? `<u style="bottom:${(v[i][1] + v[i][2]) / mx * 100}%;background:var(--y)"></u>` : ''}</span><b>${v[i][0] ? n0(v[i][0]) : '–'}</b>${day(z, { weekday: 'short' })}</button>`).join('')}</div>`;
}
/* Pieces shared by Today and Food */
const dayName = d => d === today() ? 'Today' : d === E.add(today(), -1) ? 'Yesterday' : day(d, { weekday: 'long' });
function mealList(d) {
  const now = today(), x = S.days[d] || {};
  const e = Object.entries(x.e || {}).filter(q => q[1]).sort((a, b) => a[1].t - b[1].t), y = E.add(d, -1), ye = Object.values((S.days[y] || {}).e || {}).filter(Boolean);
  return MEALS.map(m => {
    const items = e.filter(q => (q[1].m || 'Snacks') === m), k = items.reduce((a, q) => a + q[1].k, 0), rep = !items.length && ye.some(q => q.m === m && !q.x);
    return `<section class="meal"><div class="row sp"><h2>${m}</h2><div class="row"><span class="dim">${items.length ? n0(k) + ' kcal' : ''}</span><button class="ic" id="add-${m}" data-act="add" data-m="${m}" aria-label="Add to ${m}">${ic('plus')}</button></div></div>${items.length ? `<ul class="list">${items.map(([id, q]) => `<li><button class="food" data-act="entry" data-id="${id}"><span><b>${esc(q.n)}</b><small>${esc([q.b, amt(q)].filter(Boolean).join(', '))}<br>${macs(q)}</small></span><span class="num">${n0(q.k)}</span></button></li>`).join('')}</ul>` : rep ? `<button class="link" data-act="repeat" data-m="${m}">Repeat ${d === now ? 'yesterday’s' : short(y) + '’s'} ${m.toLowerCase()}</button>` : ''}</section>`;
  }).join('');
}
function weekSec(d) {
  const now = today();
  const strip = Array.from({ length: 7 }, (_, i) => E.add(d > E.add(now, -7) ? now : E.add(d, 3), i - 6));
  return `<h2 style="margin-top:28px">Calories, last 7 days</h2>${weekBars(strip, d)}<div class="leg"><span><span class="sw" style="background:var(--ok)"></span>On target</span><span><span class="sw" style="background:var(--lo)"></span>Under</span><span><span class="sw" style="background:var(--hi)"></span>Over</span></div><small>On target means within 10% of that day’s goal, the white line. Today stays gray until you get there.${strip.some(z => earned(z)) ? ' A yellow line shows your goal plus the calories you earned from workouts, and eating up to it still counts as on target.' : ''}</small>`;
}
function countCard(d) {
  const now = today(), x = S.days[d] || {}, t = E.totals(x), ok = E.counts(x, cfg().plan.k);
  return t.n && d < now ? `<div class="card row sp" style="margin-top:14px"><span><b>${ok ? 'Counts' : 'Doesn’t count'} toward your burn estimate</b><br><small>Leave out days you only partly logged.</small></span><button class="link" id="full" data-act="full" data-v="${ok ? 0 : 1}" style="flex:none">${ok ? 'Leave it out' : 'Count it'}</button></div>` : '';
}
V.today = () => {
  const d = st.date, now = today(), x = S.days[d] || {}, t = E.totals(x), tg = target(d), s = cfg();
  const lw = Object.keys(S.weights).filter(k => k <= d && S.weights[k].lb).sort().pop(), w = lw && S.weights[lw];
  const lf = Object.keys(S.weights).filter(k => k <= d && S.weights[k].bf).sort().pop();
  const sup = Object.entries(S.supps).filter(q => !q[1].off).sort((a, b) => a[1].n.localeCompare(b[1].n)), took = x.s || {};
  return `<div class="wrap" style="padding-top:12px"><div class="row sp"><div class="row" style="gap:0"><button class="ic" id="d-" data-act="step" data-n="-1" aria-label="Previous day" style="margin-left:-12px">${ic('left')}</button><h1>${dayName(d)}</h1><button class="ic" id="d+" data-act="step" data-n="1" aria-label="Next day" ${d >= now ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button><small>${short(d)}</small></div><button class="btn" style="background:#800000;color:#fff" data-act="pause">SOS</button></div>
${mode === 'off' ? '<p class="card">Your saved log isn’t available in this view, so nothing you enter here will be kept.</p>' : ''}
<div class="wt"><button data-act="weigh"><small>Weight</small><span class="num">${w ? W(w.lb) + ' ' + wu() : 'Weigh in'}</span><small>${w ? (w.src === 'health' ? 'Apple Health, ' : w.src === 'google' ? 'Google Health, ' : 'Logged ') + (lw === now ? 'today' : short(lw)) : ''}</small></button><button class="r" ${lf ? `data-act="bf" data-d="${lf}"` : 'data-act="weigh" data-f="w-b"'}><small>Body fat</small><span class="num">${lf ? n1(S.weights[lf].bf) + '%' : 'Add'}</span><small>${lf ? (lf === now ? 'Today' : short(lf)) : 'No reading yet'}</small></button></div>
${gauges(t, tg, d === now, earned(d))}
${d === now ? windows() : ''}
${macroLines(t, tg, s.plan.fi || Math.round(tg.k * .014))}
${weekSec(d)}
<section class="meal" style="margin-top:28px"><div class="row sp"><h2>Supplements</h2><div class="row"><span class="dim">${sup.length ? sup.filter(q => took[q[0]]).length + ' of ' + sup.length : ''}</span><a class="link" href="#supps" style="color:inherit;display:grid;place-items:center">Calendar</a><button class="ic" data-act="supp" aria-label="Add a supplement">${ic('plus')}</button></div></div>${sup.length ? `<ul class="list">${sup.map(([id, q]) => `<li><button class="sup" id="s-${id}" role="checkbox" aria-checked="${!!took[id]}" data-act="take" data-id="${id}"><i>${took[id] ? ic('ok') : ''}</i><span><b>${esc(q.n)}</b><small>${esc(q.dose || '')}</small></span></button><button class="ic" data-act="supp" data-id="${id}" aria-label="Edit ${esc(q.n)}">${ic('edit')}</button></li>`).join('')}</ul>` : '<p class="note" style="padding:12px 0">Add what you take, then check it off each day.</p>'}</section>
${workToday(d)}
<div class="meals">${mealList(d)}</div>
<div class="tiles" style="grid-template-columns:1fr 1fr;margin-top:26px"><div><button class="t" data-act="water"><small>Water</small><span class="num">${n0(x.water)} / ${s.water} oz</span></button><button class="ic a" id="w8" data-act="w8" aria-label="Add 8 ounces of water">${ic('plus')}</button></div><div><button class="t" data-act="steps"><small>Steps</small><span class="num">${x.steps ? n0(x.steps) : 'Add'}</span></button></div></div>
${countCard(d)}</div>`;
};
V.food = () => {
  const d = st.date, now = today(), t = E.totals(S.days[d] || {}), tg = target(d), ex = earned(d), all = tg.k + ex, left = all - t.k;
  return `<div class="wrap" style="padding-top:20px"><h1>Food</h1>
<div class="row sp pager"><button class="ic" id="d-" data-act="step" data-n="-1" aria-label="Previous day">${ic('left')}</button><div style="text-align:center"><h2>${dayName(d)}</h2><small>${short(d)}</small></div><button class="ic" id="d+" data-act="step" data-n="1" aria-label="Next day" ${d >= now ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button></div>
${mode === 'off' ? '<p class="card" style="margin-top:12px">Your saved log isn’t available in this view, so nothing you enter here will be kept.</p>' : ''}
<div style="margin-top:16px"><div class="row sp" style="align-items:end;flex-wrap:wrap;gap:2px 10px;white-space:nowrap"><span class="num hero" style="color:var(--k)">${n0(Math.abs(left))} ${left < -.5 ? 'over' : 'left'}</span><span class="dim">${n0(t.k)} of ${n0(all)} kcal</span></div><div class="bar" style="height:12px;border-radius:6px;margin-top:8px;background:#262626"><i style="width:${Math.min(100, all ? t.k / all * 100 : 0)}%;background:var(--k);border-radius:6px"></i></div>${ex ? `<small style="display:block;margin-top:6px">Includes ${n0(ex)} kcal earned from workouts</small>` : ''}</div>
${d === now ? windows() : ''}
${macroLines(t, tg, cfg().plan.fi || Math.round(tg.k * .014))}
<div class="g2" style="margin-top:22px"><button class="btn alt" data-act="fscan">${ic('scan')}Scan</button><button class="btn alt" data-act="add" data-t="Quick add">${ic('edit')}Quick add</button></div>
<div class="meals" style="margin-top:28px">${mealList(d)}</div>
${countCard(d)}
${weekSec(d)}
<ul class="list" style="margin-top:22px;border-top:1px solid var(--line)"><li><a class="food" href="#pantry" style="color:inherit;text-decoration:none"><span><b>Saved foods and recipes</b><small>${Object.keys(S.foods).length} foods, ${Object.keys(S.recipes).length} recipes</small></span>${ic('right')}</a></li></ul></div>`;
};
const span = n => { const t = today(); let a = E.add(t, 1 - n); if (n > 9000) { const k = [...Object.keys(D.T), ...Object.keys(S.days)].sort()[0] || t; a = k < E.add(t, -13) ? k : E.add(t, -13); } const o = []; for (let d = a; d <= t; d = E.add(d, 1)) o.push(d); return o; };
const ago = n => { const t = today(), a = D.T[E.add(t, -n)]; return a == null ? null : D.T[t] - a; };
const chg = v => v == null ? 'No data yet' : Math.abs(v) < 0.05 ? 'No change' : `${v > 0 ? 'Up' : 'Down'} ${W(Math.abs(v))} ${wu()}`;
/* ---------- Workouts ---------- */
const wks = () => Object.entries(S.workouts).map(([id, w]) => ({ ...w, id })).sort((a, b) => a.d === b.d ? (b.t || 0) - (a.t || 0) : a.d < b.d ? 1 : -1);
const wgoal = () => ({ n: cfg().ww || 5, m: cfg().wm || 45 });
// Minutes and calories for a day: synced and hand-logged records of the same day never add together, the larger one counts
const daySum = (L, f) => { const by = {}; L.forEach(w => { const k = w.src === 'Google Health' ? 'g' : 'm'; by[k] = (by[k] || 0) + (+w[f] || 0); }); return Math.max(0, ...Object.values(by)); }, dayMins = L => daySum(L, 'min');
const xShare = () => { const v = cfg().wx; return v == null ? 1 : +v; }, earned = d => Math.round(daySum(Object.values(S.workouts).filter(w => w.d === d), 'kcal') * xShare());
const minsIn = (a, z) => { const by = {}; wks().forEach(w => { if (w.d >= a && w.d <= z) (by[w.d] = by[w.d] || []).push(w); }); return Object.values(by).reduce((q, L) => q + dayMins(L), 0); };
const onDay = d => { const L = wks().filter(w => w.d === d); return { n: L.length, m: dayMins(L) }; };
// Circle chart: v of g, split into parts when the goal is a small count
function circle(v, g, big, sub, label, parts, name) { // tapping either one opens the tracked list
  const R = 62, C = 2 * Math.PI * R, x = Math.max(0, Math.min(1, v / g)), ring = (len, off, col) => `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${col}" stroke-width="16" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; let o = '';
  if (parts > 1) for (let i = 0; i < parts; i++) o += ring(C / parts - 5, i * C / parts + 2.5, i < v ? 'var(--y)' : '#2b2b2b'); else o = ring(C, 0, '#2b2b2b') + (x > 0 ? ring(C * x, 0, 'var(--y)') : '');
  return `<div role="button" tabindex="0" data-act="wlist" style="cursor:pointer" aria-label="${label}. Show tracked workouts"><svg class="circ" viewBox="0 0 160 160" role="img" aria-label="${label}"><g transform="rotate(-90 80 80)">${o}</g><text x="80" y="86" text-anchor="middle" class="b">${big}</text><text x="80" y="107" text-anchor="middle">${sub}</text></svg><b>${name}</b><small style="display:block;text-decoration:underline;text-underline-offset:3px">See workouts</small></div>`;
}
const inWeek = d => { const a = mon(d), L = wks().filter(w => w.d >= a && w.d <= E.add(a, 6)); return { n: new Set(L.map(w => w.d)).size, m: minsIn(a, E.add(a, 6)) }; };
function circles(d) {
  const g = wgoal(), t = onDay(d), k = inWeek(d);
  return `<div class="circs">${circle(k.n, g.n, k.n, `of ${g.n}`, `${k.n} of ${g.n} workouts this week`, g.n, 'Workouts this week')}${circle(t.m, g.m, n0(t.m), `of ${n0(g.m)}`, `${n0(t.m)} of ${n0(g.m)} minutes today`, 1, 'Minutes today')}</div>`;
}
const mi = v => String(+(+v).toFixed(2));
const wline = w => [w.min ? n0(w.min) + ' min' : '', w.kcal ? n0(w.kcal) + ' kcal' : '', w.mi ? mi(w.mi) + ' mi' : ''].filter(Boolean).join(', ') || 'Logged';
const mon = d => E.add(d, -((E.dow(d) + 6) % 7));
const workRow = w => `<li><button class="food" data-act="wopen" data-id="${esc(w.id)}"><span><b>${esc(w.n)}</b><small>${day(w.d, { weekday: 'short', month: 'short', day: 'numeric' })}${w.src ? ', ' + esc(w.src) : ''}<br>${wline(w)}</small></span>${ic('right')}</button></li>`;
const wfull = w => `<li><button class="wfull" data-act="wopen" data-id="${esc(w.id)}"><span class="row sp"><span><b>${esc(w.n)}</b><small>${day(w.d, { weekday: 'long', month: 'short', day: 'numeric' })}${w.src ? ', ' + esc(w.src) : ''}</small></span>${ic('right')}</span><span class="g3">${[[w.min ? n0(w.min) : '–', 'minutes'], [w.kcal ? n0(w.kcal) : '–', 'calories'], [w.mi ? mi(w.mi) : '–', 'miles']].map(([v, l]) => `<span><span class="num">${v}</span><small>${l}</small></span>`).join('')}</span></button></li>`;
const monthAgo = () => { const t = E.at(today()), y = t.getFullYear(), m = t.getMonth(); return E.iso(new Date(y, m - 1, Math.min(t.getDate(), new Date(y, m, 0).getDate()), 12)); };
function tracked(L) { // grouped by week, newest first
  const now = mon(today()), by = {}; L.forEach(w => (by[mon(w.d)] = by[mon(w.d)] || []).push(w));
  return Object.keys(by).sort().reverse().map(a => `<h3 class="wkh">${a === now ? 'This week' : a === E.add(now, -7) ? 'Last week' : 'Week of ' + short(a)}</h3><ul class="list">${by[a].map(wfull).join('')}</ul>`).join('');
}
const syncBtn = () => HOSTED && gid() ? `<button class="btn alt" data-act="gsync">Sync Google Health</button>` : '';
function workToday(d) {
  const L = wks(), on = L.filter(w => w.d === d), m = mon(d), n = new Set(L.filter(w => w.d >= m && w.d <= E.add(m, 6)).map(w => w.d));
  return `<section class="meal" style="margin-top:28px"><div class="row sp"><a href="#work" style="color:inherit;text-decoration:none;display:flex;align-items:center;gap:4px;min-height:44px"><h2>Workout</h2>${ic('right')}</a><div class="row"><span class="dim">${n0(onDay(d).m)} of ${n0(wgoal().m)} min</span><button class="ic" data-act="wnew" aria-label="Log a workout">${ic('plus')}</button></div></div>${on.length ? `<ul class="list">${on.map(workRow).join('')}</ul>` : `<p class="note" style="padding:12px 0 4px">${d === today() ? 'None logged yet today' : 'None logged'}</p>`}${(() => { const x = sess(autoSess()); return d === today() && !slog(x.id).done && !on.length ? `<a href="#work" class="card row sp" style="color:inherit;text-decoration:none;margin-bottom:8px"><span><b>${x.date === d ? 'Today' : 'Next, ' + day(x.date, { weekday: 'short', month: 'short', day: 'numeric' })}: ${x.day.n}</b><br><small>Week ${x.w}, then ${G.cardio[x.d][0].toLowerCase()}</small></span>${ic('right')}</a>` : ''; })()}<div class="wdots" role="img" aria-label="${n.size} workout days this week">${Array.from({ length: 7 }, (_, i) => { const z = E.add(m, i); return `<span class="${n.has(z) ? 'on' : ''}"><i></i>${day(z, { weekday: 'narrow' })}</span>`; }).join('')}<a href="#work">${n.size} of ${wgoal().n} this week</a></div></section>`;
}
/* ---------- The 8-week program ---------- */
const G = window.PROG, PN = 40, prog = () => ({ start: '2026-12-28', max: {}, swap: {}, ...(cfg().prog || {}) });
const sess = i => { const w = Math.floor(i / 5) + 1, d = i % 5; return { i, w, d, id: `w${w}d${d + 1}`, date: E.add(prog().start, (w - 1) * 7 + d), ph: G.phase[w], day: G.days[d] }; };
const slog = id => S.sessions[id] || {};
function autoSess() { const t = today(), a = Array.from({ length: PN }, (_, i) => sess(i)); const x = a.find(q => q.date === t) || a.find(q => q.date > t && !slog(q.id).done) || a[PN - 1]; return x.i; }
const curSess = () => sess(st.sess == null ? autoSess() : Math.max(0, Math.min(PN - 1, st.sess)));
function lift(x, k) { // what this slot is today: planned lift, a standing swap, or a swap for today only
  const p = x.day.ex[k], L = (slog(x.id).ex || {})[k] || {}, n = L.n || prog().swap[`${x.d}-${k}`] || p.n, o = [p, ...p.alt].find(q => q.n === n), [sets, lo, hi] = p.ph[x.ph];
  return { p, L, n, k: o ? o.k : 'Your choice', sets: L.count != null ? L.count : sets, plan: sets, lo, hi, main: n === p.n ? p.main : null };
}
function lastLift(n, before) { for (let i = before - 1; i >= 0; i--) { const x = sess(i), E2 = slog(x.id).ex || {}; for (const k in E2) if (lift(x, k).n === n) { const a = (E2[k].sets || []).filter(q => q && q.d && q.r); if (a.length) return { a, x }; } } return null; }
function suggest(x, l) {
  const m = l.main && +prog().max[l.main]; if (m) return { w: Math.round(m * G.pct[l.main][x.w] / 5) * 5, why: `${+(G.pct[l.main][x.w] * 100).toFixed(1)}% of your 1RM` };
  const q = lastLift(l.n, x.i); if (!q) return null; const top = Math.max(...q.a.map(z => +z.w || 0)); if (!top) return null;
  const prev = q.x.day.ex.find(z => z.n === l.n || z.alt.some(y => y.n === l.n)), hit = q.a.length >= 2 && q.a.every(z => +z.r >= (prev ? prev.ph[q.x.ph][2] : l.hi)), up = hit && x.ph !== 'd' && !/assisted/i.test(l.n), w = x.ph === 'd' ? Math.round(top * .8 / 5) * 5 : up ? top + l.p.inc : top;
  return { w, why: `Last time: ${q.a.map(z => `${z.w || 0}×${z.r}`).join(', ')}${up ? '. Go up' : ''}` };
}
function perSide(w) { let r = (w - 45) / 2; if (r <= 0) return w === 45 ? 'just the bar' : ''; const o = []; for (const p of [45, 35, 25, 10, 5, 2.5]) while (r >= p - .01) { o.push(p); r -= p; } return r > .1 ? '' : o.join(' + ') + ' each side'; }
function session() {
  const x = curSess(), Q = slog(x.id), t = today(), c = Q.cardio || {}, plan = G.cardio[x.d], kind = c.type || plan[0], how = kind === plan[0] ? plan[1][x.ph] : G.generic[x.ph], list = x.day.ex.map((_, k) => ({ k, l: lift(x, k) })).filter(q => q.l.plan > 0 || q.l.L.sets);
  const when = x.date === t ? 'Today' : day(x.date, { weekday: 'long' }), wk0 = (x.w - 1) * 5, D5 = ['M', 'T', 'W', 'T', 'F'];
  return `<section id="sess" data-sess="${x.id}"><div class="row sp pager"><button class="ic" data-act="sgo" data-n="-1" aria-label="Previous session" ${x.i ? '' : 'disabled style="opacity:.3"'}>${ic('left')}</button><div style="text-align:center"><h2>${when === 'Today' ? 'Today’s session' : when + ', ' + short(x.date)}</h2><small>Week ${x.w} of 8, ${G.phaseName[x.ph].toLowerCase()}</small></div><button class="ic" data-act="sgo" data-n="1" aria-label="Next session" ${x.i < PN - 1 ? '' : 'disabled style="opacity:.3"'}>${ic('right')}</button></div>
<div class="dchips">${D5.map((d, j) => { const z = sess(wk0 + j), dn = slog(z.id).done; return `<button data-act="sset" data-i="${z.i}" aria-pressed="${z.i === x.i}" class="${dn ? 'dn' : ''}" aria-label="${day(z.date, { weekday: 'long' })}, ${G.days[j].n}${dn ? ', finished' : ''}">${dn ? ic('ok') : d}</button>`; }).join('')}</div>
<div class="row sp" style="margin-top:18px"><h2 style="font-size:26px">${x.day.n}</h2>${Q.done ? '<b style="color:var(--w)">Finished</b>' : st.sess != null && x.i !== autoSess() ? '<button class="link" data-act="snow">Go to next up</button>' : ''}</div>
${x.date > t && x.i === 0 ? `<p class="note">Your program starts ${day(x.date, { weekday: 'long', month: 'long', day: 'numeric' })}. You can look ahead or start early.</p>` : ''}
${list.length ? list.map(({ k, l }) => { const g = suggest(x, l), pl = g && l.k === 'Barbell' ? perSide(g.w) : ''; return `<div class="lift"><div class="row sp" style="align-items:start"><div><h3>${esc(l.n)}</h3><small>${esc(l.k)} · ${l.plan} × ${l.lo === l.hi ? l.lo : l.lo + '–' + l.hi}${l.n === l.p.n ? '' : ` · instead of ${esc(l.p.n.toLowerCase())}`}</small></div><button class="link" data-act="swap" data-k="${k}">Change</button></div>
<p class="note">${g ? `<b style="color:var(--y)">Try ${g.w} lb.</b> ${g.why}${pl ? `. ${pl}` : ''}` : l.main ? `<button class="link" style="min-height:0" data-act="maxes">Add your 1RM</button> for a suggested weight, or pick one you could do 2 more reps with.` : 'Pick a weight you could do about 2 more reps with.'}</p>
<div class="shead"><span>Set</span><span>Weight</span><span>Reps</span><span></span></div>${Array.from({ length: l.sets }, (_, j) => { const q = (l.L.sets || [])[j] || {}, id = `${x.id}-${k}-${j}`; return `<div class="srow ${q.d ? 'on' : ''}"><span>${j + 1}</span><input id="sw-${id}" data-k="${k}" data-j="${j}" data-f="w" inputmode="decimal" autocomplete="off" value="${q.w ?? ''}" placeholder="${g ? g.w : 'lb'}" aria-label="Set ${j + 1} weight in pounds"><input id="sr-${id}" data-k="${k}" data-j="${j}" data-f="r" inputmode="numeric" autocomplete="off" value="${q.r ?? ''}" placeholder="${l.hi}" aria-label="Set ${j + 1} reps"><button class="schk" data-act="sdone" data-k="${k}" data-j="${j}" role="checkbox" aria-checked="${!!q.d}" aria-label="Set ${j + 1} done">${ic('ok')}</button></div>`; }).join('')}
<div class="row" style="gap:20px"><button class="link" data-act="scount" data-k="${k}" data-n="1">Add set</button>${l.sets > 1 ? `<button class="link dim" data-act="scount" data-k="${k}" data-n="-1">Remove set</button>` : ''}</div></div>`; }).join('') : '<p class="card" style="margin-top:14px">No lifting today. Recover and do easy cardio.</p>'}
<div class="lift"><h3>Cardio</h3><p class="note">Recommended: ${plan[0]}, ${G.cardioMin} min</p><div class="g2" style="margin-top:8px"><label>What you did<select id="c-kind">${[...new Set([kind, ...G.machines])].map(m => `<option ${m === kind ? 'selected' : ''}>${esc(m)}</option>`).join('')}<option value="+">Something else…</option></select></label><label>Minutes<input id="c-min" inputmode="numeric" autocomplete="off" value="${c.min ?? ''}" placeholder="${G.cardioMin}"></label><label>Miles (optional)<input id="c-mi" inputmode="decimal" autocomplete="off" value="${c.mi ?? ''}"></label><label>Total calories burned<input id="c-kcal" inputmode="numeric" autocomplete="off" value="${Q.kcal ?? ''}" placeholder="From your watch"></label></div><p class="note" style="margin-top:8px">${how}</p></div>
${list.length ? `<label class="lift" style="display:flex;align-items:center;justify-content:space-between;gap:14px"><span>Lifting minutes</span><input id="c-lift" inputmode="numeric" autocomplete="off" value="${Q.lift ?? ''}" placeholder="20" style="width:110px;margin:0"></label>` : ''}
<button class="btn wide" style="min-height:56px;font-size:18px;margin-top:6px;${Q.done ? 'background:var(--card);color:var(--ink)' : 'background:var(--y);color:#000'}" id="sfin" data-act="sfin">${Q.done ? 'Undo finish' : 'Finish workout'}</button></section>`;
}
// Save anything typed on the session before the screen is redrawn or left
function syncSess() {
  const r = $('#sess'); if (!r) return; const id = r.dataset.sess, o = {}, old = slog(id); let any = false;
  r.querySelectorAll('input[data-k]').forEach(e => { if (e.value === e.defaultValue) return; e.defaultValue = e.value; const k = e.dataset.k, j = +e.dataset.j; o.ex = o.ex || {}; const a = (o.ex[k] && o.ex[k].sets) || ((old.ex || {})[k] || {}).sets || [], b = Array.from({ length: Math.max(a.length, j + 1) }, (_, i) => ({ ...(a[i] || {}) })); b[j][e.dataset.f] = e.value.trim() === '' ? '' : Math.min(2000, num(e.value)); o.ex[k] = { sets: b }; any = true; });
  for (const [i, f] of [['c-min', 'min'], ['c-mi', 'mi'], ['c-lift', 'lift'], ['c-kcal', 'kcal']]) { const e = r.querySelector('#' + i); if (e && e.value !== e.defaultValue) { e.defaultValue = e.value; const v = e.value.trim() === '' ? '' : f === 'mi' ? Math.min(200, +num(e.value).toFixed(2)) : Math.min(f === 'kcal' ? 5000 : 600, Math.round(num(e.value))); if (f === 'lift' || f === 'kcal') o[f] = v; else o.cardio = { ...(o.cardio || {}), [f]: v }; any = true; } }
  if (!any) return; const q = quiet; quiet = true; try { save('sessions', id, o, 'merge'); if (slog(id).done) logSess(id); } finally { quiet = q; }
}
function logSess(id) { const Q = slog(id), x = sess((+id[1] - 1) * 5 + +id[3] - 1), c = Q.cardio || {}, has = Object.values(Q.ex || {}).some(l => (l.sets || []).some(z => z && z.d)), lm = Q.lift === '' || Q.lift == null ? (has ? 20 : 0) : Q.lift, m = +c.min || 0; save('workouts', 'p-' + id, { ...(S.workouts['p-' + id] || {}), d: Q.at || today(), t: Q.t || Date.now(), n: x.day.n + (m ? ' + ' + (c.type || G.cardio[x.d][0]).toLowerCase() : ''), min: lm + m, kcal: Q.kcal === '' || Q.kcal == null ? (S.workouts['p-' + id] || {}).kcal || 0 : Q.kcal, mi: c.mi === '' || c.mi == null ? (S.workouts['p-' + id] || {}).mi || 0 : c.mi, src: 'Program' }); }
const putSess = o => { const id = curSess().id, q = quiet; quiet = true; try { save('sessions', id, o, 'merge'); if (slog(id).done) logSess(id); } finally { quiet = q; } draw(true); };
/* Rest timer */
let RT = null, AC = null;
function rest(sec) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (_) { } clearInterval(RT && RT.t); RT = { end: Date.now() + sec * 1000, t: setInterval(tickRest, 250) }; tickRest(); }
function stopRest() { if (RT) clearInterval(RT.t); RT = null; $('#rest').hidden = true; }
function tickRest() { const e = $('#rest'), l = Math.ceil((RT.end - Date.now()) / 1000); e.hidden = false; $('#rest b').textContent = l > 0 ? `Rest ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : 'Go'; if (l <= 0 && !RT.rang) { RT.rang = true; try { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + .35); } catch (_) { } } if (l < -4) stopRest(); }
V.work = () => {
  const L = wks(), m = mon(today()), wk = L.filter(w => w.d >= m), wkK = Array.from({ length: 7 }, (_, i) => daySum(L.filter(w => w.d === E.add(m, i)), 'kcal')).reduce((a, b) => a + b, 0), nx = sess(autoSess()), W8 = Array.from({ length: 5 }, (_, i) => { const a = E.add(m, -7 * (4 - i)); return [a, minsIn(a, E.add(a, 6))]; }), wt = wgoal().n * wgoal().m, mx = Math.max(wt, ...W8.map(x => x[1])) * 1.08;
  return `<div class="wrap" style="padding-top:20px"><div class="row sp"><h1>Workouts</h1><button class="btn alt" data-act="wnew">${ic('plus')}Log other</button></div>
<div class="row sp" style="margin-top:18px"><h2>Your goals</h2><button class="link" data-act="settings">Change</button></div>${circles(today())}
<p class="note" style="text-align:center;margin:0 0 26px">${n0(inWeek(today()).m)} of ${n0(wgoal().n * wgoal().m)} minutes this week</p>
<details class="exp big" id="wl" ${st.wl ? 'open' : ''}><summary><span><b>Tracked workouts</b><small>${wk.length ? `This week: ${wk.length} logged, ${n0(inWeek(today()).m)} min${wkK ? `, ${n0(wkK)} kcal` : ''}` : L.length ? 'None yet this week' : 'None yet'}</small></span>${ic('right')}</summary><div class="planb">${L.length ? tracked(L.filter(w => w.d >= monthAgo())) || '<p class="note">No workouts in the last month.</p>' : `<div class="card"><b>No workouts yet</b><p class="note">${HOSTED ? gid() ? 'Tap Sync Google Health to pull in your tracked workouts and minutes.' : 'Connect Google Health in Settings and your tracked workouts and minutes come in by themselves.' : 'Your tracked workouts and minutes sync from Google Health in the web version. You can also log one here.'}</p></div>`}
<div class="row" style="flex-wrap:wrap;margin-top:16px">${syncBtn()}</div>
<h2 style="margin-top:28px">Minutes by week</h2><div class="wk" style="grid-template-columns:repeat(5,minmax(0,1fr))">${W8.map(([a, v]) => `<div style="text-align:center;font-size:13px;color:var(--dim)"><span class="wb"><i style="height:${v / mx * 100}%;background:var(--y)"></i><u style="bottom:${wt / mx * 100}%"></u></span><b>${v ? n0(v) : '–'}</b>${short(a)}</div>`).join('')}</div></div></details>
<details class="exp big" id="wt-d" ${(st.wo == null ? !slog(nx.id).done : st.wo) ? 'open' : ''}><summary><span><b>${nx.date === today() ? 'Today’s workout' : 'Next workout'}</b><small>${nx.day.n}, ${nx.date === today() ? `week ${nx.w}` : day(nx.date, { weekday: 'short', month: 'short', day: 'numeric' })}${slog(nx.id).done ? ', finished' : ''}</small></span>${ic('right')}</summary><div class="planb">${session()}</div></details></div>`;
};
V.trends = () => {
  if (!st.rng) { const k = Object.keys(D.T).length; st.rng = k < 12 ? 7 : k < 45 ? 30 : 90; }
  const ds = span(st.rng), t = today(), s = cfg(), full = ds.filter(d => d < t && E.counts(S.days[d], s.plan.k)), av = k => full.length ? full.reduce((a, d) => a + E.totals(S.days[d])[k], 0) / full.length : 0;
  const ab = full.length ? full.reduce((a, d) => a + (D.B[d] || s.burn.seed), 0) / full.length : D.burn, gap = av('k') - ab;
  const top = {}; ds.forEach(d => Object.values((S.days[d] || {}).e || {}).forEach(x => { if (x && !x.x) { const q = top[x.n] = top[x.n] || { n: x.n, k: 0, p: 0, times: 0 }; q.k += x.k; q.p += x.p; q.times++; } }));
  const tops = Object.values(top).sort((a, b) => b.k - a.k).slice(0, 6), mx = tops[0] ? tops[0].k : 1, N = D.need;
  let hab = '<span></span>' + Array.from({ length: 12 }, (_, i) => { const m = E.add(t, -((E.dow(t) + 6) % 7) - 7 * (11 - i)); return `<span style="white-space:nowrap;overflow:visible">${i % 4 ? '' : short(m)}</span>`; }).join('');
  for (let r = 0; r < 7; r++) { hab += `<span>${WD[(r + 1) % 7].slice(0, 3)}</span>`; for (let i = 0; i < 12; i++) { const d = E.add(t, -((E.dow(t) + 6) % 7) - 7 * (11 - i) + r), a = E.totals(S.days[d]).n, b = S.weights[d] && S.weights[d].lb; hab += d > t ? '<span></span>' : `<i title="${short(d)}: ${a ? 'food logged' : 'no food logged'}, ${b ? 'weighed in' : 'no weigh-in'}" style="background:linear-gradient(135deg,var(${a ? '--k' : '--card'}) 50%,var(${b ? '--w' : '--card'}) 50%)"></i>`; } }
  const rows = ds.filter(d => S.days[d] || S.weights[d]).reverse().slice(0, 90);
  return `<div class="field"><div class="wrap" style="padding-block:20px 22px"><div class="row sp"><h1>${D.lb ? `${W(D.lb)} ${wu()} trend weight` : 'Trends'}</h1><button class="btn alt" data-act="weighins">Weigh-ins</button></div><p class="dim" style="margin-top:4px" id="r-w"></p><svg class="plot" id="c-w" height="230" tabindex="0" role="img" aria-label="Weight chart"></svg>
<div class="leg" style="margin-top:6px"><span class="dim"><span class="sw" style="background:var(--w)"></span>Trend weight</span><span class="dim"><span class="sw" style="background:#fff;border-radius:50%"></span>Scale weight</span></div></div></div>
<div class="wrap"><div class="seg" role="group" aria-label="Time range" style="margin-top:16px">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, 'Year'], [9999, 'All']].map(([n, l]) => `<button id="rg${n}" data-act="rng" data-n="${n}" aria-pressed="${st.rng === n}">${l}</button>`).join('')}</div>
<section class="sec"><h2>Body fat${D.F[t] ? `: ${n1(D.F[t])}% trend` : ''}</h2><p class="note" id="r-b"></p><svg class="plot" id="c-b" height="200" tabindex="0" role="img" aria-label="Body fat chart"></svg><div class="leg"><span><span class="sw" style="background:var(--b)"></span>Trend</span><span><span class="sw" style="background:#fff;border-radius:50%"></span>Scale reading</span></div></section>
<section class="sec"><h2>${full.length ? `Eating ${n0(Math.abs(gap))} kcal ${gap < 0 ? 'under' : 'over'} your burn on average` : 'Eaten and burned'}</h2><p class="note" id="r-e"></p><svg class="plot" id="c-e" height="230" tabindex="0" role="img" aria-label="Calories eaten by macro, with burn estimate"></svg><div class="leg"><span><span class="sw" style="background:var(--p)"></span>Protein</span><span><span class="sw" style="background:var(--f)"></span>Fat</span><span><span class="sw" style="background:var(--c)"></span>Carbs</span><span><span class="sw" style="background:var(--o)"></span>Other</span><span><span class="sw" style="background:var(--ink);height:3px;vertical-align:4px"></span>Burn</span></div></section>
<div class="two"><section class="sec"><h2>Weight change</h2><div>${[3, 7, 14, 30, 90].map(n => `<div class="kv"><span>${n} days</span><b>${chg(ago(n))}</b></div>`).join('')}</div></section>
<section class="sec"><h2>Average day against target</h2>${full.length ? `<div class="mac" style="max-width:none;margin:4px 0 0">${[['Protein', 'p', '--p'], ['Fat', 'f', '--f'], ['Carbs', 'c', '--c']].map(([n, k, c]) => `<div><div class="l"><span>${n}</span><span>${n0(av(k))} of ${s.plan[k]}g</span></div><div class="bar" style="background:var(--card)"><i style="width:${Math.min(100, av(k) / s.plan[k] * 100)}%;background:var(${c})"></i></div></div>`).join('')}</div><p class="note">From ${full.length} fully logged ${full.length === 1 ? 'day' : 'days'}.</p>` : '<p class="note">Fully logged days will show up here.</p>'}</section>
<section class="sec"><h2>Burn estimate: ${n0(D.burn)} kcal</h2><p class="note">${N.on ? 'Updating daily from your food log and weight trend.' : `Holding steady until there’s enough to go on: ${Math.min(9, N.days || 0)} of 9 fully logged days and ${Math.min(4, N.weighs || 0)} of 4 weigh-ins in the last two weeks.`}</p></section>
<section class="sec"><h2>Logging habits</h2><div class="hab">${hab}</div><div class="leg"><span><span class="sw" style="background:var(--k)"></span>Food logged</span><span><span class="sw" style="background:var(--w)"></span>Weighed in</span></div></section>
<section class="sec"><h2>Supplements, last 30 days</h2>${Object.keys(S.supps).length ? `<div>${Object.entries(S.supps).map(([id, q]) => `<div class="kv"><span>${esc(q.n)}</span><b>${span(30).filter(d => ((S.days[d] || {}).s || {})[id]).length} days</b></div>`).join('')}</div>` : '<p class="note">Supplements you check off are counted here.</p>'}</section>
<section class="sec"><h2>Steps</h2><p class="note" id="r-s"></p><svg class="plot" id="c-s" height="160" tabindex="0" role="img" aria-label="Steps by day"></svg></section>
<section class="sec"><h2>Water</h2><p class="note" id="r-h"></p><svg class="plot" id="c-h" height="160" tabindex="0" role="img" aria-label="Water by day"></svg></section></div>
<section class="sec"><h2>Where your calories come from</h2>${tops.length ? tops.map(x => `<div><div class="row sp" style="font-size:15px"><b>${esc(x.n)}</b><span class="dim" style="flex:none">${n0(x.k)} kcal</span></div><div class="bar" style="background:var(--card)"><i style="width:${x.k / mx * 100}%;background:var(--k)"></i></div></div>`).join('') : '<p class="note">Foods you log will be ranked here.</p>'}</section>
<details style="margin-top:22px"><summary>Daily numbers</summary><div class="scroll"><table><thead><tr><th>Day</th><th>kcal</th><th>Protein</th><th>Fat</th><th>Carbs</th><th>Burn</th><th>Trend</th><th>Body fat</th></tr></thead><tbody>${rows.map(d => { const x = E.totals(S.days[d]); return `<tr><td>${short(d)}</td><td>${x.n ? n0(x.k) : ''}</td><td>${x.n ? n0(x.p) : ''}</td><td>${x.n ? n0(x.f) : ''}</td><td>${x.n ? n0(x.c) : ''}</td><td>${D.B[d] ? n0(D.B[d]) : ''}</td><td>${D.T[d] ? W(D.T[d]) : ''}</td><td>${(S.weights[d] || {}).bf ? n1(S.weights[d].bf) + '%' : ''}</td></tr>`; }).join('')}</tbody></table></div></details></div>`;
};
/* ---------- Supplements ---------- */
const supList = () => Object.entries(S.supps).filter(q => !q[1].off).sort((a, b) => a[1].n.localeCompare(b[1].n)), took = (d, id) => !!((S.days[d] || {}).s || {})[id];
// First day that counts for a supplement: when it was added, or earlier if she checked an earlier day
const supFrom = id => { const f = (S.supps[id] || {}).from || '', a = Object.keys(S.days).filter(d => took(d, id)).sort()[0] || ''; return f && a ? (a < f ? a : f) : f || a || today(); };
V.supps = () => {
  const L = supList(), t = today(), month = st.sv === 'month', a0 = E.add(t, -6 + 7 * (st.sw || 0)), ds = Array.from({ length: 7 }, (_, i) => E.add(a0, i));
  const N = E.at(t), M = new Date(N.getFullYear(), N.getMonth() + (st.sm || 0), 1, 12), m0 = E.iso(M), dim = new Date(M.getFullYear(), M.getMonth() + 1, 0).getDate(), md = Array.from({ length: dim }, (_, i) => E.add(m0, i));
  const one = L.find(q => q[0] === st.sp), of = (list, id) => { const v = list.filter(d => d <= t && d >= supFrom(id)); return [v.filter(d => took(d, id)).length, v.length]; };
  const pager = (label, sub, at) => `<div class="row sp" style="margin-top:14px"><button class="ic" id="sp-b" data-act="spage" data-n="-1" aria-label="Earlier">${ic('left')}</button><div style="text-align:center"><h2>${label}</h2><small>${sub}</small></div><button class="ic" id="sp-f" data-act="spage" data-n="1" aria-label="Later" ${at < 0 ? '' : 'disabled style="opacity:.3"'}>${ic('right')}</button></div>`;
  let body = '';
  if (!L.length) body = `<div class="card" style="margin-top:20px;display:grid;gap:12px"><div><b>No supplements yet</b><p class="note">Add what you take, then tap a day to check it off.</p></div><button class="btn" data-act="supp">${ic('plus')}Add a supplement</button></div>`;
  else if (!month) body = `${pager(st.sw ? `${short(ds[0])} to ${short(ds[6])}` : 'Last 7 days', st.sw ? '' : `${short(ds[0])} to ${short(ds[6])}`, st.sw || 0)}<div class="s7 s7h" aria-hidden="true">${ds.map(d => `<span class="${d === t ? 'now' : ''}">${day(d, { weekday: 'narrow' })}<b>${E.at(d).getDate()}</b></span>`).join('')}</div>${L.map(([id, q]) => { const [x, y] = of(ds, id); return `<section class="srw"><div class="row sp"><button class="food" style="min-height:44px;padding:0;justify-content:flex-start" data-act="supp" data-id="${esc(id)}" aria-label="Edit ${esc(q.n)}"><span><b>${esc(q.n)}</b><small>${esc(q.dose || 'Tap to edit')}</small></span></button><span class="dim" style="flex:none">${x} of ${y}</span></div><div class="s7">${ds.map(d => `<button id="s7-${esc(id)}-${d}" data-act="staket" data-id="${esc(id)}" data-d="${d}" role="checkbox" aria-checked="${took(d, id)}" aria-label="${esc(q.n)}, ${day(d, { weekday: 'long', month: 'short', day: 'numeric' })}">${ic('ok')}</button>`).join('')}</div></section>`; }).join('')}`;
  else {
    const lead = (M.getDay() + 6) % 7, pick = st.sd && st.sd.slice(0, 7) === m0.slice(0, 7) ? st.sd : t.slice(0, 7) === m0.slice(0, 7) ? t : '', act = one ? [one] : L, stat = one ? of(md, one[0]) : null;
    body = `<div class="chips"><button data-act="spick" data-id="" aria-pressed="${!one}">All</button>${L.map(([id, q]) => `<button data-act="spick" data-id="${esc(id)}" aria-pressed="${!!one && one[0] === id}">${esc(q.n)}</button>`).join('')}</div>${pager(day(m0, { month: 'long', year: 'numeric' }), stat ? `Taken ${stat[0]} of ${stat[1]} days` : 'Tap a day to see or change it', st.sm || 0)}
<div class="cal7" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div class="cal7">${'<span></span>'.repeat(lead)}${md.map(d => { const due = one ? act : act.filter(q => supFrom(q[0]) <= d), n = due.filter(q => took(d, q[0])).length, f = due.length ? n / due.length : 0, fut = d > t; return `<button data-act="sday" data-d="${d}" ${fut ? 'disabled' : ''} class="${f === 1 ? 'full' : ''} ${d === t ? 'now' : ''}" ${one ? `role="checkbox" aria-checked="${f === 1}"` : `aria-pressed="${d === pick}"`} aria-label="${day(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${one ? f === 1 ? 'taken' : 'not taken' : `${n} of ${due.length} taken`}">${n && f < 1 ? `<i style="height:${f * 100}%"></i>` : ''}<span>${E.at(d).getDate()}</span></button>`; }).join('')}</div>
<div class="leg" style="margin-top:12px"><span><span class="sw" style="background:var(--s)"></span>${one ? 'Taken' : 'All taken'}</span>${one ? '' : '<span><span class="sw" style="background:linear-gradient(0deg,var(--s) 50%,var(--card) 50%)"></span>Some taken</span>'}</div>
${one ? '<p class="note" style="margin-top:8px">Tap a day to check it on or off.</p>' : pick ? `<section class="sec"><h2>${pick === t ? 'Today' : day(pick, { weekday: 'long', month: 'short', day: 'numeric' })}</h2><ul class="list">${L.map(([id, q]) => `<li><button class="sup" id="sd-${esc(id)}" role="checkbox" aria-checked="${took(pick, id)}" data-act="staket" data-id="${esc(id)}" data-d="${pick}"><i>${took(pick, id) ? ic('ok') : ''}</i><span><b>${esc(q.n)}</b><small>${esc(q.dose || '')}</small></span></button></li>`).join('')}</ul></section>` : ''}`;
  }
  return `<div class="wrap" style="padding-top:20px"><div class="row sp"><h1>Supplements</h1><button class="btn" data-act="supp">${ic('plus')}Add</button></div>${L.length ? `<div class="seg" style="margin-top:16px"><button id="sv-w" data-act="sview" data-v="week" aria-pressed="${!month}">7 days</button><button id="sv-m" data-act="sview" data-v="month" aria-pressed="${month}">Month</button></div>` : ''}${body}</div>`;
};
const planBody = () => {
  const s = cfg(), g = s.goal, now = E.targetKcal(D.burn, D.lb, g), eta = E.eta(D.burn, D.lb, g, today()), N = D.need;
  const head = g.mode === 'keep' ? `Holding around ${W0(g.target || s.startLb)} ${wu()}` : `${g.mode === 'lose' ? 'Down' : 'Up'} to ${W0(g.target)} ${wu()}`;
  const when = g.mode === 'keep' ? 'Targets follow your burn estimate.' : eta && eta.done ? 'You’re there. Set a new goal when you’re ready.' : eta ? `Around ${day(eta.date, { month: 'long', year: 'numeric' })} if the pace holds.` : 'The pace is too slow to put a date on yet.';
  const order = [1, 2, 3, 4, 5, 6, 0], wk = order.map(d => E.dayPlan(s.plan, s.high, D.lb, s.style, d));
  const same = new Set(wk.map(x => x.k)).size === 1;
  return `<div class="planb"><h2>${head}</h2><p class="dim" style="margin-top:4px">${when}</p>${weightGoal()}
<div class="row" style="margin-top:20px;flex-wrap:wrap"><button class="btn" data-act="rec">Recommend my targets</button><button class="btn alt" data-act="checkin">Weekly review</button></div>
<section class="sec" style="margin-top:24px"><div class="row sp"><h2>This week’s targets</h2></div><table><thead><tr><th>Day</th><th>kcal</th><th>Protein</th><th>Fat</th><th>Carbs</th></tr></thead><tbody>${wk.map((x, i) => `<tr><td>${WD[order[i]]}</td><td><b>${n0(x.k)}</b></td><td>${x.p}g</td><td>${x.f}g</td><td>${x.c}g</td></tr>`).join('')}</tbody></table>${same ? '' : '<p class="note">Your higher days are balanced by the others, so the week adds up the same.</p>'}</section>
<section class="sec"><h2>How the targets are set</h2><div><div class="kv"><span>Burn estimate</span><b>${n0(D.burn)} kcal a day</b></div><div class="kv"><span>${g.mode === 'keep' ? 'Pace' : 'Chosen pace'}</span><b>${g.mode === 'keep' ? 'Hold steady' : `${g.rate}% of body weight a week`}</b></div><div class="kv"><span>Target in use</span><b>${n0(s.plan.k)} kcal since ${short(s.plan.since)}</b></div><div class="kv"><span>At today’s burn, your pace gives</span><b>${n0(now.k)} kcal</b></div></div>
<p class="note">${N.on ? 'Your burn estimate is updating from your own log.' : `Your burn estimate holds at its starting value until the last two weeks have 9 fully logged days (${Math.min(9, N.days || 0)} so far) and 4 weigh-ins (${Math.min(4, N.weighs || 0)} so far).`} Weight-loss pace tops out at 1% a week and targets never drop below ${n0(E.FLOOR)} kcal.</p></section></div>`;
};
V.pantry = () => {
  const q = st.q.toLowerCase(); L = mine().filter(f => (st.tab === 'Foods' ? f.src === 'foods' : st.tab === 'Recipes' ? f.src === 'recipes' : f.fav) && (f.n + ' ' + (f.b || '')).toLowerCase().includes(q)).sort((a, b) => a.n.localeCompare(b.n));
  return `<div class="field"><div class="wrap" style="padding-block:20px 18px"><div class="row sp"><div class="row" style="gap:0"><a class="ic" href="#${st.pb || 'prefs'}" aria-label="Back to ${st.pb === 'food' ? 'Food' : 'Settings'}" style="color:inherit;margin-left:-12px">${ic('left')}</a><h1>Foods</h1></div><button class="btn" data-act="${st.tab === 'Recipes' ? 'newrecipe' : 'newfood'}">${ic('plus')}${st.tab === 'Recipes' ? 'New recipe' : 'New food'}</button></div><input id="pq" type="search" placeholder="Search saved foods" aria-label="Search saved foods" value="${esc(st.q)}" style="margin-top:14px;"></div></div>
<div class="wrap"><div class="seg" style="margin-top:16px">${['Foods', 'Recipes', 'Favorites'].map(t => `<button id="t${t}" data-act="tab" data-t="${t}" aria-pressed="${st.tab === t}">${t}</button>`).join('')}</div><div id="plist" style="margin-top:8px">${plist()}</div></div>`;
};
const plist = () => L.length ? `<ul class="list">${L.map((f, i) => foodRow(f, i, 'manage')).join('')}</ul>` : `<div class="card" style="margin-top:12px"><b>${st.q ? 'No match in your saved foods' : st.tab === 'Foods' ? 'No saved foods yet' : st.tab === 'Recipes' ? 'No recipes yet' : 'No favorites yet'}</b><p class="note">${st.tab === 'Recipes' ? 'Build one from foods and log it by the serving.' : st.tab === 'Favorites' ? 'Tap the heart on any food to keep it here.' : 'Save packaged foods you eat often, or snap their label from Add food.'}</p></div>`;
V.setup = () => `<div class="field"><div class="wrap" style="padding-block:28px"><h1>Set up Intake</h1><p style="margin-top:6px;max-width:46ch">A starting point. Ask for a full recommendation any time in Settings.</p></div></div><form id="setup" class="wrap" style="display:grid;gap:16px;padding-top:20px;max-width:560px"><div class="g2"><label>Current weight (lb)<input id="s-w" inputmode="decimal" required></label><label>Goal weight (lb)<input id="s-t" inputmode="decimal" required></label></div><label>How active are you?<select id="s-a"><option value="12">Mostly sitting</option><option value="13.500" selected>Some walking, a few workouts a week</option><option value="15">On your feet or training most days</option></select></label><label>Daily burn in kcal, if you already know it<input id="s-b" inputmode="numeric" placeholder="Leave blank to estimate it"></label><button class="btn wide">Start tracking</button>${HOSTED ? '<label>Or restore a backup<input id="o-f" type="file" accept="application/json,.json"></label>' : ''}</form>`;

/* ---------- Charts ---------- */
function plot(id, o) {
  const el = document.getElementById(id); if (!el) return; const w = el.clientWidth, h = +el.getAttribute('height'), L0 = 2, R = 48, T0 = 12, B0 = 26, n = o.ds.length, bw = (w - L0 - R) / n, X = i => L0 + bw * (i + .5);
  const say = $('#' + o.out), idle = o.idle; say.textContent = idle;
  let vals = []; (o.bars || []).length && o.ds.forEach((_, i) => vals.push(o.bars.reduce((a, b) => a + (b.v[i] || 0), 0))); (o.lines || []).forEach(l => vals.push(...l.v)); if (o.pts) vals.push(...o.pts.v); vals = vals.filter(v => v != null && isFinite(v));
  const any = vals.some(v => v > 0); let lo = o.bars ? 0 : Math.min(...vals), hi = Math.max(...vals); if (!any) { el.innerHTML = `<text x="2" y="30">${esc(o.empty)}</text>`; return; }
  if (!o.bars) { const p = Math.max(.6, (hi - lo) * .18); lo -= p; hi += p; }
  const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const Y = v => T0 + (hi - v) / (hi - lo) * (h - T0 - B0); let g = '';
  for (let v = lo; v <= hi + step / 9; v += step) g += `<path d="M0 ${Y(v)}H${w - R + 4}" stroke="${o.grid}" stroke-width="1"/><text x="${w - R + 9}" y="${Y(v) + 4}">${o.fmt(v)}</text>`;
  const b = Math.max(1.5, Math.min(26, bw * .66));
  (o.bars || []).length && o.ds.forEach((_, i) => { let acc = 0; o.bars.forEach((s, k) => { const v = s.v[i] || 0; if (v <= 0) return; const y1 = Y(acc), y0 = Y(acc += v), last = !o.bars.slice(k + 1).some(z => z.v[i] > 0), H = Math.max(1, y1 - y0 - (last || b < 5 ? 0 : 2)), r = last ? Math.min(4, b / 2, H) : 0; g += `<path d="M${X(i) - b / 2} ${y0 + H + (last ? 0 : 2)}V${y0 + r + (last ? 0 : 2)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}V${y0 + H + (last ? 0 : 2)}z" fill="${s.c}"/>`; }); });
  (o.lines || []).forEach(l => { let p = '', on = 0; l.v.forEach((v, i) => { if (v == null) return; p += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = 1; }); g += `<path d="${p}" fill="none" stroke="${l.c}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`; });
  if (o.pts) o.pts.v.forEach((v, i) => { if (v != null) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="${n > 120 ? 3 : 5}" fill="${o.pts.c}" stroke="var(--field)" stroke-width="2"/>`; });
  const k = Math.min(n, w < 420 ? 4 : 7), show = n <= 7 ? o.ds.map((_, i) => i) : Array.from({ length: k }, (_, i) => Math.round((i + .5) * n / k - .5));
  show.forEach(i => { g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle">${n <= 7 ? day(o.ds[i], { weekday: 'short' }) : o.years ? day(o.ds[i], { month: 'short', year: '2-digit' }) : short(o.ds[i])}</text>`; });
  el.innerHTML = g + `<path class="hx" d="" stroke="currentColor" stroke-width="1.500" stroke-dasharray="3 3"/>`;
  let at = -1; const hx = el.querySelector('.hx'), go = i => { at = Math.max(0, Math.min(n - 1, i)); hx.setAttribute('d', `M${X(at)} ${T0}V${h - B0}`); say.textContent = o.read(at); }, off = () => { at = -1; hx.setAttribute('d', ''); say.textContent = idle; };
  el.onpointermove = el.onpointerdown = e => go(Math.floor((e.clientX - el.getBoundingClientRect().left - L0) / bw)); el.onpointerleave = off; el.onblur = off;
  el.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(at < 0 ? n - 1 : at + (e.key === 'ArrowLeft' ? -1 : 1)); } };
}
function charts() {
  if (route() !== 'trends' || !cfg() || !st.rng) return;
  const all = span(st.rng), size = all.length > 400 ? 30 : all.length > 100 ? 7 : 1, G = []; for (let i = all.length; i > 0; i -= size) G.unshift(all.slice(Math.max(0, i - size), i));
  const ds = G.map(g => g[g.length - 1]), mean = fn => G.map(g => { const v = g.map(fn).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
  const tot = Object.fromEntries(all.map(d => [d, E.totals(S.days[d])])), eat = k => mean(d => tot[d].n ? tot[d][k] : null), s = cfg(), first = Object.keys(D.T).sort()[0], years = all.length > 400;
  const T = mean(d => D.T[d] ?? null), sc = mean(d => (S.weights[d] || {}).lb || null), conv = a => a.map(v => v == null ? null : kg() ? v / 2.20462 : v), tag = i => size === 1 ? day(ds[i], { weekday: 'short', month: 'short', day: 'numeric' }) : `${short(G[i][0])} to ${short(ds[i])}, average`;
  const seen = T.filter(v => v != null), dv = seen.length > 1 ? seen[seen.length - 1] - seen[0] : null, com = { ds, years, grid: 'var(--line)' };
  plot('c-w', { ...com, grid: 'var(--fline)', out: 'r-w', lines: [{ v: conv(T), c: 'var(--w)' }], pts: { v: conv(sc), c: '#fff' }, fmt: v => +v.toFixed(1), empty: 'Your first weigh-in starts this line.', idle: dv == null ? 'Weigh in to start your trend.' : `${chg(dv)} since ${short(first > all[0] ? first : all[0])}`, read: i => `${tag(i)}: ${T[i] == null ? 'no trend yet' : W(T[i]) + ' ' + wu() + ' trend'}${sc[i] ? `, ${W(sc[i])} on the scale` : ''}` });
  const F = mean(d => D.F[d] ?? null), fs = mean(d => +(S.weights[d] || {}).bf || null), f1 = Object.keys(D.F).sort()[0], fv = F.filter(v => v != null), df = fv.length > 1 ? r1(fv[fv.length - 1] - fv[0]) : 0;
  plot('c-b', { ...com, out: 'r-b', lines: [{ v: F, c: 'var(--b)' }], pts: { v: fs, c: '#fff' }, fmt: v => +v.toFixed(1) + '%', empty: 'Your first reading starts this line.', idle: !f1 ? 'Add body fat with a weigh-in to start your trend.' : Object.values(S.weights).filter(w => w.bf).length < 2 ? 'One reading so far. The next one starts your trend.' : `${df ? `${df > 0 ? 'Up' : 'Down'} ${n1(Math.abs(df))} points` : 'No change'} since ${short(f1 > all[0] ? f1 : all[0])}`, read: i => `${tag(i)}: ${F[i] == null ? 'no trend yet' : n1(F[i]) + '% trend'}${fs[i] ? `, ${n1(fs[i])}% on the scale` : ''}` });
  const k = eat('k'), p = eat('p'), f = eat('f'), c = eat('c'), B = mean(d => D.B[d] ?? null), q = k.map((x, i) => x ? 4 * p[i] + 9 * f[i] + 4 * c[i] : 0), part = (g, m) => k.map((x, i) => q[i] ? g[i] * m * Math.min(1, x / q[i]) : 0), other = k.map((x, i) => x && x - q[i] > x * .05 ? x - q[i] : 0);
  const kn = k.filter(v => v != null);
  plot('c-e', { ...com, out: 'r-e', bars: [{ v: part(c, 4), c: 'var(--c)' }, { v: part(f, 9), c: 'var(--f)' }, { v: part(p, 4), c: 'var(--p)' }, { v: other, c: 'var(--o)' }], lines: [{ v: B, c: 'var(--ink)' }], fmt: n0, empty: 'Log food to fill this in.', idle: kn.length ? 'Touch a bar for that day.' : 'Your burn estimate is the line. Logged days fill in as bars.', read: i => `${tag(i)}: ${k[i] == null ? 'nothing logged' : `${n0(k[i])} kcal, ${n0(p[i])}g protein, ${n0(f[i])}g fat, ${n0(c[i])}g carbs`}` });
  for (const [id, out, key, name, col, goal] of [['c-s', 'r-s', 'steps', 'steps', 'var(--p)', s.steps], ['c-h', 'r-h', 'water', 'oz', 'var(--f)', s.water]]) {
    const v = mean(d => (S.days[d] || {})[key] || null), z = v.filter(x => x != null);
    plot(id, { ...com, out, bars: [{ v, c: col }], fmt: x => x >= 1000 ? +(x / 1000).toFixed(1) + 'k' : n0(x), empty: 'Nothing logged in this range.', idle: z.length ? `Averaging ${n0(z.reduce((a, b) => a + b, 0) / z.length)} ${name} on logged days. Goal: ${n0(goal)}.` : `Goal: ${n0(goal)} ${name} a day.`, read: i => `${tag(i)}: ${v[i] == null ? 'not logged' : n0(v[i]) + ' ' + name}` });
  }
}

/* ---------- Drawing ---------- */
const route = () => { let h = location.hash.slice(1); if (h === 'plan') { st.plan = true; h = 'prefs'; } return V[h] && h !== 'setup' ? h : 'today'; };
let lastRoute = '';
let quiet = false;
function draw(force) {
  if (quiet) return; syncSess();
  if (mode === 'loading' || (mode === 'on' && !['days', 'weights'].every(c => got[c]))) { if (slow && $('#boot')) $('#boot').textContent = 'Your saved log is taking a while to answer. Still trying.'; return; }
  if (mode === 'off' && !cfg()) { S.app.settings = null; }
  calc(); const r = cfg() ? route() : 'setup', foc = document.activeElement && view.contains(document.activeElement) ? document.activeElement : null, fid = foc && foc.id, pos = foc && foc.selectionStart;
  if (r === 'setup' && lastRoute === 'setup') return;
  if ((r === 'prefs' || r === 'work') && lastRoute === r && foc && foc.tagName === 'INPUT' && force !== true) return;
  if (r !== lastRoute) { scrollTo(0, 0); if (r === 'pantry' && lastRoute) st.pb = lastRoute === 'food' ? 'food' : 'prefs'; }
  view.innerHTML = V[r](); lastRoute = r; if (r === 'setup' || r === 'prefs') wire();
  $('#dock').hidden = $('#fab').hidden = r === 'setup'; $('#fab').style.display = r === 'setup' || r === 'prefs' || r === 'work' || r === 'supps' ? 'none' : '';
  $('#dock div').innerHTML = [['today', 'Today'], ['food', 'Food'], ['work', 'Workouts'], ['supps', 'Supplements'], ['trends', 'Trends'], ['prefs', 'Settings']].map(([k, n]) => `<a href="#${k}" aria-label="${n}" title="${n}" ${r === k || (r === 'pantry' && k === (st.pb || 'prefs')) ? 'aria-current="page"' : ''}><i>${ic(k === 'prefs' ? 'set' : k === 'supps' ? 'pill' : k)}</i></a>`).join('');
  const wide = r === 'today' || r === 'food'; $('#fab').className = wide ? '' : 'mini'; $('#fab').setAttribute('aria-label', 'Add food'); $('#fab').innerHTML = ic('plus') + (wide ? 'Add food' : '');
  if (r === 'trends') charts();
  if (fid) { const e = document.getElementById(fid); if (e) { e.focus({ preventScroll: true }); if (pos != null && e.setSelectionRange) try { e.setSelectionRange(pos, pos); } catch (_) { } } }
}
let tt; function toast(m, undo, label = 'Undo') { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${undo ? `<button type="button">${label}</button>` : '<span style="width:8px"></span>'}`; t.hidden = false; if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); }; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 5200); (sheet.open ? sheet : document.body).append(t); }

/* ---------- Sheets ---------- */
let cur = null; const SH = {};
function open(name, a = {}) { unscan(); const keep = $('#toast'); document.body.append(keep); cur = { name, a }; sheet.className = SH[name].tall ? 'tall' : ''; sheet.innerHTML = `<div class="in">${SH[name].html(a)}</div>`; if (!sheet.open) sheet.showModal(); SH[name].init && SH[name].init(a); }
function close() { unscan(); document.body.append($('#toast')); if (ctl) ctl.abort(); sheet.close(); cur = null; }
sheet.addEventListener('cancel', e => { e.preventDefault(); close(); }); sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
const top = (t, extra = '') => `<div class="sh"><h2>${esc(t)}</h2>${extra}<button type="button" class="ic" data-act="close" aria-label="Close">${ic('x')}</button></div>`;
const msel = m => `<select id="f-m" aria-label="Meal">${MEALS.map(x => `<option ${x === m ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
const facts = x => `<div class="g4 card" id="facts">${[['kcal', n0(x.k)], ['Protein', n0(x.p) + 'g'], ['Fat', n0(x.f) + 'g'], ['Carbs', n0(x.c) + 'g']].map(([l, v]) => `<div class="stat"><span class="num">${v}</span><small>${l}</small></div>`).join('')}</div>`;

const A = { mode: 'Search', m: 'Snacks', q: '', items: [], text: '', note: '', busy: false }; let ctl = null;
SH.add = {
  tall: true,
  html: () => `${top(A.pick ? 'Add an ingredient' : 'Add to ' + (st.date === today() ? 'today' : short(st.date)))}<div style="padding:0 18px 8px;display:grid;gap:10px">${A.pick ? '' : `<div class="row">${msel(A.m)}<button class="btn" data-act="scan">${ic('scan')}Scan</button></div>`}<div class="seg">${(A.pick ? ['Search'] : HOSTED ? ['Search', 'Quick add'] : ['Search', 'Quick add', 'Describe', 'Photo']).map(m => `<button type="button" data-act="amode" data-t="${m}" aria-pressed="${A.mode === m}">${m}</button>`).join('')}</div>${A.mode === 'Search' ? `<input id="q" type="search" placeholder="Search foods" aria-label="Search foods" value="${esc(A.q)}" autocomplete="off" enterkeyhint="search">` : ''}</div><div class="sb" id="ab"></div><div class="sf" id="af" hidden></div>`,
  init: () => { body(); const m = $('#f-m'); if (m) m.onchange = () => { A.m = m.value; }; const q = $('#q'); if (q) { q.oninput = () => { A.q = q.value; A.web = null; A.note = ''; body(); }; q.onkeydown = e => { if (e.key === 'Enter' && HOSTED && A.q.trim()) web(A.q.trim()); }; } }
};
function body() {
  const b = $('#ab'), f = $('#af'); if (!b) return; f.hidden = true;
  if (A.mode === 'Search') {
    L = find(A.q); const mineN = L.length, cd = A.code && !A.pick ? `<div class="card"><b>Barcode ${esc(A.code)} isn’t matched yet</b><p class="note">Check it against the package. If it’s different, <button class="link" style="min-height:0" data-act="scan">scan again</button>. If it’s right: Search for it by name and pick it. Intake will remember this barcode for next time.</p></div>` : ''; if (A.web) L = [...L, ...A.web]; const q = A.q.trim();
    b.innerHTML = `${cd}${q || !L.length ? '' : '<p class="note">Recent and saved</p>'}${L.length ? `<ul class="list">${L.map((x, i) => (A.web && i === mineN ? '<li><b style="padding:14px 0 6px">Food databases</b></li>' : '') + foodRow(x, i)).join('')}</ul>` : `<p class="note">${q ? 'No match in your saved or built-in foods.' : 'Search for a food to get started.'}</p>`}${q ? `<div class="card" style="display:grid;gap:10px">${HOSTED ? `<button class="btn" data-act="web" ${A.busy ? 'disabled' : ''}>${A.busy ? 'Searching…' : 'Search food databases'}</button>` : ''}${sample ? `<button class="btn" data-act="lookup" ${A.busy ? 'disabled' : ''}>${A.busy ? 'Looking it up…' : `Look up “${esc(q.slice(0, 40))}”`}</button>` : ''}<button class="btn alt" style="background:var(--bg)" data-act="newfood" data-n="${esc(q)}">Create it myself</button>${A.note ? `<p class="note" role="status">${esc(A.note)}</p>` : ''}</div>` : ''}${L.some(x => x.generic) ? '<p class="note">Built-in foods use typical values. Go by the label for packaged ones.</p>' : ''}`;
  } else if (A.mode === 'Quick add') {
    b.innerHTML = `<label>Name<input id="k-n" placeholder="Quick add" autocomplete="off"></label><div class="g3"><label>Protein (g)<input id="k-p" inputmode="decimal"></label><label>Fat (g)<input id="k-f" inputmode="decimal"></label><label>Carbs (g)<input id="k-c" inputmode="decimal"></label></div><label>Calories<input id="k-k" inputmode="decimal" placeholder="Worked out from the macros"></label>`;
    const sum = () => 4 * num($('#k-p').value) + 9 * num($('#k-f').value) + 4 * num($('#k-c').value); b.oninput = () => { const e = $('#k-k'); if (e) e.placeholder = sum() ? n0(sum()) + ' from the macros' : 'Worked out from the macros'; };
    f.hidden = false; f.innerHTML = '<button class="btn" data-act="quick">Add</button>';
  } else {
    const ph = A.mode === 'Photo', no = !sample ? 'This needs Claude, which isn’t available in this view.' : ph && !(caps && caps.images) ? 'Photos aren’t available in this view. Try Describe instead.' : '';
    b.innerHTML = no ? `<p class="card">${no}</p>` : A.items.length ? `<p class="note">${esc(A.note || 'Estimates. Adjust the portions if they look off.')}</p><ul class="list">${A.items.map((x, i) => `<li style="padding:10px 0;display:grid;grid-template-columns:1fr auto;gap:4px 10px"><span><b>${esc(x.n)}</b><br><small>${esc([x.b, x.s].filter(Boolean).join(', '))}<br>${macs(scaled(x, x.a))}</small></span><span class="num" style="font-size:20px;text-align:right">${n0(x.k * x.a)}</span><span class="row"><button class="plus" data-act="less" data-i="${i}" aria-label="Smaller portion">${ic('minus')}</button><b style="min-width:3em;text-align:center">${+x.a.toFixed(2)}×</b><button class="plus" data-act="more" data-i="${i}" aria-label="Bigger portion">${ic('plus')}</button></span><button class="link" data-act="drop" data-i="${i}">Remove</button></li>`).join('')}</ul><label class="row" style="font-weight:400"><input type="checkbox" id="keep" style="width:22px;min-height:22px;margin:0" ${A.keep ? 'checked' : ''}> Save to my foods too</label>`
      : `${ph ? `<div class="g2"><label class="card" style="cursor:pointer;display:grid;gap:8px;justify-items:start">${ic('cam')}<span>Photo of a meal</span><small>Estimates each food on the plate</small><input type="file" id="ph-meal" data-kind="meal" accept="${esc(caps.images.mediaTypes.join(','))}" style="border:0;padding:0;background:none"></label><label class="card" style="cursor:pointer;display:grid;gap:8px;justify-items:start">${ic('label')}<span>Nutrition label</span><small>Reads the numbers per serving</small><input type="file" id="ph-label" data-kind="label" accept="${esc(caps.images.mediaTypes.join(','))}" style="border:0;padding:0;background:none"></label></div>` : `<label>What did you eat?<textarea id="desc" maxlength="600" placeholder="Two scrambled eggs with cheese, a flour tortilla and half an avocado">${esc(A.text)}</textarea></label>`}${A.busy ? `<div class="row sp card"><span>${ph ? 'Reading the photo…' : 'Working out the numbers…'}</span><button class="link" data-act="stop">Stop</button></div>` : ''}${A.note ? `<p class="note" role="status">${esc(A.note)}</p>` : ''}`;
    const t = $('#desc'); if (t) t.oninput = () => { A.text = t.value; }; const k = $('#keep'); if (k) k.onchange = () => { A.keep = k.checked; };
    b.querySelectorAll('input[type=file]').forEach(i => { i.onchange = () => i.files[0] && ask(i.dataset.kind, '', i.files[0]); });
    if (!no) { if (A.items.length) { const s = A.items.reduce((a, x) => a + x.k * x.a, 0); f.hidden = false; f.innerHTML = `<button class="btn alt" data-act="again">Start over</button><button class="btn" data-act="addall">Add ${n0(s)} kcal</button>`; } else if (!ph) { f.hidden = false; f.innerHTML = `<button class="btn" data-act="estimate" ${A.busy ? 'disabled' : ''}>Estimate</button>`; } }
  }
}
/* ---------- Open food databases: USDA FoodData Central and Open Food Facts ---------- */
const ukey = () => { try { return localStorage.getItem('intake-usda') || 'DEMO_KEY'; } catch (_) { return 'DEMO_KEY'; } };
const per = (n, b, s, g, v, code, src) => ({ id: 'w' + uid(), n: String(n || 'Unnamed food').slice(0, 90), b: String(b || '').slice(0, 50), s: String(s || (g ? r1(g) + ' g' : '100 g')).slice(0, 50), g: g || 100, ...Object.fromEntries(['k', 'p', 'f', 'c', 'fi'].map(m => [m, r1(num(v[m]) * (g || 100) / 100)])), code: code || '', from: src });
const tidy = t => t && t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) : t;
async function getj(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal }); if (r.status === 404) return null; if (!r.ok) throw { status: r.status }; return await r.json(); } finally { clearTimeout(t); } }
async function usda(q) {
  const j = await getj('https://api.nal.usda.gov/fdc/v1/foods/search?' + new URLSearchParams({ api_key: ukey(), query: q, pageSize: 40, dataType: 'Foundation,SR Legacy,Branded' }));
  return (j && j.foods || []).map(f => { const z = {}; (f.foodNutrients || []).forEach(n => { z[n.nutrientNumber] = n.value; }); const g = /^(g|grm|ml|mlt)$/i.test(f.servingSizeUnit || '') ? num(f.servingSize) : 0;
    return per(tidy(f.description), tidy(f.brandName || f.brandOwner), tidy(f.householdServingFullText), g, { k: z[208] ?? z[957] ?? z[958], p: z[203], f: z[204], c: z[205], fi: z[291] }, f.gtinUpc, 'USDA'); }).filter(f => f.k || f.p || f.f || f.c);
}
async function off(code) {
  const j = await getj(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`), x = j && j.product; return x ? offFood(x, code) : null;
}
async function usdaCode(c) { const b = bare(c); const forms = [12, 13, 14].map(n => b.padStart(n, '0')); for (const q of [[...new Set(forms)].join(' '), forms[2]]) { const hit = (await usda(q)).find(x => bare(x.code) === b); if (hit) return hit; } return null; }
// Open Food Facts by name; soft-fails so USDA results still show
async function offName(q) {
  const j = await getj('https://world.openfoodfacts.org/cgi/search.pl?' + new URLSearchParams({ search_terms: q, search_simple: 1, action: 'process', json: 1, page_size: 20, fields: 'code,product_name,brands,serving_size,serving_quantity,nutriments' }));
  return (j && j.products || []).map(offFood).filter(Boolean);
}
function offFood(x, code) {
  const n = x.nutriments || {}, sq = num(x.serving_quantity), v = k => n[k + '_100g'] ?? (sq && n[k + '_serving'] != null ? n[k + '_serving'] * 100 / sq : undefined), kj = v('energy'), k = v('energy-kcal') ?? (kj != null ? kj / 4.184 : null);
  return k == null || !x.product_name ? null : per(x.product_name, String(x.brands || '').split(',')[0], x.serving_size, sq, { k, p: v('proteins'), f: v('fat'), c: v('carbohydrates'), fi: v('fiber') }, typeof code === 'string' ? code : x.code, 'Open Food Facts');
}
const bare = c => String(c || '').replace(/\D/g, '').replace(/^0+/, ''), slowmsg = e => e && e.status === 429 ? 'The shared USDA key hit its limit. Add your own free key in Settings.' : e && e.status === 403 ? 'USDA didn’t accept that key. Check it in Settings.' : 'Couldn’t reach the food database. Check your connection.';
async function web(q) { if (A.busy) return; A.busy = true; A.note = ''; body(); try { const [u, o] = await Promise.allSettled([usda(q), offName(q)]); if (u.status === 'rejected' && o.status === 'rejected') throw u.reason; const seen = new Set(), r = [...(u.value || []), ...(o.value || [])].filter(f => { const k = (f.n + '|' + Math.round(f.k / f.g * 100)).toLowerCase(); return !seen.has(k) && seen.add(k); }); if (A.q.trim() === q) { A.web = r; if (!r.length) A.note = 'Nothing found for that. Try fewer words, or create it from the label.'; else if (u.status === 'rejected') A.note = slowmsg(u.reason); } } catch (e) { A.note = slowmsg(e); } A.busy = false; if (cur && cur.name === 'add') body(); }
function wide(c) { // 8-digit UPC-E to 12 digits
  if (!/^[01]\d{7}$/.test(c)) return c; const [n, a, b, d, e, f, x, k] = c; return n + (x <= '2' ? a + b + x + '0000' + d + e + f : x === '3' ? a + b + d + '00000' + e + f : x === '4' ? a + b + d + e + '00000' + f : a + b + d + e + f + '0000' + x) + k; }
let cam = null, found = false;
const checks = c => { const x = wide(c); if (!/^(\d{8}|\d{12,14})$/.test(x)) return false; const d = [...x].map(Number), k = d.pop(); return (10 - d.reverse().reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0) % 10) % 10 === k; };
// Returns the code once enough frames in a row agree: 3 for full-length codes, 6 for easily misread short ones
function voter() { let last = '', n = 0, miss = 0; return c => { if (!c) { if (++miss > 8) { last = ''; n = 0; } return ''; } miss = 0; if (!checks(c)) return ''; if (c === last) n++; else { last = c; n = 1; } return n >= (c.length === 8 ? 6 : 3) ? c : ''; }; }
function unscan() { if (cam) { clearInterval(cam.t); cam.s && cam.s.getTracks().forEach(t => t.stop()); cam = null; } }
const zx = () => window.ZXing ? Promise.resolve() : new Promise((r, j) => { const e = document.createElement('script'); e.src = 'zxing.min.js'; e.onload = r; e.onerror = j; document.head.append(e); });
SH_scan();
function SH_scan() { setTimeout(() => { SH.scan = {
  html: () => `${top('Scan a barcode')}<div class="sb"><div id="vbox" hidden><video id="vid" playsinline muted hidden></video><i></i></div><p id="sc-s" role="status">Starting the camera…</p><label>Or take a photo of it<input id="sc-f" type="file" accept="image/*"></label><form id="scf" class="row"><label style="flex:1">Or type the number<input id="sc-n" inputmode="numeric" maxlength="14"></label><button class="btn" style="align-self:end">Look up</button></form></div>`,
  init: async () => { found = false; const say = t => { const e = $('#sc-s'); if (e) e.textContent = t; };
    $('#sc-f').onchange = async e => { const u = URL.createObjectURL(e.target.files[0]); say('Reading the photo…'); try { await zx(); const r = await new ZXing.BrowserMultiFormatReader(hints()).decodeFromImageUrl(u); code(r.getText()); } catch (_) { say('No barcode found in that photo. Get closer and keep it flat.'); } };
    const me = cam = { t: 0, s: null };
    try {
      await zx(); if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw 0;
      const q = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } } });
      if (cam !== me) return q.getTracks().forEach(t => t.stop());
      me.s = q; const v = $('#vid'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }), R = new ZXing.MultiFormatReader(); R.setHints(hints());
      v.srcObject = q; v.hidden = false; $('#vbox').hidden = false; await v.play(); say('Fill the box with the barcode, about 6 inches away.');
      const vote = voter();
      me.t = setInterval(() => { if (found || !v.videoWidth) return; const W = v.videoWidth, H = v.videoHeight, vis = Math.min(W, H * 4 / 3), vh = Math.min(H, W * 3 / 4), cw = Math.round(vis * .88), ch = Math.round(vh * .5); cv.width = cw; cv.height = ch; cx.drawImage(v, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, cw, ch); let t = ''; try { t = R.decodeWithState(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch (_) { } const ok = vote(t); if (ok) code(ok); else if (t) say('Reading ' + t + '… hold still.'); }, 130);
    } catch (_) { if (cam === me) { unscan(); say('The live camera isn’t available here. Use a photo or type the number.'); } }
  }
}; }, 0); }
const hints = () => new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E, ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8]], [ZXing.DecodeHintType.TRY_HARDER, true]]);
async function code(raw, fresh) {
  const c = String(raw).replace(/\D/g, ''); if (c.length < 8) { found = false; const e = $('#sc-s'); if (e) e.textContent = 'A barcode has 8 to 14 digits.'; return; }
  if (!checks(c)) { found = false; const e = $('#sc-s'); if (e) e.textContent = `${c} isn’t a valid barcode, so a digit is off. Check it against the package.`; return; }
  found = true; unscan(); const w = wide(c), hit = mine().find(f => f.code && bare(f.code) === bare(w)); if (hit && !fresh) return open('food', { f: hit, scan: w });
  const e = $('#sc-s'), live = () => cur && cur.name === 'scan'; if (e) e.textContent = `Looking up ${c}…`;
  if (!HOSTED) { if (!sample) return open('edit', { f: { code: w }, log: true }); A.q = c; A.mode = 'Describe'; open('add'); return ask('lookup', 'product with UPC barcode ' + w); }
  let f = null, err = null; try { f = await off(w); if (!f && w !== c) f = await off(c); } catch (x) { err = x; }
  if (!f) try { f = await usdaCode(w); if (!f) err = err && null; } catch (x) { err = err || x; }
  if (!live()) return; if (f) { f.code = w; return open('food', { f, scan: w }); }
  if (err) { found = false; if ($('#sc-s')) $('#sc-s').textContent = slowmsg(err); return; }
  Object.assign(A, { mode: 'Search', q: '', web: null, items: [], note: '', code: w }); open('add'); const q = $('#q'); if (q) q.focus();
}
const FORM = 'Reply with only JSON: {"items":[{"name":string,"brand":string,"serving":string such as "1 cup" or "2 slices","grams":number or 0 if unknown,"kcal":number,"protein":number,"fat":number,"carbs":number,"fiber":number}],"note":string}. All nutrition numbers are totals for the serving given, in grams except kcal. Keep "note" to one short plain sentence about the biggest uncertainty, or "".';
const WHY = { rate_limited: 'Claude is busy or you’ve hit a usage limit. Try again in a little while.', not_granted: 'Claude isn’t allowed on this page, so estimates are off for now.', refused: 'That one couldn’t be estimated. Try wording it differently.', image_rejected: 'That photo couldn’t be read. Try a JPEG or PNG.', invalid_json: 'The answer came back garbled. Try again.', images_unavailable: 'Photos aren’t available in this view. Try Describe instead.', session_expired: 'Sign in to Claude again, then retry.' };
async function ask(kind, text, img) {
  if (A.busy || !sample) return; A.busy = true; A.note = ''; A.items = []; body(); ctl = new AbortController();
  const p = kind === 'lookup' ? `Find nutrition facts for this packaged food, restaurant item or dish: "${text}". Give up to 4 likely matches as separate items, best match first, using the brand's published label values where you can find them. ${FORM}`
    : kind === 'label' ? `This photo shows a nutrition facts label. Read it exactly and return one item for one serving as printed. Use the product name if visible, otherwise "Label food". ${FORM}`
      : kind === 'meal' ? `This photo shows a meal. Identify each distinct food and estimate its visible portion and nutrition. ${FORM}` : `Break this meal into separate foods and estimate nutrition for the amounts described, using typical portions where no amount is given. Meal: "${text}". ${FORM}`;
  try {
    const o = { signal: ctl.signal }; if (img) o.images = [img]; if (kind === 'lookup') o.webSearch = true;
    const r = await sample.json(p, o), z = v => { const n = Number(v); return isFinite(n) && n > 0 ? Math.min(n, 9999) : 0; };
    A.items = (r && Array.isArray(r.items) ? r.items : []).slice(0, 15).map(x => ({ n: String(x.name || 'Food').slice(0, 90), b: String(x.brand || '').slice(0, 50), s: String(x.serving || '1 serving').slice(0, 50), g: z(x.grams), k: z(x.kcal), p: z(x.protein), f: z(x.fat), c: z(x.carbs), fi: z(x.fiber), a: 1 }));
    A.note = String(r && r.note || '').slice(0, 220); A.keep = kind === 'label' || kind === 'lookup';
    if (!A.items.length) A.note = 'No food found there. Try again with a bit more detail.'; else if (kind === 'lookup') { A.mode = 'Describe'; A.note = 'Remove any that aren’t yours. ' + A.note; }
  } catch (e) { A.note = e && e.code === 'cancelled' ? '' : WHY[e && e.code] || 'That didn’t go through. Try again.'; }
  A.busy = false; ctl = null; if (cur && cur.name === 'add') { if (A.items.length) open('add'); else body(); }
}
SH.food = { // amount picker, for adding a food or changing an entry
  html: a => { const u = a.u || 'serving'; return `${top(a.f.n, a.id || a.f.src === 'recipes' || A.pick ? '' : `<button class="ic" data-act="fav" aria-label="Favorite" aria-pressed="${!!a.f.fav}">${ic('heart', a.f.fav ? 'style="fill:var(--p);stroke:var(--p)"' : '')}</button>`)}<div class="sb">${a.f.b ? `<p class="dim">${esc(a.f.b)}</p>` : ''}${a.scan ? `<div class="card"><b>Barcode ${esc(a.scan)}</b><p class="note">Does this match the number on the package?</p><div class="row" style="gap:18px"><button class="link" data-act="scan">Scan again</button><button class="link" data-act="wrong">Wrong food</button></div></div>` : ''}<div id="fx"></div><div class="g2"><label>Amount<input id="f-a" inputmode="decimal" value="${a.a || 1}"></label><label>Unit<select id="f-u"><option value="serving">${esc(a.f.s || '1 serving')}</option>${a.f.g ? `<option value="g" ${u === 'g' ? 'selected' : ''}>grams</option><option value="oz" ${u === 'oz' ? 'selected' : ''}>ounces</option>` : ''}</select></label></div>${A.pick ? '' : `<label>Meal${msel(a.m || A.m)}</label>`}</div><div class="sf">${a.id ? '<button class="btn alt" data-act="delentry">Delete</button><button class="btn" data-act="saveentry">Save</button>' : `<button class="btn alt" data-act="back">Back</button><button class="btn" data-act="addfood">Add</button>`}</div>`; },
  init: a => {
    const show = () => { $('#fx').innerHTML = facts(scaled(base(a.f), factor(base(a.f), num($('#f-a').value), $('#f-u').value))); }; let was = $('#f-u').value; show(); $('#f-a').oninput = show;
    $('#f-u').onchange = () => { const g = factor(base(a.f), num($('#f-a').value), was), u = $('#f-u').value; $('#f-a').value = +(u === 'g' ? g * a.f.g : u === 'oz' ? g * a.f.g / 28.35 : g).toFixed(u === 'g' ? 0 : 2); was = u; show(); }; }
};
SH.edit = { // create or edit a pantry food
  html: a => { const f = a.f || {}; const v = k => f[k] != null && f[k] !== '' ? r1(f[k]) : ''; return `<form id="ff">${top(a.id ? 'Edit food' : 'New food')}<div class="sb"><label>Name<input id="e-n" required maxlength="90" value="${esc(f.n || '')}"></label><label>Brand<input id="e-b" maxlength="50" value="${esc(f.b || '')}"></label><div class="g2"><label>Serving<input id="e-s" maxlength="50" placeholder="1 bar" value="${esc(f.s || '')}"></label><label>Grams in it<input id="e-g" inputmode="decimal" value="${f.g || ''}"></label></div><div class="g2"><label>Calories<input id="e-k" inputmode="decimal" required value="${v('k')}"></label><label>Protein (g)<input id="e-p" inputmode="decimal" value="${v('p')}"></label><label>Fat (g)<input id="e-f" inputmode="decimal" value="${v('f')}"></label><label>Carbs (g)<input id="e-c" inputmode="decimal" value="${v('c')}"></label><label>Fiber (g)<input id="e-fi" inputmode="decimal" value="${v('fi')}"></label></div></div><div class="sf">${a.id ? '<button type="button" class="btn alt" data-act="delfood">Delete</button>' : ''}<button class="btn">Save</button></div></form>`; }
};
const R = { n: '', serv: 4, items: [], id: null };
const rsum = () => { const t = { k: 0, p: 0, f: 0, c: 0, fi: 0 }; R.items.forEach(x => { for (const m in t) t[m] += x[m] || 0; }); const s = Math.max(1, num(R.serv)); for (const m in t) t[m] = r1(t[m] / s); return t; };
SH.recipe = {
  tall: true,
  html: () => `${top(R.id ? 'Edit recipe' : 'New recipe')}<div class="sb"><label>Name<input id="r-n" maxlength="90" value="${esc(R.n)}"></label><label>Servings it makes<input id="r-s0" inputmode="decimal" value="${R.serv}"></label><div id="rf">${facts(rsum())}</div><p class="note">Per serving</p>${R.items.length ? `<ul class="list">${R.items.map((x, i) => `<li><span class="food"><span><b>${esc(x.n)}</b><small>${esc(amt(x))}</small></span><span class="num">${n0(x.k)}</span></span><button class="ic" data-act="rdrop" data-i="${i}" aria-label="Remove ${esc(x.n)}">${ic('x')}</button></li>`).join('')}</ul>` : ''}<button class="btn alt wide" data-act="ring">${ic('plus')}Add an ingredient</button></div><div class="sf">${R.id ? '<button class="btn alt" data-act="delrecipe">Delete</button>' : ''}<button class="btn" data-act="saverecipe">Save recipe</button></div>`,
  init: () => { $('#r-n').oninput = e => { R.n = e.target.value; }; $('#r-s0').oninput = e => { R.serv = e.target.value; $('#rf').innerHTML = facts(rsum()); }; }
};
SH.weigh = { html: a => { const d = a.d || st.date, w = S.weights[d] || {}; return `<form id="wf">${top('Weigh in')}<div class="sb"><div class="g2"><label>Weight (${wu()})<input id="w-v" inputmode="decimal" value="${w.lb ? W(w.lb) : ''}"></label><label>Body fat %<input id="w-b" inputmode="decimal" value="${w.bf || ''}"></label></div><label>Day<input id="w-d" type="date" max="${today()}" value="${d}"></label><p class="note">Fill in either one or both. Day-to-day swings are mostly water, and scales only estimate body fat, so go by the trend line.</p></div><div class="sf"><button class="btn">Save</button></div></form>`; }, init: a => $('#' + (a.f || 'w-v')).focus() };
SH.weighins = { tall: true, html: () => { const k = Object.keys(S.weights).filter(d => S.weights[d].lb || S.weights[d].bf).sort().reverse().slice(0, 200); return `${top('Weigh-ins', `<button class="ic" data-act="weigh" aria-label="Add a weigh-in">${ic('plus')}</button>`)}<div class="sb">${k.length ? `<ul class="list">${k.map(d => `<li><button class="food" data-act="weighday" data-d="${d}"><span><b>${S.weights[d].lb ? `${W(S.weights[d].lb)} ${wu()}` : 'No weight'}</b><small>${day(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}${S.weights[d].bf ? `, ${n1(S.weights[d].bf)}% body fat` : ''}</small></span><small>${S.weights[d].lb && D.T[d] ? W(D.T[d]) + ' trend' : ''}</small></button><button class="ic" data-act="delw" data-d="${d}" aria-label="Delete weigh-in from ${short(d)}">${ic('bin')}</button></li>`).join('')}</ul>` : '<p class="note">No weigh-ins yet.</p>'}</div>`; } };
function sets(id) { // what was lifted, for workouts finished in the program
  const m = /^p-w(\d)d(\d)$/.exec(id || ''); if (!m) return ''; const x = sess((m[1] - 1) * 5 + +m[2] - 1), ex = slog(x.id).ex || {};
  const r = Object.keys(ex).map(k => [lift(x, k).n, (ex[k].sets || []).filter(z => z && z.d)]).filter(q => q[1].length); return r.length ? `<div>${r.map(([n, a]) => `<div class="kv"><span>${esc(n)}</span><b>${a.map(z => `${z.w || 0}×${z.r || 0}`).join(', ')}</b></div>`).join('')}</div>` : '';
}
SH.wform = { tall: true, html: a => { const w = S.workouts[a.id] || {}; return `<form id="wkf">${top(a.id ? 'Workout' : 'Log a workout')}<div class="sb"><label>Name<input id="k-w" required maxlength="60" placeholder="Legs, bike, walk" value="${esc(w.n || '')}"></label><label>Day<input id="k-d" type="date" max="${today()}" value="${w.d || st.date}"></label><div class="g3"><label>Minutes<input id="k-m" inputmode="numeric" value="${w.min || ''}"></label><label>Calories<input id="k-kc" inputmode="numeric" value="${w.kcal || ''}"></label><label>Miles<input id="k-mi" inputmode="decimal" value="${w.mi || ''}"></label></div>${sets(a.id)}<label>Notes<input id="k-nt" maxlength="200" value="${esc(w.note || '')}"></label>${w.src ? `<p class="note">From ${esc(w.src)}</p>` : ''}</div><div class="sf">${a.id ? '<button type="button" class="btn alt" data-act="wdel">Delete</button>' : ''}<button class="btn">Save</button></div></form>`; } };
SH.swap = { html: a => { const x = curSess(), l = lift(x, a.k); return `<form id="swf">${top('Change this lift')}<div class="sb"><ul class="list" role="radiogroup">${[l.p, ...l.p.alt].map((o, i) => `<li><label class="food" style="cursor:pointer;font-weight:400"><span><b>${esc(o.n)}</b><small>${o.k}${i ? '' : ', recommended'}</small></span><input type="radio" name="sw" value="${esc(o.n)}" ${o.n === l.n ? 'checked' : ''} style="width:24px;min-height:24px;accent-color:#fff"></label></li>`).join('')}</ul><label>Or type your own<input id="sw-c" maxlength="60" value="${[l.p, ...l.p.alt].some(o => o.n === l.n) ? '' : esc(l.n)}"></label><label class="row" style="font-weight:400"><input type="checkbox" id="sw-a" style="width:24px;min-height:24px;margin:0;accent-color:#fff"> Use this every week</label></div><div class="sf"><button class="btn">Use this lift</button></div></form>`; } };
SH.ckind = { html: () => `<form id="ckf">${top('What cardio did you do?')}<div class="sb"><label>Name<input id="ck-n" maxlength="40" required></label></div><div class="sf"><button class="btn">Save</button></div></form>`, init: () => $('#ck-n').focus() };
SH.maxes = { html: () => { const p = prog(); return `<form id="mxf">${top('Program')}<div class="sb"><label>Week 1 starts<input id="mx-s" type="date" value="${p.start}"></label><div class="g3">${[['squat', 'Squat 1RM'], ['bench', 'Bench 1RM'], ['dead', 'Deadlift 1RM']].map(([k, n]) => `<label>${n}<input id="mx-${k}" inputmode="decimal" value="${p.max[k] || ''}" placeholder="lb"></label>`).join('')}</div><p class="note">1RM is the most you can lift once. Barbell weights are worked out from it. Leave any blank and Intake goes by what you lifted last time. To pause or repeat a week, move the start date later.</p></div><div class="sf"><button class="btn">Save</button></div></form>`; } };
SH.wimp = { html: () => `<form id="wif">${top('Import from Block 1')}<div class="sb"><ol class="note" style="padding-left:20px;margin:0;display:grid;gap:6px"><li>Open Block 1 Workout Tracker on the device you log with.</li><li>Go to Progress, then Copy my data at the bottom.</li><li>Paste it here.</li></ol><textarea id="wi-t" aria-label="Block 1 data" placeholder="Paste here"></textarea><p class="note">Importing again later updates these and adds new ones, without duplicates.</p></div><div class="sf"><button class="btn">Import</button></div></form>` };
const B1D = { d1: ['Legs A', 0], d2: ['Arms + back A', 1], wed: ['Bonus cardio', 2], d3: ['Legs B', 3], d4: ['Arms + back B', 4] };
const B1X = 'legpress=Leg press|legpress_n=Leg press, narrow|legpress_hw=Leg press, high and wide|smithsq=Smith squat|smithsplit=Smith split squat|smithrdl=Smith Romanian deadlift|legext=Leg extension|legcurl=Seated leg curl|lycurl=Lying leg curl|calf=Calf raise|calflp=Calf press|abd=Hip abductor|add=Hip adductor|cablepull=Cable pull-through|gobletsq=Goblet squat|kbswing=Kettlebell swing|backext=Back extension|mcurl=Biceps curl machine|cablecurl=Cable curl|inclinecurl=Incline curl|hammer=Hammer curl|ropehammer=Rope hammer curl|revcurl=Reverse curl|pushdown=Rope pushdown|vbar=V-bar pushdown|ohext=Overhead extension|trimach=Triceps machine|dip=Seated dip|kickback=Cable kickback|pulldown=Lat pulldown|cgpull=Close-grip pulldown|straightarm=Straight-arm pulldown|assist=Assisted pull-up|row=Seated row machine|cablerow=Cable row|sarow=Single-arm row|revfly=Reverse pec deck|facepull=Face pull'.split('|').reduce((o, p) => { const [k, v] = p.split('='); o[k] = v; return o; }, {});
function block1(j) {
  const out = [], c = j.units === 'kg' ? 2.20462 : 1; if (!j || !j.logs || !/^\d{4}-\d\d-\d\d$/.test(j.start || '')) return null;
  for (const id in j.logs) { const m = /^w([1-4])(d1|d2|wed|d3|d4)$/.exec(id), l = j.logs[id]; if (!m || !l) continue; const [n, o] = B1D[m[2]], C = l.c || {}, ex = Object.entries(l.sets || {}).map(([k, a]) => ({ n: B1X[k] || k, sets: (Array.isArray(a) ? a : []).filter(x => x && x.d).map(x => [r1((+x.w || 0) * c), +x.r || 0]) })).filter(x => x.sets.length);
    if (!l.done && !ex.length && !C.d) continue; out.push(['b1-' + id, { d: /^\d{4}-\d\d-\d\d$/.test(l.at || '') ? l.at : E.add(j.start, (m[1] - 1) * 7 + o), n, min: +C.min || 0, kcal: +C.cal || 0, ex, note: String(C.note || '').slice(0, 200), src: 'Block 1' }]); }
  return out;
}
/* ---------- Google Health (web version) ---------- */
const gid = () => { try { return localStorage.getItem('intake-google') || ''; } catch (_) { return ''; } }; let gtok = null; try { gtok = JSON.parse(localStorage.getItem('intake-gt') || 'null'); } catch (_) { }
const keepTok = t => { gtok = t; try { t ? localStorage.setItem('intake-gt', JSON.stringify(t)) : localStorage.removeItem('intake-gt'); } catch (_) { } }; // Google's pass, good for about an hour
const gisLoad = () => window.google && google.accounts ? Promise.resolve() : new Promise((r, j) => { const e = document.createElement('script'); e.src = 'https://accounts.google.com/gsi/client'; e.onload = r; e.onerror = j; document.head.append(e); });
if (HOSTED && gid()) gisLoad().catch(() => {});
async function gsync() {
  try {
    await gisLoad();
    if (!gtok || gtok.x < Date.now() || gtok.c !== gid()) keepTok(await new Promise((r, j) => { setTimeout(() => j({ type: 'popup_closed' }), 90000); google.accounts.oauth2.initTokenClient({ client_id: gid(), scope: 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly', prompt: '', callback: t => t.access_token ? r({ c: gid(), v: t.access_token, x: Date.now() + (t.expires_in - 60) * 1000 }) : j(t), error_callback: j }).requestAccessToken(); }));
    toast('Syncing Google Health…'); const from = E.add(today(), -90), list = async (type, f, max) => { const o = []; let p = ''; for (let i = 0; i < max; i++) { const q = new URLSearchParams({ filter: `${f} >= "${from}"` }); if (p) q.set('pageToken', p); const r = await fetch(`https://health.googleapis.com/v4/users/me/dataTypes/${type}/dataPoints?${q}`, { headers: { Authorization: 'Bearer ' + gtok.v, Accept: 'application/json' } }); if (!r.ok) throw { status: r.status }; const j = await r.json(); o.push(...(j.dataPoints || [])); p = j.nextPageToken; if (!p) break; } return o; };
    let noFat = false, f = 0; const fat = {}, [ws, bs, xs] = await Promise.all([list('weight', 'weight.sample_time.civil_time', 3), list('body-fat', 'body_fat.sample_time.civil_time', 3).catch(() => { noFat = true; return []; }), list('exercise', 'exercise.interval.civil_start_time', 12)]); let a = 0, b = 0; const seen = {};
    ws.forEach(p => { const w = p.weight || {}, t = Date.parse((w.sampleTime || {}).physicalTime), lb = r1((+w.weightGrams || 0) / 453.59237); if (!t || lb < 60 || lb > 900) return; const d = E.iso(new Date(t)); if (!seen[d] || seen[d].t < t) seen[d] = { t, lb }; });
    bs.forEach(p => { const w = p.bodyFat || {}, t = Date.parse((w.sampleTime || {}).physicalTime), bf = bfOk(w.percentage); if (!t || !bf) return; const d = E.iso(new Date(t)); if (!fat[d] || fat[d].t < t) fat[d] = { t, bf }; });
    for (const d of new Set([...Object.keys(seen), ...Object.keys(fat)])) { const o = S.weights[d] || {}, n = { ...o, d }; if (seen[d] && o.lb !== seen[d].lb) { n.lb = seen[d].lb; n.src = 'google'; a++; } if (fat[d] && o.bf !== fat[d].bf) { n.bf = fat[d].bf; f++; } if (n.lb !== o.lb || n.bf !== o.bf) save('weights', d, n); }
    xs.forEach(p => { const x = p.exercise || {}, i = x.interval || {}, t = Date.parse(i.startTime), e = Date.parse(i.endTime); if (!t) return; const id = 'gh-' + String(p.name || t).split('/').pop().replace(/[^\w-]/g, ''), min = Math.round((parseFloat(x.activeDuration) || (e - t) / 1000 || 0) / 60), n = x.displayName || String(x.exerciseType || 'Workout').toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()), o = S.workouts[id]; const kcal = Math.round(+(x.metricsSummary || {}).caloriesKcal || 0), dist = +((+(x.metricsSummary || {}).distanceMillimeters || 0) / 1609344).toFixed(2); if (o && (o.ed || (o.min === min && o.n === n && (o.kcal || 0) === kcal && (o.mi || 0) === dist))) return; save('workouts', id, { d: E.iso(new Date(t)), t, n, min, kcal, mi: dist, ex: [], src: 'Google Health' }); b++; });
    save('app', 'settings', { gs: Date.now() }, 'merge'); toast(`Google Health synced: ${a} weigh-in${a === 1 ? '' : 's'}, ${f ? `${f} body fat reading${f === 1 ? '' : 's'}, ` : ''}${b} workout${b === 1 ? '' : 's'}${noFat ? '. Body fat didn’t come through this time.' : ''}`);
  } catch (e) { if (e && e.status === 401) keepTok(null); if (e && e.type === 'popup_failed_to_open') return toast('Google needs a tap to continue', () => gsync(), 'Sync'); toast(e && e.status === 403 ? 'Google refused access. Check that the Google Health API is on and you allowed both permissions.' : e && (e.type === 'popup_closed' || e.error === 'access_denied') ? 'Google Health wasn’t connected.' : 'Couldn’t reach Google Health. Try again, or check the client ID in Settings.'); }
}
SH.supp = { html: a => { const f = S.supps[a.id] || {}; return `<form id="supf">${top(a.id ? 'Edit supplement' : 'New supplement')}<div class="sb"><label>Name<input id="u-n" required maxlength="60" value="${esc(f.n || '')}"></label><label>Dose and time (optional)<input id="u-d" maxlength="60" placeholder="5 g, morning" value="${esc(f.dose || '')}"></label></div><div class="sf">${a.id ? '<button type="button" class="btn alt" data-act="delsupp">Remove</button>' : ''}<button class="btn">Save</button></div></form>`; } };
const recRead = () => { const s = cfg(), h = $('#c-ht').value.split(/\D+/).filter(Boolean).map(Number), m = $('#c-m').value; return { sex: $('#c-x').value, age: num($('#c-a').value), cm: ((h[0] || 0) * 12 + (h[1] || 0)) * 2.54, ft: $('#c-ht').value, act: +$('#c-l').value, lb: D.lb, tracked: $('#c-b').value === 't' ? D.burn : 0, goal: { mode: m, target: s.goal.target || D.lb, rate: Math.min(+$('#c-r').value, m === 'gain' ? .5 : 1) } }; };
let REC = null;
SH.rec = {
  tall: true,
  html: () => { const s = cfg(), b = s.body || {}, sel = (o, v) => o.map(([a, l]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${l}</option>`).join(''); return `<form id="recf">${top('Recommend my targets')}<div class="sb"><div class="g2"><label>Sex<select id="c-x">${sel([['f', 'Female'], ['m', 'Male']], b.sex || 'f')}</select></label><label>Age<input id="c-a" inputmode="numeric" value="${esc(b.age || '')}"></label><label>Height (ft, in)<input id="c-ht" placeholder="5 6" value="${esc(b.ft || '')}"></label><label>Goal<select id="c-m">${sel([['lose', 'Lose fat'], ['keep', 'Maintain'], ['gain', 'Gain muscle']], s.goal.mode)}</select></label></div><label>Activity<select id="c-l">${sel([[1.3, 'Mostly sitting'], [1.45, 'Desk job, 1–3 workouts a week'], [1.6, 'Desk job, 4–6 workouts a week'], [1.8, 'On your feet and training most days']], b.act || 1.6)}</select></label><label>Weekly pace: <span id="c-rl"></span><input id="c-r" type="range" min="0.200" max="1" step="0.100" value="0.7"></label><label>Daily burn to work from<select id="c-b"><option value="t">Tracked: ${n0(D.burn)} kcal</option><option value="f">Research formula</option></select></label><div id="c-o"></div></div><div class="sf"><button class="btn" id="c-go">Use these targets</button></div></form>`; },
  init: () => { const show = () => { const x = recRead(); $('#c-rl').textContent = x.goal.mode === 'keep' ? 'none' : x.goal.rate + '% of body weight'; const ok = x.age >= 18 && x.age <= 100 && x.cm >= 120 && x.cm <= 230; $('#c-go').disabled = !ok; REC = null;
    if (!ok) { $('#c-o').innerHTML = `<p class="card">${x.age && x.age < 18 ? 'These formulas are for adults. A doctor or dietitian can set targets under 18.' : 'Enter your age and height, like 5 6, to see your numbers.'}</p>`; return; }
    const r = REC = { x, ...E.recommend(x) }; $('#c-o').innerHTML = `<table class="day"><tbody>${[['Calories', n0(r.k)], ['Protein', r.p + 'g'], ['Fat', r.f + 'g'], ['Carbs', r.c + 'g'], ['Fiber', r.fi + 'g']].map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('')}</tbody></table><p class="note" style="margin-top:10px">${x.goal.mode === 'keep' ? 'Matches your burn.' : `About ${W(Math.abs(r.perWeek))} ${wu()} a week.`}${r.atMin ? ` Held at the ${n0(r.min)} kcal minimum.` : ''}</p><h3 style="margin:20px 0 4px">Where these come from</h3>${[['Burn', `Resting burn ${n0(r.rmr)} kcal by Mifflin-St Jeor, times activity: ${n0(r.formula)}. ${x.tracked ? `Your tracked ${n0(r.burn)} is used instead, since it’s specific to you.` : 'Formulas can miss by 10% or more, so your log corrects it.'}`, 'Frankenfield 2005', 'https://www.qxmd.com/r/15883556'], ['Pace', '0.7% of body weight a week kept more lean mass and strength than faster loss in trained athletes. Evidence in other groups is mixed.', 'Garthe 2011', 'https://www.sponet.de/sponet/Record/4020931'], ['Protein', `${r.per} g per kg${r.adj ? ' of adjusted body weight, a common clinical practice at higher body weights' : ''}. Muscle gain levels off near 1.6 g/kg${x.goal.mode === 'lose' ? '; the extra helps protect muscle while losing' : ''}.`, 'Morton 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'], ['Fat and fiber', '30% of calories from fat, inside the 20–35% national range. Fiber at 14g per 1,000 kcal. Carbs fill the rest.', 'Dietary Reference Intakes, 2005', '']].map(([a, b, c, id]) => `<div class="kv" style="display:block"><b style="text-align:left">${a}</b><p class="note">${b} ${id ? `<a href="${id}" target="_blank" rel="noopener" style="color:inherit">${c}</a>` : c}</p></div>`).join('')}<p class="note">General guidance, not medical advice. Check with a clinician first if you’re pregnant, breastfeeding, or managing a condition such as diabetes or kidney disease.</p>`; }; sheet.querySelector('form').oninput = show; show(); }
};
// My why: her own words and photos, kept only on this device. No numbers here, and opening it isn't recorded.
const PK = 'intake-pause', PTEXT = 'Pause for 60 seconds. Remember your why.';
const PQ = ['Am I eating because I’m bored?', 'Am I eating because I want the taste of something specific?', 'If I’m emotional, what feeling is the food trying to drown out?', 'What need or want am I using the food to replace?'];
const PQ0 = ['What am I feeling right now?', 'Am I bored, or is something bothering me?', 'What do I need or want right now?', 'What would feel good to do for the next few minutes?', 'Who could I talk to?']; // first set, swapped out if it was saved unchanged
let pz = { t: '', q: null, ph: [] }; try { const { t, q, ph } = { ...pz, ...JSON.parse(localStorage.getItem(PK) || '{}') }; pz = { t, q, ph }; if (pz.q && pz.q.join() === PQ0.join()) pz.q = null; if (pz.q) pz.q = pz.q.filter(x => x !== PQ0[4]); } catch (_) { }
const putPause = o => { const v = { ...pz, ...o }; try { localStorage.setItem(PK, JSON.stringify(v)); pz = v; return true; } catch (_) { toast('This phone’s storage is full, so that wasn’t saved.'); return false; } };
const shrink = async (f, max = 900, q = .72) => { const u = URL.createObjectURL(f); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); } finally { URL.revokeObjectURL(u); } };
SH.pause = { tall: true, html: () => { return `${top('My why', '<button class="link" data-act="pedit">Edit</button>')}<div class="sb pz"><p class="pzt">${esc(pz.t || PTEXT)}</p><button class="pzc" id="pz-c" data-act="ptime" aria-label="Start the 60 second timer"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" stroke="#2b2b2b"/><circle id="pz-r" cx="60" cy="60" r="54" stroke="var(--s)" stroke-dasharray="339.3" transform="rotate(-90 60 60)"/></svg><span><b class="num">60</b><small>Start</small></span></button><p id="pz-s" class="vh" role="status"></p>${(pz.q || PQ).length ? `<ul class="pzq">${(pz.q || PQ).map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}${pz.ph.map(x => `<img src="${esc(x)}" alt="Your photo">`).join('')}</div>`; } };
SH.pedit = { tall: true, html: () => `<form id="pzf">${top('Edit My why')}<div class="sb"><label>Your words<textarea id="pz-t" rows="5" maxlength="600" placeholder="What you’d want to hear, or what matters to you long term">${esc(pz.t)}</textarea></label><label>Your questions, one per line<textarea id="pz-q" rows="7" maxlength="900">${esc((pz.q || PQ).join('\n'))}</textarea></label><label>Add photos, up to 6<input id="pz-f" type="file" accept="image/*" multiple></label><p class="note">People, places, your dog, things you’ve made. These stay on this phone and aren’t in your backup file.</p><div class="pzg">${pz.ph.map((x, i) => `<div><img src="${esc(x)}" alt="Photo ${i + 1}"><button type="button" class="link" data-act="pdel" data-n="${i}">Remove</button></div>`).join('')}</div></div><div class="sf"><button class="btn">Save</button></div></form>`,
  init: () => { $('#pz-f').onchange = async e => { const L = [...e.target.files].slice(0, 6 - pz.ph.length); if (!L.length) return toast('That’s 6 photos. Remove one to add another.'); try { const a = []; for (const f of L) a.push(await shrink(f)); putPause({ ...pzRead(), ph: [...pz.ph, ...a] }); } catch (_) { toast('That photo couldn’t be opened. Try another.'); } if (cur && cur.name === 'pedit') open('pedit'); }; } };
// 60 second timer: tap to start, tap again to stop. It ends by itself when the screen closes.
let pzt = 0;
function pzTime() {
  const b = $('#pz-c'); if (!b) return; clearInterval(pzt);
  const n = b.querySelector('b'), l = b.querySelector('small'), r = $('#pz-r'), set = (a, c, q, t) => { n.textContent = a; l.textContent = c; r.style.strokeDashoffset = 339.3 * (1 - q); b.setAttribute('aria-label', t); };
  if (b.dataset.on) { delete b.dataset.on; return set(60, 'Start', 1, 'Start the 60 second timer'); }
  b.dataset.on = 1; const end = Date.now() + 60000;
  const tick = () => {
    if (!b.isConnected || !sheet.open) return clearInterval(pzt); const ms = end - Date.now();
    if (ms <= 0) { clearInterval(pzt); delete b.dataset.on; set('Done', 'Start again', 1, 'Start the 60 second timer again'); $('#pz-s').textContent = '60 seconds are up'; return; }
    set(Math.ceil(ms / 1000), 'Stop', ms / 60000, 'Stop the timer');
  };
  $('#pz-s').textContent = 'Timer started'; tick(); pzt = setInterval(tick, 200);
}
/* ---------- Body fat pictures: loaded once from a zip or photos, kept only in this browser ---------- */
async function bfStore(how, fn) {
  const db = await new Promise((r, j) => { const q = indexedDB.open('intake-photos', 1); q.onupgradeneeded = () => q.result.createObjectStore('bf'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
  try { return await new Promise((r, j) => { const t = db.transaction('bf', how), q = fn(t.objectStore('bf')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => j(t.error); }); } finally { db.close(); }
}
let bfKeys = []; const bfLoad = () => bfStore('readonly', s => s.getAllKeys()).then(k => { bfKeys = k.map(Number).sort((a, b) => a - b); }).catch(() => {}); bfLoad();
async function unzip(f) { // just enough to read pictures out of a .zip
  const at = async (a, b) => new DataView(await f.slice(a, b).arrayBuffer()), e = await at(Math.max(0, f.size - 65557), f.size), out = []; let p = e.byteLength - 22, i = 0;
  while (p >= 0 && e.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw new Error('not a zip');
  const n = e.getUint16(p + 10, true), off = e.getUint32(p + 16, true), c = await at(off, off + e.getUint32(p + 12, true));
  for (let k = 0; k < n && i + 46 <= c.byteLength && c.getUint32(i, true) === 0x02014b50; k++) {
    const how = c.getUint16(i + 10, true), len = c.getUint32(i + 20, true), nl = c.getUint16(i + 28, true), pos = c.getUint32(i + 42, true), name = new TextDecoder().decode(new Uint8Array(c.buffer, i + 46, nl));
    out.push({ name, read: async () => { const h = await at(pos, pos + 30), s = pos + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = f.slice(s, s + len); return how ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : raw; } });
    i += 46 + nl + c.getUint16(i + 30, true) + c.getUint16(i + 32, true);
  }
  return out;
}
let bfBusy = false;
async function bfImport(files) {
  if (bfBusy || !files.length) return; bfBusy = true; let n = 0, bad = 0; const say = t => { const e = $('#bf-s'); if (e) e.textContent = t; };
  try {
    const L = []; say('Opening…'); for (const f of files) /\.zip$/i.test(f.name) ? L.push(...await unzip(f)) : L.push({ name: f.name, read: async () => f });
    const P = L.map(x => { const b = x.name.split('/').pop(), m = b.match(/^(.*)\.(png|jpe?g|webp|heic)$/i), d = m && b[0] !== '.' && m[1].match(/(?:^|\D)(\d{1,2})(?=\D*$)/); return { ...x, pc: d ? +d[1] : 0, type: m ? 'image/' + m[2].toLowerCase().replace('jpg', 'jpeg') : '' }; }).filter(x => x.pc);
    if (!P.length) { say(''); return toast('No pictures with a percentage in their file name were found.'); }
    for (const x of P) { say(`Adding ${n + bad + 1} of ${P.length}…`); try { const b = await x.read(), u = await shrink(b.slice(0, b.size, x.type), 1400, .8); await bfStore('readwrite', s => s.put(u, x.pc)); n++; } catch (_) { bad++; } }
    await bfLoad(); toast(n ? `${n} picture${n === 1 ? '' : 's'} added${bad ? `, ${bad} couldn’t be saved` : ''}` : 'Those pictures couldn’t be saved on this phone.');
  } catch (_) { say(''); toast('That file couldn’t be opened. Choose the zip or the pictures themselves.'); }
  finally { bfBusy = false; draw(true); if (cur && (cur.name === 'bf' || cur.name === 'bfset')) open(cur.name, cur.a); }
}
const bfPick = () => `<label>Choose your zip or pictures<input id="bf-f" type="file" accept=".zip,application/zip,image/*" multiple></label><p id="bf-s" role="status"></p><p class="note">Each file name needs its percentage, like “Body 31.png”. Pictures stay on this phone and aren’t in your backup file.</p>`;
const bfWire = () => { const f = $('#bf-f'); if (f) f.onchange = e => bfImport([...e.target.files]); };
const bfAdd = `<div class="sf"><button class="btn alt" data-act="weigh" data-f="w-b">Add a reading</button></div>`;
SH.bf = { tall: true, html: a => {
  const v = (S.weights[a.d] || {}).bf || 0, up = Math.ceil(v), pc = a.pc = bfKeys.find(k => k >= up) || bfKeys[bfKeys.length - 1], t = top(`${n1(v)}% body fat`); // decimals round up
  if (!pc) return `${t}<div class="sb"><p>Add your reference pictures once, and the one for your number will open here.</p>${bfPick()}</div>${bfAdd}`;
  return `${t}<div class="sb bfp"><img id="bf-i" alt="Reference picture for ${pc}% body fat"><p class="note">${pc === up ? `${pc}% picture.` : pc > up ? `No ${up}% picture, so this is ${pc}%.` : `This is ${pc}%, your highest picture.`} People can look different at the same number.</p></div>${bfAdd}`;
}, init: a => { bfWire(); const i = $('#bf-i'); if (i) bfStore('readonly', s => s.get(a.pc)).then(u => { i.src = u; }).catch(() => toast('That picture couldn’t be opened. Add it again in Settings.')); } };
SH.bfset = { html: () => `${top('Body fat pictures')}<div class="sb"><p>${bfKeys.length ? `${bfKeys.length} on this phone, from ${bfKeys[0]}% to ${bfKeys[bfKeys.length - 1]}%.` : 'None on this phone yet.'}</p>${bfPick()}</div>${bfKeys.length ? '<div class="sf"><button class="btn alt" data-act="bfclear">Remove all pictures</button></div>' : ''}`, init: bfWire };
const pzRead = () => $('#pzf') ? { t: $('#pz-t').value.trim(), q: $('#pz-q').value.split('\n').map(x => x.trim()).filter(Boolean) } : {};
SH.water = { html: () => `${top('Water')}<div class="sb"><p class="num" style="font-size:34px">${n0((S.days[st.date] || {}).water)} oz</p><div class="g4">${[8, 12, 16, 24].map(n => `<button class="btn alt" style="padding:0" data-act="wadd" data-n="${n}">+${n}</button>`).join('')}</div><label>Set the day’s total (oz)<input id="wt" inputmode="decimal"></label></div><div class="sf"><button class="btn alt" data-act="wadd" data-n="-8">Take off 8</button><button class="btn" data-act="wset">Done</button></div>` };
SH.steps = { html: () => `<form id="sf">${top('Steps')}<div class="sb"><label>Steps for ${st.date === today() ? 'today' : short(st.date)}<input id="stp" inputmode="numeric" value="${(S.days[st.date] || {}).steps || ''}"></label><p class="note">Copy the number from your phone’s health app.</p></div><div class="sf"><button class="btn">Save</button></div></form>`, init: () => $('#stp').focus() };
const gread = () => { const s = cfg(), mode = $('#g-m').value; return { mode, target: toLb($('#g-t').value) || D.lb, rate: Math.min(+$('#g-r').value, mode === 'gain' ? E.MAX_GAIN : E.MAX_LOSS) }; };
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
SH.win = { html: () => `<form id="winf">${top('Eating windows')}<div class="sb">${wins().map((w, i) => `<div><h3>${w.n}</h3><div class="g2" style="margin-top:8px"><label>Opens<input type="time" id="ew-a${i}" value="${hm(w.a)}" required></label><label>Closes<input type="time" id="ew-z${i}" value="${hm(w.z)}" required></label></div></div>`).join('')}</div><div class="sf"><button class="btn">Save</button></div></form>` };
SH.goal = {
  html: () => { const g = cfg().goal; return `<form id="gf">${top('Your goal')}<div class="sb"><label>Direction<select id="g-m"><option value="lose">Lose weight</option><option value="keep">Hold steady</option><option value="gain">Gain weight</option></select></label><label id="g-sl">Starting weight (${wu()})<input id="g-s" inputmode="decimal" value="${W0(cfg().startLb)}"></label><label id="g-tl">Goal weight (${wu()})<input id="g-t" inputmode="decimal" value="${W0(g.target)}"></label><label id="g-rl">Weekly pace<input id="g-r" type="range" min="0.200" max="1" step="0.100" value="${g.rate}"></label><div class="card" id="g-o"></div></div><div class="sf"><button class="btn">Save goal</button></div></form>`; },
  init: () => { const g = cfg().goal, m = $('#g-m'); m.value = g.mode; const show = () => { $('#g-r').max = m.value === 'gain' ? .5 : 1; $('#g-tl').hidden = $('#g-rl').hidden = m.value === 'keep'; const x = gread(), t = E.targetKcal(D.burn, D.lb, x), e = E.eta(D.burn, D.lb, x, today()); $('#g-o').innerHTML = `<div class="kv"><span>Pace</span><b>${x.mode === 'keep' ? 'Hold steady' : `${W(Math.abs(t.perWeek))} ${wu()} a week (${x.rate}%)`}</b></div><div class="kv"><span>Daily target</span><b>${n0(t.k)} kcal</b></div>${x.mode === 'keep' ? '' : `<div class="kv"><span>Would get there</span><b>${e && e.done ? 'Already there' : e ? 'around ' + day(e.date, { month: 'short', year: 'numeric' }) : 'Too slow to estimate'}</b></div>`}${t.floored ? `<p class="note">Held at the ${n0(E.FLOOR)} kcal minimum, so the pace is slower than the slider.</p>` : ''}`; }; sheet.querySelector('form').oninput = show; show(); }
};
const mread = () => ({ k: Math.round(num($('#m-k').value)), style: { protein: +$('#m-p').value, fat: +$('#m-f').value / 100 }, high: [...sheet.querySelectorAll('[data-hd][aria-pressed=true]')].map(b => +b.dataset.hd) });
SH.mix = {
  html: () => { const s = cfg(); return `<form id="mf">${top('Calories and macros')}<div class="sb"><div><label for="m-k">Daily calorie goal</label><div class="row" style="margin-top:5px"><button type="button" class="btn alt" data-act="kstep" data-n="-50" aria-label="50 fewer calories">−50</button><input id="m-k" inputmode="numeric" value="${s.plan.k}" style="text-align:center;font-size:24px;font-weight:700"><button type="button" class="btn alt" data-act="kstep" data-n="50" aria-label="50 more calories">+50</button></div></div><label>Protein<select id="m-p">${[[.6, 'Moderate'], [.75, 'High'], [.9, 'Very high']].map(([v, l]) => `<option value="${v}" ${Math.abs(v - s.style.protein) < .05 ? 'selected' : ''}>${l}, about ${n0(v * D.lb)}g</option>`).join('')}</select></label><label>Split the rest: more carbs to more fat<input id="m-f" type="range" min="20" max="75" step="5" value="${Math.round(s.style.fat * 100)}"></label><div><b style="font-size:14px">Higher days, such as training days</b><div class="week" style="margin-top:8px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="btn alt" style="padding:0" data-act="hd" data-hd="${d}" aria-pressed="${(s.high || []).includes(d)}">${WD[d].slice(0, 2)}</button>`).join('')}</div></div><div id="m-o"></div><p class="note">Higher days get up to 15% more and the rest give it back. Pick up to five.</p></div><div class="sf"><button class="btn">Save targets</button></div></form>`; },
  init: () => { const s = cfg(), show = () => { const x = mread(), b = E.split(Math.max(E.FLOOR, x.k), D.lb, x.style), wk = [0, 1, 2, 3, 4, 5, 6].map(d => E.dayPlan(b, x.high, D.lb, x.style, d)), lo = Math.min(...wk.map(z => z.k)), hi = Math.max(...wk.map(z => z.k)); const pw = (b.k - D.burn) * 7 / 3500; $('#m-o').innerHTML = x.k < E.FLOOR || x.k > 6000 ? `<p class="card" role="status">Enter a goal from ${n0(E.FLOOR)} to 6,000 calories.</p>` : facts(b) + `<p class="note" style="margin-top:8px">${Math.abs(pw) < .1 ? 'About holds your weight steady' : `About ${W(Math.abs(pw))} ${wu()} ${pw < 0 ? 'lost' : 'gained'} a week`}, based on a ${n0(D.burn)} kcal burn.</p>` + (lo < hi ? `<p class="note" style="margin-top:8px">${n0(hi)} kcal on higher days, ${n0(lo)} on the others.</p>` : ''); sheet.querySelectorAll('[data-hd]').forEach(e => { const on = e.getAttribute('aria-pressed') === 'true'; e.style.cssText = `padding:0;background:var(${on ? '--pri' : '--card'});color:var(${on ? '--prit' : '--ink'})`; }); }; SH.mix.show = show; sheet.querySelector('form').oninput = show; show(); }
};
SH.checkin = {
  html: () => { const s = cfg(), t = today(), w = Array.from({ length: 7 }, (_, i) => E.add(t, -1 - i)), f = w.filter(d => E.counts(S.days[d], s.plan.k)), av = f.length ? f.reduce((a, d) => a + E.totals(S.days[d]).k, 0) / f.length : 0, k = E.targetKcal(D.burn, D.lb, s.goal), n = E.split(k.k, D.lb, s.style), wi = w.filter(d => S.weights[d] && S.weights[d].lb).length;
    return `${top('Weekly check-in')}<div class="sb"><div><div class="kv"><span>Fully logged days</span><b>${f.length} of 7</b></div><div class="kv"><span>Average intake</span><b>${f.length ? n0(av) + ' kcal' : 'None logged'}</b></div><div class="kv"><span>Weigh-ins</span><b>${wi}</b></div><div class="kv"><span>Trend weight</span><b>${chg(ago(7))}</b></div><div class="kv"><span>Burn estimate</span><b>${n0(D.burn)} kcal, ${D.need.on ? 'updating' : 'holding'}</b></div></div><table><thead><tr><th></th><th>Now</th><th>Suggested</th></tr></thead><tbody>${[['Calories', 'k', ''], ['Protein', 'p', 'g'], ['Fat', 'f', 'g'], ['Carbs', 'c', 'g']].map(([l, m, u]) => `<tr><td>${l}</td><td>${n0(s.plan[m])}${u}</td><td><b>${n0(n[m])}${u}</b></td></tr>`).join('')}</tbody></table>${k.floored ? `<p class="note">Held at the ${n0(E.FLOOR)} kcal minimum.</p>` : ''}</div><div class="sf"><button class="btn alt" data-act="ckeep">Keep current</button><button class="btn" data-act="cuse">Use suggested</button></div>`; }
};
/* ---------- Settings tab ---------- */
const ago2 = t => { if (!t) return 'Never'; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const setRow = (act, name, val) => `<li><button class="food" data-act="${act}"><span><b>${name}</b><small>${val}</small></span>${ic('right')}</button></li>`;
const conn = (name, on, sub, btn = '') => `<div class="cn"><span class="dot ${on ? 'on' : ''}"></span><span style="flex:1"><b>${name}</b><small>${sub}</small></span>${btn}</div>`;
const fld = (id, label, v, extra = '') => `<label>${label}<input id="${id}" inputmode="numeric" value="${esc(v)}" ${extra}></label>`;
V.prefs = () => {
  const s = cfg(), g = s.goal, w = wgoal();
  return `<div class="wrap" style="padding-top:20px"><h1>Settings</h1>
<section class="sec" style="margin-top:22px"><h2>Goals</h2><ul class="list">${setRow('goal', 'Weight', g.mode === 'keep' ? 'Hold steady' : `${W0(s.startLb)} to ${W0(g.target)} ${wu()}, ${g.rate}% a week`)}${setRow('mix', 'Calories and macros', `${n0(s.plan.k)} kcal, ${s.plan.p}g protein, ${s.plan.f}g fat, ${s.plan.c}g carbs`)}${setRow('maxes', 'Workout program', `8 weeks from ${short(prog().start)}. ${Object.values(prog().max).some(Boolean) ? '1RMs saved' : 'No 1RMs yet'}`)}</ul>
<details class="exp" id="plan-d" ${st.plan ? 'open' : ''}><summary><span><b>Plan</b><small>Goal path, daily targets, weekly review</small></span>${ic('right')}</summary>${planBody()}</details>
<div class="g2">${fld('o-wn', 'Workouts per week', w.n)}${fld('o-wm', 'Minutes per workout', w.m)}${fld('o-w', 'Water (oz)', s.water)}${fld('o-s', 'Steps', s.steps)}</div><label style="margin-top:12px;display:block">Add workout calories to my day<select id="o-x">${[[1, 'All of them'], [.5, 'Half of them'], [0, 'None']].map(([v, l]) => `<option value="${v}" ${v === xShare() ? 'selected' : ''}>${l}</option>`).join('')}</select></label><p class="note">Your calorie goal already allows for your usual activity, so eating all of them back can slow weight loss. Half is a cautious middle.</p><p class="note">These save as you change them.</p></section>
<section class="sec"><h2>Food</h2><ul class="list"><li><a class="food" href="#pantry" style="color:inherit;text-decoration:none"><span><b>Saved foods and recipes</b><small>${Object.keys(S.foods).length} foods, ${Object.keys(S.recipes).length} recipes</small></span>${ic('right')}</a></li></ul></section>
<section class="sec"><div class="row sp"><h2>Connections</h2><button class="btn" id="rf" data-act="refresh" ${busyR ? 'disabled' : ''}>${busyR ? 'Refreshing…' : 'Refresh'}</button></div>
${HOSTED ? `${conn('Google Health', !!s.gs && !!gid(), gid() ? `Weight, body fat and workouts. Last synced: ${ago2(s.gs)}` : 'Weight, body fat and workouts. Not set up yet', gid() ? `<button class="btn alt" data-act="gsync">${s.gs ? 'Sync' : 'Connect'}</button>` : '')}<details><summary>Set up Google Health</summary><ol class="note" style="padding-left:20px;margin:0 0 10px;display:grid;gap:8px"><li>At console.cloud.google.com, make a project and turn on the Google Health API.</li><li>Under Audience, choose External, leave it in Testing, and add your own Google account as a test user.</li><li>Under Data Access, add the read-only scopes for activity and fitness, and health metrics and measurements.</li><li>Under Clients, create a Web application client. Add this as an authorized JavaScript origin: <b style="user-select:all">${esc(location.origin)}</b></li><li>Paste the client ID below, then tap Connect.</li></ol><label>Google client ID<input id="o-g" autocomplete="off" value="${esc(gid())}"></label></details>${conn('Apple Health', !!s.hs, `Weight and body fat. Last synced: ${ago2(s.hs)}`, s.hs ? '<a class="btn alt" href="shortcuts://run-shortcut?name=Intake">Sync</a>' : '')}<details><summary>Set up Apple Health</summary><ol class="note" style="padding-left:20px;margin:0;display:grid;gap:8px"><li>In Shortcuts, make a new shortcut named Intake.</li><li>Add Find Health Samples. Type is Weight, sort by Start Date, latest first, limit 1.</li><li>Add Format Date. Set the date to the sample’s Start Date and the format to Custom: yyyy-MM-dd.</li><li>Add Text with the address below. Replace WEIGHT with the sample’s Value and DATE with the formatted date.</li><li>For body fat too, add another Find Health Samples with the type Body Fat Percentage, latest first, limit 1. Then add <b>&amp;bf=</b> and that sample’s Value to the end of the address.</li><li>Add Open URLs using that text.</li><li>Tap Share, then Add to Home Screen. Always open Intake from that icon.</li></ol><p class="card" style="overflow-wrap:anywhere;user-select:all;margin-top:10px">${esc(location.origin + location.pathname)}#w=WEIGHT&amp;d=DATE</p><p class="note">${s.hs ? 'Last synced ' + new Date(s.hs).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Not synced yet'}</p></details>${conn('Food databases', true, 'USDA and Open Food Facts')}<label>USDA key (free from fdc.nal.usda.gov)<input id="o-k" autocomplete="off" placeholder="${ukey() === 'DEMO_KEY' ? 'Using the shared demo key' : 'Your key is saved'}"></label>`
    : `${conn('Google Health', false, 'Connects in the web version')}${conn('Apple Health', false, 'Connects in the web version')}${conn('Your saved log', mode === 'on', mode === 'on' ? 'Private to your Claude account' : 'Not available in this view')}<p class="note">Claude doesn’t let this preview reach health apps. Refresh reloads your saved log here.</p>`}
${HOSTED ? '<p class="note">Pull down from the top of any screen to sync. Intake also syncs on your next tap once it’s been 2 hours. Google may show a window for a moment.</p>' : ''}<ul class="list">${setRow('wimp', 'Import from Block 1', 'Paste the data from your workout tracker')}</ul></section>
<section class="sec"><h2>App</h2><div class="g2"><label>Weight unit<select id="o-u"><option value="lb">Pounds</option><option value="kg" ${s.unit === 'kg' ? 'selected' : ''}>Kilograms</option></select></label>${fld('o-b', 'Daily burn (kcal)', Math.round(D.burn))}</div><p class="note">Change your burn only if you know it’s off. It keeps adjusting from your log.</p><ul class="list">${setRow('bfset', 'Body fat pictures', bfKeys.length ? `${bfKeys.length} on this phone` : 'None added yet')}</ul></section>
<section class="sec"><h2>Your data</h2>${saver ? '<div class="g2"><button class="btn alt" data-act="backup">Back up</button><button class="btn alt" data-act="csv">Export CSV</button></div>' : ''}<label>Restore a backup<input id="o-f" type="file" accept="application/json,.json"></label>${HOSTED ? `<p class="note">Version ${VER}</p>` : ''}</section></div>`;
};
let busyR = false;
// Pull down from the top of any screen to sync
(() => {
  const p = $('#pull'); let y0 = null, x0 = 0, on = false, d = 0;
  const show = (px, t, spin) => { p.style.transform = `translate(-50%, ${px - 60}px)`; p.className = spin ? 'spin' : ''; p.querySelector('b').textContent = t; };
  const hide = () => { p.style.transition = 'transform .2s'; show(0, ''); };
  document.addEventListener('touchstart', e => { on = false; d = 0; y0 = e.touches.length === 1 && scrollY <= 0 && !busyR && !$('dialog[open]') && cfg() ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (y0 == null) return; const t = e.touches[0], dy = t.clientY - y0;
    if (!on) { if (e.touches.length > 1 || dy <= 0 || Math.abs(t.clientX - x0) > dy || !e.cancelable) { y0 = null; return; } on = true; p.style.transition = 'none'; }
    if (e.cancelable) e.preventDefault(); d = Math.min(96, Math.max(0, dy) * .5); show(d, d >= 60 ? 'Release to sync' : 'Pull to sync');
  }, { passive: false });
  const end = async e => { if (y0 == null || !on) return; y0 = null; on = false; if (e.type === 'touchcancel' || d < 60) return hide(); p.style.transition = 'transform .2s'; show(72, 'Syncing…', true); if (checkApp) checkApp(); const t = Date.now(); await refresh(); setTimeout(hide, Math.max(0, 600 - (Date.now() - t))); };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
})();
// Two hours after the last sync, sync again by itself. Google's pass has run out by then and renewing it needs a tap,
// so it rides on the next one that isn't typing, opening a sheet or logging a set.
const AUTO = 2 * 36e5; let tried = 0; try { tried = +localStorage.getItem('intake-tried') || 0; } catch (_) { }
const due = () => HOSTED && gid() && cfg() && cfg().gs && !busyR && Date.now() - Math.max(cfg().gs, tried) > AUTO;
const autoSync = () => { tried = Date.now(); try { localStorage.setItem('intake-tried', tried); } catch (_) { } refresh(); };
const autoLook = () => { if (!document.hidden && due() && gtok && gtok.x > Date.now()) autoSync(); };
setInterval(autoLook, 60000); document.addEventListener('visibilitychange', autoLook);
addEventListener('click', e => { if (due() && !$('dialog[open]') && !e.target.closest('input,select,textarea,label,#sess,#toast,[data-act=gsync],[data-act=refresh]')) autoSync(); });
async function refresh() {
  if (busyR) return; busyR = true; draw(true); let ok = true;
  try {
    if (HOSTED) { if (gid()) await gsync(); }
    else if (db) for (const c of COLS) { const q = c === 'days' || c === 'weights' || c === 'workouts' ? db.collection(c).orderBy('d', 'desc').limit(1000) : db.collection(c).limit(1000), r = await q.get(), m = {}; r.docs.forEach(d => { m[d.id] = d.data(); }); S[c] = m; pend.filter(o => o.col === c).forEach(apply); }
  } catch (_) { ok = false; }
  busyR = false; dirty = true; draw(true);
  if (!ok) toast('Couldn’t refresh. Check your connection and try again.'); else if (!HOSTED) toast('Your log is up to date'); else if (!gid()) toast('Nothing to refresh yet. Set up Google Health first.');
}
function setPref(e) {
  const v = e.value, n = num(v), s = cfg(), put = o => { quiet = true; try { save('app', 'settings', o, 'merge'); } finally { quiet = false; } }, int = (lo, hi) => { const x = Math.max(lo, Math.min(hi, Math.round(n))); e.value = x; return x; };
  if (e.id === 'o-g' || e.id === 'o-k') { try { const k = e.id === 'o-g' ? 'intake-google' : 'intake-usda'; v.trim() ? localStorage.setItem(k, v.trim()) : localStorage.removeItem(k); } catch (_) { } if (e.id === 'o-g' && v.trim()) gisLoad().catch(() => {}); if (e.id === 'o-k' && v.trim()) e.value = ''; draw(true); return toast('Saved'); }
  if (e.id === 'o-u') put({ unit: v }); else if (e.id === 'o-x') put({ wx: +v });
  else if (!n) { draw(true); return toast('Enter a number above zero.'); }
  else if (e.id === 'o-wn') put({ ww: int(1, 7) }); else if (e.id === 'o-wm') put({ wm: int(1, 600) }); else if (e.id === 'o-w') put({ water: int(1, 400) }); else if (e.id === 'o-s') put({ steps: int(1, 100000) });
  else if (e.id === 'o-b') { if (n < 1000 || n > 6000) { draw(true); return toast('Daily burn should be between 1,000 and 6,000.'); } if (Math.round(D.burn) !== Math.round(n)) put({ burn: { seed: Math.round(n), date: today() } }); }
  else return; if (e.id === 'o-u') draw(true); toast('Saved');
}
document.addEventListener('change', e => { if (e.target.id === 'c-kind') { syncSess(); if (e.target.value === '+') { draw(true); open('ckind'); } else putSess({ cardio: { type: e.target.value } }); } else if (e.target.closest && e.target.closest('#sess')) syncSess(); });
addEventListener('pagehide', () => syncSess()); document.addEventListener('visibilitychange', () => { if (document.hidden) syncSess(); });
document.addEventListener('change', e => { if (view.contains(e.target) && route() === 'prefs' && e.target.id !== 'o-f') setPref(e.target); });
function wire() { const f = $('#o-f'); if (!f) return; f.onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j || !(j.intake || j.fillLine)) throw 0; if (sheet.open) close(); toast('Restoring your backup…'); lastRoute = ''; for (const c of COLS) for (const id in j[c] || {}) await save(c, id, j[c][id]); if (cfg() && mode === 'new') mode = 'on'; lastRoute = ''; draw(); toast('Backup restored'); } catch (_) { toast('That file isn’t an Intake backup.'); } }; }
async function give(filename, data) { try { await saver.save({ filename, data }); } catch (e) { toast('The file wasn’t saved.'); } }

/* ---------- Actions ---------- */
// Attach a scanned barcode to the food she picked
function learn(F) { const c = A.code || F.code; A.code = ''; if (!c) return; if (F.src === 'foods') { if (!S.foods[F.id].code) save('foods', F.id, { code: c }, 'merge'); } else if (F.src !== 'recipes') save('foods', uid(), { n: F.n, b: F.b || '', ...base(F), code: c, fav: false }); }
const ACT = {
  wrong: () => { const { f, scan } = cur.a; if (f.src === 'foods') save('foods', f.id, { code: '' }, 'merge'); Object.assign(A, { mode: 'Search', q: '', web: null, items: [], note: '', code: scan }); open('add'); },
  sgo: b => { syncSess(); st.sess = Math.max(0, Math.min(PN - 1, curSess().i + +b.dataset.n)); draw(true); }, sset: b => { syncSess(); st.sess = +b.dataset.i; draw(true); }, snow: () => { syncSess(); st.sess = null; draw(true); },
  swap: b => { syncSess(); open('swap', { k: +b.dataset.k }); }, maxes: () => { syncSess(); open('maxes'); }, rplus: () => { if (RT) { RT.end = Math.max(RT.end, Date.now()) + 15000; RT.rang = false; tickRest(); } }, rskip: () => stopRest(),
  scount: b => { syncSess(); const x = curSess(), k = +b.dataset.k, l = lift(x, k), n = Math.max(1, Math.min(10, l.sets + +b.dataset.n)), a = (l.L.sets || []).slice(0, n); putSess({ ex: { [k]: { count: n, sets: a } } }); },
  sdone: b => { syncSess(); const x = curSess(), k = +b.dataset.k, j = +b.dataset.j, l = lift(x, k), g = suggest(x, l), a = Array.from({ length: Math.max(j + 1, (l.L.sets || []).length) }, (_, i) => ({ ...((l.L.sets || [])[i] || {}) })), q = a[j]; q.d = !q.d; if (q.d) { const pv = j && a[j - 1] && a[j - 1].w; if (q.w == null || q.w === '') q.w = pv || (g ? g.w : 0); if (!q.r) q.r = l.hi; } putSess({ ex: { [k]: { n: l.n, sets: a } } }); if (q.d) rest(l.p.rest); else stopRest(); },
  sfin: () => { syncSess(); const x = curSess(), Q = slog(x.id); if (Q.done) { save('sessions', x.id, { done: false }, 'merge'); save('workouts', 'p-' + x.id, null, 'delete'); return draw(true); } if (!(Q.cardio && Q.cardio.min) && st.warn !== x.id) { st.warn = x.id; const e = $('#c-min'); if (e) e.focus(); return toast('Add your cardio minutes, or tap Finish again to skip cardio.'); }
    if (!(Q.cardio && Q.cardio.min) && !Q.lift && !Object.values(Q.ex || {}).some(l => (l.sets || []).some(z => z && z.d))) return toast('Check off a set or add minutes first.');
    st.warn = null; stopRest(); st.sess = x.i; save('sessions', x.id, { done: true, at: today(), t: Date.now() }, 'merge'); logSess(x.id); draw(true); scrollTo({ top: 0 }); toast(`${x.day.n} finished: ${S.workouts['p-' + x.id].min} minutes`); },
  sview: b => { st.sv = b.dataset.v; draw(); }, spage: b => { const k = st.sv === 'month' ? 'sm' : 'sw'; st[k] = Math.min(0, (st[k] || 0) + +b.dataset.n); draw(); }, spick: b => { st.sp = b.dataset.id; draw(); },
  staket: b => { const { d, id } = b.dataset; if (d <= today()) putDay(d, { s: { [id]: !took(d, id) } }); }, sday: b => { const d = b.dataset.d, id = st.sp && S.supps[st.sp] && !S.supps[st.sp].off ? st.sp : ''; if (id) putDay(d, { s: { [id]: !took(d, id) } }); else { st.sd = d; draw(); } },
  kstep: b => { const e = $('#m-k'); e.value = Math.max(E.FLOOR, Math.min(6000, Math.round(num(e.value)) + +b.dataset.n)); SH.mix.show(); },
  pause: () => open('pause'), ptime: () => pzTime(), pedit: () => open('pedit'), pdel: b => { putPause({ ...pzRead(), ph: pz.ph.filter((_, i) => i !== +b.dataset.n) }); open('pedit'); },
  wlist: () => { st.wl = true; draw(true); $('#wl').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, wnew: () => open('wform'), wopen: b => open('wform', { id: b.dataset.id }), wimp: () => open('wimp'), gsync: () => gsync(), wdel: () => { const id = cur.a.id, w = S.workouts[id]; close(); save('workouts', id, null, 'delete'); const ps = id.startsWith('p-') && id.slice(2); if (ps && S.sessions[ps]) save('sessions', ps, { done: false }, 'merge'); toast(`${w.n} deleted`, () => { save('workouts', id, w); if (ps) save('sessions', ps, { done: true }, 'merge'); }); },
  scan: () => { A.code = ''; open('scan'); }, web: () => web(A.q.trim()), rec: () => open('rec'), supp: b => open('supp', { id: b.dataset.id }), take: b => { const id = b.dataset.id; putDay(st.date, { s: { [id]: !((S.days[st.date] || {}).s || {})[id] } }); },
  delsupp: () => { const id = cur.a.id, f = S.supps[id]; close(); save('supps', id, { ...f, off: true }); toast(`${f.n} removed`, () => save('supps', id, f)); },
  close, back: () => open('add'), step: b => { st.date = E.add(st.date, +b.dataset.n); if (st.date > today()) st.date = today(); draw(); }, day: b => { st.date = b.dataset.d; draw(); }, flip: () => { st.left = !st.left; draw(); }, rng: b => { st.rng = +b.dataset.n; draw(); }, tab: b => { st.tab = b.dataset.t; draw(); },
  winset: () => open('win'), fscan: () => { Object.assign(A, { mode: 'Search', m: mealNow(), q: '', web: null, items: [], note: '', pick: false }); ACT.scan(); },
  add: b => { Object.assign(A, { mode: b.dataset.t || 'Search', m: b.dataset.m || mealNow(), q: '', web: null, items: [], note: '', pick: false, code: '' }); open('add'); const q = $('#q'); if (q && matchMedia('(pointer:fine)').matches) q.focus(); },
  amode: b => { if (ctl) ctl.abort(); Object.assign(A, { mode: b.dataset.t, items: [], note: '' }); open('add'); }, pick: b => { const f = L[+b.dataset.i]; open('food', { f, a: f.last && f.last.a, u: f.last && f.last.u }); },
  quickadd: b => { const f = L[+b.dataset.i], x = entry(f, f.last ? f.last.a : 1, f.last ? f.last.u : 'serving', A.m); if (A.pick) { R.items.push(x); A.pick = false; return open('recipe'); } if (A.code) learn(f); log([x], cur ? st.date : today(), cur ? A.m : mealNow()); },
  manage: b => { const f = L[+b.dataset.i]; if (f.src === 'recipes') { Object.assign(R, { id: f.id, n: f.n, serv: f.serv, items: [...f.items] }); open('recipe'); } else open('edit', { id: f.id, f }); },
  addfood: () => { const F = cur.a.f; learn(F); const x = entry(cur.a.f, num($('#f-a').value) || 1, $('#f-u').value, A.m); if (A.pick) { R.items.push(x); A.pick = false; return open('recipe'); } const m = $('#f-m').value; close(); log([x], st.date, m); },
  fav: () => { const f = cur.a.f, v = !f.fav; let id = f.src === 'foods' ? f.id : (Object.entries(S.foods).find(([, x]) => x.n === f.n && (x.b || '') === (f.b || '')) || [uid()])[0]; f.fav = v; f.src = 'foods'; f.id = id; const a = $('#f-a').value; save('foods', id, { n: f.n, b: f.b || '', ...base(f), code: f.code || '', fav: v }); open('food', { ...cur.a, a }); },
  entry: b => { const x = S.days[st.date].e[b.dataset.id]; open('food', { f: { n: x.n, b: x.b, ...x.o }, a: x.a, u: x.u, m: x.m, id: b.dataset.id, x }); },
  saveentry: () => { const { id, f, x } = cur.a, n = entry(f, num($('#f-a').value) || 1, $('#f-u').value, $('#f-m').value); close(); putDay(st.date, { e: { [id]: { ...n, t: x.t } } }); },
  delentry: () => { const { id, x } = cur.a, d = st.date; close(); putDay(d, { e: { [id]: null } }); toast(`${x.n} removed`, () => putDay(d, { e: { [id]: x } })); },
  repeat: b => { const m = b.dataset.m; log(Object.values(S.days[E.add(st.date, -1)].e).filter(x => x && x.m === m && !x.x).map((x, i) => ({ ...x, t: Date.now() + i })), st.date, m); },
  full: b => putDay(st.date, { full: b.dataset.v === '1' }), w8: () => putDay(st.date, { water: ((S.days[st.date] || {}).water || 0) + 8 }), wadd: b => { putDay(st.date, { water: Math.max(0, ((S.days[st.date] || {}).water || 0) + +b.dataset.n) }); open('water'); }, wset: () => { const v = $('#wt').value; if (v !== '') putDay(st.date, { water: num(v) }); close(); },
  water: () => open('water'), steps: () => open('steps'), weigh: b => open('weigh', { f: b.dataset.f }), bf: async b => { const d = b.dataset.d; await bfLoad(); open('bf', { d }); }, bfset: async () => { await bfLoad(); open('bfset'); }, bfclear: async () => { try { await bfStore('readwrite', s => s.clear()); await bfLoad(); close(); draw(true); toast('Pictures removed from this phone'); } catch (_) { toast('Those pictures couldn’t be removed. Try again.'); } }, weighday: b => open('weigh', { d: b.dataset.d }), weighins: () => open('weighins'), goal: () => open('goal'), mix: () => open('mix'), checkin: () => open('checkin'), settings: () => { location.hash = 'prefs'; }, refresh: () => refresh(),
  delw: b => { const d = b.dataset.d, w = S.weights[d]; save('weights', d, null, 'delete'); open('weighins'); toast('Weigh-in deleted', () => { save('weights', d, w); if (cur && cur.name === 'weighins') open('weighins'); }); },
  lookup: () => ask('lookup', A.q.trim().slice(0, 120)), estimate: () => A.text.trim() ? ask('describe', A.text.trim()) : $('#desc').focus(), stop: () => ctl && ctl.abort(), again: () => { A.items = []; A.note = ''; body(); },
  less: b => { const x = A.items[+b.dataset.i]; x.a = Math.max(.25, x.a - .25); body(); }, more: b => { A.items[+b.dataset.i].a += .25; body(); }, drop: b => { A.items.splice(+b.dataset.i, 1); body(); },
  addall: () => { const l = A.items.map(x => entry(x, x.a, 'serving', A.m)); if (A.keep) A.items.forEach(x => save('foods', uid(), { n: x.n, b: x.b, ...base(x), fav: false })); A.items = []; A.text = ''; A.note = ''; close(); log(l, st.date, A.m); },
  quick: () => { const p = num($('#k-p').value), f = num($('#k-f').value), c = num($('#k-c').value), k = num($('#k-k').value) || 4 * p + 9 * f + 4 * c; if (!k) return toast('Enter calories or at least one macro.'); const x = entry({ n: $('#k-n').value.trim() || 'Quick add', s: '1 serving', k, p, f, c }, 1, 'serving', A.m); close(); log([x], st.date, A.m); },
  newfood: b => open('edit', { f: { n: b.dataset.n || '', code: A.code || '' }, log: !!cur }), delfood: () => { const { id } = cur.a, f = S.foods[id]; close(); save('foods', id, null, 'delete'); toast(`${f.n} deleted`, () => save('foods', id, f)); },
  newrecipe: () => { Object.assign(R, { id: null, n: '', serv: 4, items: [] }); open('recipe'); }, ring: () => { Object.assign(A, { mode: 'Search', q: '', web: null, pick: true, items: [], note: '' }); open('add'); }, rdrop: b => { R.items.splice(+b.dataset.i, 1); open('recipe'); },
  saverecipe: () => { if (!R.n.trim() || !R.items.length) return toast(R.n.trim() ? 'Add at least one ingredient.' : 'Give the recipe a name.'); const old = S.recipes[R.id] || {}; save('recipes', R.id || uid(), { n: R.n.trim(), serv: Math.max(1, num(R.serv)), items: R.items, ...rsum(), fav: !!old.fav }); close(); toast('Recipe saved'); }, delrecipe: () => { const id = R.id, f = S.recipes[id]; close(); save('recipes', id, null, 'delete'); toast(`${f.n} deleted`, () => save('recipes', id, f)); },
  hd: b => { const on = b.getAttribute('aria-pressed') === 'true'; if (!on && mread().high.length >= 5) return toast('Five higher days is the most.'); b.setAttribute('aria-pressed', !on); SH.mix.show(); },
  ckeep: () => { const s = cfg(); save('app', 'settings', { next: E.nextOn(s.wd, today()) }, 'merge'); close(); toast('Targets kept as they are'); }, cuse: () => { const s = cfg(), k = E.targetKcal(D.burn, D.lb, s.goal).k; save('app', 'settings', { plan: { ...E.split(k, D.lb, s.style), since: today() }, next: E.nextOn(s.wd, today()) }, 'merge'); close(); toast(`New target: ${n0(k)} kcal a day`); },
  csv: () => { const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, o = ['date,meal,food,brand,amount,kcal,protein_g,fat_g,carbs_g,fiber_g']; Object.keys(S.days).sort().forEach(d => Object.values(S.days[d].e || {}).forEach(x => x && o.push([d, x.m, x.n, x.b, amt(x), x.k, x.p, x.f, x.c, x.fi].map(q).join(',')))); give('intake-food-log.csv', o.join('\n')); },
  backup: () => give(`intake-backup-${today()}.json`, JSON.stringify({ intake: 1, ...S }))
};
document.addEventListener('toggle', e => { const i = { 'plan-d': 'plan', wl: 'wl', 'wt-d': 'wo' }[e.target.id]; if (i && e.target.isConnected) st[i] = e.target.open; }, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('div[role=button][data-act]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
$('#fab').onclick = () => ACT.add({ dataset: {} });
document.addEventListener('input', e => { if (e.target.id === 'pq') { st.q = e.target.value; V.pantry(); $('#plist').innerHTML = plist(); } });
document.addEventListener('submit', e => {
  e.preventDefault(); const id = e.target.id, s = cfg();
  if (id === 'swf') { const k = cur.a.k, x = curSess(), own = $('#sw-c').value.trim(), r = sheet.querySelector('input[name=sw]:checked'), n = own || (r && r.value) || x.day.ex[k].n, l = lift(x, k), done = (l.L.sets || []).some(z => z && z.d); if ($('#sw-a').checked) { quiet = true; save('app', 'settings', { prog: { ...prog(), swap: { ...prog().swap, [`${x.d}-${k}`]: n } } }, 'merge'); quiet = false; } close(); putSess({ ex: { [k]: n === l.n || done ? { n } : { n, sets: [] } } }); toast(`Changed to ${n}`); }
  if (id === 'ckf') { const n = $('#ck-n').value.trim(); if (!n) return; close(); putSess({ cardio: { type: n } }); }
  if (id === 'mxf') { const m = {}; ['squat', 'bench', 'dead'].forEach(k => { m[k] = num($('#mx-' + k).value) || ''; }); save('app', 'settings', { prog: { ...prog(), start: $('#mx-s').value || prog().start, max: m } }, 'merge'); close(); st.sess = null; draw(true); toast('Program saved'); }
  if (id === 'wkf') { const o = S.workouts[cur.a.id] || {}, w = { ...o, d: $('#k-d').value || today(), n: $('#k-w').value.trim(), min: Math.round(num($('#k-m').value)), kcal: Math.round(num($('#k-kc').value)), mi: +num($('#k-mi').value).toFixed(2), ...(o.src === 'Google Health' ? { ed: true } : {}), note: $('#k-nt').value.trim(), t: o.t || Date.now() }; if (!w.n) return; save('workouts', cur.a.id || uid(), w); close(); toast('Workout saved'); }
  if (id === 'wif') { let L = null; try { L = block1(JSON.parse($('#wi-t').value)); } catch (_) { } if (!L) return toast('That isn’t Block 1 data. Use Copy my data in the tracker.'); if (!L.length) return toast('No finished workouts in that data yet.'); L.forEach(([k, w]) => save('workouts', k, w)); close(); toast(`${L.length} workout${L.length === 1 ? '' : 's'} imported`); }
  if (id === 'scf') return code($('#sc-n').value);
  if (id === 'pzf') { if (putPause(pzRead())) open('pause'); }
  if (id === 'supf') { const n = $('#u-n').value.trim(), k = cur.a.id || uid(); if (!n) return; save('supps', k, { ...(S.supps[k] || { from: today() }), n, dose: $('#u-d').value.trim() }); close(); }
  if (id === 'recf' && REC) { const r = REC, x = r.x, o = { goal: x.goal, body: { sex: x.sex, age: x.age, ft: x.ft, act: x.act }, style: { protein: r.p / D.lb, fat: 9 * r.f / Math.max(1, r.k - 4 * r.p) }, plan: { k: r.k, p: r.p, f: r.f, c: r.c, fi: r.fi, since: today() } }; if (!x.tracked) o.burn = { seed: r.formula, date: today() }; save('app', 'settings', o, 'merge'); close(); toast(`Targets set: ${n0(r.k)} kcal a day`); }
  if (id === 'setup') { const lb = num($('#s-w').value), t = num($('#s-t').value); if (lb < 60 || t < 60) return toast('Check those weights.'); const b = Math.round(num($('#s-b').value) || lb * +$('#s-a').value), goal = { mode: t < lb - 1 ? 'lose' : t > lb + 1 ? 'gain' : 'keep', target: t, rate: t > lb ? .3 : .7 }, style = { protein: .75, fat: .45 }, now = today(); save('weights', now, { d: now, lb }); save('app', 'settings', { unit: 'lb', startLb: lb, goal, style, high: [], water: 80, steps: 8000, wd: E.dow(now), next: E.add(now, 7), burn: { seed: b, date: now }, plan: { ...E.split(E.targetKcal(b, lb, goal).k, lb, style), since: now } }); if (db) mode = 'on'; draw(); }
  if (id === 'ff') { const f = { n: $('#e-n').value.trim(), b: $('#e-b').value.trim(), s: $('#e-s').value.trim() || '1 serving', g: num($('#e-g').value), k: num($('#e-k').value), p: num($('#e-p').value), f: num($('#e-f').value), c: num($('#e-c').value), fi: num($('#e-fi').value) }, a = cur.a, k = a.id || uid(); f.fav = !!(S.foods[k] || {}).fav; f.code = (a.f || {}).code || ''; save('foods', k, f); if (a.log) open('food', { f: { ...f, id: k, src: 'foods' } }); else { close(); toast(`${f.n} saved`); } }
  if (id === 'wf') { const d = $('#w-d').value || today(), old = S.weights[d] || {}, wv = $('#w-v').value.trim(), bv = $('#w-b').value.trim(), same = d === (cur.a.d || st.date), lb = wv ? r1(toLb(wv) * 10) / 10 : same ? 0 : old.lb || 0, bf = bv ? bfOk(bv) : same ? 0 : old.bf || 0; if (!wv && !bv) return toast('Enter your weight, body fat, or both.'); if (wv && (lb < 60 || lb > 900)) return toast('Check that weight.'); if (bv && !bf) return toast('Body fat should be between 3 and 75%.'); const o = { d }; if (lb) o.lb = lb; if (bf) o.bf = bf; if (lb && old.src && old.lb === lb) o.src = old.src; save('weights', d, o); close(); recent(); toast(lb ? `Weigh-in saved. Trend: ${W(D.lb)} ${wu()}` : `Body fat saved. Trend: ${n1(D.F[today()])}%`); }
  if (id === 'sf') { putDay(st.date, { steps: Math.round(num($('#stp').value)) }); close(); }
  if (id === 'winf') { const v = [0, 1, 2].flatMap(i => ['a', 'z'].map(k => { const [h, m] = $(`#ew-${k}${i}`).value.split(':').map(Number); return h * 60 + m; })); if (v.some(x => !(x >= 0))) return toast('Fill in every time.'); if (v.some((x, i) => i && (i % 2 ? x <= v[i - 1] : x < v[i - 1]))) return toast('Each window needs to close after it opens, and start after the one before it.'); save('app', 'settings', { win: v }, 'merge'); close(); toast('Eating windows saved'); }
  if (id === 'gf') { const g = gread(), k = E.targetKcal(D.burn, D.lb, g).k; save('app', 'settings', { goal: g, startLb: r1(toLb($('#g-s').value)) || s.startLb, plan: { ...E.split(k, D.lb, s.style), since: today() } }, 'merge'); close(); toast(`Goal saved. Target: ${n0(k)} kcal a day`); }
  if (id === 'mf') { const { k, ...x } = mread(); if (k < E.FLOOR || k > 6000) return toast(`Enter a goal from ${n0(E.FLOOR)} to 6,000 calories.`); save('app', 'settings', { ...x, plan: { ...E.split(k, D.lb, x.style), since: today() } }, 'merge'); close(); toast(`Calorie goal: ${n0(k)} a day`); }
});
addEventListener('hashchange', () => HOSTED && /^#w=/.test(location.hash) ? health() : draw(true));
let wid = 0; const ro = new ResizeObserver(() => { if (view.clientWidth !== wid) { wid = view.clientWidth; charts(); } }); ro.observe(view);
let was = today(); const roll = () => { if (today() !== was) { if (st.date === was) st.date = today(); was = today(); dirty = true; draw(); } }; document.addEventListener('visibilitychange', () => { roll(); winTick(); }); setInterval(roll, 60000); setInterval(winTick, 10000);
const hot = window.claude && window.claude.hot, start = k => {
  if (k && k.st) Object.assign(st, k.st, { date: k.st.date || today() }); if (k && k.A) Object.assign(A, k.A, { busy: false }); if (k && k.R) Object.assign(R, k.R); boot();
  if (k && k.sheet && SH[k.sheet.name]) { const t = setInterval(() => { if (!cfg()) return; clearInterval(t); calc(); open(k.sheet.name, k.sheet.a); for (const id in k.vals) { const e = document.getElementById(id); if (e && e.type !== 'file') e.value = k.vals[id]; } }, 150); setTimeout(() => clearInterval(t), 15000); }
};
if (hot && hot.snapshot) hot.snapshot(() => ({ st, A: { ...A, busy: false }, R, sheet: cur && { name: cur.name, a: cur.a }, vals: Object.fromEntries([...sheet.querySelectorAll('input[id],select[id],textarea[id]')].filter(e => e.type !== 'file' && e.type !== 'checkbox').map(e => [e.id, e.value])) }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
