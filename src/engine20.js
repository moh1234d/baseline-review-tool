/* ===== ENGINE PART 20 (v9.76): hidden-change valuation – changes in a newer update that pull the finish earlier "on paper".
   Each kind of change (durations cut, links deleted, lags shortened, constraints, calendars) is undone in a copy of the newer update,
   the copy is recalculated, and the days the chosen finish moves back are the days that kind of change recovered on paper.
   The kinds overlap (they can recover the same days), so all of them are also undone together. ===== */
E.HC_CATS = [['logic', 'Links deleted'], ['dur', 'Durations cut'], ['lag', 'Lags shortened'], ['cstr', 'Constraints changed'], ['cal', 'Calendars changed']];
E.hcClone = function (M) {
  const map = new Map(), tasks = M.tasks.map(t => { const c = Object.assign({}, t, { pre: [], succ: [] }); map.set(t.id, c); return c; });
  for (const t of M.tasks) for (const l of t.pre) { const f = map.get(l.from.id), s = map.get(t.id); if (!f || !s) continue; const c = Object.assign({}, l, { from: f, to: s }); s.pre.push(c); f.succ.push(c); }
  const byCode = {}; tasks.forEach(t => { byCode[t.code] = t; }); return Object.assign({}, M, { tasks, byCode });
};
// the list of changes between the earlier update A and the newer update B; each one can be undone on its own
E.hcChanges = function (A, B, opt) {
  opt = opt || {}; const live = t => t && t.type !== 'TT_LOE' && t.type !== 'TT_WBS', NS = 'TK_NotStart', AC = 'TK_Active', CP = 'TK_Complete';
  const a = {}; A.tasks.forEach(t => { a[t.code] = t; }); const out = [], wk = opt.workDays || 6, tol = opt.tol == null ? 1 : opt.tol;
  for (const t of B.tasks) { const p = a[t.code]; if (!p || !live(t) || t.status === CP) continue;
    if (t.status === NS && p.status === NS && p.durWd != null && t.durWd != null && t.durWd < p.durWd - 0.5)
      out.push({ cat: 'dur', code: t.code, name: t.name, tf: t.tfWd, what: 'Original duration cut', before: p.durWd, after: t.durWd, txt: Math.round(p.durWd) + ' → ' + Math.round(t.durWd) + ' d', mag: p.durWd - t.durWd, rem: p.durWd });
    else if (t.status === AC && p.status !== CP && t.remWd != null) { const pr = p.status === NS ? p.durWd : p.remWd; if (pr != null && A.dataDate != null && B.dataDate != null) {
      const from = Math.max(A.dataDate, t.as != null ? t.as : A.dataDate), el = Math.max(0, (B.dataDate - from) * wk / 7), exp = Math.max(0, pr - el);
      if (t.remWd < exp - tol) out.push({ cat: 'dur', code: t.code, name: t.name, tf: t.tfWd, what: 'Remaining duration cut', before: exp, after: t.remWd, txt: Math.round(pr) + ' d left before; ' + Math.round(exp) + ' d expected after ' + Math.round(el) + ' d of work; ' + Math.round(t.remWd) + ' d reported', mag: exp - t.remWd, rem: exp }); } }
    if ((p.cstrType || '') !== (t.cstrType || '') || (p.cstrDate || 0) !== (t.cstrDate || 0))
      out.push({ cat: 'cstr', code: t.code, name: t.name, tf: t.tfWd, what: p.cstrType ? (t.cstrType ? 'Constraint changed' : 'Constraint removed') : 'Constraint added', txt: (E.cstrName ? E.cstrName(p.cstrType) : p.cstrType || 'none') + ' → ' + (E.cstrName ? E.cstrName(t.cstrType) : t.cstrType || 'none'), mag: 1, p });
    if (p.clndr !== t.clndr && B.cal && B.cal[p.clndr]) out.push({ cat: 'cal', code: t.code, name: t.name, tf: t.tfWd, what: 'Calendar changed', txt: ((A.cal[p.clndr] || {}).name || p.clndr) + ' → ' + ((B.cal[t.clndr] || {}).name || t.clndr), mag: 1, clndr: p.clndr });
  }
  const key = (f, t, ty) => f + '>' + t + ':' + ty, bl = new Map(); for (const t of B.tasks) for (const l of t.pre) bl.set(key(l.from.code, t.code, l.type), l);
  const bc = {}; B.tasks.forEach(t => { bc[t.code] = t; });
  for (const t of A.tasks) for (const l of t.pre) { const k = key(l.from.code, t.code, l.type), x = bl.get(k), s = bc[t.code], f = bc[l.from.code];
    if (!s || !f || !live(s) || !live(f) || s.status === CP) continue;
    if (!x) out.push({ cat: 'logic', code: s.code, name: s.name, tf: s.tfWd, what: 'Link deleted', txt: l.from.code + ' → ' + s.code + ' ' + l.type + (l.lagWd ? ' ' + (l.lagWd > 0 ? '+' : '') + Math.round(l.lagWd) : ''), pred: l.from.code, mag: 1, link: l });
    else if ((l.lagHr || 0) > (x.lagHr || 0) + 0.01) out.push({ cat: 'lag', code: s.code, name: s.name, tf: s.tfWd, what: 'Lag shortened', txt: l.from.code + ' → ' + s.code + ' ' + l.type + ' ' + Math.round(l.lagWd || 0) + ' → ' + Math.round(x.lagWd || 0) + ' d', pred: l.from.code, mag: (l.lagWd || 0) - (x.lagWd || 0), link: l, key: k }); }
  out.forEach((c, i) => { c.id = i; }); return out;
};
// undo a set of changes in a copy of B and recalculate; returns the chosen finish (day number)
E.hcUndo = function (B, list, target) {
  const M = E.hcClone(B), rem = new Map(), bl = new Map(); for (const t of M.tasks) for (const l of t.pre) bl.set(l.from.code + '>' + t.code + ':' + l.type, l);
  for (const c of list) { const t = M.byCode[c.code]; if (!t) continue;
    if (c.cat === 'dur') rem.set(t.id, c.rem);
    else if (c.cat === 'cstr') ['cstrType', 'cstrDate', 'cstrM', 'cstrType2', 'cstrDate2', 'cstrM2'].forEach(k => { t[k] = c.p[k]; });
    else if (c.cat === 'cal') t.clndr = c.clndr;
    else if (c.cat === 'logic') { const f = M.byCode[c.pred]; if (f) { const n = { from: f, to: t, type: c.link.type, lagWd: c.link.lagWd, lagHr: c.link.lagHr, lagCal: c.link.lagCal }; t.pre.push(n); f.succ.push(n); } }
    else if (c.cat === 'lag') { const x = bl.get(c.key); if (x) { x.lagHr = c.link.lagHr; x.lagWd = c.link.lagWd; if (c.link.lagCal != null) x.lagCal = c.link.lagCal; } } }
  return E.hcFinish(E.recalc(M, { rem }), M, target);
};
E.hcFinish = (R, M, target) => { const t = target && M.byCode[target]; const v = t && R.ef && R.ef.get(t.id); return v != null ? v : R.finish; };
/* value one window: opt.target (activity code), opt.nearTf (float in working days for the single-change list), opt.maxSingle, opt.tick (async callback for progress) */
E.hiddenChanges = async function (A, B, opt) {
  opt = opt || {}; const tick = opt.tick || (() => null), target = opt.target, list = E.hcChanges(A, B, opt);
  const p6 = (() => { const t = target && B.byCode[target]; return t && t.ef != null ? t.ef : B.maxEF; })(), pE = (() => { const t = target && A.byCode[target]; return t && t.ef != null ? t.ef : A.maxEF; })();
  const cats = E.HC_CATS.map(([k, label]) => ({ k, label, list: list.filter(c => c.cat === k), days: 0 }));
  const work = cats.filter(c => c.list.length).length + 1 + (cats.filter(c => c.list.length).length > 1 ? 1 : 0); let step = 0;
  await tick(++step, work); const f0 = E.hcFinish(E.recalc(E.hcClone(B), {}), B, target);
  for (const c of cats) { if (!c.list.length) continue; await tick(++step, work); c.days = Math.max(0, Math.round(E.hcUndo(B, c.list, target) - f0)); }
  const used = cats.filter(c => c.list.length); let all = used.length === 1 ? used[0].days : 0;
  if (used.length > 1) { await tick(++step, work); all = Math.max(0, Math.round(E.hcUndo(B, list, target) - f0)); }
  // single changes, valued one by one: the ones on or near the critical path of the kinds that recovered days
  const nearTf = opt.nearTf == null ? 10 : opt.nearTf, maxS = opt.maxSingle == null ? 10 : opt.maxSingle;
  const cand = list.filter(c => cats.find(x => x.k === c.cat).days > 0 && (c.tf == null || c.tf <= nearTf)).sort((x, y) => (x.tf == null ? 999 : x.tf) - (y.tf == null ? 999 : y.tf) || y.mag - x.mag).slice(0, maxS);
  for (const c of cand) { await tick(++step, work + cand.length); c.days = Math.max(0, Math.round(E.hcUndo(B, [c], target) - f0)); }
  cats.forEach(c => { c.n = c.list.length; c.near = c.list.filter(x => x.tf != null && x.tf <= nearTf).length; c.top = c.list.filter(x => x.days > 0).sort((x, y) => y.days - x.days).slice(0, 5); });
  const sum = cats.reduce((s, c) => s + c.days, 0);
  return { cats, all, sum, overlap: Math.max(0, sum - all), n: list.length, list, valued: cand.length, toolFin: f0, p6Fin: p6, diff: Math.round(f0 - p6), finE: pE, finL: p6, slip: p6 != null && pE != null ? Math.round(p6 - pE) : null, without: p6 == null ? null : p6 + all, dd: B.dataDate, ddE: A.dataDate };
};
