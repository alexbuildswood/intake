// The maths: dates, weight trend, burn estimate and targets. No page code here, so it can be tested alone.
(function (root) {
  const LB_KCAL = 3500;      // energy in one pound of body weight, the usual rule of thumb
  const FLOOR = 1200;        // targets never go below this many kcal
  const MAX_LOSS = 1, MAX_GAIN = 0.5; // % of body weight per week

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const add = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((at(b) - at(a)) / 864e5);
  const dow = s => at(s).getDay();

  function totals(day) {
    const t = { k: 0, p: 0, f: 0, c: 0, fi: 0, n: 0 };
    if (day && day.e) for (const id in day.e) {
      const x = day.e[id]; if (!x) continue;
      t.n++; for (const m of ['k', 'p', 'f', 'c', 'fi']) t[m] += +x[m] || 0;
    }
    return t;
  }

  // Smoothed weight: fill gaps between weigh-ins in a straight line, then move 12% of the way to it each day.
  function trend(weights, hist, today) {
    const T = {}, h = Object.keys(hist || {}).sort();
    let day, cur, scale;
    for (const d of h) {
      if (day) { const g = diff(day, d), a = cur; for (let i = 1; i < g; i++) T[add(day, i)] = a + (hist[d] - a) * i / g; }
      T[d] = cur = hist[d]; day = d;
    }
    const w = Object.keys(weights || {}).filter(d => weights[d] && weights[d].lb > 0 && d <= today).sort();
    if (!day) { if (!w.length) return T; day = w[0]; cur = weights[day].lb; T[day] = cur; }
    scale = weights[day] && weights[day].lb || cur;
    for (const d of w) {
      if (d <= day) continue;
      const g = diff(day, d), from = scale, to = weights[d].lb, base = day;
      for (let i = 1; i <= g; i++) { cur += 0.12 * (from + (to - from) * i / g - cur); T[add(base, i)] = cur; }
      day = d; scale = to;
    }
    while (day < today) { day = add(day, 1); T[day] = cur; }
    return T;
  }

  // A day counts if it was marked complete, or if at least half the target was logged.
  function counts(day, target) {
    if (!day || day.full === false) return false;
    if (day.full === true) return true;
    return totals(day).k >= 0.5 * (day.tg && day.tg.k || target);
  }

  // Daily burn: food eaten minus the energy that went on or off the trend weight, over a rolling 14 days.
  function burn(o) {
    const B = {}; let b = o.seed, need = { days: 0, weighs: 0, on: false };
    if (!b) return { B, need };
    for (let d = o.seedDate; d <= o.today; d = add(d, 1)) {
      let n = 0, sum = 0, wn = 0;
      for (let i = 14; i >= 1; i--) {
        const x = add(d, -i);
        if (counts(o.days[x], o.target)) { n++; sum += totals(o.days[x]).k; }
        if (o.weights[x] && o.weights[x].lb) wn++;
      }
      const a = o.trend[add(d, -14)], z = o.trend[add(d, -1)], on = n >= 9 && wn >= 4 && a != null && z != null;
      if (on) {
        const raw = Math.min(4500, Math.max(1200, sum / n - (z - a) / 13 * LB_KCAL));
        b += Math.max(-30, Math.min(30, (raw - b) * 0.12));
      }
      B[d] = b; need = { days: n, weighs: wn, on };
    }
    return { B, need };
  }

  function split(k, lb, style) {
    const p = Math.round(Math.min(style.protein * lb, k * 0.55 / 4));
    const rest = Math.max(0, k - 4 * p), f = Math.max(30, Math.round(rest * style.fat / 9));
    return { k: Math.round(k), p, f, c: Math.max(0, Math.round((k - 4 * p - 9 * f) / 4)) };
  }

  function targetKcal(b, lb, goal) {
    const r = goal.mode === 'keep' ? 0 : goal.mode === 'gain' ? Math.min(goal.rate, MAX_GAIN) : -Math.min(goal.rate, MAX_LOSS);
    const want = b + r / 100 * lb * LB_KCAL / 7, k = Math.max(FLOOR, want);
    return { k: Math.round(k), floored: want < FLOOR, perWeek: (k - b) * 7 / LB_KCAL };
  }

  // Higher days get 15% more; the other days give it back so the week adds up the same.
  function dayPlan(base, high, lb, style, wd) {
    const h = high || []; if (!h.length || h.length > 5) return base;
    let up = base.k * 1.15, lo = (7 * base.k - h.length * up) / (7 - h.length);
    if (lo < FLOOR) { lo = Math.min(base.k, FLOOR); up = (7 * base.k - (7 - h.length) * lo) / h.length; }
    const k = Math.round(h.includes(wd) ? up : lo), rest = Math.max(0, k - 4 * base.p);
    const f = Math.max(Math.min(30, base.f), Math.round(rest * style.fat / 9));
    return { k, p: base.p, f, c: Math.max(0, Math.round((k - 4 * base.p - 9 * f) / 4)) };
  }

  // Week-by-week walk to the goal; burn shrinks or grows with body weight.
  function eta(b, lb, goal, today) {
    if (goal.mode === 'keep' || !goal.target) return null;
    const lose = goal.mode === 'lose'; let w = lb, i = 0;
    if (lose ? w <= goal.target : w >= goal.target) return { done: true };
    for (; i < 520; i++) {
      const step = targetKcal(b * w / lb, w, goal).perWeek;
      if (lose ? step > -0.05 : step < 0.05) return null;
      w += step; if (lose ? w <= goal.target : w >= goal.target) break;
    }
    return i >= 520 ? null : { weeks: i + 1, date: add(today, (i + 1) * 7) };
  }

  function nextOn(wd, after) { let d = add(after, 1); while (dow(d) !== wd) d = add(d, 1); return d; }

  // Recommendation. Formula sources are listed on the sheet that shows it.
  function recommend(o) {
    const kg = o.lb / 2.20462, m2 = (o.cm / 100) ** 2, bmi = kg / m2;
    const rmr = 10 * kg + 6.25 * o.cm - 5 * o.age + (o.sex === 'm' ? 5 : -161);
    const formula = rmr * o.act, b = o.tracked || formula, min = o.sex === 'm' ? 1500 : FLOOR;
    const t = targetKcal(b, o.lb, o.goal), k = Math.round(Math.max(t.k, min) / 5) * 5;
    const ref = bmi > 30 ? 25 * m2 + 0.25 * (kg - 25 * m2) : kg, per = o.goal.mode === 'lose' ? 2 : 1.6;
    const p = Math.round(Math.min(per * ref, k * 0.4 / 4)), f = Math.round(k * 0.3 / 9), c = Math.max(0, Math.round((k - 4 * p - 9 * f) / 4));
    return { k, p, f, c, fi: Math.round(k * 0.014), rmr: Math.round(rmr), formula: Math.round(formula), burn: Math.round(b), per, ref, adj: bmi > 30, perWeek: (k - b) * 7 / LB_KCAL, min, atMin: t.k <= min };
  }

  root.E = { recommend, FLOOR, MAX_LOSS, MAX_GAIN, iso, at, add, diff, dow, totals, trend, counts, burn, split, targetKcal, dayPlan, eta, nextOn };
})(typeof window === 'undefined' ? globalThis : window);
