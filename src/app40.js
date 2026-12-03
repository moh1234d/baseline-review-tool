/* ===== APP PART 40 (v9.58; name width and dates on the bars v9.59; layout B – tabs, strip, full-width chart v9.60; budget on the bars v9.61): Quick review > By month =====
   What is planned in each month. Option 1 – look-ahead list: a bar per month, then the month's activities by plot, floor and zone, each marked
   Starts / Finishes / Starts & finishes / Continues, with a bar of the part of the month it takes. Option 2 – month board: for one plot,
   floors × trades as a heat map; a cell (or a floor) opens its activities week by week. Excel and Word exports of the month. */
const QM_KIND = { start: ['Starts', '#0b7a75'], finish: ['Finishes', '#b45309'], both: ['Starts & finishes', '#4a6fa5'], cont: ['Continues', '#6b7a8b'] };
const QM_MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const qmIdx = d => { const x = new Date(d * 864e5); return x.getUTCFullYear() * 12 + x.getUTCMonth(); };
const qmRange = i => [Date.UTC(Math.floor(i / 12), i % 12, 1) / 864e5, Date.UTC(Math.floor(i / 12), i % 12 + 1, 1) / 864e5 - 1];
const qmName = (i, long) => (long ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][i % 12] : QM_MN[i % 12]) + ' ' + Math.floor(i / 12);
function qmData() {
  const st = qStruct(); if (S.qk.qm && S.qk.qm.st === st) return S.qk.qm;
  const rows = st.rows.filter(o => o.a != null && o.e != null && isFinite(o.a) && isFinite(o.e));
  let lo = Infinity, hi = -Infinity; const cnt = new Map();
  for (const o of rows) { const a = qmIdx(o.a), b = qmIdx(o.e); if (a < lo) lo = a; if (b > hi) hi = b; for (let i = a; i <= b; i++) cnt.set(i, (cnt.get(i) || 0) + 1); }
  return (S.qk.qm = { st, rows, lo, hi, cnt });
}
const qmKind = (o, r) => { const s = o.a >= r[0], f = o.e <= r[1]; return s && f ? 'both' : s ? 'start' : f ? 'finish' : 'cont'; };
const qmShort = n => String(n || '').replace(/^\s*[^/]{0,24}floor\s*\/\s*(zone [^/]+\/)?\s*/i, '').trim() || n;
const qmF = () => (S.qk.qmF = S.qk.qmF || { loc: '', floor: '', tr: '', kinds: ['start', 'finish', 'both', 'cont'] });
function qmMonthRows(D, i) { const r = qmRange(i); return D.rows.filter(o => o.a <= r[1] && o.e >= r[0]); }
function qmFiltered(D, i) { const f = qmF(), r = qmRange(i); return qmMonthRows(D, i).filter(o => (!f.loc || (o.loc || '(no plot)') === f.loc) && (!f.floor || (o.f ? o.f.label : '(no floor)') === f.floor) && (!f.tr || (o.tr || 'Other') === f.tr) && f.kinds.includes(qmKind(o, r))); }
function qmRibbon(D, sel) {
  const n = D.hi - D.lo + 1, mx = Math.max(1, ...D.cnt.values()), W = Math.max(14, Math.min(48, 1100 / n)), VW = n * W + 20, dd = S.M && S.M.dataDate != null ? qmIdx(S.M.dataDate) : null;
  let s = `<svg class="qm-rib" viewBox="0 0 ${VW} 120" width="100%" preserveAspectRatio="xMinYMin meet" style="max-width:${VW}px">`;
  for (let i = D.lo; i <= D.hi; i++) { const v = D.cnt.get(i) || 0, h = v / mx * 70, x = 10 + (i - D.lo) * W, on = i === sel;
    s += `<g data-qmm="${i}" style="cursor:pointer"><rect x="${x}" y="8" width="${W}" height="100" fill="transparent"/><rect x="${x + 2}" y="${88 - h}" width="${W - 4}" height="${Math.max(1, h)}" rx="3" fill="${on ? '#0b7a75' : '#c9d6e2'}"><title>${qmName(i, true)}: ${fmtN(v)} activities</title></rect>${on ? `<text x="${x + W / 2}" y="${82 - h}" text-anchor="middle" font-size="11" font-weight="700" fill="#0b7a75">${fmtN(v)}</text>` : ''}`
      + (W >= 22 || i % 3 === 0 || on ? `<text x="${x + W / 2}" y="102" text-anchor="middle" font-size="10" fill="${on ? '#0b7a75' : 'var(--mut)'}" font-weight="${on ? 700 : 400}">${QM_MN[i % 12]}</text>` : '') + (i % 12 === 0 || i === D.lo ? `<text x="${x + 1}" y="117" font-size="10" fill="var(--mut)">${Math.floor(i / 12)}</text>` : '') + '</g>';
    if (dd === i) s += `<line x1="${x + W / 2}" x2="${x + W / 2}" y1="6" y2="90" stroke="#c0392b" stroke-dasharray="3 3"/><text x="${x + W / 2 + 3}" y="14" font-size="10" fill="#c0392b">data date</text>`; }
  return s + '</svg>';
}
function qmBar(o, r) { const W = 150, d = r[1] - r[0] + 1, a = Math.max(o.a, r[0]), e = Math.min(o.e, r[1]), x = (a - r[0]) / d * W, w = Math.max(3, (e - a + 1) / d * W), c = QM_KIND[qmKind(o, r)][1];
  return `<svg width="${W + 20}" height="14" aria-hidden="true"><rect x="10" y="5" width="${W}" height="4" rx="2" fill="var(--line)"/><rect x="${10 + x}" y="2" width="${w}" height="10" rx="3" fill="${c}"/>${o.a < r[0] ? `<text x="0" y="11" font-size="10" fill="${c}">◂</text>` : ''}${o.e > r[1] ? `<text x="${W + 12}" y="11" font-size="10" fill="${c}">▸</text>` : ''}</svg>`; }
