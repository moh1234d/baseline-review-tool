/* ===== ENGINE PART 24 (v9.84): look-ahead planner – procurement, manpower & mobilisation, open fronts; freeze; compare with a later update ===== */
/* Days are the model's day numbers (calendar days). Every limit comes from the settings (cfg), none is fixed here. */
E.LA_DEF = {
  procWeeks: 12, manWeeks: 4, frontWeeks: 3,      // window lengths
  siteBuf: 30,      // material on site at least … days before installation (category buffers below override it)
  redBuf: 7,        // red when the expected delivery leaves less than … days before installation
  warnDays: 14,     // yellow when the order-by date is less than … days away
  apprDays: 14,     // approval time added before ordering when the material is not approved yet
  mobLead: 14,      // red when a contractor not yet on site starts in less than … days
  ramp: 25,         // manpower: yellow when a week needs more than …% over the current week (or over the manpower on site)
  frontTight: 3,    // open fronts: yellow when the predecessor finishes less than … days before the start
  hpd: 8, wdw: 6,   // hours per man-day, working days per week
  minSlip: 1,       // compare: list activities that slipped at least … days
  cats: [
    { key: 'long', label: 'Long lead', rx: 'lift|elevator|escalator|chiller|generator|switch ?gear|transformer|fa[cç]ade|curtain ?wall|cladding|glazing|AHU|air handling|cooling tower|pump|kitchen equipment|BMS|fire alarm panel|MDB|SMDB|bus ?duct', buf: 60 },
    { key: 'short', label: 'Bulk / local', rx: 'cement|sand|aggregate|\\bblock|CMU|rebar|reinforc|steel bar|mesh|screed|plaster|paint|gypsum|ready ?mix|concrete|mortar|primer', buf: 14 }]
};
E.laCfg = c => { const d = JSON.parse(JSON.stringify(E.LA_DEF)), o = Object.assign(d, c || {}); if (!Array.isArray(o.cats)) o.cats = d.cats; return o; };
E.LA_PROC_WBS = /procure|material|long lead|supply chain|purchas/i;
E.LA_PROC_NAME = /\b(deliver(y|ies|ed)?|supply of|procure\w*|purchas\w*|P\.?O\.?\b|fabricat\w*|manufactur\w*|submittal|submission|material approval|approval of material|sample)/i;
/* engineering, not material: shop drawings (SD), drawings, layouts, design, calculations, method statements – unless the name also says material / delivery / supply */
E.LA_ENG = /\bSD\b|shop ?draw\w*|drawing|layout|design|calculation|method statement|\bMS\b|coordination|as[- ]?built|\bRFI\b|\bIFC\b/i;
E.LA_MAT = /material|deliver|supply of|procure|purchas|fabricat|manufactur|\bP\.?O\.?\b/i; // "water supply" is a system, not a supply
E.laIsEng = t => E.LA_ENG.test(t.name) && !E.LA_MAT.test(t.name);
E.LA_INSTALL = /install|\bfix(ing)?\b|erect|laying|\blay\b|apply|application|testing|test\b|commission|\bcast|pour|tiling|painting|plaster(ing)? -|grout/i;
E.LA_NOT_PROC = /engineering\s*\/\s*procurement|\bEPC\b|design (and|&) build|construction of/i;
E.laIsProc = t => t && t.type !== 'TT_WBS' && !t.isMile && !E.LA_NOT_PROC.test(t.name) && !E.laIsEng(t) && (E.LA_PROC_WBS.test(t.wbsPath || '') || (E.LA_PROC_NAME.test(t.name) && !E.LA_INSTALL.test(t.name)));
E.laStep = n => /deliver/i.test(n) ? 'deliver' : /fabricat|manufactur|production/i.test(n) ? 'fab' : /purchas|\bP\.?O\.?\b|order/i.test(n) ? 'order' : /approv/i.test(n) ? 'approve' : /submi|shop drawing|sample/i.test(n) ? 'submit' : 'other';
const laDone = t => t.status === 'TK_Complete', laStarted = t => t.status !== 'TK_NotStart';
const laT = (M, c) => (M.byCode[c] || [])[0];
const laEnd = t => laDone(t) ? (t.af != null ? t.af : t.ef) : t.ef, laStart = t => laStarted(t) && t.as != null ? t.as : t.es;
E.laMatName = n => String(n || '').replace(/"{2,}/g, '"').replace(/^\s*(completion of\s+)?(delivery|supply|procurement|purchas\w*|fabrication|manufactur\w*)\s+(of|for)\s+/i, '').replace(/\s*-\s*(delivery|supply|procurement)\s*$/i, '').trim();
/* bank lead time for a material name: lead = [{ code, name, apr (submit + approve), rem (procure + manufacture & deliver) }] */
E.laLeadMatch = (name, lead) => {
  if (!lead || !lead.length) return null; const tok = s => String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length >= 4).map(w => w.replace(/(ies|es|s)$/, ''));
  const A = new Set(tok(name)); let best = null; for (const L of lead) { const B = tok(L.name); if (!B.length) continue; let hit = 0; for (const b of B) if (A.has(b)) hit++; const sc = hit / B.length; if (hit && (!best || sc > best.sc)) best = { L, sc }; }
  return best && best.sc >= 0.5 ? best.L : null;
};
E.LA_OFFSITE = /engineering|design|drawing|submittal|submission|shop dwg|approval|production|mock ?-?up|sample/i;
E.laCat = (txt, cfg) => { for (const c of cfg.cats || []) { try { if (c.rx && new RegExp(c.rx, 'i').test(txt)) return c; } catch (e) { } } return null; };

