/* ===== APP PART 51 (v9.81): Quick review – one filter bar (plot / building + contractor / package) for Cash flow and Manpower;
   cash flow in SAR or % of budget; budget by contractor; export menu (PNG as shown / SAR / % / both, Excel, CSV, copy).
   Saved settings: S.cfg.qkPlotSrc, S.cfg.qkGrpSrc (where the lists come from), S.cfg.qkCashUnit ('sar' | 'pct'). ===== */
function qFlt() {
  const q = S.qk.q; if (!S.qk.flt || S.qk.flt.M !== S.M) S.qk.flt = { M: S.M, plot: '', grp: '' };
  const F = S.qk.flt, ps = S.cfg.qkPlotSrc || 'auto', gs = S.cfg.qkGrpSrc || 'auto';
  if (!F.P || F.ps !== ps) { F.P = E.plotKeyer(S.M, ps); F.ps = ps; F.plots = null; }
  if (!F.G || F.gs !== gs) { F.G = E.grpKeyer(S.M, gs); F.gs = gs; F.grps = null; }
  const list = K => { const c = new Map(); S.M.tasks.forEach(t => { if (t.type === 'TT_WBS') return; const v = K.of(t); if (v) c.set(v, (c.get(v) || 0) + 1); }); return [...c.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); };
  if (!F.plots) F.plots = F.P.used === 'none' ? [] : list(F.P);
  if (!F.grps) F.grps = F.G.used === 'none' ? [] : list(F.G);
  if (F.plot && !F.plots.includes(F.plot)) F.plot = ''; if (F.grp && !F.grps.includes(F.grp)) F.grp = '';
  return F;
}
const qFltOn = () => { const F = qFlt(); return !!(F.plot || F.grp); };
const qFltKeep = t => { const F = qFlt(); return (!F.plot || F.P.of(t) === F.plot) && (!F.grp || F.G.of(t) === F.grp); };
const qFltKeepPlot = t => { const F = qFlt(); return !F.plot || F.P.of(t) === F.plot; };
const qFltLabel = () => { const F = qFlt(); return [F.grp || (F.grps.length ? 'all contractors' : ''), F.plot || (F.plots.length ? 'all plots' : '')].filter(Boolean).join(' · ') || 'whole project'; };
function qFltBar() {
  const F = qFlt(); if (F.plots.length < 2 && F.grps.length < 2 && !F.showSet) return `<div class="qflt qflt-none"><span class="hint">No plot / building or contractor / package found in this schedule – <a href="#" data-qfltset="1">choose where to read them from</a></span></div>`;
  const sel = (k, all, list, cur) => list.length > 1 ? `<label>${k === 'plot' ? 'Plot / building' : 'Contractor / package'} <select data-qflt="${k}"><option value="">${all}</option>${list.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(dtr(v, 60))}</option>`).join('')}</select></label>` : '';
  const src = (K, s) => K.used === 'none' ? 'none found' : `<b>${esc(K.label)}</b>${s === 'auto' ? ' (auto)' : ''}`;
  const set = F.showSet ? `<div class="qflt-set"><label>Plot / building from ${qFltSrcSel('qkPlotSrc')}</label><label>Contractor / package from ${qFltSrcSel('qkGrpSrc')}</label><small class="mut">Saved for all projects (also in Setup).</small></div>` : '';
  return `<div class="qflt${qFltOn() ? ' on' : ''}"><b>Filter</b>${sel('plot', 'All plots', F.plots, F.plot)}${sel('grp', 'All contractors', F.grps, F.grp)}${qFltOn() ? `<span class="qflt-pill">${esc(qFltLabel())}</span>` : ''}
    <span class="hint qflt-src">Contractor from ${src(F.G, F.gs)} · plot from ${src(F.P, F.ps)} – <a href="#" data-qfltset="1">change</a></span>${qFltOn() ? '<a href="#" class="qflt-clr" data-qfltclr="1">Clear filter</a>' : ''}${set}</div>`;
}
function qFltSrcOpts(kind) { const src = S.M ? E.plotSources(S.M) : [1, 2, 3, 4, 5].map(l => ({ key: 'wbs:' + l, label: 'WBS level ' + l, n: '', ex: [] }));
  return [['auto', kind === 'qkGrpSrc' ? 'Auto (activity code named contractor / package / responsibility)' : 'Auto (activity code or WBS level that names plots / buildings)'], ...src.map(x => [x.key, x.label + (x.n ? ' – ' + x.n + ' values, e.g. ' + x.ex.slice(0, 2).join(', ') : '')]), ['none', 'Do not split']].map(([v, t]) => [v, dtr(t, 90)]); }
function qFltSrcSel(key) { const cur = S.cfg[key] || 'auto', o = qFltSrcOpts(key); if (!o.some(x => x[0] === cur)) o.splice(1, 0, [cur, cur]);
  return `<select data-qfltsrc="${key}">${o.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`; }

/* ---------- cash flow ---------- */
const qMeas = q => { const m = {}; q.res.forEach(r => { m[r.id] = r.measure; }); return m; };
const QC_BASIS = { bud: 'Budgeted', rem: 'Remaining', ar: 'Actual + remaining' };
const qcHasProg = () => S.M.tasks.some(t => t.type !== 'TT_WBS' && t.status && t.status !== 'TK_NotStart');
const qcBasis = () => { const b = S.cfg.qkCashBasis || 'bud'; return b !== 'bud' && !qcHasProg() ? 'bud' : (QC_BASIS[b] ? b : 'bud'); };
const qcUnit = () => ['sar', 'units', 'pct'].includes(S.cfg.qkCashUnit) ? S.cfg.qkCashUnit : 'sar';
function qCashV(whole, basis, val) {
  const q = S.qk.q, F = qFlt(); basis = basis || qcBasis(); val = val || (qcUnit() === 'units' ? 'units' : 'sar');
  const key = [whole ? 'whole' : [F.plot, F.grp].join('|'), F.ps, F.gs, q.res.map(r => r.measure).join(), basis, val].join('|');
  F.cv = F.cv || {}; if (F.cv[key] && F.cv[key].q === q) return F.cv[key].V;
  const allBud = whole && basis === 'bud' ? null : qCashV(true, 'bud', val).budTot;
  const V = E.cashView(S.M, q, { meas: qMeas(q), basis, val, allBud, keep: whole ? () => true : qFltKeep, grpOf: F.grps.length > 1 ? F.G.of : null, keepGrp: whole ? () => true : qFltKeepPlot });
  F.cv[key] = { q, V }; return V;
}
const QC_M = { lab: v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(Math.round(v)), fmt: v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(Math.round(v)) };
const QC_P = { lab: v => (v >= 10 ? v.toFixed(0) : v.toFixed(1)) + '%', fmt: v => (Math.round(v * 10) / 10) + '%' };
const qcMonths = (V, b) => (b || V.basis) === 'rem' && V.dd != null ? V.months.filter(m => m.ym >= E.ym(V.dd)) : V.months;
const qcMoney = (V, v) => V.units ? fmtN(Math.round(v)) + ' units' : 'SAR ' + fmtN(Math.round(v));
function qCashVSVG(V, unit, w, h) { const q = S.qk.q, b = V.basis, who = qFltOn() ? qFltLabel() : '', pct = unit === 'pct', Fm = pct ? QC_P : QC_M, ms = qcMonths(V, b);
  if (b === 'ar') return qBarSVG(ms, [{ key: pct ? 'actP' : 'act', color: '#64748b', label: 'Actual to date' }, { key: pct ? 'remP' : 'rem', color: '#b45309', label: 'Remaining (forecast)' }], { key: 'cumPct', color: '#1b2a41', label: 'Cumulative % at completion' },
    Object.assign({ stack: 1, ghost: { key: pct ? 'budP' : 'bud', color: '#0b7a75', label: 'Budget (baseline)' }, line3: { key: 'budCumPct', color: '#0b7a75', label: 'Baseline cumulative %' }, dd: V.dd, w, h }, Fm));
  const lbl = (who ? who + ' – ' : '') + (b === 'rem' ? 'remaining ' : 'budgeted ') + (pct ? 'monthly % of the total' : V.units ? 'units per month' : 'cost per month (SAR)');
  return qBarSVG(ms, [{ key: pct ? 'pct' : 'cost', color: b === 'rem' ? '#b45309' : '#0b7a75', label: lbl.charAt(0).toUpperCase() + lbl.slice(1) }], { key: 'cumPct', color: '#1b2a41', label: 'Cumulative % of ' + (b === 'rem' ? 'the remaining' : who ? 'this budget' : 'budget') }, Object.assign({ marks: b === 'bud' ? (q.load && q.load.marks) || [] : [], dd: b === 'rem' ? V.dd : null, w, h }, Fm)); }
// a picture with its own title, filter and data date
function qCashPic(V, units) {
  const q = S.qk.q, W = 1060, parts = units.map(u => qCashVSVG(V, u)), hh = 380, top = 64, H = top + parts.length * hh + 10;
  const inner = parts.map((s, i) => `<g transform="translate(0,${top + i * hh})">${s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g>`).join('');
  const what = QC_BASIS[V.basis].toLowerCase() + (V.units ? ' units' : ' cost') + ' by month', tot = V.basis === 'ar' ? 'actual ' + qcMoney(V, V.actTot) + ' · remaining ' + qcMoney(V, V.remTot) : 'total ' + qcMoney(V, V.total);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>
    <text x="16" y="26" font-size="16" font-weight="700" fill="#1b2a41">${esc((S.cfg.projectName || 'Project') + ' – ' + what)}</text>
    <text x="16" y="46" font-size="12" fill="#5b6b7b">${esc(qFltLabel() + ' · ' + (units.length > 1 ? 'values and %' : units[0] === 'pct' ? '%' : V.units ? 'units' : 'SAR') + ' · ' + tot + ' · data date ' + E.fmtDate(q.over.dataDate))}</text>
    <text x="${W - 16}" y="26" text-anchor="end" font-size="11" fill="#5b6b7b">Baseline Review Tool v${esc(E.VERSION || '')}</text>${inner}</svg>`;
}
// monthly figures for the table, CSV and Excel (percentages as numbers 0–100)
function qcTable(V) { const u = V.units ? 'units' : 'SAR', b = V.basis, ms = qcMonths(V, b);
  if (b === 'ar') return { cols: ['Month', 'Budget (' + u + ')', 'Actual (' + u + ')', 'Remaining (' + u + ')', 'Actual + remaining (' + u + ')', 'Cumulative %', 'Baseline cumulative %'], pc: [5, 6], rows: ms.map(m => [fmtM(m.ym), m.bud, m.act, m.rem, m.cost, m.cumPct, m.budCumPct]) };
  return { cols: ['Month', QC_BASIS[b] + ' (' + u + ')', '% of total', 'Cumulative (' + u + ')', 'Cumulative %'], pc: [2, 4], rows: ms.map(m => [fmtM(m.ym), m.cost, m.pct, m.cum, m.cumPct]) }; }
/* v9.90: a resource assigned twice to an activity adds its budget again (as in P6) – say so above the cash flow */
function qDupNote() {
  const M = S.M; if (!M) return ''; let D; try { D = E.dupAsg(M); } catch (e) { return ''; } if (!D.n) return '';
  const money = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), tot = M.asg.reduce((s, a) => s + (+a.cost || 0), 0);
  return `<section class="card qdup" style="border-left:5px solid ${D.removed ? '#2e8b57' : '#c0392b'}"><b>${D.removed ? '✓' : '⚠'} ${D.n} activit${D.n > 1 ? 'ies carry' : 'y carries'} the same resource more than once.</b> ${D.removed ? `The extra copies (${money(D.extraCost)}) were removed when the file was read: the budget below is ${money(tot)}; the file itself holds ${money(tot + D.extraCost)}.` : `The extra copies add <b>${money(D.extraCost)}</b> to this budget (${money(tot)} in the file, ${money(tot - D.extraCost)} without them). If P6 shows the lower figure, the XER was exported from another copy or state of the project.`}
  <details style="margin-top:6px"><summary>Show the ${Math.min(D.n, 200)} activities${D.n > 200 ? ' with the largest extra' : ''}</summary>${qtbl(['Activity ID', 'Activity', 'Resource', 'Copies', 'Extra budget'], D.pairs.slice(0, 200).map(p => `<tr><td>${esc(p.t.code)}</td><td>${esc(p.t.name)}</td><td>${esc((M.rsrc[p.rsrc] || {}).name || p.rsrc)}</td><td>${p.costs.map(money).join(' + ')}${p.same ? '' : ' <b class="bad">differ</b>'}</td><td class="n">${money(p.extraCost)}</td></tr>`), { num: [4], h: 300 })}</details>
  <p class="hint" style="margin:6px 0 0">Project setup › "Resource assigned twice to the same activity": count every copy (as P6 does) or once. Applies to files read after the change. Full review: check R8.</p></section>`;
}
function qCash(q) {
  const c = q.cash, F = qFlt(), unit = qcUnit(), basis = qcBasis(), on = qFltOn(), prog = qcHasProg();
  const sel = (r) => `<select data-qmeas="${r.id}">${[['cost', 'Cost'], ['units', 'Units as SAR'], ['exclude', 'Exclude']].map(([v, t]) => `<option value="${v}" ${r.measure === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const resRows = q.res.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.typeName)}</td>${qtd(fmtN(r.tasks), 1)}${qtd(fmtN(r.qty), 1)}${qtd(fmtN(Math.round(r.cost)), 1)}${qtd(sel(r))}</tr>`);
  let h = qFltBar() + qDupNote() + qCashPick(q) + (on ? '<p class="hint" style="margin:0 0 6px">The loading profile below is for the whole project; the chart and tables further down follow the filter.</p>' : '') + qLoadCard(q);
  if (c.none) return h + `<section class="card" id="qc-chart"><h2>Budgeted cost by month</h2><p class="bad"><b>No budgeted cost was found.</b> Every resource assignment has a cost of zero. If the budget is carried as <i>units</i> on a cost resource (price 0), choose “Units as SAR” for that resource below.</p></section>
    <section class="card"><h2>Which resources make up the budget?</h2>${qtbl(['Resource', 'Type', 'Activities', 'Units', 'Cost (SAR)', 'Use for cash flow'], resRows, { num: [2, 3, 4], h: 300 })}</section>`;
  const X = qCashV(); S.qk.cashX = X; const word = X.units ? 'units' : 'cost', M$ = v => qcMoney(X, v), dd = X.dd != null ? E.fmtDate(X.dd) : '';
  const sub = basis === 'bud' ? 'from the baseline (target) dates, spread over each activity\'s working days' : basis === 'rem' ? 'remaining ' + word + ' from the data date (' + dd + '), spread over the forecast dates' : 'actual to date, then remaining on the forecast dates, against the baseline budget';
  const bb = k => `<button class="${basis === k ? 'on' : ''}" data-qcb="${k}" ${k !== 'bud' && !prog ? 'disabled title="Needs a progress update (actual and remaining values)"' : ''}>${QC_BASIS[k]}</button>`;
  h += `<section class="card" id="qc-chart"><h2 class="qc-h">${QC_BASIS[basis]} ${word} by month <small>${sub}${on ? ' · <b>' + esc(qFltLabel()) + '</b>' : ''}</small>
    <span class="qc-tools"><span class="hint">Show</span><span class="ql-seg sm">${bb('bud')}${bb('rem')}${bb('ar')}</span><span class="hint">in</span><span class="ql-seg sm"><button class="${unit === 'sar' ? 'on' : ''}" data-qcu="sar">SAR</button><button class="${unit === 'units' ? 'on' : ''}" data-qcu="units" title="The resource's own units (e.g. weightage, hours)">Units</button><button class="${unit === 'pct' ? 'on' : ''}" data-qcu="pct">%</button></span><span class="qc-exp"><button class="btn sm primary" data-qcx="1">Export ▾</button>${S.qk.cxOpen ? qCashMenu() : ''}</span></span></h2>`;
  const pk = X.peak ? fmtM(X.peak.ym) + ' · ' + (unit === 'pct' ? X.peak.pct.toFixed(1) + ' %' : M$(X.peak.cost)) : '–', ofB = v => X.budTot ? ' · <b>' + (v / X.budTot * 100).toFixed(0) + ' %</b> of budget' : '';
  let kv;
  if (basis === 'rem') { const left = Math.max(1, X.monthsLeft), ratio = X.bestAct && X.peak ? X.peak.cost / X.bestAct.v : 0;
    kv = `<span>Remaining <b>${M$(X.remTot)}</b>${ofB(X.remTot)}</span><span>Months left <b>${X.monthsLeft}</b></span><span>Busiest month <b>${pk}</b></span><span>Needed per month <b>${M$(X.remTot / left)}</b> <small class="mut">(average)</small></span>${X.bestAct ? `<span>Best month so far <b>${fmtM(X.bestAct.ym)} · ${M$(X.bestAct.v)}</b></span>` : ''}${ratio > 1.5 ? `<span class="bad">${fmtM(X.peak.ym)} needs <b>${ratio.toFixed(1)}×</b> the best month achieved</span>` : ''}`; }
  else if (basis === 'ar') { const late = X.forecastFinish && X.baselineFinish && X.forecastFinish > X.baselineFinish, eac = X.actTot + X.remTot;
    kv = `<span>Actual to date <b>${M$(X.actTot)}</b>${ofB(X.actTot)}</span><span>Planned to date <b>${M$(X.planDD)}</b>${ofB(X.planDD)}</span><span>Remaining <b>${M$(X.remTot)}</b></span><span>At completion <b>${M$(eac)}</b> <small class="${Math.abs(eac - X.budTot) > X.budTot * 0.005 ? 'bad' : 'mut'}">(budget ${M$(X.budTot)})</small></span><span>Forecast finish <b class="${late ? 'bad' : ''}">${X.forecastFinish ? fmtM(X.forecastFinish) : '–'}</b> <small class="mut">(baseline ${X.baselineFinish ? fmtM(X.baselineFinish) : '–'})</small></span>`; }
  else kv = `<span>${on ? 'Selection budget' : 'Total budget'} <b>${M$(X.total)}</b>${on ? ' · <b>' + X.share.toFixed(0) + ' %</b> of total' : ''}</span><span>Months <b>${X.monthsActive}</b></span><span>First half of time <b>${X.firstHalfPct.toFixed(0)}%</b></span><span>Peak month <b>${pk}</b></span>${!on && !X.units && c.contract ? `<span>Contract value <b>SAR ${fmtN(c.contract)}</b></span><span>Difference <b class="${Math.abs(c.total - c.contract) / c.contract * 100 > (S.cfg.costTol || 0.1) ? 'bad' : 'ok'}">${fmtN(Math.round(c.total - c.contract))}</b></span>` : ''}`;
  h += `<div class="kv">${kv}</div><div class="dg" style="margin-top:12px">${X.total > 0 ? qCashVSVG(X, unit) : '<p class="hint">Nothing ' + (basis === 'rem' ? 'remaining' : 'budgeted') + ' in this selection.</p>'}</div>`;
  h += `<p class="hint">Used for the budget: ${c.usedMeasures.length ? esc(c.usedMeasures.join(', ')) : 'nothing'}.${basis !== 'bud' ? ' Actual and remaining come from the XER (actual / remaining cost or units); where remaining is blank, budget − actual is used.' : ''} ${c.zeroCostTasks} of ${q.over.nonMile} activities carry no budget (whole project).${c.noSpan ? ' ' + c.noSpan + ' assignments had no dates and were skipped.' : ''}${!prog ? ' Remaining and Actual + remaining need a progress update.' : ''}</p></section>`;
  // by contractor / package
  if (F.grps.length > 1) { const W0 = qCashV(), all = qCashV(true), G = (F.plot ? W0 : all).rows, tot = G.reduce((s, r) => s + r.total, 0), u = X.units ? 'units' : 'SAR';
    h += `<section class="card"><h2>${QC_BASIS[basis]} by contractor / package <small>click a row to filter${F.plot ? ' · ' + esc(F.plot) : ' · all plots'}</small></h2>${qtbl(['Contractor / package', QC_BASIS[basis] + ' (' + u + ')', 'Share of total', 'Start → finish', 'Peak month', ...(basis === 'bud' ? ['Spent by half time'] : [])], G.map(r => `<tr class="${r.name === F.grp ? 'qmv-on' : ''}" data-qcg="${esc(r.name)}" style="cursor:pointer"><td>${esc(r.name)}</td>${qtd(fmtN(Math.round(r.total)), 1)}<td><span class="qmv-bar" style="width:${Math.max(2, Math.round(r.total / Math.max(1, tot) * 220))}px;background:${basis === 'bud' ? '#0b7a75' : '#b45309'}"></span> <small class="mut">${(r.total / Math.max(1, tot) * 100).toFixed(0)} %</small></td><td class="nw">${fmtM(E.ym(r.first))} → ${fmtM(E.ym(r.last))}</td><td class="n nw">${r.peak ? fmtM(r.peak.ym) + ' · ' + QC_M.lab(r.peak.v) : '–'}</td>${basis === 'bud' ? qtd(r.halfPct.toFixed(0) + ' %', 1) : ''}</tr>`).concat(`<tr><td><b>Total</b></td>${qtd('<b>' + fmtN(Math.round(tot)) + '</b>', 1)}<td>100 %</td><td></td><td></td>${basis === 'bud' ? qtd(((F.plot ? W0 : all).firstHalfPct).toFixed(0) + ' %', 1) : ''}</tr>`), { num: [1, 4, 5], h: 340 })}
      <p class="hint">${basis === 'bud' ? '“Spent by half time” = share of each budget falling in the first half of the project time – low values are back-loaded. ' : basis === 'rem' ? 'Remaining from the data date on the forecast dates. ' : 'Actual to date plus remaining. '}${G.some(r => r.name === 'Other / not coded') ? '“Other / not coded” = activities without a ' + esc(F.G.label.replace(/^Activity code: /, '')) + ' value.' : ''}</p></section>`; }
  h += `<section class="card"><h2>Which resources make up the budget?</h2><p class="hint">Advanced: combine several resources. The resource picked under <b>Cash flow based on</b> sets these choices; change one here to build a combination. The progress-weight resource is left out so the budget is not counted twice.</p>${qtbl(['Resource', 'Type', 'Activities', 'Units', 'Cost (SAR)', 'Use for cash flow'], resRows, { num: [2, 3, 4], h: 300 })}</section>`;
  const T = qcTable(X); h += `<section class="card"><h2>Monthly table <small>${QC_BASIS[basis].toLowerCase()} ${word}${on ? ' · ' + esc(qFltLabel()) : ''}</small></h2>${qtbl(T.cols, T.rows.map(r => '<tr>' + r.map((v, i) => i === 0 ? `<td>${v}</td>` : qtd(T.pc.includes(i) ? v.toFixed(1) + '%' : fmtN(Math.round(v)), 1)).join('') + '</tr>'), { num: T.cols.map((_, i) => i).slice(1), h: 360 })}</section>`;
  return h;
}
function qCashMenu() { const o = S.qk.cxo || (S.qk.cxo = { pic: 'shown', xlsx: true, csv: false, copy: false, flt: true }), on = qFltOn();
  const r = (v, t, d) => `<label class="qc-opt"><input type="radio" name="qcpic" value="${v}" ${o.pic === v ? 'checked' : ''} data-qco="pic"><span><b>${t}</b>${d ? '<small>' + d + '</small>' : ''}</span></label>`;
  const c = (k, t, d) => `<label class="qc-opt"><input type="checkbox" ${o[k] ? 'checked' : ''} data-qco="${k}"><span><b>${t}</b>${d ? '<small>' + d + '</small>' : ''}</span></label>`;
  return `<div class="qc-menu"><h4>Chart (picture)</h4>${r('shown', 'PNG – as shown (' + QC_BASIS[qcBasis()] + ', ' + ({ sar: 'SAR', units: 'units', pct: '%' })[qcUnit()] + ')', 'With title, filter and data date')}${r('sar', 'PNG – in values (' + (qcUnit() === 'units' ? 'units' : 'SAR') + ')')}${r('pct', 'PNG – in %')}${r('both', 'PNG – both', 'Values above, % below')}${r('none', 'No picture')}
    <h4>Figures</h4>${c('xlsx', 'Excel workbook', 'Monthly (' + QC_BASIS[qcBasis()].toLowerCase() + ': values, %, cumulative) · ' + (qFlt().grps.length > 1 ? 'by contractor × month in SAR and in % · ' : '') + 'summary · the chart')}${c('csv', 'CSV – monthly figures', 'The monthly table as shown')}${c('copy', 'Copy monthly table to clipboard', 'Paste into Excel or an email')}
    <div class="qc-foot"><label class="qc-opt"><input type="checkbox" ${o.flt && on ? 'checked' : ''} ${on ? '' : 'disabled'} data-qco="flt"><span>Apply current filter${on ? ' (' + esc(qFltLabel()) + ')' : ' (none set)'}</span></label><button class="btn primary sm" data-qcgo="1">Export</button></div></div>`; }
async function qCashExport() {
  const q = S.qk.q, o = S.qk.cxo, useF = o.flt && qFltOn(), F = qFlt(), X = useF ? qCashV() : qCashV(true), unit = qcUnit(), val = X.units ? 'units' : 'sar';
  const tag = useF ? '_' + qFltLabel().replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') : '', base = (S.cfg.projectName || 'Project').replace(/[^\w-]+/g, '_') + '_cash_flow_' + X.basis + (X.units ? '_units' : '') + tag + '_v' + (E.VERSION || '');
  const flt = S.qk.flt; const keep = [flt.plot, flt.grp]; if (!useF) { flt.plot = ''; flt.grp = ''; }
  try {
    const units = o.pic === 'both' ? [val, 'pct'] : o.pic === 'shown' ? [unit] : o.pic === 'none' ? [] : [o.pic === 'sar' ? val : o.pic];
    if (units.length) download(await svgToPng(qCashPic(X, units), 2), base + '.png');
    const T = qcTable(X), csvRows = T.rows.map(r => r.map((v, i) => i === 0 ? v : T.pc.includes(i) ? Math.round(v * 100) / 100 : Math.round(v)));
    if (o.csv) download(new Blob(['﻿' + T.cols.join(',') + '\n' + csvRows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }), base + '.csv');
    if (o.copy) { const t = T.cols.join('\t') + '\n' + csvRows.map(r => r.join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Monthly table copied', 'ok'); } catch (e) { toast('Copy was blocked by the browser – use CSV instead', 'bad'); } }
    if (o.xlsx) {
      const XL = await lib('exceljs'), wb = new XL.Workbook(), info = 'Project: ' + (S.cfg.projectName || '') + '   |   File: ' + (S.xerName || '') + '   |   Data date: ' + E.fmtDate(q.over.dataDate) + '   |   Filter: ' + qFltLabel() + '   |   ' + QC_BASIS[X.basis] + (X.units ? ' (units)' : ' (SAR)') + '   |   Baseline Review Tool v' + (E.VERSION || '');
      const head = (ws, title, cols, widths) => { ws.addRow([title]).font = { bold: true, size: 14 }; ws.addRow([info]).font = { color: { argb: 'FF5B6B7B' }, size: 9 }; ws.addRow([]); const h = ws.addRow(cols); h.eachCell(cl => { cl.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; }); ws.views = [{ state: 'frozen', ySplit: 4, xSplit: 1 }]; widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; }); };
      const m = wb.addWorksheet('Monthly'); head(m, QC_BASIS[X.basis] + (X.units ? ' units' : ' cost') + ' by month – ' + qFltLabel(), T.cols, T.cols.map((c, i) => i ? 18 : 12));
      T.rows.forEach(r => m.addRow(r.map((v, i) => i === 0 ? v : T.pc.includes(i) ? v / 100 : Math.round(v))));
      m.addRow(['Total', ...T.cols.slice(1).map((c, i) => T.pc.includes(i + 1) ? '' : Math.round(T.rows.reduce((s, r) => s + (/^Cumulative/.test(c) ? 0 : r[i + 1]), 0)) || '')]).font = { bold: true };
      T.cols.forEach((c, i) => { if (i) m.getColumn(i + 1).numFmt = T.pc.includes(i) ? '0.0%' : '#,##0'; });
      try { const png = await svgToPng(qCashPic(X, units.length ? units : [unit]), 2); const id = wb.addImage({ buffer: await png.arrayBuffer(), extension: 'png' }); m.addImage(id, { tl: { col: T.cols.length + 1, row: 3 }, ext: { width: 820, height: units.length > 1 ? 640 : 350 } }); } catch (e) { }
      const G = F.grps.length > 1 ? (useF ? qCashV() : qCashV(true)).rows : [];
      if (G.length) { const yms = X.months.map(x => x.ym);
        for (const [nm, pct] of [['By contractor (' + (X.units ? 'units' : 'SAR') + ')', false], ['By contractor (%)', true]]) { const s = wb.addWorksheet(nm); head(s, QC_BASIS[X.basis] + ' by contractor / package and month' + (pct ? ' – % of each row' : X.units ? ' – units' : ' – SAR'), ['Contractor / package', ...yms.map(fmtM), 'Total'], [34, ...yms.map(() => 11), 14]);
          G.forEach(r => { s.addRow([r.name, ...yms.map(k => pct ? (r.mon.get(k) || 0) / r.total : Math.round(r.mon.get(k) || 0)), pct ? 1 : Math.round(r.total)]); });
          if (!pct) { const t = s.addRow(['Total', ...yms.map(k => Math.round(G.reduce((a, r) => a + (r.mon.get(k) || 0), 0))), Math.round(G.reduce((a, r) => a + r.total, 0))]); t.font = { bold: true }; }
          for (let i = 2; i <= yms.length + 2; i++) s.getColumn(i).numFmt = pct ? '0.0%' : '#,##0'; }
        const su = wb.addWorksheet('Summary'), tot = G.reduce((a, r) => a + r.total, 0); head(su, QC_BASIS[X.basis] + ' by contractor / package', ['Contractor / package', QC_BASIS[X.basis] + (X.units ? ' (units)' : ' (SAR)'), 'Share of total', 'Start', 'Finish', 'Peak month', 'Peak month' + (X.units ? ' (units)' : ' (SAR)'), 'Spent by half time'], [34, 18, 14, 11, 11, 12, 18, 18]);
        G.forEach(r => su.addRow([r.name, Math.round(r.total), r.total / tot, fmtM(E.ym(r.first)), fmtM(E.ym(r.last)), r.peak ? fmtM(r.peak.ym) : '', r.peak ? Math.round(r.peak.v) : '', r.halfPct / 100]));
        su.addRow(['Total', Math.round(tot), 1]).font = { bold: true }; su.getColumn(2).numFmt = '#,##0'; su.getColumn(7).numFmt = '#,##0'; su.getColumn(3).numFmt = '0.0%'; su.getColumn(8).numFmt = '0.0%'; }
      download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), base + '.xlsx'); }
    toast('Exported', 'ok');
  } finally { flt.plot = keep[0]; flt.grp = keep[1]; }
}
function qFltRedraw() { S.qk.cxOpen = false; qRenderTab(); }
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !S.qk || !S.qk.q) return;
  if (t.dataset.qflt) { const F = qFlt(); F[t.dataset.qflt] = t.value; qFltRedraw(); }
  else if (t.dataset.qfltsrc) { S.cfg[t.dataset.qfltsrc] = t.value; if (typeof autosave === 'function') autosave(); const F = qFlt(); F.cv = {}; if (S.qk.mv) S.qk.mv.cache = null; qFltRedraw(); }
  else if (t.dataset.qco) { const o = S.qk.cxo; if (t.dataset.qco === 'pic') o.pic = t.value; else o[t.dataset.qco] = t.checked; } });
document.addEventListener('click', e => { const t = e.target.closest('[data-qfltset],[data-qfltclr],[data-qcb],[data-qcu],[data-qcx],[data-qcgo],[data-qcg]'); if (!t || !S.qk || !S.qk.q) return;
  if (t.dataset.qfltset) { e.preventDefault(); const F = qFlt(); F.showSet = !F.showSet; qFltRedraw(); }
  else if (t.dataset.qfltclr) { e.preventDefault(); const F = qFlt(); F.plot = ''; F.grp = ''; qFltRedraw(); }
  else if (t.dataset.qcb) { S.cfg.qkCashBasis = t.dataset.qcb; if (typeof autosave === 'function') autosave(); qFltRedraw(); }
  else if (t.dataset.qcu) { S.cfg.qkCashUnit = t.dataset.qcu; if (typeof autosave === 'function') autosave(); qFltRedraw(); }
  else if (t.dataset.qcx) { S.qk.cxOpen = !S.qk.cxOpen; const k = S.qk.cxOpen; qRenderTab(); S.qk.cxOpen = k; }
  else if (t.dataset.qcgo) { qCashExport().catch(err => { console.error(err); toast('Export failed: ' + err.message, 'bad'); }); S.qk.cxOpen = false; const m = document.querySelector('.qc-menu'); if (m) m.remove(); }
  else if (t.dataset.qcg) { const F = qFlt(); F.grp = F.grp === t.dataset.qcg ? '' : t.dataset.qcg; qFltRedraw(); } });
