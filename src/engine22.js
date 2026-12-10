/* ===== ENGINE PART 22 (v9.81): contractor / package filter, and the cash flow for a filtered selection (plot / building + contractor / package).
   Contractor / package source (S.cfg.qkGrpSrc): 'auto' | 'code:<type>' | 'wbs:<level>' | 'id:<n>' | 'none'. ===== */
E.GRP_NAME = /contract|sub-?con|package|pkg|vendor|supplier|responsib|company|firm/i;
E.GRP_VAL = /\b(package|pkg|contract|sub-?contract(or)?|co\.?|ltd|llc|est\.?|jv|group|company|factory|trading)\b|\(\s*[a-z&\s]+\)/i;
E.grpKeyer = function (M, src) {
  src = src || 'auto'; let pick = src;
  if (src === 'auto') {
    const S = E.plotSources(M).filter(x => x.n >= 2 && x.n <= 80 && (x.cover == null || x.cover >= 0.3));
    const nameScore = k => /contract|sub-?con|vendor|company|firm/i.test(k) ? 3 : /responsib/i.test(k) ? 2 : /package|pkg/i.test(k) ? 1 : 0;
    const code = S.filter(x => x.key.startsWith('code:') && nameScore(x.key.slice(5)) > 0).sort((a, b) => nameScore(b.key.slice(5)) - nameScore(a.key.slice(5)) || (b.cover || 0) - (a.cover || 0))[0];
    const wbs = S.filter(x => x.key.startsWith('wbs:') && x.ex.length && [...x.ex].filter(v => E.GRP_VAL.test(v)).length >= 2).sort((a, b) => a.n - b.n)[0];
    pick = code ? code.key : wbs ? wbs.key : 'none';
  }
  const K = E.plotKeyer(M, pick === 'auto' ? 'none' : pick); K.src = src; return K;
};
// every assignment with its working days, cached on the model (shared by the cash flow and the manpower views)
E.asgDays = function (M) {
  if (M._asgDays) return M._asgDays; const out = new Map();
  for (const a of M.asg) { const t = a.task, s0 = a.start != null ? a.start : (t.ts != null ? t.ts : t.es), e0 = a.end != null ? a.end : (t.te != null ? t.te : t.ef); if (s0 == null || e0 == null) continue;
    const s = Math.min(s0, e0), e = Math.max(s0, e0), cal = M.cal[t.clndr], days = []; if (cal) for (let d = s; d <= e; d++) if (E.isWorking(cal, d)) days.push(d); if (!days.length) for (let d = s; d <= e; d++) days.push(d); out.set(a, days); }
  return (M._asgDays = out);
};
/* cash flow for a filter. opt: { keep(t) -> bool, grpOf(t) -> group name, meas {rsrcId: 'cost'|'units'|'exclude'} }
   returns months over the whole project span (so a filtered curve lines up with the full one), totals and a row per group */
E.cashView = function (M, q, opt) {
  opt = opt || {}; const C = q.cash, meas = opt.meas || {}, D = E.asgDays(M), keep = opt.keep || (() => true), grpOf = opt.grpOf;
  const d0 = C.d0, N = Math.max(1, C.d1 - C.d0 + 1), cost = new Float64Array(N), groups = new Map(), half = d0 + (N - 1) / 2;
  for (const [a, days] of D) { const m = meas[a.rsrc], amt = m === 'cost' ? a.cost : m === 'units' ? a.qty : 0; if (!amt) continue; const t = a.task, per = amt / days.length;
    const g = grpOf ? (grpOf(t) || 'Other / not coded') : null; let G = null; if (g != null) { G = groups.get(g); if (!G) groups.set(g, G = { name: g, total: 0, first: Infinity, last: -Infinity, half: 0, mon: new Map() }); }
    const k = keep(t);
    for (const d of days) { const i = d - d0; if (i < 0 || i >= N) continue; if (k) cost[i] += per;
      if (G && opt.keepGrp(t)) { G.total += per; if (d < G.first) G.first = d; if (d > G.last) G.last = d; if (d <= half) G.half += per; const ym = E.ym(d); G.mon.set(ym, (G.mon.get(ym) || 0) + per); } } }
  const months = [], mk = new Map(); let total = 0, firstHalf = 0;
  for (let i = 0; i < N; i++) { const d = d0 + i, k = E.ym(d); let m = mk.get(k); if (!m) { mk.set(k, m = { ym: k, cost: 0 }); months.push(m); } m.cost += cost[i]; total += cost[i]; if (d <= half) firstHalf += cost[i]; }
  let cum = 0, pk = null; months.forEach(m => { cum += m.cost; m.cum = cum; m.pct = total ? m.cost / total * 100 : 0; m.cumPct = total ? cum / total * 100 : 0; if (!pk || m.cost > pk.cost) pk = m; });
  const active = months.filter(m => m.cost > 0);
  const rows = [...groups.values()].filter(g => g.total > 0).map(g => { let p = null; g.mon.forEach((v, k) => { if (!p || v > p.v) p = { ym: k, v }; });
    return { name: g.name, total: g.total, first: g.first, last: g.last, halfPct: g.total ? g.half / g.total * 100 : 0, peak: p, mon: g.mon }; })
    .sort((a, b) => (a.name === 'Other / not coded') - (b.name === 'Other / not coded') || b.total - a.total);
  return { months, total, firstHalfPct: total ? firstHalf / total * 100 : 0, peak: pk && total ? { ym: pk.ym, cost: pk.cost, pct: pk.pct } : null, monthsActive: active.length,
    first: active[0] ? active[0].ym : null, last: active.length ? active[active.length - 1].ym : null, share: C.total ? total / C.total * 100 : 0, rows };
};