/* ---------- build ---------- keep(t) = filter (contractor / plot); grpOf(t) = contractor or package label */
E.laBuild = function (M, cfg, o) {
  cfg = E.laCfg(cfg); o = o || {}; const dd = M.dataDate, keep = o.keep || (() => true), grpOf = o.grpOf || (() => ''), plotOf = o.plotOf || (() => '');
  const live = t => t.type !== 'TT_WBS' && t.type !== 'TT_LOE';
  const isProc = new Map(); for (const t of M.tasks) isProc.set(t, E.laIsProc(t));
  /* --- procurement: each procurement activity linked to construction work --- */
  const pEnd = dd + cfg.procWeeks * 7, proc = [];
  for (const d of M.tasks) {
    if (!isProc.get(d)) continue;
    const uses = (d.succ || []).filter(l => l.type !== 'FF' && l.type !== 'SF').map(l => l.to).filter(s => s && live(s) && !s.isMile && !isProc.get(s) && !E.laIsEng(s) && !E.LA_OFFSITE.test(s.name) && !/^(engineering|design)/i.test(s.wbsPath || ''));
    if (!uses.length) continue; const todo = uses.filter(s => !laStarted(s) && keep(s)); if (!todo.length) continue;
    const running = uses.some(s => laStarted(s)); // installation already under way while deliveries continue (staged delivery)
    const first = todo.slice().sort((a, b) => a.es - b.es)[0], need = first.es; if (need == null || need > pEnd) continue;
    // the chain before it (submittal → approval → order → fabrication), up to 6 steps back
    const chain = [], seen = new Set([d]); let q = [d];
    for (let k = 0; k < 6 && q.length; k++) { const nx = []; for (const x of q) for (const l of x.pre || []) { const p = l.from; if (p && !seen.has(p) && isProc.get(p)) { seen.add(p); chain.push(p); nx.push(p); } } q = nx; }
    const all = [d].concat(chain), st = k => all.filter(x => E.laStep(x.name) === k), any = (k, f) => st(k).some(f);
    const dStep = E.laStep(d.name), delivered = laDone(d) && (dStep === 'deliver' || dStep === 'other' || dStep === 'fab');
    const ordered = delivered || any('order', laDone) || any('fab', laStarted) || any('deliver', laStarted) || (dStep !== 'submit' && dStep !== 'approve' && laStarted(d));
    const approved = ordered || any('approve', laDone);
    const submitted = approved || any('submit', laStarted) || any('approve', laStarted);
    const expected = laEnd(d), txt = d.name + ' ' + first.name, cat = E.laCat(txt, cfg), buf = cat ? +cat.buf : +cfg.siteBuf;
    const reqSite = need - buf, mat = E.laMatName(d.name), bank = E.laLeadMatch(mat, cfg.lead);
    // remaining lead time to delivery when not ordered: the bank (procure + manufacture & deliver), else the open steps in the schedule
    let leadRem = null, leadSrc = '';
    if (!ordered) { if (bank) { leadRem = bank.rem + (approved ? 0 : (+bank.apr || +cfg.apprDays)); leadSrc = 'bank ' + bank.code; }
      else { const open2 = all.filter(x => !laDone(x) && ['order', 'fab', 'deliver', 'other'].includes(E.laStep(x.name))); if (open2.length) { leadRem = Math.round(open2.reduce((a, x) => a + (+x.durCal || 0), 0)) + (approved ? 0 : +cfg.apprDays); leadSrc = 'schedule'; } } }
    const orderBy = leadRem != null ? reqSite - leadRem : null;
    const status = delivered ? 'Delivered' : running && !laDone(d) ? 'Staged delivery' : laStarted(d) && dStep === 'deliver' ? 'Delivery in progress' : any('fab', laStarted) ? 'In fabrication' : ordered ? 'Ordered' : approved ? 'Approved – not ordered' : submitted ? 'Submitted – not approved' : chain.length || dStep !== 'other' ? 'Not submitted' : 'No procurement steps in the schedule';
    let flag = 'g', why = delivered ? 'Delivered ' + E.fmtDate(expected) : 'On track – on site ' + Math.round(need - expected) + ' days before installation';
    if (!delivered && running) { flag = expected > need ? 'y' : 'g'; why = expected > need ? 'Installation running while deliveries continue to ' + E.fmtDate(expected) + ' – confirm the next batch is on site before ' + E.fmtDate(need) : 'Staged delivery – installation already running; next area starts ' + E.fmtDate(need); }
    else if (!delivered) {
      if (expected > need - cfg.redBuf) { flag = 'r'; why = expected > need ? 'Delivery ' + Math.round(expected - need) + ' days after installation starts' : 'Only ' + Math.round(need - expected) + ' days between delivery and installation (needs ' + buf + ')'; }
      else if (!ordered && orderBy != null && dd > orderBy) { flag = 'r'; why = 'Not ordered – order-by date passed ' + E.fmtDate(orderBy) + ' (' + leadSrc + ')'; }
      else if (expected > reqSite) { flag = 'y'; why = 'On site ' + Math.round(need - expected) + ' days before installation – the rule is ' + buf; }
      else if (!ordered && orderBy != null && orderBy - dd < cfg.warnDays) { flag = 'y'; why = 'Order by ' + E.fmtDate(orderBy) + ' (' + Math.round(orderBy - dd) + ' days)'; }
      else if (status === 'No procurement steps in the schedule') { flag = 'y'; why = 'No submittal / order / delivery steps to confirm the date'; }
    }
    proc.push({ running, id: d.id, code: d.code, name: mat || d.name, act: d.name, use: first.name, useCode: first.code, grp: grpOf(first), plot: plotOf(first), need, reqSite, buf, cat: cat ? cat.label : 'Standard', expected, delivered, ordered, approved, status, orderBy, leadRem, leadSrc, flag, why, crit: (first.tfWd != null && first.tfWd <= 0) });
  }
  proc.sort((a, b) => 'rgy'.indexOf(a.flag) - 'rgy'.indexOf(b.flag) || a.need - b.need);
  /* --- manpower by week (labour, remaining part of each assignment) --- */
  const W = cfg.manWeeks, weeks = []; for (let k = 0; k < W; k++) weeks.push({ k, from: dd + 7 * k, to: dd + 7 * k + 6, tot: 0, by: {} });
  const days = E.asgDaysPart(M, 'rem'), byRes = {};
  for (const a of M.asg) {
    const r = M.rsrc[a.rsrc]; if (!r || r.type !== 'RT_Labor') continue; const t = a.task; if (!keep(t)) continue; const ds = days.get(a); if (!ds || !ds.length) continue;
    const rem = a.remQty != null ? a.remQty : Math.max(0, a.qty - a.actQty); if (!(rem > 0)) continue; const per = rem / ds.length, g = grpOf(t) || '(no contractor code)';
    for (const dy of ds) { const k = Math.floor((dy - dd) / 7); if (k < 0 || k >= W) continue; const md = per / cfg.hpd; weeks[k].tot += md; weeks[k].by[g] = (weeks[k].by[g] || 0) + md; byRes[r.name] = byRes[r.name] || new Array(W).fill(0); byRes[r.name][k] += md; }
  }
  weeks.forEach(w => { w.men = w.tot / cfg.wdw; w.byMen = {}; for (const g in w.by) w.byMen[g] = w.by[g] / cfg.wdw; });
  const base = o.onSite > 0 ? +o.onSite : weeks[0] ? weeks[0].men : 0;
  weeks.forEach(w => { w.gap = w.men - base; w.flag = base > 0 && w.men > base * (1 + cfg.ramp / 100) ? (o.onSite > 0 && w.men > base * (1 + 2 * cfg.ramp / 100) ? 'r' : 'y') : 'g'; });
  const trades = Object.entries(byRes).map(([n, v]) => ({ name: n, men: v.map(x => x / cfg.wdw) })).sort((a, b) => Math.max(...b.men) - Math.max(...a.men));
  /* --- mobilisation: contractors / packages not yet on site that start inside the window --- */
  const grp = {}; for (const t of M.tasks) { if (!live(t) || t.isMile || isProc.get(t) || !keep(t)) continue; const g = grpOf(t); if (!g) continue; const x = grp[g] = grp[g] || { started: false, first: null };
    if (laStarted(t)) x.started = true; else if (!x.first || t.es < x.first.es) x.first = t; }
  const mob = []; for (const g in grp) { const x = grp[g]; if (x.started || !x.first || x.first.es > dd + W * 7) continue; const d2 = Math.round(x.first.es - dd);
    mob.push({ grp: g, act: x.first.name, code: x.first.code, start: x.first.es, days: d2, flag: d2 < cfg.mobLead ? 'r' : 'y', why: d2 < cfg.mobLead ? 'Starts in ' + d2 + ' days – no activity started yet (mobilisation needs ' + cfg.mobLead + ')' : 'Not on site yet – confirm the mobilisation notice' }); }
  mob.sort((a, b) => a.start - b.start);
  /* --- open fronts: activities starting in the window and whether their front is open --- */
  const fEnd = dd + cfg.frontWeeks * 7, fronts = [];
  for (const t of M.tasks) {
    if (!live(t) || t.isMile || isProc.get(t) || laStarted(t) || t.es == null || t.es >= fEnd || t.es < dd - 1 || !keep(t)) continue;
    if (E.LA_OFFSITE.test(t.name) || /^(engineering|design)/i.test(t.wbsPath || '')) continue; // site work only
    let worst = null, matWait = null;
    for (const l of t.pre || []) { const p = l.from; if (!p || p.type === 'TT_WBS' || l.type === 'FF' || l.type === 'SF') continue; if (laDone(p)) continue; if (l.type === 'SS' && laStarted(p)) continue;
      const pf = l.type === 'SS' ? p.es : laEnd(p), m = Math.round(t.es - pf - (l.type === 'SS' ? 0 : 1) - (+l.lagCal || 0)); if (isProc.get(p)) { if (!matWait || pf > matWait.pf) matWait = { p, pf }; }
      if (!worst || m < worst.m) worst = { p, m, pf }; }
    const crit = t.tfWd != null && t.tfWd <= 0; let flag = 'g', why = 'Front open – all predecessors done';
    if (worst) { if (worst.m < -1) { flag = 'r'; why = worst.p.name + ' finishes ' + E.fmtDate(worst.pf) + ', after this start'; }
      else if (matWait && matWait.pf > t.es - cfg.redBuf) { const stp = E.laStep(matWait.p.name); flag = 'r'; why = (stp === 'approve' || stp === 'submit' ? 'Waiting for approval: ' : stp === 'deliver' ? 'Material: ' : 'Procurement: ') + E.laMatName(matWait.p.name) + ' expected ' + E.fmtDate(matWait.pf); }
      else if (worst.m < cfg.frontTight) { flag = crit ? 'r' : 'y'; why = 'Tight: ' + worst.p.name + ' finishes ' + E.fmtDate(worst.pf) + ' (' + worst.m + ' d before)'; }
      else why = 'Opens ' + E.fmtDate(worst.pf) + ' – ' + worst.p.name; }
    fronts.push({ code: t.code, name: t.name, grp: grpOf(t), plot: plotOf(t), start: t.es, finish: t.ef, crit, tf: t.tfWd, flag, why, pred: worst ? worst.p.name : '' });
  }
  fronts.sort((a, b) => 'rgy'.indexOf(a.flag) - 'rgy'.indexOf(b.flag) || a.start - b.start);
  const cnt = L => ({ r: L.filter(x => x.flag === 'r').length, y: L.filter(x => x.flag === 'y').length, g: L.filter(x => x.flag === 'g').length });
  return { dd, cfg, proc, weeks, trades, base, onSite: o.onSite || 0, mob, fronts, cnt: { proc: cnt(proc), mob: cnt(mob), fronts: cnt(fronts), man: cnt(weeks) }, finish: M.maxEF };
};
/* planned % complete of an activity at day x, from its % at the data date to 100 % at its forecast finish */
E.laPlanPct = (a, x) => { if (a.p0 >= 100) return 100; const s = Math.max(a.s, a.dd), f = a.f; if (x <= s) return a.p0; if (x >= f || f <= s) return 100; return a.p0 + (100 - a.p0) * (x - s) / (f - s); };
/* ---------- freeze: the commitments of the look-ahead (activities with work in the manpower window), weighted as in P6 ---------- */
E.laFreeze = function (M, L, o) {
  o = o || {}; const dd = M.dataDate, end = dd + L.cfg.manWeeks * 7, G = E.wsWeigh(M, { rx: o.rx }), keep = o.keep || (() => true), grpOf = o.grpOf || (() => ''), plotOf = o.plotOf || (() => ''), acts = [];
  for (const t of M.tasks) { if (t.type === 'TT_WBS' || t.type === 'TT_LOE' || laDone(t) || t.es == null || t.ef == null || !keep(t)) continue; if (t.es > end || t.ef < dd) continue;
    let w = G.w(t); const p0 = G.pct(t); if (!(w > 0)) w = 0; acts.push({ c: t.code, n: t.name, g: grpOf(t), pl: plotOf(t), s: t.es, f: t.ef, p0: Math.round(p0 * 10) / 10, w, ms: !!t.isMile, crit: t.tfWd != null && t.tfWd <= 0, dd }); }
  const scope = acts.reduce((a, x) => a + x.w * (E.laPlanPct(x, end) - x.p0), 0);
  return { v: 1, dd, end, weeks: L.cfg.manWeeks, finish: M.maxEF, basis: G.mode, rsrc: G.rsrc, scope, acts, proc: L.proc.map(p => ({ code: p.code, name: p.name, need: p.need, expected: p.expected, flag: p.flag, why: p.why, status: p.status, grp: p.grp })), cnt: L.cnt, notes: {} };
};
/* ---------- compare a frozen look-ahead with later updates (models sorted by data date; the last one is the one compared) ---------- */
E.laCompare = function (F, models, o) {
  o = o || {}; const Ms = models.filter(M => M.dataDate > F.dd).sort((a, b) => a.dataDate - b.dataDate); if (!Ms.length) return null; const M2 = Ms[Ms.length - 1], dd2 = M2.dataDate;
  const pctIn = M => { const G = E.wsWeigh(M, { rx: o.rx }), m = new Map(); for (const a of F.acts) { const t = laT(M, a.c); m.set(a.c, t ? G.pct(t) : null); } return m; };
  const scope = F.scope > 0 ? F.scope : 1, earned = (m) => F.acts.reduce((s, a) => { const p = m.get(a.c); return s + (p == null ? 0 : a.w * (Math.max(p, a.p0) - a.p0)); }, 0);
  const plan = []; for (let k = 0; k <= F.weeks; k++) { const x = F.dd + 7 * k; plan.push({ x, pct: F.acts.reduce((s, a) => s + a.w * (E.laPlanPct(a, x) - a.p0), 0) / scope * 100 }); }
  const actual = [{ x: F.dd, pct: 0 }].concat(Ms.map(M => ({ x: M.dataDate, pct: Math.min(100, earned(pctIn(M)) / scope * 100), name: M.proj && M.proj.proj_short_name })));
  const planAt = x => F.acts.reduce((s, a) => s + a.w * (E.laPlanPct(a, Math.min(x, F.end)) - a.p0), 0) / scope * 100;
  const p2 = planAt(dd2), a2 = actual[actual.length - 1].pct;
  const P = pctIn(M2), cutoff = Math.min(dd2, F.end), committed = F.acts.filter(a => a.f <= cutoff && !a.ms), done = committed.filter(a => { const t = laT(M2, a.c); return t && laDone(t); });
  const delayed = []; let slipOut = 0; const byGrp = {};
  for (const a of F.acts) { const t = laT(M2, a.c); if (!t) continue; const nf = laDone(t) ? (t.af != null ? t.af : t.ef) : t.ef, slip = Math.round(nf - a.f);
    if (!laDone(t) && a.f <= F.end && nf > F.end) slipOut++;
    if (slip >= (o.minSlip || 1) && !(laDone(t) && nf <= a.f)) {
      const preds = (t.pre || []).map(l => l.from).filter(Boolean), isP = E.laIsProc(t); let reason = '';
      if (isP) reason = 'Material / procurement'; else if (preds.some(p => E.laIsProc(p) && !laDone(p))) reason = 'Material / procurement'; else if (preds.some(p => !laDone(p) && laEnd(p) > a.s)) reason = 'Predecessor late'; else if (!laStarted(t) && a.s < dd2) reason = 'Late start';
      const remWd = +t.remWd || 0, slipWd = slip * 6 / 7, avail = remWd - slipWd, rec = laDone(t) ? null : avail > 0.5 && remWd / avail - 1 <= 2 ? Math.round((remWd / avail - 1) * 100) : -1;
      delayed.push({ proc: isP, c: a.c, n: a.n, g: a.g, pl: a.pl, ps: a.s, pf: a.f, nf, slip, crit: t.tfWd != null && t.tfWd <= 0, done: laDone(t), pct: Math.round(P.get(a.c) || 0), reason, rec, w: a.w });
      byGrp[a.g || '(no contractor code)'] = Math.max(byGrp[a.g || '(no contractor code)'] || 0, slip); } }
  delayed.sort((a, b) => (b.crit - a.crit) || b.slip - a.slip);
  const el = Math.max(0.5, (dd2 - F.dd) / 7), left = Math.max(0.5, (F.end - dd2) / 7), need = Math.max(0, 100 - a2);
  return { dd2, M2name: M2.proj && M2.proj.proj_short_name, plan, actual, p2, a2, behind: p2 - a2, ppc: committed.length ? Math.round(done.length / committed.length * 100) : null, committed: committed.length, done: done.length,
    slipOut, delayed, byGrp, req: need / left, best: a2 / el, ratio: a2 > 0 ? (need / left) / (a2 / el) : null, finishMove: M2.maxEF != null && F.finish != null ? Math.round(M2.maxEF - F.finish) : null, past: dd2 >= F.end };
};
E.LA_REASONS = ['Material / procurement', 'Manpower', 'Design / RFI', 'Predecessor late', 'Approval / inspection', 'Access / client', 'Equipment', 'Weather / work ban', 'Late start', 'Other'];
/* ---------- baseline vs update for the same window (update data date → + weeks) ----------
   For every activity with work in the window in either schedule: baseline dates, forecast dates, variances and where it moved.
   Categories: on = on baseline (finish within tol), late = in the window but later than baseline, out = baseline had it in the window, the update moved it out,
   in = the update brings it into the window (baseline had it later), done = baseline had it in the window and it is finished,
   over = baseline finished it before the data date and it is still open (overdue against the baseline), new = not in the baseline. */