function qmList(D, i) {
  const r = qmRange(i), list = qmFiltered(D, i).sort((a, b) => a.a - b.a || String(a.t.code).localeCompare(String(b.t.code))), groups = new Map();
  for (const o of list) { const k = [o.loc || '(no plot)', o.f ? o.f.label + ' floor' : '', o.z || ''].filter(Boolean).join(' · '); let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(o); }
  const keys = [...groups.keys()].sort((a, b) => { const pa = a.split(' · '), pb = b.split(' · '); return pa[0].localeCompare(pb[0]) || qscOrd(pa[1] || '') - qscOrd(pb[1] || '') || a.localeCompare(b); });
  const open = S.qk.qmAll = S.qk.qmAll || new Set();
  const body = keys.map(k => { const g = groups.get(k), all = open.has(k), sh = all ? g : g.slice(0, 10);
    return `<tr class="qm-grp"><td colspan="7">${esc(k)} <span class="mut">· ${fmtN(g.length)} activit${g.length === 1 ? 'y' : 'ies'}</span></td></tr>` + sh.map(o => { const kd = QM_KIND[qmKind(o, r)];
      return `<tr><td><span class="qsc-pl" style="color:${kd[1]};border-color:${kd[1]}">${kd[0]}</span></td><td class="mut">${esc(o.t.code || '')}</td><td>${esc(qmShort(o.t.name))}</td><td class="mut">${esc(o.tr || '')}</td><td>${E.fmtDate(o.a)}</td><td>${E.fmtDate(o.e)}</td><td>${qmBar(o, r)}</td></tr>`; }).join('')
      + (g.length > 10 ? `<tr><td colspan="7"><button class="qsc-more" data-qmall="${esc(k)}">${all ? 'Show fewer' : '+ ' + fmtN(g.length - 10) + ' more · show all'}</button></td></tr>` : ''); }).join('');
  return list.length ? `<div class="qm-scroll"><table class="qm-tbl"><tr><th>This month</th><th>ID</th><th>Activity</th><th>Trade</th><th>Start</th><th>Finish</th><th>In ${QM_MN[i % 12]} (1 → ${new Date(r[1] * 864e5).getUTCDate()})</th></tr>${body}</table></div>` : '<p class="hint">No activity matches the filters in this month.</p>';
}
/* v9.61: budget of an activity = its resource assignments, counted as on the Cash flow page (cost, units, or left out per resource) */
function qmBudget() {
  const q = S.qk.q || qCompute(); if (!q) return null;
  if (S.qk.qmBud && S.qk.qmBud.q === q) return S.qk.qmBud;
  const meas = {}; q.res.forEach(r => meas[r.id] = r.measure); const m = new Map(); let any = false;
  S.M.tasks.forEach(t => { let v = 0; (t.asg || []).forEach(a => { v += meas[a.rsrc] === 'cost' ? a.cost : meas[a.rsrc] === 'units' ? a.qty : 0; }); if (v) { m.set(t, v); any = true; } });
  return (S.qk.qmBud = { q, m, any, of: t => m.get(t) || 0 });
}
const qmMoney = v => Math.round(v).toLocaleString('en-US');
/* the amount on the bar: inside when it fits, else after the bar, else before it */
function qmBLab(v, x, w, y, X0, W, more) {
  if (!v) return ''; const t = qmMoney(v), tw = t.length * 6.3 + 8;
  if (w >= tw + 4) return `<text x="${(x + w - 5).toFixed(1)}" y="${y - 0.5}" font-size="10" font-weight="700" fill="#fff" text-anchor="end">${t}</text>`;
  if (x + w + (more ? 12 : 5) + tw < X0 + W) return `<text x="${(x + w + (more ? 12 : 5)).toFixed(1)}" y="${y}" font-size="10" font-weight="700" fill="var(--ink)">${t}</text>`;
  return `<text x="${(x - 5).toFixed(1)}" y="${y}" font-size="10" font-weight="700" fill="var(--ink)" text-anchor="end">${t}</text>`;
}
function qmBoard(D, i) {
  /* v9.60 layout B: plot tabs, a full-width strip of trades × floors, then the week chart full width in its own card */
  const r = qmRange(i), f = qmF(), all = qmMonthRows(D, i).filter(o => f.kinds.includes(qmKind(o, r))), locs = [...new Set(all.map(o => o.loc || '(no plot)'))].sort((a, b) => (a === '(no plot)') - (b === '(no plot)') || a.localeCompare(b, undefined, { numeric: true }));
  if (!locs.length) return { top: '<p class="hint">Nothing matches the Show buttons in this month.</p>', chart: '' };
  const loc = S.qk.qmLoc && locs.includes(S.qk.qmLoc) ? S.qk.qmLoc : (f.loc && locs.includes(f.loc) ? f.loc : locs[0]); S.qk.qmLoc = loc;
  const nLoc = new Map(); all.forEach(o => { const k = o.loc || '(no plot)'; nLoc.set(k, (nLoc.get(k) || 0) + 1); });
  const P = all.filter(o => (o.loc || '(no plot)') === loc), trc = new Map(); P.forEach(o => trc.set(o.tr || 'Other', (trc.get(o.tr || 'Other') || 0) + 1));
  const trades = [...trc.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]), top = trades.slice(0, 5), trOf = o => top.includes(o.tr || 'Other') ? (o.tr || 'Other') : 'Others', cols = top.concat(trades.length > 5 ? ['Others'] : []);
  const floors = [...new Set(P.map(o => o.f ? o.f.label : '(no floor)'))].sort((a, b) => qscOrd(a) - qscOrd(b) || a.localeCompare(b));
  const m = new Map(); P.forEach(o => { const k = (o.f ? o.f.label : '(no floor)') + '|' + trOf(o); m.set(k, (m.get(k) || 0) + 1); }); const mx = Math.max(1, ...m.values());
  let cell = S.qk.qmCell && S.qk.qmCell.loc === loc && floors.includes(S.qk.qmCell.floor) ? S.qk.qmCell : null;
  if (!cell) { const best = floors.reduce((b, fl) => { const n = P.filter(o => (o.f ? o.f.label : '(no floor)') === fl).length; return n > b[1] ? [fl, n] : b; }, [floors[0], -1]); cell = { loc, floor: best[0], tr: '' }; }
  S.qk.qmCell = cell;
  const tabs = `<div class="qm-tabs" role="tablist">${locs.map(l => `<button role="tab" class="${l === loc ? 'on' : ''}" data-qmloc="${esc(l)}">${esc(l)} <small>${fmtN(nLoc.get(l))}</small></button>`).join('')}</div>`;
  const tot = fl => cols.reduce((s, c) => s + (m.get(fl + '|' + c) || 0), 0);
  const strip = `<div class="qm-scroll"><table class="qm-mat qm-strip"><tr><th class="qm-rh"></th>${floors.map(fl => `<th><button class="qm-fl ${cell.floor === fl && !cell.tr ? 'on' : ''}" data-qmcell="${esc(fl)}|" title="All trades on ${esc(fl)}">${esc(fl)}</button></th>`).join('')}</tr>`
    + cols.map(c => `<tr><th class="qm-rh">${esc(c)} <span class="mut">${fmtN(floors.reduce((s, fl) => s + (m.get(fl + '|' + c) || 0), 0))}</span></th>${floors.map(fl => { const v = m.get(fl + '|' + c) || 0, a = v / mx, on = cell.floor === fl && (!cell.tr || cell.tr === c);
      return `<td><button class="qm-c ${on ? 'on' : ''}" data-qmcell="${esc(fl)}|${esc(c)}" style="background:rgba(11,122,117,${(a * 0.78).toFixed(2)});color:${a > 0.5 ? '#fff' : 'var(--ink)'}" ${v ? '' : 'disabled'} title="${esc(c)} · ${esc(fl)}: ${v}">${v || '·'}</button></td>`; }).join('')}</tr>`).join('')
    + `<tr class="qm-tot"><th class="qm-rh">All</th>${floors.map(fl => `<td>${fmtN(tot(fl))}</td>`).join('')}</tr></table></div><p class="hint">Trades down, floors across. Darker = more activities this month. Click a floor heading for all its trades, or a cell for one trade.</p>`;
  const sel = P.filter(o => (o.f ? o.f.label : '(no floor)') === cell.floor && (!cell.tr || trOf(o) === cell.tr)).sort((a, b) => a.a - b.a);
  /* v9.59: the name column can be made wider or narrower (slider or drag the handle), and each bar shows its start and finish dates; both saved with the project */
  const BG = qmBudget(), cfg = S.cfg.qm = S.cfg.qm || {}, showB = !!(BG && BG.any) && cfg.budget !== false, bOf = o => BG ? BG.of(o.t) : 0, BW = showB ? 150 : 0, NW = Math.max(140, Math.min(700, +cfg.nameW || ((S.qk.qmAvail || 1000) < 520 ? 170 : 300))), showD = cfg.dates !== false, DW = showD ? 132 : 0;
  const avail = S.qk.qmAvail || 1000, d = r[1] - r[0] + 1, X0 = NW + 10, W = Math.max(240, Math.min(1100, avail - X0 - 30 - DW - BW - 4)), VW = X0 + W + 30 + DW + BW, wk = [], last = new Date(r[1] * 864e5).getUTCDate(); for (let s = 1, n = 1; s <= last; s += 7, n++) wk.push([n, s, Math.min(last, s + 6)]);
  const bySort = showB && cfg.sort === 'budget'; if (bySort) sel.sort((a, b) => bOf(b) - bOf(a) || a.a - b.a);
  let byT = new Map(); sel.forEach(o => { const k = o.tr || 'Other'; let a = byT.get(k); if (!a) byT.set(k, a = []); a.push(o); });
  const tB = a => a.reduce((s, o) => s + bOf(o), 0), selB = tB(sel), mxB = Math.max(1e-9, ...sel.map(bOf));
  if (bySort) byT = new Map([...byT].sort((x, y) => tB(y[1]) - tB(x[1])));
  const yr = Math.floor(i / 12), dShort = v => { const x = new Date(v * 864e5); return String(x.getUTCDate()).padStart(2, '0') + ' ' + QM_MN[x.getUTCMonth()] + (x.getUTCFullYear() !== yr ? ' ' + String(x.getUTCFullYear()).slice(2) : ''); };
  const tw = t => { let w = 0; for (const ch of t) w += /[A-Z0-9@&]/.test(ch) ? 7.6 : /[ il.,'()|-]/.test(ch) ? 3.6 : 6.1; return w; }, room = NW - 40;   // names stop before the zone letter
  const fit = t => { if (tw(t) <= room) return t; let k = t.length; while (k > 4 && tw(t.slice(0, k)) + 8 > room) k--; return t.slice(0, k).trimEnd() + '…'; };
  let y = 44; const H = 44 + [...byT.values()].reduce((s, a) => s + a.length * 21 + 30, 0) + 6;
  let g = `<svg class="qm-wk" viewBox="0 0 ${VW} ${H}" width="${VW}" height="${H}">`;
  wk.forEach(([n, s, e]) => { const x = X0 + (s - 1) / d * W; g += `<line x1="${x}" x2="${x}" y1="28" y2="${H}" stroke="var(--line)"/><text x="${x + 4}" y="22" font-size="11" fill="var(--mut)">W${n} · ${s}–${e}</text>`; });
  if (showD) g += `<text x="${X0 + W + 30}" y="22" font-size="11" fill="var(--mut)">Start – finish</text>`;
  const bx = X0 + W + 30 + DW; if (showB) g += `<text x="${bx}" y="22" font-size="11" fill="var(--mut)">Share of budget</text>`;
  const TC = ['#0b7a75', '#c58a1b', '#4a6fa5', '#8e5aa8', '#b4533c', '#6b7a8b']; let ti = 0;
  for (const [t, a] of byT) { const tc = TC[ti++ % TC.length]; g += `<rect x="0" y="${y - 15}" width="${VW}" height="22" rx="4" fill="var(--chip)"/><rect x="0" y="${y - 15}" width="4" height="22" fill="${tc}"/><text x="10" y="${y}" font-size="12" font-weight="700" fill="var(--ink)">${esc(t)} · ${a.length}${showB ? `<tspan font-weight="400" fill="var(--mut)">  ·  SAR ${qmMoney(tB(a))} · ${selB ? Math.round(tB(a) / selB * 100) : 0}%</tspan>` : ''}</text>`; y += 27;
    for (const o of a) { const k = qmKind(o, r), c = QM_KIND[k][1], s0 = Math.max(o.a, r[0]), e0 = Math.min(o.e, r[1]), x = X0 + (s0 - r[0]) / d * W, w = Math.max(4, (e0 - s0 + 1) / d * W), nm = qmShort(o.t.name);
      g += `<g><title>${esc(o.t.code || '')} ${esc(o.t.name)} · ${E.fmtDate(o.a)} → ${E.fmtDate(o.e)}</title><text x="10" y="${y}" font-size="11.5" fill="var(--ink)">${esc(fit(nm))}</text>${o.z ? `<text x="${NW - 26}" y="${y}" font-size="10" fill="var(--mut)">${esc(String(o.z).replace(/^zone\s*/i, '').slice(0, 3))}</text>` : ''}<rect x="${x}" y="${y - 10}" width="${w}" height="12" rx="3" fill="${c}"/>${showB ? qmBLab(bOf(o), x, w, y, X0, W, o.e > r[1]) : ''}${o.a < r[0] ? `<text x="${X0 - 9}" y="${y}" font-size="10" fill="${c}">◂</text>` : ''}${o.e > r[1] ? `<text x="${X0 + W + 4}" y="${y}" font-size="10" fill="${c}">▸</text>` : ''}${showD ? `<text x="${X0 + W + 30}" y="${y}" font-size="11" fill="var(--ink)">${dShort(o.a)} – ${dShort(o.e)}</text>` : ''}${showB ? `<rect x="${bx}" y="${y - 9}" width="80" height="9" rx="2" fill="var(--chip)"/><rect x="${bx}" y="${y - 9}" width="${Math.max(bOf(o) ? 1.5 : 0, bOf(o) / mxB * 80).toFixed(1)}" height="9" rx="2" fill="#7d8fa3"/><text x="${bx + 86}" y="${y}" font-size="10" fill="var(--mut)">${selB ? (bOf(o) / selB * 100).toFixed(1) : '0.0'}%</text>` : ''}</g>`; y += 21; }
    y += 3; }
  g += '</svg>';
  const ctl = `<div class="qm-ctl"><label title="Width of the activity-name column – or drag the line beside the names"><span class="mut">Names</span><input type="range" min="140" max="700" step="10" value="${NW}" data-qmnw="1"><span class="mut" data-qmnwv="1">${NW}px</span></label><label><input type="checkbox" data-qmdates="1" ${showD ? 'checked' : ''}> Dates</label>${BG && BG.any ? `<label title="Budget from the resource assignments, counted as on the Cash flow page"><input type="checkbox" data-qmbud="1" ${showB ? 'checked' : ''}> Budget</label>${showB ? `<label><span class="mut">Sort</span><select data-qmsort="1"><option value="start" ${bySort ? '' : 'selected'}>by start</option><option value="budget" ${bySort ? 'selected' : ''}>by budget</option></select></label>` : ''}` : ''}</div>`;
  setTimeout(() => { const el = document.querySelector('.qm-wkwrap'); if (!el) return; const w = el.clientWidth; if (w > 200 && Math.abs(w - (S.qk.qmAvail || 0)) > 24) { S.qk.qmAvail = w; qRenderTab(); } }, 0);   // the bars take the room the names leave
  const title = `${esc(loc)} · ${esc(cell.floor)}${cell.floor === '(no floor)' ? '' : ' floor'} · ${cell.tr ? esc(cell.tr) : 'all trades'} · ${qmName(i, true)}`;
  const chart = `<div class="qm-chead"><div><b>${title}</b> <span class="mut">· ${fmtN(sel.length)} activit${sel.length === 1 ? 'y' : 'ies'}${showB ? ' · budget SAR ' + qmMoney(selB) : ''}</span></div>${sel.length ? ctl : ''}</div>`
    + (sel.length ? `<div class="qm-wkwrap"><div class="qm-drag" data-qmdrag="1" style="left:${NW}px" title="Drag to widen or narrow the activity names"></div>${g}</div><p class="hint">◂ started before the month · ▸ carries on after it. Bar colours follow the Show buttons.${showB ? ' Budget = the activity\'s budgeted cost from its resource assignments, counted as on the Cash flow page; the share is of the activities shown.' : BG && !BG.any ? ' No budget in this file (all assignment costs are zero), so no budget is shown.' : ''}</p>` : '<p class="hint">Nothing here this month.</p>');
  return { top: tabs + strip, chart };
}
function qMonth() {
  const D = qmData(); if (!D.rows.length) return '<section class="card"><p>No dated activities.</p></section>';
  if (S.qk.qmMonth == null || S.qk.qmMonth < D.lo || S.qk.qmMonth > D.hi) { const dd = S.M.dataDate != null ? qmIdx(S.M.dataDate) : D.lo; S.qk.qmMonth = Math.min(D.hi, Math.max(D.lo, dd)); }
  const i = S.qk.qmMonth, r = qmRange(i), f = qmF(), mrows = qmMonthRows(D, i), kc = { start: 0, finish: 0, both: 0, cont: 0 }; mrows.forEach(o => kc[qmKind(o, r)]++);
  const view = S.qk.qmView || 'list';
  const tile = (v, l, c) => `<div class="qsc-t"><b style="color:${c || 'inherit'}">${fmtN(v)}</b><span>${l}</span></div>`;
  const opt = (vals, cur, k, lab) => `<label class="qm-sel"><span class="mut">${lab}</span><select data-qmf="${k}"><option value="">All</option>${vals.map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  const locs = [...new Set(mrows.map(o => o.loc || '(no plot)'))].sort((a, b) => (a === '(no plot)') - (b === '(no plot)') || a.localeCompare(b)), fls = [...new Set(mrows.filter(o => !f.loc || (o.loc || '(no plot)') === f.loc).map(o => o.f ? o.f.label : '(no floor)'))].sort((a, b) => qscOrd(a) - qscOrd(b)), trs = [...new Set(mrows.map(o => o.tr || 'Other'))].sort();
  const kinds = Object.entries(QM_KIND).map(([k, [l, c]]) => `<button class="qm-k ${f.kinds.includes(k) ? 'on' : ''}" data-qmk="${k}" title="Show or hide – also the bar colour"><i style="background:${c}"></i>${l} <small>${fmtN(kc[k])}</small></button>`).join('');
  const exp = '<div class="qm-exp"><button class="btn primary" data-qmx="xlsx">Export the month (Excel)</button><button class="btn" data-qmx="docx">Monthly look-ahead (Word)</button><span class="hint">Both use the month and the filters shown.</span></div>';
  const B = view === 'board' ? qmBoard(D, i) : null;
  return `<div class="qs-ans" style="margin-bottom:14px"><p><b>What this page answers:</b> what is planned in each month? Pick a month on the chart (or ◂ ▸) to see what starts, what finishes and what carries on, as a list by plot, floor and zone, or as a board of floors and trades with the weeks of the month.</p></div>
  <section class="card"><div class="qm-head"><b>Activities in progress per month</b><span><button class="btn" data-qmstep="-1" ${i <= D.lo ? 'disabled' : ''}>◂ ${qmName(i - 1)}</button> <span class="qm-cur">${qmName(i, true)}</span> <button class="btn" data-qmstep="1" ${i >= D.hi ? 'disabled' : ''}>${qmName(i + 1)} ▸</button></span></div>${qmRibbon(D, i)}</section>
  <section class="card"><div class="qsc-tiles">${tile(mrows.length, 'activities planned to be worked on in ' + qmName(i, true))}${tile(kc.start + kc.both, 'start this month', QM_KIND.start[1])}${tile(kc.finish + kc.both, 'finish this month (' + fmtN(kc.both) + ' start and finish)', QM_KIND.finish[1])}${tile(kc.cont, 'run through the whole month', QM_KIND.cont[1])}</div>
  <div class="qm-bar"><span class="qm-seg"><button class="${view === 'list' ? 'on' : ''}" data-qmview="list">Look-ahead list</button><button class="${view === 'board' ? 'on' : ''}" data-qmview="board">Month board</button></span>
    <span class="qm-show"><span class="qm-lbl">Show</span>${kinds}</span></div>
  ${view === 'list' ? `<div class="qm-filt">${opt(locs, f.loc, 'loc', 'Plot') + opt(fls, f.floor, 'floor', 'Floor') + opt(trs, f.tr, 'tr', 'Trade')}</div>` + qmList(D, i) + exp + '</section>' : `${B.top}</section><section class="card">${B.chart}${exp}</section>`}`;
}
async function qmExport(kind) {
  const D = qmData(), i = S.qk.qmMonth, r = qmRange(i), list = (S.qk.qmView === 'board' ? qmMonthRows(D, i).filter(o => qmF().kinds.includes(qmKind(o, r))) : qmFiltered(D, i)).sort((a, b) => String(a.loc || '').localeCompare(String(b.loc || '')) || qscOrd(a.f ? a.f.label : '') - qscOrd(b.f ? b.f.label : '') || a.a - b.a);
  const rows = list.map(o => [o.loc || '', o.f ? o.f.label : '', o.z || '', o.tr || '', o.t.code || '', o.t.name, E.fmtDate(o.a), E.fmtDate(o.e), QM_KIND[qmKind(o, r)][0], Math.min(o.e, r[1]) - Math.max(o.a, r[0]) + 1]);
  const BG = qmBudget(), wB = !!(BG && BG.any); if (wB) rows.forEach((x, k) => { const o = list[k], v = BG.of(o.t), tot = o.e - o.a + 1, ins = Math.min(o.e, r[1]) - Math.max(o.a, r[0]) + 1; x.push(Math.round(v), Math.round(tot > 0 ? v * ins / tot : v)); });   // v9.61 budget, and the part of it in the month (by calendar days)
  const head = ['Plot', 'Floor', 'Zone', 'Trade', 'Activity ID', 'Activity name', 'Start', 'Finish', 'This month', 'Days in the month'].concat(wB ? ['Budget (SAR)', 'Budget in the month (SAR)'] : []), proj = (S.cfg.projectName || 'Project').replace(/[^\w.-]+/g, '_'), mn = qmName(i).replace(' ', '_');
  if (kind === 'xlsx') {
    const X = await lib('exceljs'), wb = new X.Workbook(); wb.creator = S.cfg.preparedBy || 'Baseline Review Tool'; const ws = wb.addWorksheet(qmName(i));
    ws.addRow(['Activities planned in ' + qmName(i, true) + ' – ' + (S.cfg.projectName || '') + ' · ' + (S.xerName || '') + ' · Baseline Review Tool v' + E.VERSION]).font = { bold: true, size: 13 }; ws.addRow([]);
    const h = ws.addRow(head); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; });
    rows.forEach(x => ws.addRow(x)); ws.columns = [14, 10, 10, 18, 22, 60, 13, 13, 18, 10, 15, 15].slice(0, head.length).map(w => ({ width: w })); if (wB) { ws.getColumn(11).numFmt = '#,##0'; ws.getColumn(12).numFmt = '#,##0'; } ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: head.length } }; ws.views = [{ state: 'frozen', ySplit: 3 }];
    download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), proj + '_Activities_' + mn + '_v' + E.VERSION + '.xlsx'); return;
  }
  const Dx = await lib('docx'); const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, PageOrientation, Footer, PageNumber, AlignmentType } = Dx;
  const F = 'Calibri', run = (t, o) => new TextRun(Object.assign({ text: String(t == null ? '' : t), size: 18, font: F, color: '27323F' }, o || {})), bd = { style: BorderStyle.SINGLE, size: 4, color: 'D5DCE4' }, b4 = { top: bd, bottom: bd, left: bd, right: bd };
  const W = [2100, 1700, 7000, 1300, 1300, 1500], cell = (t, w, o) => new TableCell({ width: { size: w, type: WidthType.DXA }, borders: b4, shading: o && o.fill ? { type: ShadingType.CLEAR, fill: o.fill } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 }, columnSpan: o && o.span, children: [new Paragraph({ children: [run(t, o && o.run)] })] });
  const trs = [new TableRow({ tableHeader: true, children: ['This month', 'Activity ID', 'Activity', 'Start', 'Finish', 'Trade'].map((t, k) => cell(t, W[k], { fill: '1B2A41', run: { bold: true, color: 'FFFFFF' } })) })]; let last = null;
  list.forEach(o => { const g = [o.loc || '(no plot)', o.f ? o.f.label + ' floor' : '', o.z || ''].filter(Boolean).join(' · '); if (g !== last) { last = g; trs.push(new TableRow({ children: [cell(g, W.reduce((a, b) => a + b, 0), { span: 6, fill: 'EEF1F5', run: { bold: true } })] })); }
    const k = QM_KIND[qmKind(o, r)]; trs.push(new TableRow({ cantSplit: true, children: [cell(k[0], W[0], { run: { color: k[1].slice(1), bold: true } }), cell(o.t.code || '', W[1]), cell(qmShort(o.t.name), W[2]), cell(E.fmtDate(o.a), W[3]), cell(E.fmtDate(o.e), W[4]), cell(o.tr || '', W[5])] })); });
  const doc = new Document({ creator: S.cfg.preparedBy || 'Baseline Review Tool', title: 'Monthly look-ahead', styles: { default: { document: { run: { font: F } } } }, sections: [{ properties: { page: { size: { orientation: PageOrientation.LANDSCAPE, width: 11906, height: 16838 }, margin: { top: 800, bottom: 800, left: 800, right: 800 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run('Monthly look-ahead · ' + qmName(i, true) + ' · v' + E.VERSION + ' · page ', { size: 16, color: '5B6B7B' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, font: F, color: '5B6B7B' })] })] }) },
    children: [new Paragraph({ spacing: { after: 60 }, children: [run('Monthly look-ahead – ' + qmName(i, true), { size: 32, bold: true, color: '1B2A41' })] }), new Paragraph({ spacing: { after: 120 }, children: [run((S.cfg.projectName || '') + ' · ' + (S.xerName || '') + ' · ' + fmtN(list.length) + ' activities: what starts, finishes and carries on this month', { color: '5B6B7B' })] }),
      new Table({ width: { size: W.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: W, rows: trs })] }] });
  download(await Packer.toBlob(doc), proj + '_Monthly_Lookahead_' + mn + '_v' + E.VERSION + '.docx');
}
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest || S.step !== 'quick' || S.qk.tab !== 'month') return; let b;
  if ((b = t.closest('[data-qmm]'))) { S.qk.qmMonth = +b.dataset.qmm; qRenderTab(); }
  else if ((b = t.closest('[data-qmstep]'))) { S.qk.qmMonth += +b.dataset.qmstep; qRenderTab(); }
  else if ((b = t.closest('[data-qmview]'))) { S.qk.qmView = b.dataset.qmview; qRenderTab(); }
  else if ((b = t.closest('[data-qmk]'))) { const f = qmF(), k = b.dataset.qmk, j = f.kinds.indexOf(k); if (j >= 0) { if (f.kinds.length > 1) f.kinds.splice(j, 1); } else f.kinds.push(k); qRenderTab(); }
  else if ((b = t.closest('[data-qmall]'))) { const s = S.qk.qmAll = S.qk.qmAll || new Set(), k = b.dataset.qmall; s.has(k) ? s.delete(k) : s.add(k); qRenderTab(); }
  else if ((b = t.closest('[data-qmloc]'))) { S.qk.qmLoc = b.dataset.qmloc; S.qk.qmCell = null; qRenderTab(); }
  else if ((b = t.closest('[data-qmcell]'))) { const [fl, tr] = b.dataset.qmcell.split('|'); S.qk.qmCell = { loc: S.qk.qmLoc, floor: fl, tr }; qRenderTab(); }
  else if ((b = t.closest('[data-qmx]'))) { try { await qmExport(b.dataset.qmx); toast(b.dataset.qmx === 'xlsx' ? 'Month exported to Excel' : 'Monthly look-ahead created', 'ok'); } catch (err) { console.error(err); toast(err.message, 'bad'); } }
});
const qmSetNW = v => { S.cfg.qm = S.cfg.qm || {}; S.cfg.qm.nameW = Math.max(140, Math.min(700, Math.round(v / 10) * 10)); autosave(); qRenderTab(); };
document.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.qmnw && S.step === 'quick') { const d = document.querySelector('.qm-drag'), l = document.querySelector('[data-qmnwv]'); if (d) d.style.left = el.value + 'px'; if (l) l.textContent = el.value + 'px'; } });
document.addEventListener('pointerdown', e => {
  const h = e.target.closest && e.target.closest('[data-qmdrag]'); if (!h || S.step !== 'quick') return; e.preventDefault();
  const wrap = h.parentElement, x0 = e.clientX, l0 = parseFloat(h.style.left) || 240; h.classList.add('on'); try { h.setPointerCapture(e.pointerId); } catch (err) { }
  const mv = ev => { const v = Math.max(140, Math.min(700, l0 + ev.clientX - x0)); h.style.left = v + 'px'; const l = document.querySelector('[data-qmnwv]'); if (l) l.textContent = Math.round(v) + 'px'; };
  const up = ev => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); qmSetNW(l0 + ev.clientX - x0); };
  h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.qmnw && S.step === 'quick') { qmSetNW(+el.value); return; } if (el.dataset && (el.dataset.qmbud || el.dataset.qmsort) && S.step === 'quick') { S.cfg.qm = S.cfg.qm || {}; if (el.dataset.qmbud) S.cfg.qm.budget = el.checked; else S.cfg.qm.sort = el.value; autosave(); qRenderTab(); return; } if (el.dataset && el.dataset.qmdates && S.step === 'quick') { S.cfg.qm = S.cfg.qm || {}; S.cfg.qm.dates = el.checked; autosave(); qRenderTab(); return; } if (el.dataset && el.dataset.qmf && S.step === 'quick') { const f = qmF(); f[el.dataset.qmf] = el.value; if (el.dataset.qmf === 'loc') f.floor = ''; qRenderTab(); } });
