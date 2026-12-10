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
function qCashV(whole) {
  const q = S.qk.q, F = qFlt(), key = whole ? 'whole' : [F.plot, F.grp, F.ps, F.gs, q.res.map(r => r.measure).join()].join('|');
  F.cv = F.cv || {}; if (F.cv[key] && F.cv[key].q === q) return F.cv[key].V;
  const V = E.cashView(S.M, q, { meas: qMeas(q), keep: whole ? () => true : qFltKeep, grpOf: F.grps.length > 1 ? F.G.of : null, keepGrp: whole ? () => true : qFltKeepPlot });
  F.cv[key] = { q, V }; return V;
}
const QC_M = { lab: v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(Math.round(v)), fmt: v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(Math.round(v)) };
const QC_P = { lab: v => (v >= 10 ? v.toFixed(0) : v.toFixed(1)) + '%', fmt: v => (Math.round(v * 10) / 10) + '%' };
function qCashVSVG(V, unit, w, h) { const q = S.qk.q, who = qFltOn() ? qFltLabel() : '';
  const ser = unit === 'pct' ? [{ key: 'pct', color: '#0b7a75', label: (who ? who + ' – ' : '') + 'monthly % of ' + (who ? 'its' : 'the') + ' budget' }] : [{ key: 'cost', color: '#0b7a75', label: (who ? who + ' – ' : '') + 'monthly budgeted cost (SAR)' }];
  return qBarSVG(V.months, ser, { key: 'cumPct', color: '#1b2a41', label: 'Cumulative % of ' + (who ? 'this budget' : 'budget') }, Object.assign({ marks: (q.load && q.load.marks) || [], w, h }, unit === 'pct' ? QC_P : QC_M)); }