E.LA_BL_CAT = { over: 'Overdue against the baseline', late: 'In the window, later than baseline', out: 'Moved out of the window', on: 'On baseline', done: 'Finished', in: 'Brought into the window', new: 'Not in the baseline' };
E.laBaseline = function (MB, MU, cfg, o) {
  cfg = E.laCfg(cfg); o = o || {}; const dd = MU.dataDate, weeks = o.weeks || cfg.manWeeks, end = dd + weeks * 7, keep = o.keep || (() => true), grpOf = o.grpOf || (() => ''), tol = o.tol == null ? 0 : o.tol;
  const live = t => t && t.type !== 'TT_WBS' && t.type !== 'TT_LOE', inWin = (s, f) => s != null && f != null && s <= end && f >= dd;
  const GB = E.wsWeigh(MB, { rx: o.rx }), GU = E.wsWeigh(MU, { rx: o.rx }), rows = [], seen = new Set();
  const frac = (s, f, a, b) => { if (s == null || f == null) return 0; if (f <= s) return s >= a && s <= b ? 1 : 0; const x = Math.max(s, a), y = Math.min(f, b); return y <= x ? 0 : (y - x) / (f - s); };
  let wB = 0, wU = 0, totB = 0, totU = 0;
  for (const t of MB.tasks) { const w = GB.w(t); if (w > 0) { totB += w; if (keep(laT(MU, t.code) || t)) wB += w * frac(t.es, t.ef, dd, end); } }
  for (const t of MU.tasks) { const w = GU.w(t); if (!(w > 0)) continue; totU += w; if (!keep(t) || laDone(t)) continue; const p0 = GU.pct(t) / 100, s = Math.max(laStart(t), dd); wU += w * (1 - p0) * frac(s, t.ef, dd, end); }
  const add = (b, u) => {
    const c = (u || b).code; if (seen.has(c)) return; seen.add(c); const t = u || b; if (!live(t) || !keep(t)) return;
    const bs = b ? b.es : null, bf = b ? b.ef : null, us = u ? laStart(u) : null, uf = u ? laEnd(u) : null, uDone = u && laDone(u);
    const bIn = b && inWin(bs, bf), uIn = u && !uDone && inWin(Math.max(us, dd), uf);
    let cat = null;
    if (!b) cat = uIn ? 'new' : null;
    else if (uDone) cat = bIn ? 'done' : null;
    else if (bf < dd && u) cat = 'over';
    else if (bIn && uIn) cat = uf - bf > tol ? 'late' : 'on';
    else if (bIn && !uIn) cat = 'out';
    else if (!bIn && uIn) cat = 'in';
    if (!cat) return;
    rows.push({ c, n: t.name, g: grpOf(t), ms: !!t.isMile, crit: !!(u && u.tfWd != null && u.tfWd <= 0), bs, bf, us, uf, sv: bs != null && us != null ? Math.round(us - bs) : null, fv: bf != null && uf != null ? Math.round(uf - bf) : null, pct: u ? Math.round(GU.pct(u)) : 0, cat });
  };
  for (const u of MU.tasks) { const b = laT(MB, u.code); const bIn = b && inWin(b.es, b.ef), uIn = !laDone(u) && inWin(Math.max(laStart(u), dd), laEnd(u)); if (bIn || uIn || (b && b.ef < dd && !laDone(u))) add(b, u); }
  for (const b of MB.tasks) if (!seen.has(b.code) && inWin(b.es, b.ef)) add(b, laT(MU, b.code));
  const ord = ['over', 'late', 'out', 'in', 'new', 'on', 'done'];
  rows.sort((a, b) => ord.indexOf(a.cat) - ord.indexOf(b.cat) || (b.fv || 0) - (a.fv || 0));
  const cnt = {}; for (const k of ord) cnt[k] = 0; rows.forEach(r => cnt[r.cat]++);
  /* labour per week in the same weeks: baseline (its planned spread) against the update (remaining work) */
  const men = M => { const ds = E.asgDaysPart(M, 'rem'), v = new Array(weeks).fill(0); for (const a of M.asg) { const r = M.rsrc[a.rsrc]; if (!r || r.type !== 'RT_Labor' || !keep(a.task)) continue; const d = ds.get(a); if (!d || !d.length) continue; const rem = a.remQty != null ? a.remQty : Math.max(0, a.qty - a.actQty); if (!(rem > 0)) continue; const per = rem / d.length / cfg.hpd; for (const x of d) { const k = Math.floor((x - dd) / 7); if (k >= 0 && k < weeks) v[k] += per; } } return v.map(x => x / cfg.wdw); };
  const weeksArr = []; const mb = men(MB), mu = men(MU); for (let k = 0; k < weeks; k++) weeksArr.push({ from: dd + 7 * k, bl: mb[k], up: mu[k] });
  return { dd, end, weeks, rows, cnt, blPct: totB ? wB / totB * 100 : 0, upPct: totU ? wU / totU * 100 : 0, basis: GB.mode, men: weeksArr, blFinish: MB.maxEF, upFinish: MU.maxEF, finishVar: MB.maxEF != null && MU.maxEF != null ? Math.round(MU.maxEF - MB.maxEF) : null };
};
/* ---------- loops (v9.89): the shortest closed path in a loop, and the fewest links whose removal breaks it ----------
   comp = activities of one loop (strongly connected group). Shortest cycle: breadth-first search from each activity back to itself.
   Links to break: an order of the loop's activities is found (greedy, Eades et al.; ties by start date), and every link that points backwards
   in that order is one to break – removing them all leaves no loop. Links going back in time (successor starts before predecessor) come first. */
