/* ===== APP PART 50 (v9.80): Quick review › Manpower – resources by year and plot / building, histogram for one resource (layout B).
   Saved setting: S.cfg.qkPlotSrc (where the plot / building comes from). View choices (plot, resource, year) stay for the session. ===== */
function qmvState() { const q = S.qk.q; if (!S.qk.mv || S.qk.mv.q !== q) S.qk.mv = { q, plot: '', res: '', year: 'all' }; return S.qk.mv; }
function qmvData() {
  const q = S.qk.q, st = qmvState(), src = S.cfg.qkPlotSrc || 'auto', key = [src, st.plot, st.res, st.year, st.eq ? 1 : 0].join('|');
  if (st.cache && st.key === key) return st.cache;
  if (!st.keyer || st.keySrc !== src) { st.keyer = E.plotKeyer(S.M, src); st.keySrc = src; }
  const prog = (q.res.find(r => r.isProgress) || {}).id;
  st.cache = E.manView(S.M, q, { keyer: st.keyer, plot: st.plot, res: st.res, year: st.year, type: st.eq ? 'RT_Equip' : 'RT_Labor', progId: prog }); st.key = key; return st.cache;
}
const QMV_F = { fmt: v => v >= 100 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString(), lab: v => v >= 10 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString() };
function qmvSVG(V) {
  const st = qmvState(), R = V.res, eq = V.type === 'RT_Equip', what = eq ? 'equipment' : 'labour', where = st.plot ? ' – ' + st.plot : '';
  if (!R && !eq) return qBarSVG(V.months, [{ key: 'lab', color: '#0b7a75', label: 'Labour – average people per working day' + where }, ...(V.months.some(m => m.eq > 0) ? [{ key: 'eq', color: '#c58a1b', label: 'Equipment – average units per working day' }] : [])], null, QMV_F);
  if (!R) return qBarSVG(V.months, [{ key: 'eq', color: '#c58a1b', label: 'Equipment – average units per working day' + where }], null, QMV_F);
  return qBarSVG(V.months, [{ key: 'sel', color: '#b45309', label: R.name + where }], null, Object.assign({ line2: { key: 'all', color: '#1b2a41', label: 'all ' + what + where + ' (right scale)', axis: 'all ' + what } }, QMV_F));
}
function qManBlock(q) {
  const st = qmvState(), V = qmvData(), plots = V.plots.filter(p => p.h > 0), yr = st.year === 'all' ? 'all years' : st.year, labRows = V.rows.filter(r => !r.isProgress);
  if (st.plot && !plots.some(p => p.p === st.plot)) st.plot = '';
  const plotSel = plots.length > 1 ? `<label class="qmv-l">Plot / building <select data-qmv="plot"><option value="">All plots</option>${plots.map(p => `<option value="${esc(p.p)}" ${p.p === st.plot ? 'selected' : ''}>${esc(p.p)}</option>`).join('')}</select></label>` : '';
  const yrs = ['all', ...V.years], yearSeg = `<span class="ql-seg sm">${yrs.map(y => `<button class="${String(st.year) === y ? 'on' : ''}" data-qmvy="${y}">${y === 'all' ? 'All years' : y}</button>`).join('')}</span>`;
  const resOpts = (t, lbl) => { const rs = V.rows.filter(r => r.type === t && !r.isProgress); return rs.length ? `<optgroup label="${lbl}">${rs.map(r => `<option value="${esc(r.id)}" ${String(r.id) === String(st.res) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>` : ''; };
  const resSel = `<label class="qmv-l">Resource <select data-qmv="res"><option value="">All labour</option><option value="__eq" ${st.eq && !st.res ? 'selected' : ''}>All equipment</option>${resOpts('RT_Labor', 'Labour')}${resOpts('RT_Equip', 'Equipment')}</select></label>`;
  const pl = st.plot ? plots.find(p => p.p === st.plot) : null;
  const showing = `<p class="hint" style="margin:-4px 0 8px">Showing <b>${esc(st.plot || 'all plots')}</b> · ${esc(yr)}${pl ? ' · ' + Math.round(pl.share * 100) + ' % of all labour hours' : ''} · plot / building read from <b>${esc(V.keyer.label)}</b>${(S.cfg.qkPlotSrc || 'auto') === 'auto' ? ' (auto)' : ''} – <a href="#" data-qmvset="1">change</a></p>`;
  const hasCost = labRows.some(r => r.cost > 0), yh = st.year === 'all' ? '' : ' in ' + st.year;
  const rows = labRows.map(r => `<tr class="${String(r.id) === String(st.res) ? 'qmv-on' : ''}" data-qmvr="${esc(r.id)}" style="cursor:pointer" title="Show this resource in the histogram"><td>${esc(r.name)}</td><td>${esc(r.typeName)}</td>${qtd(fmtN(r.tasks), 1)}${qtd(fmtN(Math.round(r.hours)), 1)}<td><span class="qmv-bar" style="width:${Math.max(2, Math.round(r.share * 160))}px;background:${r.type === 'RT_Equip' ? '#b45309' : '#0b7a75'}"></span> <small class="mut">${Math.round(r.share * 100)} %</small></td><td class="n nw">${r.peak ? fmtM(r.peak.ym) + ' · ' + fmtN(Math.round(r.peak.v)) : '–'}</td>${hasCost ? qtd(fmtN(Math.round(r.cost)), 1) : ''}</tr>`);
  const prog = q.res.filter(r => r.isProgress && ['RT_Labor', 'RT_Equip'].includes(r.type));
  const setBox = st.showSet ? `<div class="qmv-set"><label>Read plot / building from ${qmvSrcSel()}</label><small class="mut">${V.plots.length} value${V.plots.length === 1 ? '' : 's'} found. Saved for all projects (also in Setup).</small></div>` : '';
  let h = `<section class="card" id="qmv-res"><h2>Resources assigned <span class="qmv-ctl">${plotSel}${yearSeg}</span></h2>${showing}${setBox}
    ${rows.length ? qtbl(['Resource', 'Type', 'Activities' + yh, 'Hours' + yh, 'Share of ' + (st.year === 'all' ? '' : st.year + ' ') + 'hours (same type)', 'Peak month · avg / day', ...(hasCost ? ['Cost (SAR)'] : [])], rows, { num: [2, 3, 5, ...(hasCost ? [6] : [])], h: 320 }) : '<p class="hint">No labour or equipment hours in this selection.</p>'}
    <p class="hint">Click a resource to show it in the histogram.${prog.length ? ' Not counted (progress weight): ' + prog.map(r => esc(r.name)).join(', ') + '.' : ''} Other resources used: ${q.res.filter(r => !['RT_Labor', 'RT_Equip'].includes(r.type)).map(r => esc(r.name) + ' (' + esc(r.typeName || 'untyped') + ')').join(', ') || 'none'}.</p></section>`;
  h += `<section class="card" id="qmv-hist"><h2>Manpower histogram <small>average per working day, by month</small><span class="qmv-ctl">${plotSel}${resSel}</span></h2><div class="dg">${V.months.length ? qmvSVG(V) : '<p class="hint">No hours in this selection.</p>'}</div>
    <div class="actions"><button class="btn sm" data-qmvpng="1">Download chart (PNG)</button></div></section>`;
  return h;
}
function qmvSrcOpts() { const src = S.M ? E.plotSources(S.M) : [1, 2, 3, 4, 5].map(l => ({ key: 'wbs:' + l, label: 'WBS level ' + l, n: '', ex: [] }));
  return [['auto', 'Auto (activity code or WBS level that names plots / buildings)'], ...src.map(x => [x.key, x.label + (x.n ? ' – ' + x.n + ' values, e.g. ' + x.ex.slice(0, 2).join(', ') : '')]), ['none', 'Do not split']].map(([v, t]) => [v, dtr(t, 90)]); }
function qmvSrcSel() {
  const cur = S.cfg.qkPlotSrc || 'auto', src = S.M ? E.plotSources(S.M) : [];
  const opts = [['auto', 'Auto (activity code or WBS level that names plots / buildings)'], ...src.map(x => [x.key, x.label + ' – ' + x.n + ' values, e.g. ' + x.ex.slice(0, 2).join(', ')]), ['none', 'Do not split']];
  if (!opts.some(o => o[0] === cur)) opts.splice(1, 0, [cur, cur]);
  return `<select data-qmvsrc="1">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(dtr(t, 90))}</option>`).join('')}</select>`;
}
function qmvRedraw() { const a = document.getElementById('qmv-res'), b = document.getElementById('qmv-hist'); if (!a || !b) return; const tmp = document.createElement('div'); tmp.innerHTML = qManBlock(S.qk.q); a.replaceWith(tmp.children[0]); b.replaceWith(tmp.children[0]); }
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset) return; const st = S.qk && S.qk.mv; if (!st) return;
  if (t.dataset.qmv === 'plot') { st.plot = t.value; qmvRedraw(); }
  else if (t.dataset.qmv === 'res') { st.res = t.value === '__eq' ? '' : t.value; st.eq = t.value === '__eq'; qmvRedraw(); }
  else if (t.dataset.qmvsrc) { S.cfg.qkPlotSrc = t.value; st.plot = ''; st.keyer = null; st.cache = null; if (typeof autosave === 'function') autosave(); qmvRedraw(); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-qmvy],[data-qmvr],[data-qmvset],[data-qmvpng]'); if (!t) return; const st = S.qk && S.qk.mv; if (!st) return;
  if (t.dataset.qmvy) { st.year = t.dataset.qmvy; qmvRedraw(); }
  else if (t.dataset.qmvr) { st.res = String(st.res) === t.dataset.qmvr ? '' : t.dataset.qmvr; st.eq = false; qmvRedraw(); document.getElementById('qmv-hist').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  else if (t.dataset.qmvset) { e.preventDefault(); st.showSet = !st.showSet; qmvRedraw(); }
  else if (t.dataset.qmvpng) { const V = qmvData(); download(await svgToPng(qmvSVG(V), 2), (S.cfg.projectName || 'Project') + '_manpower' + (st.plot ? '_' + st.plot.replace(/[^\w-]+/g, '_') : '') + (V.res ? '_' + V.res.name.replace(/[^\w-]+/g, '_') : '') + '.png'); }
});