// a picture with its own title, filter and data date
function qCashPic(V, units) {
  const q = S.qk.q, W = 1060, parts = units.map(u => qCashVSVG(V, u)), hh = 380, top = 64, H = top + parts.length * hh + 10;
  const inner = parts.map((s, i) => `<g transform="translate(0,${top + i * hh})">${s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>
    <text x="16" y="26" font-size="16" font-weight="700" fill="#1b2a41">${esc((S.cfg.projectName || 'Project') + ' – budgeted cost by month')}</text>
    <text x="16" y="46" font-size="12" fill="#5b6b7b">${esc(qFltLabel() + ' · ' + (units.length > 1 ? 'SAR and % of budget' : units[0] === 'pct' ? '% of budget' : 'SAR') + ' · total SAR ' + fmtN(Math.round(V.total)) + ' · data date ' + E.fmtDate(q.over.dataDate))}</text>
    <text x="${W - 16}" y="26" text-anchor="end" font-size="11" fill="#5b6b7b">Baseline Review Tool v${esc(E.VERSION || '')}</text>${inner}</svg>`;
}
function qCash(q) {
  const c = q.cash, F = qFlt(), unit = S.cfg.qkCashUnit === 'pct' ? 'pct' : 'sar', on = qFltOn();
  const sel = (r) => `<select data-qmeas="${r.id}">${[['cost', 'Cost'], ['units', 'Units as SAR'], ['exclude', 'Exclude']].map(([v, t]) => `<option value="${v}" ${r.measure === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const resRows = q.res.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.typeName)}</td>${qtd(fmtN(r.tasks), 1)}${qtd(fmtN(r.qty), 1)}${qtd(fmtN(Math.round(r.cost)), 1)}${qtd(sel(r))}</tr>`);
  let h = qFltBar() + qCashPick(q) + (on ? '<p class="hint" style="margin:0 0 6px">The loading profile below is for the whole project; the chart and tables further down follow the filter.</p>' : '') + qLoadCard(q);
  h += `<section class="card" id="qc-chart"><h2 class="qc-h">Budgeted cost by month <small>from the baseline (target) dates, spread over each activity's working days${on ? ' · <b>' + esc(qFltLabel()) + '</b>' : ''}</small>`;
  if (c.none) return h + `</h2><p class="bad"><b>No budgeted cost was found.</b> Every resource assignment has a cost of zero. If the budget is carried as <i>units</i> on a cost resource (price 0), choose “Units as SAR” for that resource below.</p></section>
    <section class="card"><h2>Which resources make up the budget?</h2>${qtbl(['Resource', 'Type', 'Activities', 'Units', 'Cost (SAR)', 'Use for cash flow'], resRows, { num: [2, 3, 4], h: 300 })}</section>`;
  const V = on ? qCashV() : null, X = V || { months: c.months.map(m => Object.assign(m, { pct: c.total ? m.cost / c.total * 100 : 0 })), total: c.total, firstHalfPct: c.firstHalfPct, peak: c.peak ? { ym: c.peak.ym, cost: c.peak.cost, pct: c.total ? c.peak.cost / c.total * 100 : 0 } : null, monthsActive: c.months.length, share: 100 };
  S.qk.cashX = X;
  h += `<span class="qc-tools"><span class="hint">Show</span><span class="ql-seg sm"><button class="${unit === 'sar' ? 'on' : ''}" data-qcu="sar">SAR</button><button class="${unit === 'pct' ? 'on' : ''}" data-qcu="pct">% of budget</button></span><span class="qc-exp"><button class="btn sm primary" data-qcx="1">Export ▾</button>${S.qk.cxOpen ? qCashMenu() : ''}</span></span></h2>`;
  const pk = X.peak ? fmtM(X.peak.ym) + ' · ' + (unit === 'pct' ? X.peak.pct.toFixed(1) + ' %' : 'SAR ' + fmtN(Math.round(X.peak.cost))) : '–';
  h += `<div class="kv"><span>${on ? 'Selection budget' : 'Total budget'} <b>SAR ${fmtN(Math.round(X.total))}</b>${on ? ' · <b>' + X.share.toFixed(0) + ' %</b> of total' : ''}</span><span>Months <b>${X.monthsActive}</b></span><span>First half of time <b>${X.firstHalfPct.toFixed(0)}%</b></span><span>Peak month <b>${pk}</b></span>${!on && c.contract ? `<span>Contract value <b>SAR ${fmtN(c.contract)}</b></span><span>Difference <b class="${Math.abs(c.total - c.contract) / c.contract * 100 > (S.cfg.costTol || 0.1) ? 'bad' : 'ok'}">${fmtN(Math.round(c.total - c.contract))}</b></span>` : ''}</div>
  <div class="dg" style="margin-top:12px">${X.total > 0 ? qCashVSVG(X, unit) : '<p class="hint">No budget in this selection.</p>'}</div>`;
  h += `<p class="hint">Used for the budget: ${c.usedMeasures.length ? esc(c.usedMeasures.join(', ')) : 'nothing'}. ${c.zeroCostTasks} of ${q.over.nonMile} activities carry no budget (whole project).${c.noSpan ? ' ' + c.noSpan + ' assignments had no dates and were skipped.' : ''}</p></section>`;
  // budget by contractor / package
  if (F.grps.length > 1) { const W0 = qCashV(); const all = qCashV(true), G = (F.plot ? W0 : all).rows, tot = G.reduce((s, r) => s + r.total, 0);
    h += `<section class="card"><h2>Budget by contractor / package <small>click a row to filter${F.plot ? ' · ' + esc(F.plot) : ' · all plots'}</small></h2>${qtbl(['Contractor / package', 'Budget (SAR)', 'Share of total', 'Start → finish', 'Peak month', 'Spent by half time'], G.map(r => `<tr class="${r.name === F.grp ? 'qmv-on' : ''}" data-qcg="${esc(r.name)}" style="cursor:pointer"><td>${esc(r.name)}</td>${qtd(fmtN(Math.round(r.total)), 1)}<td><span class="qmv-bar" style="width:${Math.max(2, Math.round(r.total / Math.max(1, tot) * 220))}px;background:#0b7a75"></span> <small class="mut">${(r.total / Math.max(1, tot) * 100).toFixed(0)} %</small></td><td class="nw">${fmtM(E.ym(r.first))} → ${fmtM(E.ym(r.last))}</td><td class="n nw">${r.peak ? fmtM(r.peak.ym) + ' · ' + QC_M.lab(r.peak.v) : '–'}</td>${qtd(r.halfPct.toFixed(0) + ' %', 1)}</tr>`).concat(`<tr><td><b>Total</b></td>${qtd('<b>' + fmtN(Math.round(tot)) + '</b>', 1)}<td>100 %</td><td></td><td></td>${qtd(((F.plot ? W0 : all).firstHalfPct).toFixed(0) + ' %', 1)}</tr>`), { num: [1, 4, 5], h: 340 })}
      <p class="hint">“Spent by half time” = share of each budget falling in the first half of the project time – low values are back-loaded.${G.some(r => r.name === 'Other / not coded') ? ' “Other / not coded” = activities without a ' + esc(F.G.label.replace(/^Activity code: /, '')) + ' value.' : ''}</p></section>`; }
  h += `<section class="card"><h2>Which resources make up the budget?</h2><p class="hint">Advanced: combine several resources. The resource picked under <b>Cash flow based on</b> sets these choices; change one here to build a combination. The progress-weight resource is left out so the budget is not counted twice.</p>${qtbl(['Resource', 'Type', 'Activities', 'Units', 'Cost (SAR)', 'Use for cash flow'], resRows, { num: [2, 3, 4], h: 300 })}</section>`;
  h += `<section class="card"><h2>Monthly table${on ? ' <small>' + esc(qFltLabel()) + '</small>' : ''}</h2>${qtbl(['Month', 'Budgeted cost (SAR)', '% of budget', 'Cumulative (SAR)', 'Cumulative %'], X.months.map(m => `<tr><td>${fmtM(m.ym)}</td>${qtd(fmtN(Math.round(m.cost)), 1)}${qtd(m.pct.toFixed(1) + '%', 1)}${qtd(fmtN(Math.round(m.cum)), 1)}${qtd(m.cumPct.toFixed(1) + '%', 1)}</tr>`), { num: [1, 2, 3, 4], h: 360 })}</section>`;
  return h;
}
function qCashMenu() { const o = S.qk.cxo || (S.qk.cxo = { pic: 'shown', xlsx: true, csv: false, copy: false, flt: true }), on = qFltOn();
  const r = (v, t, d) => `<label class="qc-opt"><input type="radio" name="qcpic" value="${v}" ${o.pic === v ? 'checked' : ''} data-qco="pic"><span><b>${t}</b>${d ? '<small>' + d + '</small>' : ''}</span></label>`;
  const c = (k, t, d) => `<label class="qc-opt"><input type="checkbox" ${o[k] ? 'checked' : ''} data-qco="${k}"><span><b>${t}</b>${d ? '<small>' + d + '</small>' : ''}</span></label>`;
  return `<div class="qc-menu"><h4>Chart (picture)</h4>${r('shown', 'PNG – as shown (' + (S.cfg.qkCashUnit === 'pct' ? '% of budget' : 'SAR') + ')', 'With title, filter and data date')}${r('sar', 'PNG – in SAR')}${r('pct', 'PNG – in % of budget')}${r('both', 'PNG – both', 'SAR chart above, % chart below')}${r('none', 'No picture')}
    <h4>Figures</h4>${c('xlsx', 'Excel workbook', 'Monthly (SAR, %, cumulative) · ' + (qFlt().grps.length > 1 ? 'by contractor × month in SAR and in % · ' : '') + 'summary · the chart')}${c('csv', 'CSV – monthly figures', 'Month, SAR, %, cumulative SAR, cumulative %')}${c('copy', 'Copy monthly table to clipboard', 'Paste into Excel or an email')}
    <div class="qc-foot"><label class="qc-opt"><input type="checkbox" ${o.flt && on ? 'checked' : ''} ${on ? '' : 'disabled'} data-qco="flt"><span>Apply current filter${on ? ' (' + esc(qFltLabel()) + ')' : ' (none set)'}</span></label><button class="btn primary sm" data-qcgo="1">Export</button></div></div>`; }
