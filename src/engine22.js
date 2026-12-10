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
// v9.82: working days of the actual part (start → min(finish, data date)) and the remaining part (resume / data date → forecast finish) of each assignment
E.asgDaysPart = function (M, kind) {
  M._asgPart = M._asgPart || {}; if (M._asgPart[kind]) return M._asgPart[kind];
  const out = new Map(), dd = M.dataDate, CP = 'TK_Complete';
  const wd = (cal, s, e) => { const days = []; if (s == null || e == null) return days; if (e < s) e = s; if (cal) for (let d = s; d <= e; d++) if (E.isWorking(cal, d)) days.push(d); if (!days.length) for (let d = s; d <= e; d++) days.push(d); return days; };
  for (const a of M.asg) { const t = a.task, cal = M.cal[t.clndr]; let s, e;
    if (kind === 'act') { s = a.as != null ? a.as : t.as; e = a.af != null ? a.af : (t.af != null ? t.af : dd); if (s == null) { s = a.start != null ? a.start : t.ts; e = Math.min(e != null ? e : dd, dd); } if (dd != null && e != null && e > dd) e = dd; if (s != null && e != null && s > e) s = e; }
    else { if (t.status === CP && !(a.remCost > 0 || a.remQty > 0)) continue; s = a.rs != null ? a.rs : (t.status === 'TK_NotStart' ? t.es : dd); e = a.re != null ? a.re : t.ef; if (dd != null && s != null && s < dd) s = dd; }
    const days = wd(cal, s, e); if (days.length) out.set(a, days); }
  return (M._asgPart[kind] = out);
};
/* cash flow for a filter. opt: { keep(t), grpOf(t), keepGrp(t), meas {rsrcId: 'cost'|'units'|'exclude'}, basis 'bud'|'rem'|'ar', val 'sar'|'units' }
   months carry bud, act, rem and cost (= the chosen basis); totals, the plan to the data date, best actual month and forecast finish */
E.cashView = function (M, q, opt) {
  opt = opt || {}; const C = q.cash, meas = opt.meas || {}, basis = opt.basis || 'bud', units = opt.val === 'units', keep = opt.keep || (() => true), grpOf = opt.grpOf, keepGrp = opt.keepGrp || keep, dd = M.dataDate;
  const use = a => meas[a.rsrc] && meas[a.rsrc] !== 'exclude';
  const amt = (a, k) => { const m = meas[a.rsrc]; if (!use(a)) return 0; const byQty = units || m === 'units';
    if (k === 'bud') return byQty ? a.qty : a.cost; if (k === 'act') return byQty ? a.actQty : a.actCost;
    return byQty ? (a.remQty != null ? a.remQty : Math.max(0, a.qty - a.actQty)) : (a.remCost != null ? a.remCost : Math.max(0, a.cost - a.actCost)); };
  const parts = [['bud', E.asgDays(M)]]; if (basis !== 'bud') parts.push(['act', E.asgDaysPart(M, 'act')], ['rem', E.asgDaysPart(M, 'rem')]);
  let d0 = C.d0, d1 = C.d1; for (const [, D] of parts) for (const days of D.values()) { if (days[0] < d0) d0 = days[0]; if (days[days.length - 1] > d1) d1 = days[days.length - 1]; }
  const N = Math.max(1, d1 - d0 + 1), arr = { bud: new Float64Array(N), act: new Float64Array(N), rem: new Float64Array(N) }, groups = new Map(), half = C.d0 + (C.d1 - C.d0) / 2;
  const gk = basis === 'bud' ? 'bud' : basis === 'rem' ? 'rem' : null;
  for (const [k, D] of parts) for (const [a, days] of D) { const v = amt(a, k); if (!v) continue; const t = a.task, per = v / days.length, kp = keep(t);
    let G = null; if (grpOf && (gk ? gk === k : k !== 'bud') && keepGrp(t)) { const g = grpOf(t) || 'Other / not coded'; G = groups.get(g); if (!G) groups.set(g, G = { name: g, total: 0, first: Infinity, last: -Infinity, half: 0, mon: new Map() }); }
    for (const d of days) { const i = d - d0; if (kp) arr[k][i] += per; if (G) { G.total += per; if (d < G.first) G.first = d; if (d > G.last) G.last = d; if (d <= half) G.half += per; const ym = E.ym(d); G.mon.set(ym, (G.mon.get(ym) || 0) + per); } } }
  const months = [], mk = new Map(); let firstHalf = 0, planDD = 0;
  for (let i = 0; i < N; i++) { const d = d0 + i, k = E.ym(d); let m = mk.get(k); if (!m) { mk.set(k, m = { ym: k, bud: 0, act: 0, rem: 0 }); months.push(m); }
    m.bud += arr.bud[i]; m.act += arr.act[i]; m.rem += arr.rem[i]; if (dd != null && d <= dd) planDD += arr.bud[i]; }
  months.forEach(m => { m.cost = basis === 'bud' ? m.bud : basis === 'rem' ? m.rem : m.act + m.rem; });
  const tot = k => months.reduce((s, m) => s + m[k], 0), total = tot('cost'), budTot = tot('bud'), actTot = tot('act'), remTot = tot('rem');
  for (let i = 0; i < N; i++) { const d = d0 + i, v = basis === 'bud' ? arr.bud[i] : basis === 'rem' ? arr.rem[i] : arr.act[i] + arr.rem[i]; if (d <= half) firstHalf += v; }
  let cum = 0, cb = 0, pk = null, bestAct = null;
  months.forEach(m => { cum += m.cost; cb += m.bud; m.cum = cum; m.pct = total ? m.cost / total * 100 : 0; m.cumPct = total ? cum / total * 100 : 0; m.budCumPct = budTot ? cb / budTot * 100 : 0;
    m.actP = total ? m.act / total * 100 : 0; m.remP = total ? m.rem / total * 100 : 0; m.budP = budTot && total ? m.bud / total * 100 : 0;
    if (!pk || m.cost > pk.cost) pk = m; if (m.act > 0 && (!bestAct || m.act > bestAct.v)) bestAct = { ym: m.ym, v: m.act }; });
  const active = months.filter(m => m.cost > 0), lastOf = k => { for (let i = months.length - 1; i >= 0; i--) if (months[i][k] > 0) return months[i].ym; return null; };
  const rows = [...groups.values()].filter(g => g.total > 0).map(g => { let p = null; g.mon.forEach((v, k) => { if (!p || v > p.v) p = { ym: k, v }; });
    return { name: g.name, total: g.total, first: g.first, last: g.last, halfPct: g.total ? g.half / g.total * 100 : 0, peak: p, mon: g.mon }; })
    .sort((a, b) => (a.name === 'Other / not coded') - (b.name === 'Other / not coded') || b.total - a.total);
  const allBud = opt.allBud != null ? opt.allBud : C.total;
  return { basis, units, months, total, budTot, actTot, remTot, planDD, firstHalfPct: total ? firstHalf / total * 100 : 0, peak: pk && total ? { ym: pk.ym, cost: pk.cost, pct: pk.pct } : null,
    monthsActive: active.length, first: active[0] ? active[0].ym : null, last: active.length ? active[active.length - 1].ym : null, share: allBud ? budTot / allBud * 100 : 0,
    bestAct, forecastFinish: lastOf(basis === 'bud' ? 'bud' : 'rem') || lastOf('act'), baselineFinish: lastOf('bud'), monthsLeft: dd != null ? months.filter(m => m.rem > 0).length : 0, dd, rows };
};