E.loopInfo = function (comp) {
  const set = new Set(comp), out = t => (t.succ || []).filter(l => set.has(l.to) && l.to !== t), es = t => (t.es == null ? 1e12 : t.es);
  const L = l => ({ f: l.from.code, fn: l.from.name, t: l.to.code, tn: l.to.name, ty: l.type, lag: Math.round((+l.lagWd || 0) * 10) / 10, back: es(l.to) < es(l.from) - 0.5 });
  let best = null; const starts = comp.length > 250 ? comp.slice().sort((a, b) => es(a) - es(b)).slice(0, 250) : comp;
  for (const s of starts) {
    const prev = new Map([[s, null]]), q = [s]; let found = null;
    for (let qi = 0; qi < q.length && !found; qi++) { const v = q[qi]; if (best && depthOf(prev, v) + 1 >= best.length) break;
      for (const l of out(v)) { if (l.to === s) { found = l; break; } if (!prev.has(l.to)) { prev.set(l.to, l); q.push(l.to); } } }
    if (found) { const path = [found]; let v = found.from; while (prev.get(v)) { const l = prev.get(v); path.unshift(l); v = l.from; } if (!best || path.length < best.length) best = path; if (best.length === 2) break; }
  }
  function depthOf(prev, v) { let d = 0; while (prev.get(v)) { d++; v = prev.get(v).from; } return d; }

  // greedy order: sinks to the end, sources to the front, else the activity with the largest out − in (earliest start on ties)
  const rem = new Set(comp), outd = new Map(), ind = new Map(); comp.forEach(t => { outd.set(t, 0); ind.set(t, 0); });
  comp.forEach(t => out(t).forEach(l => { outd.set(t, outd.get(t) + 1); ind.set(l.to, ind.get(l.to) + 1); }));
  const drop = t => { rem.delete(t); out(t).forEach(l => { if (rem.has(l.to)) ind.set(l.to, ind.get(l.to) - 1); }); (t.pre || []).forEach(l => { if (rem.has(l.from) && set.has(l.from)) outd.set(l.from, outd.get(l.from) - 1); }); };
  const s1 = [], s2 = [];
  while (rem.size) { let moved = true;
    while (moved) { moved = false; for (const t of [...rem]) { if (outd.get(t) === 0) { s2.unshift(t); drop(t); moved = true; } else if (ind.get(t) === 0) { s1.push(t); drop(t); moved = true; } } }
    if (!rem.size) break; let pick = null; for (const t of rem) { const d = outd.get(t) - ind.get(t); if (!pick || d > pick.d || (d === pick.d && es(t) < es(pick.t))) pick = { t, d }; } s1.push(pick.t); drop(pick.t); }
  const pos = new Map(); s1.concat(s2).forEach((t, i) => pos.set(t, i)); const breaks = [];
  comp.forEach(t => out(t).forEach(l => { if (pos.get(l.to) < pos.get(t)) breaks.push(L(l)); }));
  breaks.sort((a, b) => b.back - a.back);
  let cyc = best ? best.map(L) : []; { const bk = new Set(breaks.map(b => b.f + '>' + b.t)), j = cyc.findIndex(x => bk.has(x.f + '>' + x.t)); if (j >= 0 && j < cyc.length - 1) cyc = cyc.slice(j + 1).concat(cyc.slice(0, j + 1)); } // the link to remove closes the drawing
  const firstStart = comp.reduce((a, t) => Math.min(a, es(t)), 1e12);
  return { n: comp.length, cycle: cyc, breaks, codes: comp.map(t => t.code), start: firstStart < 1e12 ? firstStart : null, wbs: comp[0] && comp[0].wbsPath };
};
/* ---------- double assignments (v9.90): the same resource assigned more than once to one activity ----------
   P6 adds every assignment, so a second copy adds its budget again. E.dupAsg lists them; E.dedupAsg keeps the first copy of each
   (the earliest created) when the setting says to count each resource once. */