async function qCashExport() {
  const q = S.qk.q, o = S.qk.cxo, useF = o.flt && qFltOn(), F = qFlt(), X = useF ? qCashV() : Object.assign({}, qCashV(true)), unit = S.cfg.qkCashUnit === 'pct' ? 'pct' : 'sar';
  const tag = useF ? '_' + qFltLabel().replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') : '', base = (S.cfg.projectName || 'Project').replace(/[^\w-]+/g, '_') + '_cash_flow' + tag + '_v' + (E.VERSION || '');
  const flt = S.qk.flt; const keep = [flt.plot, flt.grp]; if (!useF) { flt.plot = ''; flt.grp = ''; }
  try {
    const units = o.pic === 'both' ? ['sar', 'pct'] : o.pic === 'shown' ? [unit] : o.pic === 'none' ? [] : [o.pic];
    if (units.length) download(await svgToPng(qCashPic(X, units), 2), base + '.png');
    const rows = X.months.map(m => [fmtM(m.ym), Math.round(m.cost), Math.round(m.pct * 100) / 100, Math.round(m.cum), Math.round(m.cumPct * 100) / 100]);
    if (o.csv) download(new Blob(['﻿Month,Budgeted cost (SAR),% of budget,Cumulative (SAR),Cumulative %\n' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }), base + '.csv');
    if (o.copy) { const t = 'Month\tBudgeted cost (SAR)\t% of budget\tCumulative (SAR)\tCumulative %\n' + rows.map(r => r.join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Monthly table copied', 'ok'); } catch (e) { toast('Copy was blocked by the browser – use CSV instead', 'bad'); } }
    if (o.xlsx) {
      const XL = await lib('exceljs'), wb = new XL.Workbook(), info = 'Project: ' + (S.cfg.projectName || '') + '   |   File: ' + (S.xerName || '') + '   |   Data date: ' + E.fmtDate(q.over.dataDate) + '   |   Filter: ' + qFltLabel() + '   |   Baseline Review Tool v' + (E.VERSION || '');
      const head = (ws, title, cols, widths) => { ws.addRow([title]).font = { bold: true, size: 14 }; ws.addRow([info]).font = { color: { argb: 'FF5B6B7B' }, size: 9 }; ws.addRow([]); const h = ws.addRow(cols); h.eachCell(cl => { cl.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; }); ws.views = [{ state: 'frozen', ySplit: 4, xSplit: 1 }]; widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; }); };
      const m = wb.addWorksheet('Monthly'); head(m, 'Budgeted cost by month – ' + qFltLabel(), ['Month', 'Budgeted cost (SAR)', '% of budget', 'Cumulative (SAR)', 'Cumulative %'], [12, 20, 14, 20, 14]);
      X.months.forEach(x => m.addRow([fmtM(x.ym), Math.round(x.cost), x.pct / 100, Math.round(x.cum), x.cumPct / 100]));
      const tr = m.addRow(['Total', Math.round(X.total), X.total ? 1 : 0, '', '']); tr.font = { bold: true };
      m.getColumn(2).numFmt = '#,##0'; m.getColumn(4).numFmt = '#,##0'; m.getColumn(3).numFmt = '0.0%'; m.getColumn(5).numFmt = '0.0%';
      try { const png = await svgToPng(qCashPic(X, units.length ? units : [unit]), 2); const id = wb.addImage({ buffer: await png.arrayBuffer(), extension: 'png' }); m.addImage(id, { tl: { col: 6, row: 3 }, ext: { width: 820, height: units.length > 1 ? 640 : 350 } }); } catch (e) { }
      const G = F.grps.length > 1 ? (useF ? qCashV() : qCashV(true)).rows : [];
      if (G.length) { const yms = X.months.map(x => x.ym);
        for (const [nm, pct] of [['By contractor (SAR)', false], ['By contractor (%)', true]]) { const s = wb.addWorksheet(nm); head(s, 'Budgeted cost by contractor / package and month' + (pct ? ' – % of each budget' : ' – SAR'), ['Contractor / package', ...yms.map(fmtM), 'Total'], [34, ...yms.map(() => 11), 14]);
          G.forEach(r => { s.addRow([r.name, ...yms.map(k => pct ? (r.mon.get(k) || 0) / r.total : Math.round(r.mon.get(k) || 0)), pct ? 1 : Math.round(r.total)]); });
          if (!pct) { const t = s.addRow(['Total', ...yms.map(k => Math.round(G.reduce((a, r) => a + (r.mon.get(k) || 0), 0))), Math.round(G.reduce((a, r) => a + r.total, 0))]); t.font = { bold: true }; }
          for (let i = 2; i <= yms.length + 2; i++) s.getColumn(i).numFmt = pct ? '0.0%' : '#,##0'; }
        const su = wb.addWorksheet('Summary'), tot = G.reduce((a, r) => a + r.total, 0); head(su, 'Budget by contractor / package', ['Contractor / package', 'Budget (SAR)', 'Share of total', 'Start', 'Finish', 'Peak month', 'Peak month (SAR)', 'Spent by half time'], [34, 18, 14, 11, 11, 12, 18, 18]);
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
document.addEventListener('click', e => { const t = e.target.closest('[data-qfltset],[data-qfltclr],[data-qcu],[data-qcx],[data-qcgo],[data-qcg]'); if (!t || !S.qk || !S.qk.q) return;
  if (t.dataset.qfltset) { e.preventDefault(); const F = qFlt(); F.showSet = !F.showSet; qFltRedraw(); }
  else if (t.dataset.qfltclr) { e.preventDefault(); const F = qFlt(); F.plot = ''; F.grp = ''; qFltRedraw(); }
  else if (t.dataset.qcu) { S.cfg.qkCashUnit = t.dataset.qcu; if (typeof autosave === 'function') autosave(); qFltRedraw(); }
  else if (t.dataset.qcx) { S.qk.cxOpen = !S.qk.cxOpen; const k = S.qk.cxOpen; qRenderTab(); S.qk.cxOpen = k; }
  else if (t.dataset.qcgo) { qCashExport().catch(err => { console.error(err); toast('Export failed: ' + err.message, 'bad'); }); S.qk.cxOpen = false; const m = document.querySelector('.qc-menu'); if (m) m.remove(); }
  else if (t.dataset.qcg) { const F = qFlt(); F.grp = F.grp === t.dataset.qcg ? '' : t.dataset.qcg; qFltRedraw(); } });
