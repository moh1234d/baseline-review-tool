/* ===== ENGINE PART 21 (v9.80): resources by year and plot / building; manpower histogram for one resource and one plot.
   Plot / building source (S.cfg.qkPlotSrc): 'auto' | 'wbs:<level>' | 'code:<activity code type>' | 'id:<segments>' | 'none'. ===== */
E.PLOT_RX = /\b(plot|building|bldg|block|tower|villa|parcel)s?\b|\bpl\s*\d|\bblg\b/i; E.PLOT_RX2 = /\b(zone|area|sector|cluster|wing)s?\b/i;
E.plotSources = function (M) {
  const tasks = M.tasks.filter(t => !t.isMile && t.type !== 'TT_WBS'), out = [];
  const t1 = vals => [...vals].filter(x => E.PLOT_RX.test(x)).length, t2 = vals => [...vals].filter(x => !E.PLOT_RX.test(x) && E.PLOT_RX2.test(x)).length;
  const score = vals => { const v = [...vals]; return v.length ? v.filter(x => E.PLOT_RX.test(x)).length / v.length + 0.5 * v.filter(x => !E.PLOT_RX.test(x) && E.PLOT_RX2.test(x)).length / v.length : 0; };
  for (let l = 1; l <= 5; l++) { const vals = new Set(tasks.map(t => String(t.wbsPath || '').split(' / ')[l - 1]).filter(Boolean)); if (vals.size > 1) out.push({ key: 'wbs:' + l, label: 'WBS level ' + l, n: vals.size, t1n: t1(vals), t1share: t1(vals) / vals.size, t2share: t2(vals) / vals.size, score: score(vals), ex: [...vals].slice(0, 4) }); }
  const codes = new Map(); for (const t of tasks) for (const k in t.codes) { let s = codes.get(k); if (!s) codes.set(k, s = new Set()); s.add(t.codes[k].name || t.codes[k].short); }
  for (const [k, vals] of codes) if (vals.size > 1) out.push({ key: 'code:' + k, label: 'Activity code: ' + k, n: vals.size, t1n: t1(vals), t1share: t1(vals) / vals.size, t2share: t2(vals) / vals.size, score: score(vals) + (E.PLOT_RX.test(k) ? 2 : E.PLOT_RX2.test(k) ? 1 : 0), ex: [...vals].slice(0, 4), cover: tasks.filter(t => t.codes[k]).length / Math.max(1, tasks.length) });
  for (let s = 1; s <= 3; s++) { const vals = new Set(tasks.map(t => String(t.code || '').split(/[-_.\s]/).slice(0, s).join('-')).filter(Boolean)); if (vals.size > 1 && vals.size <= 60) out.push({ key: 'id:' + s, label: 'Activity ID: first ' + s + ' part' + (s > 1 ? 's' : ''), n: vals.size, t1n: 0, t1share: 0, t2share: 0, score: 0, ex: [...vals].slice(0, 4) }); }
  return out;
};
// the plot / building of each activity; auto = a plot-like activity code covering most activities, else the most plot-like WBS level
E.plotKeyer = function (M, src) {
  src = src || 'auto'; let pick = src;
  if (src === 'auto') {
    // several values that name plots / buildings / towers win; then the share of such values; activity codes before WBS on a tie; zones only as a fallback
    const S = E.plotSources(M).filter(x => x.n >= 2 && x.n <= 60 && (x.cover == null || x.cover >= 0.3));
    // weigh each candidate by the labour hours whose value names a plot / building
    const lab = M.asg.filter(a => (M.rsrc[a.rsrc] || {}).type === 'RT_Labor' && a.qty > 0), tot = lab.reduce((s, a) => s + a.qty, 0) || 1;
    S.forEach(x => { if (x.t1n < 2) return; const f = E.plotKeyer(M, x.key).of, seen = new Set(); let h = 0;
      lab.forEach(a => { const v = f(a.task); if (v && E.PLOT_RX.test(v)) { h += a.qty; seen.add(v.replace(/[-\s].*$/, '').toLowerCase() + (v.match(/\d+/) || [''])[0]); } });
      x.labShare = h / tot; x.distinct = seen.size; });
    const best = S.filter(x => x.t1n >= 2 && x.labShare > 0.3).sort((a, b) => (b.distinct >= 2) - (a.distinct >= 2) || b.labShare - a.labShare || (a.key.startsWith('code:') ? -1 : 1))[0]
      || S.filter(x => x.key.startsWith('code:') && E.PLOT_RX2.test(x.key.slice(5)) && x.t2share >= 0.5).sort((a, b) => b.t2share - a.t2share)[0];
    pick = best ? best.key : 'none';
  }
  const [kind, arg] = [pick.split(':')[0], pick.slice(pick.indexOf(':') + 1)];
  const of = kind === 'wbs' ? t => String(t.wbsPath || '').split(' / ')[+arg - 1] || ''
    : kind === 'code' ? t => (t.codes[arg] ? (t.codes[arg].name || t.codes[arg].short) : '')
    : kind === 'id' ? t => String(t.code || '').split(/[-_.\s]/).slice(0, +arg).join('-')
    : () => '';
  return { src, used: pick, label: kind === 'wbs' ? 'WBS level ' + arg : kind === 'code' ? 'Activity code: ' + arg : kind === 'id' ? 'Activity ID: first ' + arg + ' part' + (+arg > 1 ? 's' : '') : 'Not split', of };
};
// working days of each labour / equipment assignment, cached on the model
E.manSpans = function (M, progId) {
  if (M._manSp && M._manSpP === progId) return M._manSp;
  const out = [];
  for (const a of M.asg) { const t = a.task, r = M.rsrc[a.rsrc] || {}; if (!(r.type === 'RT_Labor' || r.type === 'RT_Equip') || !(a.qty > 0) || a.rsrc === progId) continue;
    const s0 = a.start != null ? a.start : (t.ts != null ? t.ts : t.es), e0 = a.end != null ? a.end : (t.te != null ? t.te : t.ef); if (s0 == null || e0 == null) continue;
    const s = Math.min(s0, e0), e = Math.max(s0, e0), cal = M.cal[t.clndr], days = [];
    if (cal) for (let d = s; d <= e; d++) if (E.isWorking(cal, d)) days.push(d);
    if (!days.length) for (let d = s; d <= e; d++) days.push(d);
    out.push({ a, t, rid: a.rsrc, type: r.type, days, hr: (cal && cal.dayHr) || 8 }); }
  M._manSp = out; M._manSpP = progId; return out;
};
/* opt: { plot: '' (all) | value, res: '' (all labour) | resource id, year: 'all' | 'YYYY', keyer, progId, res list (q.res) }
   returns months [{ym, sel, all}] (average people per working day), the type shown, the plot list and table rows for the year */
