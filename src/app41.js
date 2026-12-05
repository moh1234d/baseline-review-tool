/* ===== APP PART 41: Quick review > Build sequence > Standard vs programme (v9.62, mock-ups B and C) =====
   The standard logic library: each sequence rule carries its standard relation (FS, SS with a matching FF, or FF, with lags in working days)
   and why. For every trade pair the page shows the standard next to how the programme actually links the two trades (FS / SS / FF counts,
   median lags, places linked), a match (same, stricter, looser, lag short, partly linked, no link) and whether the checklist checks the
   pair against the standard or accepts the programme's own relation. Two layouts: cards (B) and a trade matrix with a side panel (C).
   Edits are saved in the rule set of the project (Settings → Detection, settings and rule editor holds the same rules). */
const QL_M = { same: ['Same', '#0b7a75'], stricter: ['Stricter (FS)', '#4a6fa5'], looser: ['Looser', '#b45309'], lag: ['Lag short', '#8e5aa8'], partial: ['Partly linked', '#c0392b'], none: ['No link', '#c0392b'], na: ['Not in this file', '#8a96a3'] };
const QL_ORDER = ['looser', 'lag', 'none', 'partial', 'stricter', 'same', 'na'];
const qlMed = a => { if (!a || !a.length) return 0; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const qlLag = v => { v = Math.round(v * 10) / 10; return v ? (v > 0 ? '+' : '') + v + 'd' : ''; };
const qlStdTxt = s => s.rel === 'SS' ? 'SS' + (qlLag(+s.lag) || '+0d') + (s.ff != null ? ' & FF' + (qlLag(+s.ff) || '+0d') : '') : s.rel + (qlLag(+s.lag) || '+0d');
const qlParts = c => ['FS', 'SS', 'FF', 'SF'].filter(k => c[k]).map(k => [k, c[k], qlMed(c.lags[k])]).sort((a, b) => b[1] - a[1]);
const qlBasis = () => qSeqCfg().basis || 'std';
function qlData() {
  const R = qSeqRes(), gb = qlBasis();
  const list = R.rules.filter(x => x.rule.mode !== 'need' && x.rule.scope !== 'floorcycle' && x.on).map(x => { const r = x.rule, c = x.cmp || { places: 0 };
    return { x, r, id: r.id, c, std: E.seqStd(r), m: E.seqMatch(r, c), P: qscName(r.pred, R, 'and'), Sx: qscName(r.succ, R, 'or'), basis: r.basis || gb, own: !!r.basis, why: (r.std && r.std.why) || QSC_WHY[r.id] || '' }; });
  /* construction order of the trades (a fixed build order, so the matrix reads top-left to bottom-right) */
  const ORD = ['stage:engineering', 'stage:procurement', 'excav', 'found', 'struct', 'roofstruct', 'roofsf', 'roofwp', 'cwanchor', 'block', 'extblock', 'extplaster', 'openwp', 'facadewp', 'fcfire', 'cladbrkt', 'cladins', 'acp', 'cw', 'facade', 'wsealant', 'fwtest', 'fffloor', 'ffsupp', 'ffwall', 'firstfix', 'ptest', 'doorframe', 'plaster', 'waterproof', 'floodtest', 'screed', 'putty', 'ceil', 'walltile', 'paintFirst', 'secondfix', 'secwire', 'secboard', 'floortile', 'skirtT', 'skirtW', 'doorjoin', 'paint', 'paintFinal', 'finalfix', 'liftinst', 'roofin', 'power', 'work', 'tr:HVAC', 'tr:Plumbing, drainage & fire fighting', 'lifttest', 'tc', 'tab', 'inspect', 'integ', 'clean', 'handover'];
  const oi = new Map(ORD.map((k, i) => [k, i])), ord = spec => Math.min(...spec.map(k => oi.has(k) ? oi.get(k) : 500));
  list.forEach(d => { d.po = ord(d.r.pred); d.so = ord(d.r.succ); });
  const cnt = {}; list.forEach(d => { cnt[d.m] = (cnt[d.m] || 0) + 1; });
  return { R, list, cnt, gb };
}
const qlBadge = m => { const [l, c] = QL_M[m]; return `<span class="ql-bd" style="color:${c};border-color:${c}66;background:${c}14">${l}</span>`; };
const qlSeg = (id, v, small) => `<span class="ql-seg${small ? ' sm' : ''}">${[['std', 'Standard'], ['prog', 'Programme']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" ${id ? `data-qlrb="${esc(id)}|${k}"` : `data-qlbasis="${k}"`}>${l}</button>`).join('')}</span>`;
const qlArrow = (t, col) => `<svg class="ql-ar" viewBox="0 0 130 30" width="130" height="30"><line x1="4" y1="18" x2="120" y2="18" stroke="${col}" stroke-width="2.5"/><path d="M119 12 L128 18 L119 24Z" fill="${col}"/><text x="64" y="11" text-anchor="middle" font-size="11.5" font-weight="700" fill="${col}">${esc(t)}</text></svg>`;
function qlProgShort(d) { const p = qlParts(d.c); if (!d.c.places) return '–'; if (!p.length) return 'no link'; return p.slice(0, 2).map(([k, , m]) => k + qlLag(m)).join(' / '); }
function qlEditor(d) {
  const s = d.std;
  return `<div class="ql-ed" data-qled="${esc(d.id)}"><div class="ql-edr"><label>Relation <select data-qle="rel">${['FS', 'SS', 'FF'].map(k => `<option ${s.rel === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label>Lag <input type="number" step="0.5" data-qle="lag" value="${+s.lag || 0}"> wd</label><label class="ql-ff">with FF <input type="number" step="0.5" data-qle="ff" value="${s.ff == null ? '' : s.ff}" placeholder="none"> wd</label></div>
    <label class="ql-why">Why <input type="text" data-qle="why" value="${esc(d.why)}"></label>
    <div class="ql-edr"><button class="btn primary" data-qlsave="${esc(d.id)}">Save to library</button>${d.r.std ? `<button class="btn" data-qlreset="${esc(d.id)}">Back to the default</button>` : ''}<span class="hint">FS = finish-to-start · SS = start-to-start (add the FF lag for the paired finish-to-finish) · FF = finish-to-finish. Lags in working days.</span></div></div>`;
}
function qlTop(D) {
  const sc = Object.assign({}, E.SEQ_DEFAULTS, qSeqCfg()), live = D.list.filter(d => d.m !== 'na');
  const sum = QL_ORDER.filter(k => k !== 'na' && D.cnt[k]).map(k => `<span style="color:${QL_M[k][1]}">${D.cnt[k]} ${QL_M[k][0].toLowerCase()}</span>`).join(' · ');
  return `<section class="card ql-top"><div><b>${esc(S.xerName || 'This programme')}</b><div class="mut">${live.length} trade pair${live.length === 1 ? '' : 's'} found in this file${sum ? ' · ' + sum : ''}</div></div>
    <div class="ql-ctl"><span class="qk-lbl">Check against</span>${qlSeg(null, D.gb)}
    <label>Wet-area waterproofing <select data-qlset="wpSystem"><option value="under" ${sc.wpSystem !== 'onscreed' ? 'selected' : ''}>membrane under the screed</option><option value="onscreed" ${sc.wpSystem === 'onscreed' ? 'selected' : ''}>membrane on the screed, under the tiles</option></select></label>
    <label>Doors <select data-qlset="doorFinish"><option value="factory" ${sc.doorFinish !== 'site' ? 'selected' : ''}>factory-finished (after the final coat)</option><option value="site" ${sc.doorFinish === 'site' ? 'selected' : ''}>site-painted (before the final coat)</option></select></label>
    <button class="btn" data-qlx="1">Export Excel</button></div>
    <p class="hint" style="margin:8px 0 0;flex-basis:100%">"Standard" checks each pair against the library below. "Programme" accepts the contractor's own link for a pair (for example SS with a lag): the checklist then lists only missing logic for it, and the difference is a note. Each pair can also be set on its own.</p></section>`;
}
function qlCard(d) {
  const p = qlParts(d.c), col = QL_M[d.m][1], ed = S.qk.qlEdit === d.id;
  const cnt = !d.c.places ? 'not in this file' : `${fmtN(d.c.links)} link${d.c.links === 1 ? '' : 's'} · ${d.c.linked}/${d.c.places} places`;
  const w = d.x.w, wn = (w.missing || 0) + (w.overlap || 0) + (w.relation || 0) + (w.lag || 0);
  return `<div class="ql-card"><div class="ql-ch"><span><b>${esc(d.P)} → ${esc(d.Sx)}</b> <small class="mut">${esc(d.id)}</small></span>${qlBadge(d.m)}</div>
    <div class="ql-rw"><span class="qk-lbl">Standard</span><span class="ql-ln"><span class="ql-bx">${esc(d.P)}</span>${qlArrow(qlStdTxt(d.std), '#0b7a75')}<span class="ql-bx">${esc(d.Sx)}</span></span>
    <span class="qk-lbl">Programme</span><span class="ql-ln"><span class="ql-bx">${esc(d.P)}</span>${qlArrow(qlProgShort(d), col)}<span class="ql-bx">${esc(d.Sx)}</span></span></div>
    <div class="mut ql-cnt">${cnt}${p.length ? ' · ' + p.map(([k, n, m]) => `${k}${qlLag(m)} ×${fmtN(n)}`).join(' · ') : ''}${wn ? ` · <span style="color:var(--warn)">${fmtN(wn)} to check in the checklist</span>` : ''}${d.x.notes ? ` · ${fmtN(d.x.notes)} accepted as programmed` : ''}</div>
    <div class="ql-ft"><span class="mut">${esc(d.why)}</span><span class="ql-act">${qlSeg(d.id, d.basis, true)}${d.own ? '<small class="mut" title="Set for this pair">this pair</small>' : ''}<button class="btn" data-qledit="${esc(d.id)}">${ed ? 'Close' : 'Edit'}</button></span></div>${ed ? qlEditor(d) : ''}</div>`;
}
function qlCards(D) {
  const f = S.qk.qlF || 'all', na = !!S.qk.qlNA, pool = D.list.filter(d => na || d.m !== 'na'), shown = pool.filter(d => f === 'all' || d.m === f).sort((a, b) => QL_ORDER.indexOf(a.m) - QL_ORDER.indexOf(b.m) || a.po - b.po || a.so - b.so);
  const chip = (k, l, n) => `<button class="qsc-f ${f === k ? 'on' : ''}" data-qlf="${k}">${l} ${fmtN(n)}</button>`;
  return `<div class="qsc-fs" style="margin:4px 0 10px"><span class="mut" style="margin-right:6px">Show</span>${chip('all', 'All', pool.length)}${QL_ORDER.filter(k => (k !== 'na' || na) && D.cnt[k]).map(k => chip(k, QL_M[k][0], D.cnt[k])).join('')}<label class="qsc-fl"><input type="checkbox" data-qlna="1" ${na ? 'checked' : ''}> rules not in this file</label></div>
    <div class="ql-grid">${shown.map(qlCard).join('') || '<p class="hint">No trade pair matches this filter.</p>'}</div>`;
}
function qlMatrix(D) {
  const na = !!S.qk.qlNA, pool = D.list.filter(d => na || d.m !== 'na');
  if (!pool.length) return '<section class="card"><p class="hint">No trade pair of the library was found in this file.</p></section>';
  const rows = [...new Map(pool.slice().sort((a, b) => a.po - b.po).map(d => [d.P, d])).keys()], cols = [...new Map(pool.slice().sort((a, b) => a.so - b.so).map(d => [d.Sx, d])).keys()];
  const at = new Map(); pool.forEach(d => { const k = d.P + '' + d.Sx; if (!at.has(k)) at.set(k, d); });
  let sel = pool.find(d => d.id === S.qk.qlSel); if (!sel) sel = pool.slice().sort((a, b) => QL_ORDER.indexOf(a.m) - QL_ORDER.indexOf(b.m))[0]; S.qk.qlSel = sel.id;
  const short = t => t.length > 26 ? t.slice(0, 25) + '…' : t;
  const head = `<tr><th class="ql-corner">predecessor ↓ · successor →</th>${cols.map(c => `<th class="ql-vh" title="${esc(c)}"><span>${esc(short(c))}</span></th>`).join('')}</tr>`;
  const body = rows.map(rw => `<tr><th class="ql-rh" title="${esc(rw)}">${esc(short(rw))}</th>${cols.map(c => { const d = at.get(rw + '' + c); if (!d) return '<td class="ql-e"></td>';
    const col = QL_M[d.m][1]; return `<td><button class="ql-cell ${d.id === sel.id ? 'on' : ''}" data-qlsel="${esc(d.id)}" style="background:${col}1f;border-color:${d.id === sel.id ? 'var(--ink)' : col + '77'}" title="${esc(d.id + ' · ' + d.P + ' → ' + d.Sx + ' · ' + QL_M[d.m][0])}"><b style="color:#0b6e69">${esc(qlStdTxt(d.std).replace(/\+0d/g, '').replace(' & ', '&'))}</b><i style="color:${col}">${esc(qlProgShort(d).split(' / ')[0])}</i></button></td>`; }).join('')}</tr>`).join('');
  const d = sel, p = qlParts(d.c), w = d.x.w;
  const side = `<aside class="card ql-side"><span class="qk-lbl">Selected pair</span><h3>${esc(d.P)} → ${esc(d.Sx)}</h3><div>${qlBadge(d.m)} <span class="mut">rule ${esc(d.id)}</span></div>
    <div class="ql-sb"><span class="qk-lbl">Standard (library)</span><div><span class="ql-pill">${esc(qlStdTxt(d.std))}</span></div><div class="mut">${esc(d.why)}</div></div>
    <div class="ql-sb"><span class="qk-lbl">As programmed</span><div>${!d.c.places ? 'Not in this file.' : p.length ? p.map(([k, n, m]) => `<b>${k}${qlLag(m)}</b> ×${fmtN(n)}`).join(' · ') : '<b style="color:#c0392b">No direct link</b>'}</div>
      ${d.c.places ? `<div class="mut">${d.c.linked} of ${d.c.places} place${d.c.places === 1 ? '' : 's'} linked directly · lags are medians</div>` : ''}
      ${(w.missing || w.overlap || w.relation || w.lag) ? `<div class="mut">Checklist: ${['missing', 'overlap', 'relation', 'lag'].filter(k => w[k]).map(k => `${fmtN(w[k])} ${QSC[k][0].toLowerCase()}`).join(' · ')}</div>` : ''}
      ${d.c.ex && d.c.ex.length ? `<div class="mut ql-ex">e.g. ${d.c.ex.map(e => esc(e.from + ' → ' + e.to + ' ' + e.type + qlLag(e.lag))).join(' · ')}</div>` : ''}</div>
    <div class="ql-sb"><span class="qk-lbl">Check against</span><div>${qlSeg(d.id, d.basis)}${d.own ? ' <small class="mut">set for this pair</small>' : ''}</div></div>
    <div class="ql-sb"><span class="qk-lbl">Edit the standard</span>${qlEditor(d)}</div></aside>`;
  return `<div class="qsc-fs" style="margin:4px 0 10px"><span class="mut">Top line: the standard · second line: the programme's main link. Green = same · blue = stricter · amber = looser · purple = lag short · red = no link or partly linked.</span><label class="qsc-fl"><input type="checkbox" data-qlna="1" ${na ? 'checked' : ''}> rules not in this file</label></div>
    <div class="ql-lay"><section class="card ql-mx"><table>${head}${body}</table></section>${side}</div>`;
}
function qlView(kind) { const D = qlData(); return qlTop(D) + (kind === 'matrix' ? qlMatrix(D) : qlCards(D)); }
function qlRule(id) { return qSeqEditableRules().find(x => x.id === id); }
function qlChanged() { S.qk.sq = null; autosave(); const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
async function qlExport() {
  const D = qlData(), X = await lib('exceljs'), wb = new X.Workbook(); wb.creator = S.cfg.preparedBy || 'Baseline Review Tool'; const ws = wb.addWorksheet('Standard vs programme');
  ws.addRow(['Build sequence – standard vs programme · ' + (S.cfg.projectName || '') + ' · ' + (S.xerName || '') + ' · Baseline Review Tool v' + E.VERSION]).font = { bold: true, size: 13 };
  ws.addRow(['Check against (page setting): ' + (D.gb === 'prog' ? 'Programme' : 'Standard') + ' · lags in working days (medians) · places = floor / zone or building groups with both trades']); ws.addRow([]);
  const head = ['ID', 'Predecessor', 'Successor', 'Standard', 'Why', 'Check against', 'Places', 'Linked places', 'Links', 'FS', 'SS', 'FF', 'SF', 'FS lag', 'SS lag', 'FF lag', 'Match', 'To check in the checklist'];
  const h = ws.addRow(head); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; });
  D.list.slice().sort((a, b) => QL_ORDER.indexOf(a.m) - QL_ORDER.indexOf(b.m) || a.po - b.po).forEach(d => { const c = d.c, w = d.x.w, med = k => c.lags && c.lags[k] && c.lags[k].length ? qlMed(c.lags[k]) : null;
    const row = ws.addRow([d.id, d.P, d.Sx, qlStdTxt(d.std), d.why, d.basis === 'prog' ? 'Programme' : 'Standard', c.places || 0, c.linked || 0, c.links || 0, c.FS || 0, c.SS || 0, c.FF || 0, c.SF || 0, med('FS'), med('SS'), med('FF'), QL_M[d.m][0], (w.missing || 0) + (w.overlap || 0) + (w.relation || 0) + (w.lag || 0)]);
    row.getCell(17).font = { bold: true, color: { argb: 'FF' + QL_M[d.m][1].slice(1) } }; row.alignment = { vertical: 'top', wrapText: true }; });
  ws.columns = [7, 30, 30, 16, 44, 13, 9, 9, 9, 7, 7, 7, 7, 8, 8, 8, 16, 12].map(w => ({ width: w })); ws.views = [{ state: 'frozen', ySplit: 4, xSplit: 1 }]; ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: head.length } };
  const proj = (S.cfg.projectName || 'Project').replace(/[^\w-]+/g, '_');
  download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), proj + '_Sequence_Standard_vs_Programme_v' + E.VERSION + '.xlsx');
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest || S.step !== 'quick' || S.qk.tab !== 'seq') return; let b;
  if ((b = t.closest('[data-qlbasis]'))) { qSeqCfg().basis = b.dataset.qlbasis; qlChanged(); }
  else if ((b = t.closest('[data-qlrb]'))) { const [id, v] = b.dataset.qlrb.split('|'), r = qlRule(id); if (r) { if (v === qlBasis()) delete r.basis; else r.basis = v; } qlChanged(); }
  else if ((b = t.closest('[data-qlf]'))) { S.qk.qlF = b.dataset.qlf; qRenderTab(); }
  else if ((b = t.closest('[data-qledit]'))) { S.qk.qlEdit = S.qk.qlEdit === b.dataset.qledit ? null : b.dataset.qledit; const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
  else if ((b = t.closest('[data-qlsel]'))) { S.qk.qlSel = b.dataset.qlsel; const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
  else if ((b = t.closest('[data-qlsave]'))) { const box = b.closest('.ql-ed'), v = k => box.querySelector(`[data-qle="${k}"]`).value, r = qlRule(b.dataset.qlsave); if (!r) return;
    const rel = v('rel'), lag = +v('lag') || 0, ffv = v('ff'), why = v('why').trim(); r.std = { rel, lag, ff: rel === 'SS' && ffv !== '' ? +ffv || 0 : null }; if (why && why !== QSC_WHY[r.id]) r.std.why = why; S.qk.qlEdit = null; toast('Saved to the library: ' + r.id + ' ' + qlStdTxt(r.std)); qlChanged(); }
  else if ((b = t.closest('[data-qlreset]'))) { const r = qlRule(b.dataset.qlreset); if (r) delete r.std; S.qk.qlEdit = null; qlChanged(); }
  else if (t.closest('[data-qlx]')) qlExport();
});
document.addEventListener('change', e => { const el = e.target; if (!el.dataset || S.step !== 'quick') return;
  if (el.dataset.qlset) { qSeqCfg()[el.dataset.qlset] = el.value; qlChanged(); }
  else if (el.dataset.qlna) { S.qk.qlNA = el.checked; qRenderTab(); } });