E.dupAsg = function (M) {
  if (M._dupRemoved) return M._dupRemoved; const by = new Map();
  for (const a of M.asg) { if (!a.task) continue; const k = a.task.id + '|' + a.rsrc; (by.get(k) || by.set(k, []).get(k)).push(a); }
  const pairs = []; let extraCost = 0, extraQty = 0;
  for (const [, v] of by) { if (v.length < 2) continue; const keep = v[0], ex = v.slice(1), c = ex.reduce((s, a) => s + (+a.cost || 0), 0), q = ex.reduce((s, a) => s + (+a.qty || 0), 0);
    pairs.push({ t: keep.task, rsrc: keep.rsrc, n: v.length, costs: v.map(a => +a.cost || 0), qtys: v.map(a => +a.qty || 0), extraCost: c, extraQty: q, same: v.every(a => Math.abs((+a.cost || 0) - (+keep.cost || 0)) < 0.01 && Math.abs((+a.qty || 0) - (+keep.qty || 0)) < 1e-6), extra: ex });
    extraCost += c; extraQty += q; }
  pairs.sort((a, b) => b.extraCost - a.extraCost || b.extraQty - a.extraQty);
  return { pairs, n: pairs.length, extraCost, extraQty, removed: false };
};
E.dedupAsg = function (M) {
  const D = E.dupAsg(M); if (!D.n) return D; const drop = new Set(D.pairs.flatMap(p => p.extra));
  M.asg = M.asg.filter(a => !drop.has(a)); for (const p of D.pairs) p.t.asg = (p.t.asg || []).filter(a => !drop.has(a));
  M._dupRemoved = Object.assign({}, D, { removed: true }); M._asgDays = null; return M._dupRemoved;
};