E.manView = function (M, q, opt) {
  opt = opt || {}; const K = opt.keyer || E.plotKeyer(M, 'none'), sp = E.manSpans(M, opt.progId), plotOf = new Map();
  const pOf = t => { let v = plotOf.get(t); if (v == null) plotOf.set(t, v = K.of(t) || '(not set)'); return v; };
  const R0 = M.rsrc[opt.res] || null, ty0 = R0 ? R0.type : (opt.type || 'RT_Labor'), plots = new Map(); sp.forEach(x => { const p = pOf(x.t); if (!plots.has(p)) plots.set(p, 0); if (x.type === ty0) plots.set(p, plots.get(p) + x.a.qty); }); // plots with any labour or equipment
  const R = M.rsrc[opt.res] || null, type = R ? R.type : (opt.type || 'RT_Labor');
  const inP = x => (!opt.plot || pOf(x.t) === opt.plot) && (!opt.keep || opt.keep(x.t)), inY = d => opt.year === 'all' || !opt.year || E.ym(d).slice(0, 4) === String(opt.year);
  // daily totals for the chosen plot and type (the denominator and the dashed line) and for the chosen resource
  let d0 = Infinity, d1 = -Infinity; sp.forEach(x => { if (x.days.length) { if (x.days[0] < d0) d0 = x.days[0]; if (x.days[x.days.length - 1] > d1) d1 = x.days[x.days.length - 1]; } });
  if (!isFinite(d0)) return { months: [], rows: [], plots: [], years: [], type, keyer: K };
  const N = d1 - d0 + 1, all = new Float64Array(N), sel = new Float64Array(N), lab = new Float64Array(N), eqd = new Float64Array(N), rows = new Map(), years = new Set();
  for (const x of sp) { const n = x.days.length, per = x.a.qty / n, pp = inP(x);
    for (const d of x.days) { years.add(E.ym(d).slice(0, 4)); if (!pp) continue; const i = d - d0;
      if (x.type === 'RT_Labor') lab[i] += per / x.hr; else eqd[i] += per / x.hr;
      if (x.type === type) { all[i] += per / x.hr; if (R && x.rid === opt.res) sel[i] += per / x.hr; }
      if (inY(d)) { let o = rows.get(x.rid); if (!o) rows.set(x.rid, o = { id: x.rid, hours: 0, tasks: new Set(), cost: 0, mon: new Map() }); o.hours += per; o.tasks.add(x.t); o.cost += (x.a.cost || 0) / n;
        const k = E.ym(d); o.mon.set(k, (o.mon.get(k) || 0) + per / x.hr); } } }
  const months = [], mk = new Map();
  for (let i = 0; i < N; i++) { const d = d0 + i; if (!inY(d)) continue; const k = E.ym(d); let m = mk.get(k); if (!m) { mk.set(k, m = { ym: k, s: 0, a: 0, n: 0, l: 0, ln: 0, e: 0, en: 0 }); months.push(m); }
    if (all[i] > 0) { m.a += all[i]; m.s += sel[i]; m.n++; } if (lab[i] > 0) { m.l += lab[i]; m.ln++; } if (eqd[i] > 0) { m.e += eqd[i]; m.en++; } }
  months.forEach(m => { m.all = m.n ? m.a / m.n : 0; m.sel = R ? (m.n ? m.s / m.n : 0) : m.all; m.lab = m.ln ? m.l / m.ln : 0; m.eq = m.en ? m.e / m.en : 0; });
  const dn = new Map(months.map(m => [m.ym, m.n])), meta = new Map((q.res || []).map(r => [r.id, r]));
  const typeTot = {}; rows.forEach(o => { const t = (M.rsrc[o.id] || {}).type; typeTot[t] = (typeTot[t] || 0) + o.hours; });
  const out = [...rows.values()].map(o => { const r = M.rsrc[o.id] || {}, m = meta.get(o.id) || {}; let pk = null;
    o.mon.forEach((v, k) => { const a = v / Math.max(1, dn.get(k) || 1); if (!pk || a > pk.v) pk = { ym: k, v: a }; });
    return { id: o.id, name: r.name || String(o.id), type: r.type, typeName: E.RT[r.type] || r.type || '', tasks: o.tasks.size, hours: o.hours, cost: o.cost, share: typeTot[r.type] ? o.hours / typeTot[r.type] : 0, peak: pk, isProgress: m.isProgress }; })
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'RT_Labor' ? -1 : 1) || b.hours - a.hours);
  const allHours = [...plots.values()].reduce((s, v) => s + v, 0);
  return { months, rows: out, type, keyer: K, years: [...years].sort(), res: R ? { id: opt.res, name: R.name } : null,
    plots: [...plots.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([p, h]) => ({ p, h, share: allHours ? h / allHours : 0 })) };
};
