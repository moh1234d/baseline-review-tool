/* ===== APP PART 53 (v9.84): Look-ahead planner – build (procurement, manpower & mobilisation, open fronts), freeze, compare & mitigate, management flags report ===== */
const LAC = { get() { return E.laCfg(LS.get('brt.la.cfg', {}) || {}); }, set(o) { const c = Object.assign(LAC.get(), o); delete c.lead; LS.set('brt.la.cfg', c); } };
S.la = S.la || { tab: 'proc', step: 2, grp: '', plot: '', fr: 'ry', cmpId: '', show: 40 };
const LA_FL = { r: ['#c0392b', 'Red'], y: ['#d4a017', 'Yellow'], g: ['#2e8b57', 'On track'] };
const laDot = f => `<span class="la-dot" style="background:${LA_FL[f][0]}" title="${LA_FL[f][1]}"></span>`;
const laD = d => d == null || !isFinite(d) ? '–' : E.fmtDate(Math.round(d));
const laDs = d => { if (d == null || !isFinite(d)) return '–'; const s = E.fmtDate(Math.round(d)); return s.replace(/ \d{4}$/, ''); };
const laLead = () => { try { return bkLeadRows().map(r => ({ code: r[0], name: r[1], apr: (+r[3] || 0) + (+r[4] || 0), rem: (+r[5] || 0) + (+r[6] || 0) })); } catch (e) { return []; } };
const laRx = () => (S.cfg && S.cfg.progressRegex) || E.PROGRESS_RX;
function laKeys(M) {
  if (M._laK) return M._laK; let K, P; try { K = E.grpKeyer(M, (S.cfg && S.cfg.qkGrpSrc) || 'auto'); } catch (e) { } try { P = E.plotKeyer(M, (S.cfg && S.cfg.qkPlotSrc) || 'auto'); } catch (e) { }
  const of = k => t => { try { return (k && k.of && k.of(t)) || ''; } catch (e) { return ''; } }, g = of(K), p = of(P);
  const vals = f => [...new Set(M.tasks.filter(t => t.type !== 'TT_WBS').map(f).filter(Boolean))].sort();
  return (M._laK = { grpOf: g, plotOf: p, grps: vals(g), plots: vals(p) });
}
const laKeep = M => { const K = laKeys(M), g = S.la.grp, p = S.la.plot; return t => (!g || K.grpOf(t) === g) && (!p || K.plotOf(t) === p); };
const laFltLabel = () => [S.la.grp, S.la.plot].filter(Boolean).join(' · ') || 'all contractors and plots';
function laRun() {
  const M = S.la.M; if (!M) return; const K = laKeys(M), p = wsP(), c = LAC.get(); c.lead = laLead();
  S.la.L = E.laBuild(M, c, { keep: laKeep(M), grpOf: K.grpOf, plotOf: K.plotOf, onSite: p && p.laOnSite ? +p.laOnSite : 0 });
}
/* the original baseline (optional): the same window is compared between the baseline and the update */
async function laLoadBase(file) {
  const x = await xerStage(file); if (!x.T.TASK) throw new Error('This file has no activities (TASK table).');
  S.la.MB = x.M; S.la.bFile = file; S.la.bName = file.name; S.la.BL = null; if (S.step === 'la' || S.step === 'lar') viewLa();
}
const laBlWeeks = () => { const c = LAC.get(), w = +S.la.blWeeks; return [c.frontWeeks, c.manWeeks, c.procWeeks].includes(w) ? w : c.manWeeks; };
function laBl() {
  const M = S.la.M, MB = S.la.MB; if (!M || !MB) return null; const key = [S.la.name, S.la.bName, S.la.grp, S.la.plot, laBlWeeks()].join('|');
  if (S.la.BL && S.la.BL.key === key) return S.la.BL; const K = laKeys(M);
  S.la.BL = Object.assign(E.laBaseline(MB, M, LAC.get(), { rx: laRx(), weeks: laBlWeeks(), keep: laKeep(M), grpOf: K.grpOf }), { key }); return S.la.BL;
}
const laBlT = code => S.la.MB ? (S.la.MB.byCode[code] || [])[0] : null;
const laVar = v => v == null ? '<span class="hint">–</span>' : `<b style="color:${v > 0 ? '#c0392b' : v < 0 ? '#2e8b57' : 'inherit'}">${v > 0 ? '+' : ''}${v} d</b>`;
async function laLoad(file) {
  const x = await xerStage(file); if (!x.T.TASK) throw new Error('This file has no activities (TASK table).');
  S.la.file = file; S.la.name = file.name; S.la.M = x.M; S.la.grp = ''; S.la.plot = ''; S.la.cmp = null; S.la.BL = null; laRun(); if (S.step === 'la') viewLa();
}
/* ---------- saved (frozen) look-aheads live with the project in Project files ---------- */
const laSnaps = () => { const p = wsP(); return p && Array.isArray(p.la) ? p.la : []; };
async function laSaveSnaps() { const p = wsP(); if (p) await wsSave(p); }
async function laFreeze() {
  const M = S.la.M, L = S.la.L; if (!M || !L) return; let p = wsP();
  if (!p) { toast('Add the update to Project files first (it is added by itself when "Files loaded on any page" is on).', 'warn'); return; }
  const K = laKeys(M), F = E.laFreeze(M, L, { rx: laRx(), keep: laKeep(M), grpOf: K.grpOf, plotOf: K.plotOf });
  Object.assign(F, { id: 'la' + Date.now().toString(36), at: Date.now(), name: S.la.name, sha: S.la.file && S.la.file._brtSha, flt: laFltLabel(), grp: S.la.grp, plot: S.la.plot, by: S.cfg.preparedBy || '' });
  p.la = (p.la || []).concat([F]); await wsSave(p); S.la.cmpId = F.id; toast('Look-ahead frozen: ' + laD(F.dd) + ' · ' + F.acts.length.toLocaleString('en-US') + ' committed activities. Compare it when the next update arrives.', 'ok'); viewLa();
}
/* ---------- compare: the frozen look-ahead against the project's later updates ---------- */
async function laCompare(id) {
  const F = laSnaps().find(x => x.id === id); if (!F) return; const p = wsP(), R = wsR(p);
  const ups = p.files.filter(f => f.kind === 'xer' && R.role[f.sha] !== 'extra' && f.sig && f.sig.dd > F.dd).sort((a, b) => a.sig.dd - b.sig.dd);
  if (!ups.length) { S.la.cmp = { id, none: true }; viewLa(); return; }
  const Ms = []; for (const f of ups) { const x = await xerStage(await wsFileOf(f)); Ms.push(x.M); }
  const C = E.laCompare(F, Ms, { rx: laRx(), minSlip: LAC.get().minSlip }); S.la.cmp = { id, C, ups: ups.map(f => f.name) };
  if (C) { F.res = { dd2: C.dd2, ppc: C.ppc, behind: Math.round(C.behind * 10) / 10, a2: Math.round(C.a2 * 10) / 10, p2: Math.round(C.p2 * 10) / 10, finishMove: C.finishMove, at: Date.now() }; await laSaveSnaps(); }
  if (S.step === 'la') viewLa();
}
/* ---------- small SVG charts (viewBox first, so the Word export can turn them into pictures) ---------- */
function laHBars(rows, o) {
  o = o || {}; const W = o.w || 560, rh = 30, H = Math.max(60, rows.length * rh + 16), L = Math.max(o.lw || 200, Math.min(300, 16 + 6.6 * Math.max(0, ...rows.map(r => Math.min(30, String(r.label).length))))), mx = Math.max(1, ...rows.map(r => Math.abs(r.v)));
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/>`;
  rows.forEach((r, i) => { const y = 8 + i * rh, bw = Math.max(r.v ? 3 : 2, (W - L - 70) * Math.abs(r.v) / mx); s += `<text x="${L - 8}" y="${y + 17}" text-anchor="end" fill="#1b2a41">${esc(dtr(r.label, 30))}</text><rect x="${L}" y="${y + 5}" width="${bw.toFixed(1)}" height="18" rx="3" fill="${r.color}"/><text x="${(L + bw + 6).toFixed(1)}" y="${y + 18}" font-weight="700" fill="#1b2a41">${esc(r.txt != null ? r.txt : r.v)}</text>`; });
  return s + '</svg>';
}
function laLineSvg(series, labels, o) {
  o = o || {}; const W = o.w || 640, H = o.h || 260, L = 46, R = 18, T = 18, B = 40, iw = W - L - R, ih = H - T - B, mx = o.max || Math.max(10, Math.ceil(Math.max(...series.flatMap(s => s.pts.map(p => p.y))) / 10) * 10), n = Math.max(2, labels.length);
  const X = i => L + iw * i / (n - 1), Y = v => T + ih - ih * Math.max(0, Math.min(mx, v)) / mx;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let k = 0; k <= 5; k++) { const v = mx * k / 5, y = Y(v); s += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e3e8ee"/><text x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#5b6b7b">${Math.round(v)}%</text>`; }
  labels.forEach((t, i) => { s += `<text x="${X(i).toFixed(1)}" y="${H - 18}" text-anchor="middle" fill="#5b6b7b">${esc(t)}</text>`; });
  series.forEach(se => { if (!se.pts.length) return; s += `<polyline fill="none" stroke="${se.color}" stroke-width="2.4" ${se.dash ? 'stroke-dasharray="6 4"' : ''} points="${se.pts.map(p => X(p.i).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}"/>`;
    if (!se.dash) se.pts.forEach(p => { if (se.below && p.i === 0 && !p.y) { s += `<circle cx="${X(p.i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.5" fill="${se.color}"/>`; return; } s += `<circle cx="${X(p.i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.5" fill="${se.color}"/><text x="${X(p.i).toFixed(1)}" y="${(Y(p.y) + (se.below ? 16 : -8)).toFixed(1)}" text-anchor="middle" font-weight="700" fill="${se.color}">${Math.round(p.y)}%</text>`; }); });
  let lx = L; series.forEach(se => { s += `<line x1="${lx}" x2="${lx + 18}" y1="${H - 5}" y2="${H - 5}" stroke="${se.color}" stroke-width="2.4" ${se.dash ? 'stroke-dasharray="5 3"' : ''}/><text x="${lx + 22}" y="${H - 1}" fill="#1b2a41">${esc(se.label)}</text>`; lx += 36 + se.label.length * 7; });
  return s + '</svg>';
}
const LA_PAL = ['#0b7a75', '#2b6cb0', '#c05621', '#6b46c1', '#2f855a', '#b7791f', '#97266d', '#4a5568'];
function laStackSvg(weeks, base, o) {
  o = o || {}; const W = o.w || 640, H = o.h || 270, L = 50, R = 16, T = 26, B = 46, iw = W - L - R, ih = H - T - B;
  const tot = {}; weeks.forEach(w => { for (const g in w.byMen) tot[g] = (tot[g] || 0) + w.byMen[g]; }); let keys = Object.keys(tot).sort((a, b) => tot[b] - tot[a]); const other = keys.slice(LA_PAL.length - 1); keys = keys.slice(0, LA_PAL.length - 1); if (other.length) keys.push('Others');
  const val = (w, k) => k === 'Others' ? other.reduce((a, g) => a + (w.byMen[g] || 0), 0) : w.byMen[k] || 0;
  const mx = Math.max(1, base || 0, ...weeks.map(w => w.men)) * 1.12, n = weeks.length || 1, bw = iw / n, gw = bw * 0.56, Y = v => T + ih - ih * v / mx;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4; s += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#e3e8ee"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" fill="#5b6b7b">${Math.round(v)}</text>`; }
  weeks.forEach((w, i) => { const x = L + i * bw + (bw - gw) / 2; let acc = 0; keys.forEach((k, j) => { const v = val(w, k); if (v <= 0) return; s += `<rect x="${x.toFixed(1)}" y="${Y(acc + v).toFixed(1)}" width="${gw.toFixed(1)}" height="${(Y(acc) - Y(acc + v)).toFixed(1)}" fill="${LA_PAL[j]}"><title>${esc(k)}: ${Math.round(v)}</title></rect>`; acc += v; });
    s += `<text x="${(x + gw / 2).toFixed(1)}" y="${(Y(acc) - 6).toFixed(1)}" text-anchor="middle" font-weight="700" fill="${w.flag === 'r' ? '#c0392b' : w.flag === 'y' ? '#b7791f' : '#1b2a41'}">${Math.round(w.men)}</text><text x="${(x + gw / 2).toFixed(1)}" y="${H - B + 16}" text-anchor="middle" fill="#5b6b7b">w/c ${esc(laDs(w.from))}</text>`; });
  if (base > 0) s += `<line x1="${L}" x2="${W - R}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="#c0392b" stroke-width="1.6" stroke-dasharray="6 4"/><text x="${W - R}" y="${(Y(base) - 5).toFixed(1)}" text-anchor="end" fill="#c0392b" font-weight="700">${o.onSite ? 'on site ' : 'this week '}${Math.round(base)}</text>`;
  let lx = L, ly = H - 6; keys.forEach((k, j) => { const t = dtr(k, 24); if (lx + 24 + t.length * 6 > W - 10) { lx = L; ly -= 0; } s += `<rect x="${lx}" y="${ly - 9}" width="10" height="10" fill="${LA_PAL[j]}"/><text x="${lx + 14}" y="${ly}" fill="#1b2a41">${esc(t)}</text>`; lx += 24 + t.length * 6; });
  return s + '</svg>';
}
/* a row's mini timeline over the procurement window: needed-on-site → installation, coloured by flag; tick = expected delivery */
function laMini(p, L) {
  const W = 230, H = 22, a = L.dd, b = L.dd + L.cfg.procWeeks * 7, X = d => Math.max(0, Math.min(W, (d - a) / (b - a) * W)); let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  for (let k = 0; k <= L.cfg.procWeeks; k++) { const x = X(a + 7 * k); s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="3" y2="${H - 3}" stroke="#eef2f6"/>`; }
  const x1 = X(p.reqSite), x2 = X(p.need); s += `<rect x="${x1.toFixed(1)}" y="7" width="${Math.max(3, x2 - x1).toFixed(1)}" height="8" rx="3" fill="${LA_FL[p.flag][0]}" opacity=".85"/>`;
  if (!p.delivered) { const xe = X(p.expected); s += `<line x1="${xe.toFixed(1)}" x2="${xe.toFixed(1)}" y1="2" y2="${H - 2}" stroke="#1b2a41" stroke-width="2.2"/>`; if (p.expected > b) s += `<text x="${W - 2}" y="9" font-size="8" text-anchor="end" fill="#1b2a41">▶</text>`; }
  return s + '</svg>';
}
/* ---------- page ---------- */
function viewLa() {
  if (S.step !== 'la' && S.step !== 'lar') return; // only while the planner is the open page (async work may finish after you leave)
  const M = S.la.M, L = S.la.L, c = LAC.get(), snaps = laSnaps();
  const stepCard = (k, t, sub, on) => `<button type="button" class="la-step ${S.la.step === k ? 'on' : ''}" data-lastep="${k}"><b>${k} · ${esc(t)}${on ? ' ✓' : ''}</b><small>${esc(sub)}</small></button>`;
  let h = `<header class="ph"><h1>Look-ahead planner</h1><p>Plan ahead · look-ahead windows from a progress update, frozen and checked against the next update, with mitigation and a flags report for management.</p></header>
  <div class="la-steps">${stepCard(1, S.la.MB ? 'Baseline & update' : 'Load update', M ? (S.la.MB ? 'BL + ' : '') + dtr(wsShort(S.la.name), 34) : 'Current update from Project files', !!M)}${stepCard(2, 'Build & review', M ? c.procWeeks + ' / ' + c.manWeeks + ' / ' + c.frontWeeks + ' weeks' : '3 windows', false)}${stepCard(3, 'Compare & mitigate', snaps.length ? snaps.length + ' frozen look-ahead' + (snaps.length > 1 ? 's' : '') : 'freeze one first', false)}${stepCard(4, 'Report', 'flags for management', false)}</div>`;
  if (S.la.step === 1 || !M) { const MB = S.la.MB; h += `<div class="ws-grid"><section class="card"><h2>Original baseline <small>optional – to compare the look-ahead window with what the baseline planned</small></h2>${MB ? `<p>Using <b>${esc(S.la.bName)}</b> · data date <b>${esc(laD(MB.dataDate))}</b> · finish ${esc(laD(MB.maxEF))}. <button type="button" class="linkbtn" data-labase="clear">Do not use a baseline</button></p>` : '<p class="hint">Taken from the Baseline in Project files when there is one. You can also load it here.</p>'}${drop('la-bxer', '.xer,.txt', false, MB ? 'Load a different baseline' : 'Choose the baseline XER')}</section>
  <section class="card"><h2>Progress update</h2>${M ? `<p>Using <b>${esc(S.la.name)}</b> · data date <b>${esc(laD(M.dataDate))}</b>.</p>` : '<p class="hint">The look-ahead is built from the Current update in Project files. You can also load an XER here.</p>'}${drop('la-xer', '.xer,.txt', false, M ? 'Load a different XER' : 'Choose the update XER')}</section></div>${M ? '<div class="actions"><button type="button" class="btn primary" data-lastep="2">Build & review ▸</button></div>' : ''}`; $('#main').innerHTML = h + laSetCard(c); return; }
  const K = laKeys(M), sel = (id, list, v, all) => `<select data-laflt="${id}"><option value="">${all}</option>${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  h += `<div class="la-flt card"><b>Filter</b><label>Contractor / package ${K.grps.length ? sel('grp', K.grps, S.la.grp, 'All contractors') : '<span class="hint">no contractor code found</span>'}</label><label>Plot / building ${K.plots.length ? sel('plot', K.plots, S.la.plot, 'All plots') : '<span class="hint">none found</span>'}</label><span class="hint">Update: <b>${esc(dtr(wsShort(S.la.name), 40))}</b> · data date ${esc(laD(M.dataDate))}</span><span class="ws-sp"></span><button type="button" class="btn" data-laset="1">Settings</button><button type="button" class="btn primary" data-lafreeze="1" title="Keep this look-ahead to compare it with the next update">Issue & freeze look-ahead</button></div>`;
  if (S.la.showSet) h += laSetCard(c);
  if (S.la.step === 2) {
    const tabs = [['proc', '📦 Procurement · ' + c.procWeeks + ' weeks', L.cnt.proc], ['man', '👷 Manpower & mobilisation · ' + c.manWeeks + ' weeks', { r: L.cnt.man.r + L.cnt.mob.r, y: L.cnt.man.y + L.cnt.mob.y }], ['front', '🧱 Open work fronts · ' + c.frontWeeks + ' weeks', L.cnt.fronts], ['bl', '📐 Baseline vs update', S.la.MB && laBl() ? { r: laBl().cnt.over + laBl().cnt.out, y: laBl().cnt.late } : {}]];
    h += `<div class="la-tabs">${tabs.map(([k, t, n]) => `<button type="button" class="${S.la.tab === k ? 'on' : ''}" data-latab="${k}">${t}${n.r ? ` <span class="chip r">${n.r}</span>` : ''}${n.y ? ` <span class="chip y">${n.y}</span>` : ''}</button>`).join('')}</div>`;
    h += S.la.tab === 'man' ? laManTab(L) : S.la.tab === 'front' ? laFrontTab(L) : S.la.tab === 'bl' ? laBlTab() : laProcTab(L);
  } else if (S.la.step === 3) h += laCmpTab(); else h += laRepTab();
  $('#main').innerHTML = h; laColsInit();
}
/* ---------- resizable columns: drag the divider at a header's right edge; widths saved per table; double-click resets that column ---------- */
const LACOL = { get() { return LS.get('brt.la.cols', {}) || {}; }, set(k, v) { const a = LACOL.get(); if (v) a[k] = v; else delete a[k]; LS.set('brt.la.cols', a); } };
function laColsInit() {
  document.querySelectorAll('table[data-lacols]').forEach(tb => {
    const key = tb.dataset.lacols, ths = [...tb.querySelectorAll('thead th')], saved = LACOL.get()[key];
    if (saved && saved.length === ths.length) { tb.classList.add('la-fixed'); ths.forEach((th, i) => { th.style.width = saved[i] + 'px'; }); tb.style.width = saved.reduce((a, b) => a + b, 0) + 'px'; }
    ths.forEach((th, i) => { if (i === ths.length - 1 || th.querySelector('.la-rsz')) return; const h = document.createElement('span'); h.className = 'la-rsz'; h.dataset.i = i; h.title = 'Drag to resize · double-click to reset'; th.appendChild(h); });
  });
}
function laColsFreeze(tb) { const ths = [...tb.querySelectorAll('thead th')]; const w = ths.map(th => Math.round(th.getBoundingClientRect().width)); ths.forEach((th, i) => { th.style.width = w[i] + 'px'; }); tb.style.width = w.reduce((a, b) => a + b, 0) + 'px'; tb.classList.add('la-fixed'); return ths; }
document.addEventListener('pointerdown', e => {
  const h = e.target.closest && e.target.closest('.la-rsz'); if (!h) return; e.preventDefault(); const tb = h.closest('table'), ths = laColsFreeze(tb), i = +h.dataset.i, th = ths[i], x0 = e.clientX, w0 = th.getBoundingClientRect().width, t0 = tb.getBoundingClientRect().width;
  h.classList.add('on'); document.body.classList.add('la-resizing');
  const mv = ev => { const w = Math.max(40, w0 + ev.clientX - x0); th.style.width = w + 'px'; tb.style.width = (t0 + w - w0) + 'px'; };
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); h.classList.remove('on'); document.body.classList.remove('la-resizing'); LACOL.set(tb.dataset.lacols, ths.map(x => Math.round(x.getBoundingClientRect().width))); };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
});
document.addEventListener('dblclick', e => {
  const h = e.target.closest && e.target.closest('.la-rsz'); if (!h) return; const tb = h.closest('table'), key = tb.dataset.lacols, a = LACOL.get()[key]; if (!a) return;
  const ths = [...tb.querySelectorAll('thead th')]; ths.forEach(th => { th.style.width = ''; }); tb.style.width = ''; tb.classList.remove('la-fixed');
  const nat = ths.map(th => Math.round(th.getBoundingClientRect().width)), i = +h.dataset.i; a[i] = nat[i]; LACOL.set(key, a); laColsInit();
});
const laFrBtns = () => `<span class="la-frb">${[['ry', 'Red & yellow'], ['r', 'Red'], ['all', 'All']].map(([k, t]) => `<button type="button" class="${S.la.fr === k ? 'on' : ''}" data-lafr="${k}">${t}</button>`).join('')}</span>`;
const laPick = L => S.la.fr === 'all' ? L : L.filter(x => S.la.fr === 'r' ? x.flag === 'r' : x.flag !== 'g');
function laMore(n, shown) { return n > shown ? `<p class="hint">Showing ${shown} of ${n.toLocaleString('en-US')} · <button type="button" class="linkbtn" data-lamore="1">show 100 more</button> · all rows are in the Excel.</p>` : ''; }
function laProcTab(L) {
  const c = L.cfg, rows = laPick(L.proc), show = rows.slice(0, S.la.show);
  return `<section class="card"><div class="la-hd"><h2>Material needed in the next ${c.procWeeks} weeks <small>${esc(laD(L.dd))} → ${esc(laD(L.dd + c.procWeeks * 7))} · on site at least ${c.siteBuf} days before installation (long lead ${(c.cats.find(x => x.key === 'long') || {}).buf || '–'}, bulk ${(c.cats.find(x => x.key === 'short') || {}).buf || '–'})</small></h2><span><span class="chip r">${L.cnt.proc.r} red</span> <span class="chip y">${L.cnt.proc.y} yellow</span> <span class="chip g">${L.cnt.proc.g} on track</span></span>${laFrBtns()}</div>
  ${L.proc.length ? `<div class="scroll"><table class="tbl la-tbl" data-lacols="${S.la.MB ? 'proc-bl' : 'proc'}"><thead><tr><th></th><th>Material / package</th><th>Needed for</th>${S.la.MB ? '<th class="n">Installation in baseline</th>' : ''}<th class="n">Installation</th><th class="n">On site by</th><th>Procurement status</th><th class="n">Expected</th><th>${c.procWeeks}-week view <small>(bar = on-site window · line = delivery)</small></th><th>Flag reason</th></tr></thead><tbody>
  ${show.map(p => `<tr><td>${laDot(p.flag)}</td><td><b>${esc(p.name)}</b><small class="ws-sub">${esc(p.grp || '')}${p.cat !== 'Standard' ? ' · ' + esc(p.cat) : ''}</small></td><td>${esc(p.use)}${p.crit ? ' <span class="chip r" title="Critical">crit</span>' : ''}</td>${S.la.MB ? (() => { const b = laBlT(p.useCode); return `<td class="n">${b ? esc(laDs(b.es)) : '<span class="hint">not in BL</span>'}</td>`; })() : ''}<td class="n">${esc(laDs(p.need))}${S.la.MB ? (() => { const b = laBlT(p.useCode); return b ? '<small class="ws-sub">' + laVar(Math.round(p.need - b.es)) + '</small>' : ''; })() : ''}</td><td class="n"><b>${esc(laDs(p.reqSite))}</b></td><td>${esc(p.status)}${p.orderBy != null && !p.ordered ? `<small class="ws-sub">order by ${esc(laDs(p.orderBy))}</small>` : ''}</td><td class="n">${p.delivered ? 'on site' : esc(laDs(p.expected))}</td><td>${laMini(p, L)}</td><td class="la-why">${esc(p.why)}</td></tr>`).join('')}</tbody></table></div>${laMore(rows.length, show.length)}` : '<p class="hint">No procurement activity linked to work in this window. The tool looks for procurement activities (WBS named procurement / material, or submittal, approval, order, fabrication and delivery activities) linked to construction work.</p>'}
  <p class="hint">Red: delivery less than ${c.redBuf} days before installation, or the order-by date passed and not ordered. Yellow: on site later than the rule for its category, order-by date within ${c.warnDays} days, or no procurement steps to confirm the date. Order-by = on-site date − lead time (Relationship bank › Lead times, else the schedule's own steps) − ${c.apprDays} days approval when not approved.</p></section>`;
}
function laManTab(L) {
  const c = L.cfg, p = wsP(), peak = L.weeks.reduce((a, w) => w.men > a.men ? w : a, L.weeks[0] || { men: 0 });
  const msg = L.base > 0 && peak && peak.men > L.base ? `Week of ${laDs(peak.from)} needs <b>${Math.round(peak.men)}</b> – ${Math.round(peak.men - L.base)} more than ${L.onSite ? 'on site' : 'this week'}.` : 'No ramp-up above ' + (L.onSite ? 'the manpower on site' : 'this week') + ' in the window.';
  return `<div class="ws-grid"><section class="card"><h2>Manpower needed, next ${c.manWeeks} weeks <small>average workers a day (labour resources, ${c.hpd} h per man-day, ${c.wdw} days a week) by contractor</small></h2>${laStackSvg(L.weeks, L.base, { onSite: L.onSite })}
    <p class="hint">${msg}</p><label class="f" style="max-width:320px"><span>Manpower on site now (from the daily report)</span><input type="number" min="0" step="1" data-laonsite="1" value="${p && p.laOnSite ? p.laOnSite : ''}" placeholder="optional – else this week's plan"></label><p class="hint">Yellow: a week needs more than ${c.ramp}% over ${L.onSite ? 'the manpower on site' : 'this week'}; red (with manpower on site entered): more than ${2 * c.ramp}%.</p></section>
  <section class="card"><h2>Mobilisation needed <small>contractors / packages not yet started that start in the window</small></h2>${L.mob.length ? `<table class="tbl compact la-tbl" data-lacols="mob"><thead><tr><th></th><th>Contractor / package</th><th>First activity</th><th class="n">Starts</th><th>Status</th></tr></thead><tbody>${L.mob.map(m => `<tr><td>${laDot(m.flag)}</td><td><b>${esc(m.grp)}</b></td><td>${esc(m.act)}</td><td class="n">${esc(laDs(m.start))}</td><td class="la-why">${esc(m.why)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Every contractor with work in the window has already started on site.</p>'}
    <h2 style="margin-top:16px">Largest trades <small>average workers a day</small></h2><table class="tbl compact la-tbl" data-lacols="trade"><thead><tr><th>Labour resource</th>${L.weeks.map(w => `<th class="n">w/c ${esc(laDs(w.from))}</th>`).join('')}</tr></thead><tbody>${L.trades.slice(0, 10).map(t => `<tr><td>${esc(t.name)}</td>${t.men.map(v => `<td class="n">${Math.round(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></section></div>`;
}
function laFrontTab(L) {
  const c = L.cfg, rows = laPick(L.fronts), show = rows.slice(0, S.la.show);
  return `<section class="card"><div class="la-hd"><h2>Activities starting in the next ${c.frontWeeks} weeks <small>is the work front open?</small></h2><span><span class="chip r">${L.cnt.fronts.r} red</span> <span class="chip y">${L.cnt.fronts.y} yellow</span> <span class="chip g">${L.cnt.fronts.g} open</span></span>${laFrBtns()}</div>
  ${L.fronts.length ? `<div class="scroll"><table class="tbl la-tbl" data-lacols="${S.la.MB ? 'front-bl' : 'front'}"><thead><tr><th></th><th>Activity</th><th>Contractor</th><th>Plot</th>${S.la.MB ? '<th class="n">Baseline start</th>' : ''}<th class="n">Start</th><th class="n">Finish</th><th class="n">Float</th><th>Front</th></tr></thead><tbody>${show.map(f => `<tr><td>${laDot(f.flag)}</td><td><b>${esc(f.name)}</b><small class="ws-sub">${esc(f.code)}</small></td><td>${esc(f.grp)}</td><td>${esc(f.plot)}</td>${S.la.MB ? (() => { const b = laBlT(f.code); return `<td class="n">${b ? esc(laDs(b.es)) : '<span class="hint">not in BL</span>'}</td>`; })() : ''}<td class="n">${esc(laDs(f.start))}${S.la.MB ? (() => { const b = laBlT(f.code); return b ? '<small class="ws-sub">' + laVar(Math.round(f.start - b.es)) + '</small>' : ''; })() : ''}</td><td class="n">${esc(laDs(f.finish))}</td><td class="n">${f.tf == null ? '–' : f.tf}${f.crit ? ' <span class="chip r">crit</span>' : ''}</td><td class="la-why">${esc(f.why)}</td></tr>`).join('')}</tbody></table></div>${laMore(rows.length, show.length)}` : '<p class="hint">No activity starts in this window.</p>'}
  <p class="hint">Red: a predecessor finishes after the start, a material / approval arrives less than ${c.redBuf} days before it, or a critical activity has a tight front. Yellow: the predecessor finishes less than ${c.frontTight} days before the start. Finish-to-finish links do not hold the start and are not counted.</p></section>`;
}
function laBlTab() {
  if (!S.la.MB) return `<section class="card"><h2>Baseline vs update</h2><p class="hint">Load the original baseline in step 1 (or mark one as Baseline in Project files) to compare this look-ahead window with what the baseline planned for the same weeks.</p><button type="button" class="btn" data-lastep="1">Load the baseline</button></section>`;
  const B = laBl(), c = LAC.get(), wsel = `<span class="la-frb">${[[c.frontWeeks, 'Fronts'], [c.manWeeks, 'Manpower'], [c.procWeeks, 'Procurement']].filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i).map(([w, t]) => `<button type="button" class="${laBlWeeks() === w ? 'on' : ''}" data-lablw="${w}">${w} weeks · ${t}</button>`).join('')}</span>`;
  const tile = (lab, val, sub, col) => `<div class="kpi" style="border-left-color:${col}"><small>${lab}</small><b>${val}</b><small>${sub}</small></div>`, cats = ['over', 'late', 'out', 'in', 'new', 'on', 'done'], col = { over: '#c0392b', late: '#d4a017', out: '#c0392b', in: '#2b6cb0', new: '#6b46c1', on: '#2e8b57', done: '#2e8b57' };
  const flt = S.la.blCat || 'issues', rows = B.rows.filter(r => flt === 'all' ? true : flt === 'issues' ? ['over', 'late', 'out'].includes(r.cat) : r.cat === flt), show = rows.slice(0, S.la.show);
  const mx = Math.max(1, ...B.men.map(w => Math.max(w.bl, w.up))) * 1.15, W = 620, H = 230, L0 = 46, bw = (W - L0 - 16) / B.men.length, Y = v => H - 40 - (H - 64) * v / mx;
  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4; svg += `<line x1="${L0}" x2="${W - 16}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#e3e8ee"/><text x="${L0 - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" fill="#5b6b7b">${Math.round(v)}</text>`; }
  B.men.forEach((w, i) => { const x = L0 + i * bw, g = bw * 0.3; svg += `<rect x="${(x + bw * 0.18).toFixed(1)}" y="${Y(w.bl).toFixed(1)}" width="${g.toFixed(1)}" height="${(H - 40 - Y(w.bl)).toFixed(1)}" fill="#94a3b8"/><rect x="${(x + bw * 0.52).toFixed(1)}" y="${Y(w.up).toFixed(1)}" width="${g.toFixed(1)}" height="${(H - 40 - Y(w.up)).toFixed(1)}" fill="#0b7a75"/><text x="${(x + bw * 0.33).toFixed(1)}" y="${(Y(w.bl) - 4).toFixed(1)}" text-anchor="middle" fill="#5b6b7b">${Math.round(w.bl)}</text><text x="${(x + bw * 0.67).toFixed(1)}" y="${(Y(w.up) - 4).toFixed(1)}" text-anchor="middle" font-weight="700" fill="#0b7a75">${Math.round(w.up)}</text><text x="${(x + bw / 2).toFixed(1)}" y="${H - 24}" text-anchor="middle" fill="#5b6b7b">w/c ${esc(laDs(w.from))}</text>`; });
  svg += `<rect x="${L0}" y="${H - 12}" width="10" height="10" fill="#94a3b8"/><text x="${L0 + 14}" y="${H - 3}">Baseline</text><rect x="${L0 + 80}" y="${H - 12}" width="10" height="10" fill="#0b7a75"/><text x="${L0 + 94}" y="${H - 3}">Update</text></svg>`;
  return `<section class="card"><div class="la-hd"><h2>The same weeks in the baseline and in the update <small>${esc(laD(B.dd))} → ${esc(laD(B.end))} · ${esc(laFltLabel())} · baseline ${esc(dtr(wsShort(S.la.bName), 40))}</small></h2>${wsel}</div>
  <div class="kpis la-kpis" style="margin-top:12px">${tile('Work planned in these weeks', B.blPct.toFixed(1) + '% → ' + B.upPct.toFixed(1) + '%', 'of the project, baseline → update (weighted ' + (B.basis === 'weight' ? 'by weightage' : B.basis === 'cost' ? 'by cost' : 'by duration') + ')', B.upPct < B.blPct * 0.85 ? '#c0392b' : B.upPct < B.blPct ? '#d4a017' : '#2e8b57')}${tile('Overdue against the baseline', B.cnt.over.toLocaleString('en-US'), 'baseline finished them before ' + laDs(B.dd) + ', still open', B.cnt.over ? '#c0392b' : '#2e8b57')}${tile('Moved out of these weeks', B.cnt.out.toLocaleString('en-US'), 'baseline had them here, the update later', B.cnt.out ? '#c0392b' : '#2e8b57')}${tile('Here, but later than baseline', B.cnt.late.toLocaleString('en-US'), B.cnt.on + ' on baseline · ' + B.cnt.done + ' finished', B.cnt.late ? '#d4a017' : '#2e8b57')}${tile('Forecast finish vs baseline', B.finishVar == null ? '–' : (B.finishVar > 0 ? '+' : '') + B.finishVar + ' d', laDs(B.blFinish) + ' → ' + laDs(B.upFinish), B.finishVar > 0 ? '#c0392b' : '#2e8b57')}</div>
  <div class="ws-grid"><div><h2>Workers a day, baseline vs update</h2>${svg}<p class="hint">Labour resources only (${c.hpd} h per man-day, ${c.wdw} days a week). A gap means the work planned for these weeks has moved – it has to be found later or recovered.</p></div>
  <div><h2>Where the baseline's work went</h2>${laHBars(cats.filter(k => B.cnt[k]).map(k => ({ label: E.LA_BL_CAT[k], v: B.cnt[k], color: col[k] })), { lw: 230 })}</div></div></section>
  <section class="card"><div class="la-hd"><h2>Activities <small>baseline dates against the update</small></h2><span class="la-frb">${[['issues', 'Overdue, late & moved out'], ...cats.filter(k => B.cnt[k]).map(k => [k, E.LA_BL_CAT[k] + ' (' + B.cnt[k] + ')']), ['all', 'All']].map(([k, t]) => `<button type="button" class="${flt === k ? 'on' : ''}" data-lablc="${k}">${esc(t)}</button>`).join('')}</span></div>
  ${rows.length ? `<div class="scroll"><table class="tbl la-tbl" data-lacols="bl"><thead><tr><th></th><th>Activity</th><th>Contractor</th><th class="n">Baseline start</th><th class="n">Baseline finish</th><th class="n">Start now</th><th class="n">Finish now</th><th class="n">Start var.</th><th class="n">Finish var.</th><th class="n">% done</th><th>Where it went</th></tr></thead><tbody>
  ${show.map(r => `<tr><td><span class="la-dot" style="background:${col[r.cat]}"></span></td><td><b>${esc(r.n)}</b><small class="ws-sub">${esc(r.c)}${r.crit ? ' · <span class="chip r">crit</span>' : ''}</small></td><td>${esc(r.g)}</td><td class="n">${esc(laDs(r.bs))}</td><td class="n">${esc(laDs(r.bf))}</td><td class="n">${esc(laDs(r.us))}</td><td class="n">${esc(laDs(r.uf))}</td><td class="n">${laVar(r.sv)}</td><td class="n">${laVar(r.fv)}</td><td class="n">${r.pct}%</td><td>${esc(E.LA_BL_CAT[r.cat])}</td></tr>`).join('')}</tbody></table></div>${laMore(rows.length, show.length)}` : '<p class="hint">Nothing in this group.</p>'}
  <p class="hint">Activities are matched by activity ID. Variance = update − baseline in calendar days (+ = later). Overdue: the baseline finished it before the data date and it is still open.</p></section>`;
}
function laMitSuggest(d) {
  if (d.done) return 'Finished late – no action';
  if (d.proc) return 'Expedite: confirm the delivery date in writing; air freight or an approved alternative';
  if (d.reason === 'Material / procurement') return 'Expedite delivery or approve an alternative in stock';
  if (d.reason === 'Predecessor late') return 'Recover the predecessor first; check whether work can overlap (FS → SS)';
  if (d.reason === 'Manpower') return d.rec > 0 ? 'Add crews: about +' + d.rec + '% output' : 'Add a second crew / shift';
  if (d.rec > 0) return 'Raise output by about ' + d.rec + '% (extra crew or longer shifts)';
  if (d.rec === -1) return 'Cannot be recovered by acceleration alone – resequence or accept the slip';
  return '';
}
function laCmpTab() {
  const snaps = laSnaps(); if (!snaps.length) return `<section class="card"><h2>Compare & mitigate</h2><p class="hint">Freeze a look-ahead first (Issue & freeze look-ahead). When the next update is added to Project files, it is compared here: planned against actual progress, commitments met (PPC), activities that slipped, the catch-up rate needed and the mitigation for each delay.</p></section>`;
  const id = S.la.cmpId && snaps.some(x => x.id === S.la.cmpId) ? S.la.cmpId : snaps[snaps.length - 1].id; S.la.cmpId = id; const F = snaps.find(x => x.id === id), X = S.la.cmp && S.la.cmp.id === id ? S.la.cmp : null;
  let h = `<div class="la-flt card"><b>Look-ahead</b><select data-lacmp="1">${snaps.map(x => `<option value="${esc(x.id)}" ${x.id === id ? 'selected' : ''}>${esc(laD(x.dd))} (frozen) · ${esc(dtr(x.flt, 30))}${x.res ? ' · PPC ' + (x.res.ppc == null ? '–' : x.res.ppc + '%') : ''}</option>`).join('')}</select><span class="hint">${F.acts.length.toLocaleString('en-US')} committed activities · ${F.weeks} weeks to ${esc(laD(F.end))} · weighted ${F.basis === 'weight' ? 'by ' + esc(F.rsrc) : F.basis === 'cost' ? 'by budgeted cost' : 'by duration'}</span><span class="ws-sp"></span><button type="button" class="btn ghost" data-ladel="${esc(id)}">Remove</button><button type="button" class="btn primary" data-lago="4">Management report ▸</button></div>`;
  if (!X) { setTimeout(() => laCompare(id), 0); return h + '<section class="card"><p class="hint">⏳ Comparing with the later updates in Project files…</p></section>'; }
  if (X.none || !X.C) return h + `<section class="card"><p class="hint">No update after ${esc(laD(F.dd))} in Project files yet. Add the next update (drop it anywhere) and it is compared here.</p></section>`;
  const C = X.C, N = F.notes = F.notes || {}, tile = (lab, val, sub, col) => `<div class="kpi" style="border-left-color:${col}"><small>${lab}</small><b>${val}</b><small>${sub}</small></div>`;
  const reasons = {}; C.delayed.forEach(d => { const r = (N[d.c] && N[d.c].r) || d.reason || 'Not given'; reasons[r] = (reasons[r] || 0) + 1; });
  const labels = C.plan.map((p, i) => 'W' + i), pts = C.plan.map((p, i) => ({ i, y: p.pct })), act = C.actual.map(a => ({ i: Math.min(C.plan.length - 1, (a.x - F.dd) / 7), y: a.pct }));
  const last = act[act.length - 1], catchUp = C.past ? [] : [last, { i: C.plan.length - 1, y: 100 }];
  h += `<div class="kpis la-kpis">${tile('PPC – commitments met', C.ppc == null ? '–' : C.ppc + '%', C.done + ' of ' + C.committed + ' due by ' + laDs(Math.min(C.dd2, F.end)), C.ppc == null ? '#94a3b8' : C.ppc < 60 ? '#c0392b' : C.ppc < 80 ? '#d4a017' : '#2e8b57')}${tile('Planned vs actual', Math.round(C.p2) + '% / ' + Math.round(C.a2) + '%', Math.round(C.behind) + ' points ' + (C.behind >= 0 ? 'behind' : 'ahead') + ' at ' + laDs(C.dd2), C.behind > 10 ? '#c0392b' : C.behind > 3 ? '#d4a017' : '#2e8b57')}${tile('Slipped out of the window', C.slipOut.toLocaleString('en-US'), 'now finish after ' + laDs(F.end), C.slipOut ? '#d4a017' : '#2e8b57')}${C.past ? tile('Window closed', Math.round(100 - C.a2) + '%', 'of the look-ahead work not done', C.a2 < 80 ? '#c0392b' : '#2e8b57') : tile('Catch-up needed', Math.round(C.req) + '%/wk', 'achieved ' + C.best.toFixed(1) + '%/wk' + (C.ratio ? ' · ' + C.ratio.toFixed(1) + '×' : ''), C.ratio > 1.2 ? '#c0392b' : C.ratio > 1 ? '#d4a017' : '#2e8b57')}${tile('Forecast finish moved', C.finishMove == null ? '–' : (C.finishMove > 0 ? '+' : '') + C.finishMove + ' d', 'since the look-ahead', C.finishMove > 0 ? '#c0392b' : '#2e8b57')}</div>
  <div class="ws-grid"><section class="card"><h2>Plan vs actual in the window <small>% of the look-ahead work, weighted ${F.basis === 'weight' ? 'by ' + esc(F.rsrc) : F.basis === 'cost' ? 'by budgeted cost' : 'by duration'} · ${esc(F.flt)}</small></h2>${laLineSvg([{ label: 'Look-ahead plan (frozen ' + laDs(F.dd) + ')', color: '#1b2a41', pts }, { label: 'Actual from updates', color: '#c0392b', pts: act, below: true }].concat(catchUp.length ? [{ label: 'catch-up needed', color: '#c0392b', dash: true, pts: catchUp }] : []), labels, { max: 100 })}<p class="hint">Compared with ${X.ups.map(n => esc(wsShort(n))).join(', ')}.</p></section>
  <section class="card"><h2>Why activities slipped <small>picked per activity (suggested from the logic until you pick)</small></h2>${laHBars(Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ label: k, v, color: i === 0 ? '#c0392b' : i < 3 ? '#d4a017' : '#94a3b8' })), { lw: 170 })}</section></div>`;
  const show = C.delayed.slice(0, S.la.show);
  h += `<section class="card"><h2>Delayed and at-risk activities with mitigation <small>critical first, then by slip · ${C.delayed.length.toLocaleString('en-US')} slipped ≥ ${LAC.get().minSlip} day</small></h2>${C.delayed.length ? `<div class="scroll"><table class="tbl la-tbl la-mit" data-lacols="mit"><thead><tr><th></th><th>Activity</th><th>Contractor</th><th class="n">Planned finish</th><th class="n">Now</th><th class="n">Slip</th><th>Reason</th><th>Mitigation</th><th>Owner</th><th>Due</th></tr></thead><tbody>
  ${show.map(d => { const n = N[d.c] || {}, r = n.r || d.reason || ''; return `<tr><td>${laDot(d.crit ? 'r' : 'y')}</td><td><b>${esc(d.n)}</b><small class="ws-sub">${esc(d.c)} · ${d.done ? 'finished' : d.pct + '%'}${d.rec > 0 ? ' · needs +' + d.rec + '% output' : ''}</small></td><td>${esc(d.g)}</td><td class="n">${esc(laDs(d.pf))}</td><td class="n">${esc(laDs(d.nf))}</td><td class="n"><b style="color:${d.crit ? '#c0392b' : '#b7791f'}">+${d.slip} d</b></td>
    <td><select data-lanote="${esc(d.c)}" data-f="r"><option value="">–</option>${E.LA_REASONS.map(x => `<option ${x === r ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></td><td><input data-lanote="${esc(d.c)}" data-f="m" value="${esc(n.m != null ? n.m : laMitSuggest(Object.assign({}, d, { reason: r })))}"></td><td><input data-lanote="${esc(d.c)}" data-f="o" value="${esc(n.o || '')}" placeholder="Contractor" style="width:110px"></td><td><input type="date" data-lanote="${esc(d.c)}" data-f="d" value="${esc(n.d || '')}"></td></tr>`; }).join('')}</tbody></table></div>${laMore(C.delayed.length, show.length)}` : '<p class="hint">No committed activity slipped. 👍</p>'}
  <p class="hint">Needed output = remaining duration ÷ (remaining duration − slip) − 1: the extra production rate that would win the slip back. Over 200% it reads "cannot be recovered by acceleration alone". Reasons, mitigation, owner and due date are saved with this look-ahead and go into the management report.</p></section>`;
  return h;
}
/* ---------- summary shared by the report page, Word and Excel ---------- */
function laSummary() {
  const L = S.la.L, snaps = laSnaps(), F = snaps.find(x => x.id === S.la.cmpId) || snaps[snaps.length - 1], X = F && S.la.cmp && S.la.cmp.id === F.id ? S.la.cmp : null, C = X && X.C ? X.C : null, N = F ? F.notes || {} : {};
  const flags = [];
  if (C) C.delayed.filter(d => !d.done).slice(0, 8).forEach(d => { const n = N[d.c] || {}; flags.push({ f: d.crit ? 'r' : 'y', issue: d.n + ' – ' + ((n.r || d.reason) || 'slipped') , impact: '+' + d.slip + ' d' + (d.crit ? ' · critical' : ''), mit: n.m != null ? n.m : laMitSuggest(Object.assign({}, d, { reason: n.r || d.reason })), own: [n.o, n.d].filter(Boolean).join(' · ') }); });
  if (L) {
    L.proc.filter(p => p.flag !== 'g').slice(0, 6).forEach(p => flags.push({ f: p.flag, issue: p.name + ' – ' + p.status, impact: 'needed ' + laDs(p.need) + ' for ' + dtr(p.use, 40) + (p.crit ? ' · critical' : ''), mit: p.flag === 'r' ? (p.ordered ? 'Expedite delivery / air freight; confirm the factory slot' : 'Place the order now or approve an alternative in stock') : 'Confirm the delivery date in writing', own: p.grp || '' }));
    L.mob.slice(0, 4).forEach(m => flags.push({ f: m.flag, issue: m.grp + ' not mobilised (starts ' + laDs(m.start) + ')', impact: dtr(m.act, 50), mit: 'Issue the mobilisation notice; confirm site facilities and storage', own: 'PMC' }));
    L.weeks.filter(w => w.flag !== 'g').slice(0, 2).forEach(w => flags.push({ f: w.flag, issue: 'Manpower: week of ' + laDs(w.from) + ' needs ' + Math.round(w.men) + ' (' + (L.onSite ? 'on site ' : 'this week ') + Math.round(L.base) + ')', impact: '+' + Math.round(w.gap) + ' workers a day', mit: 'Mobilise the extra crews before the week starts; stagger areas', own: '' }));
    L.fronts.filter(f => f.flag === 'r' && f.crit).slice(0, 4).forEach(f => flags.push({ f: 'r', issue: f.name + ' – front not open', impact: 'starts ' + laDs(f.start) + ' · critical', mit: f.why, own: f.grp || '' }));
  }
  flags.sort((a, b) => (a.f === 'r' ? 0 : 1) - (b.f === 'r' ? 0 : 1));
  /* management counts = decision items: material, mobilisation, manpower weeks, critical fronts and critical slipped activities (routine items stay in the lists) */
  const critF = L ? L.fronts.filter(f => f.crit && f.flag !== 'g') : [], critD = C ? C.delayed.filter(d => d.crit && !d.done) : [];
  const r = (L ? L.cnt.proc.r + L.cnt.mob.r + L.cnt.man.r + critF.filter(f => f.flag === 'r').length : 0) + critD.length;
  const y = L ? L.cnt.proc.y + L.cnt.mob.y + L.cnt.man.y + critF.filter(f => f.flag === 'y').length : 0;
  const g = L ? L.cnt.proc.g + L.weeks.filter(w => w.flag === 'g').length : 0;
  const status = (C && (C.finishMove > 0 && C.behind > 10)) || (L && L.proc.some(p => p.flag === 'r' && p.crit)) ? 'RED' : r ? 'AMBER' : 'GREEN';
  const lines = []; if (C) lines.push(`Work is ${Math.round(Math.abs(C.behind))} points ${C.behind >= 0 ? 'behind' : 'ahead of'} the look-ahead (${Math.round(C.a2)}% vs ${Math.round(C.p2)}%); ${C.ppc == null ? '' : C.ppc + '% of the commitments were met'}.`);
  if (L) { const rp = L.proc.filter(p => p.flag === 'r'); if (rp.length) lines.push(`${rp.length} material item${rp.length > 1 ? 's' : ''} at risk in the next ${L.cfg.procWeeks} weeks${rp.some(p => p.crit) ? ', some on the critical path' : ''} (e.g. ${rp.slice(0, 2).map(p => dtr(p.name, 40)).join('; ')}).`); if (L.mob.length) lines.push(`${L.mob.length} contractor${L.mob.length > 1 ? 's' : ''} still to mobilise.`); }
  if (C && C.delayed.length) lines.push(`${C.delayed.length.toLocaleString('en-US')} committed activit${C.delayed.length > 1 ? 'ies' : 'y'} slipped (${critD.length.toLocaleString('en-US')} critical).`);
  const B = S.la.MB ? laBl() : null;
  if (B) lines.push(`Against the original baseline: the ${B.weeks} weeks to ${laDs(B.end)} were planned to deliver ${B.blPct.toFixed(1)}% of the project; the update now plans ${B.upPct.toFixed(1)}%. ${B.cnt.over.toLocaleString('en-US')} activities are overdue against the baseline and ${B.cnt.out.toLocaleString('en-US')} moved out of these weeks; forecast finish ${B.finishVar > 0 ? '+' : ''}${B.finishVar} days against the baseline.`);
  if (C && C.finishMove) lines.push(`The forecast finish moved ${C.finishMove > 0 ? '+' : ''}${C.finishMove} days since the look-ahead.`);
  return { L, F, C, X, B, flags, r, y, g, status, lines };
}
const laRepSub = s => (s.C ? 'Look-ahead frozen ' + laD(s.F.dd) + ' vs update ' + laD(s.C.dd2) + ' · ' : '') + 'outlook from ' + laD(s.L.dd) + ': next ' + s.L.cfg.procWeeks + ' weeks to ' + laD(s.L.dd + s.L.cfg.procWeeks * 7) + ' · ' + laFltLabel();
function laRepTab() {
  const s = laSummary(), col = { RED: '#c0392b', AMBER: '#d4a017', GREEN: '#2e8b57' }[s.status];
  return `<section class="card la-rep"><div class="la-rep-hd"><div><small class="hint">LOOK-AHEAD FLAGS REPORT · FOR MANAGEMENT</small><h2 style="font-size:20px;margin:2px 0">${esc((wsP() && wsP().name) || (S.la.M && S.la.M.proj && S.la.M.proj.proj_short_name) || 'Project')}</h2><p class="hint" style="margin:0">${esc(laRepSub(s))}</p></div>
  <div class="actions" style="margin:0"><button type="button" class="btn primary" data-larep="docx">Management report (Word)</button><button type="button" class="btn" data-larep="xlsx">All lists (Excel)</button></div></div>
  <div class="la-ov" style="border-color:${col}"><b style="color:${col}">Overall: ${s.status}</b><p>${s.lines.map(esc).join(' ') || 'No red or yellow flags in the windows.'}</p></div>
  <div class="la-cnt"><div style="border-color:#c0392b"><b style="color:#c0392b">${s.r.toLocaleString('en-US')}</b>Red flags</div><div style="border-color:#d4a017"><b style="color:#b7791f">${s.y.toLocaleString('en-US')}</b>Yellow flags</div><div style="border-color:#2e8b57"><b style="color:#2e8b57">${s.g.toLocaleString('en-US')}</b>On track</div></div><p class="hint" style="margin-top:-6px">Counted: material items, contractors to mobilise, manpower weeks, critical work fronts and critical slipped activities. The full lists are in the Excel.</p>
  <h2>What needs a decision <small>top ${Math.min(14, s.flags.length)} – the report lists the same</small></h2>${s.flags.length ? `<table class="tbl"><thead><tr><th></th><th>Issue</th><th>Impact</th><th>Mitigation proposed</th><th>Owner · by</th></tr></thead><tbody>${s.flags.slice(0, 14).map(f => `<tr><td>${laDot(f.f)}</td><td>${esc(f.issue)}</td><td>${esc(f.impact)}</td><td>${esc(f.mit)}</td><td>${esc(f.own)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Nothing flagged.</p>'}
  ${s.C ? '' : '<p class="hint">Freeze a look-ahead and compare it with the next update (step 3) to add plan vs actual, PPC and the slipped activities to the report.</p>'}</section>`;
}
/* ---------- exports ---------- */
async function laWord() {
  const s = laSummary(); if (!s.L) return; toast('Building the management report…'); await sleep(30);
  const D = await lib('docx'); const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle, ImageRun, Footer, PageNumber, TableLayoutType } = D;
  const F = 'Calibri', INK = '1B2A41', GREY = '5B6B7B', COL = { r: 'C0392B', y: 'D4A017', g: '2E8B57' }, ch = [], proj = (wsP() && wsP().name) || (S.la.M.proj && S.la.M.proj.proj_short_name) || 'Project';
  const run = (t, o) => new TextRun(Object.assign({ text: String(t), size: 20, font: F, color: '27323F' }, o || {}));
  const P = (t, o, p) => new Paragraph(Object.assign({ spacing: { after: 100, line: 264 }, children: Array.isArray(t) ? t : [run(t, o)] }, p || {}));
  const H = t => new Paragraph({ spacing: { before: 260, after: 90 }, keepNext: true, children: [run(t, { size: 25, bold: true, color: INK })] });
  const bd = { style: BorderStyle.SINGLE, size: 4, color: 'D5DCE4' }, borders = { top: bd, bottom: bd, left: bd, right: bd };
  const cell = (kids, w, fill) => new TableCell({ children: Array.isArray(kids) ? kids : [kids], width: { size: w, type: WidthType.DXA }, borders, shading: fill ? { type: ShadingType.CLEAR, fill } : undefined, margins: { top: 60, bottom: 60, left: 90, right: 90 } });
  const sm = (t, o) => P(t, Object.assign({ size: 17 }, o), { spacing: { after: 20 } });
  const grid = (head, rows, cols) => new Table({ layout: TableLayoutType.FIXED, columnWidths: cols, width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(sm(h, { bold: true, color: 'FFFFFF' }), cols[i], INK)) })].concat(rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((v, i) => cell(v && v.root ? v : sm(v == null ? '' : v), cols[i], ri % 2 ? 'F6F8FA' : undefined)) }))) });
  const img = async (svg, w) => { try { const [sw, sh] = dlSize(svg), png = await svgToPng(dlPngSvg(svg), 2), buf = new Uint8Array(await png.arrayBuffer()), k = Math.min(1, (w || 640) / sw); ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new ImageRun({ data: buf, transformation: { width: Math.round(sw * k), height: Math.round(sh * k) }, type: 'png' })] })); } catch (e) { console.warn('chart skipped', e); } };
  const dot = f => run('● ', { color: COL[f], size: 20 });
  ch.push(P('LOOK-AHEAD FLAGS REPORT · FOR MANAGEMENT', { size: 17, color: GREY, bold: true }, { spacing: { after: 20 } }));
  ch.push(P(proj, { size: 36, bold: true, color: INK }, { spacing: { after: 30 } }));
  ch.push(P(laRepSub(s), { color: GREY }, { border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK, space: 6 } }, spacing: { after: 160 } }));
  const sc = { RED: 'C0392B', AMBER: 'B7791F', GREEN: '2E8B57' }[s.status];
  ch.push(new Table({ layout: TableLayoutType.FIXED, columnWidths: [5900, 1330, 1330, 1340], width: { size: 9900, type: WidthType.DXA }, rows: [new TableRow({ children: [
    cell([P('Overall: ' + s.status, { size: 26, bold: true, color: sc }, { spacing: { after: 40 } }), P(s.lines.join(' ') || 'No red or yellow flags in the windows.', { size: 19 })], 5900, s.status === 'RED' ? 'FDECEA' : s.status === 'AMBER' ? 'FFF6DB' : 'EAF6EF'),
    cell([P(String(s.r), { size: 40, bold: true, color: COL.r }, { alignment: AlignmentType.CENTER, spacing: { after: 0 } }), P('Red flags', { size: 18 }, { alignment: AlignmentType.CENTER })], 1330),
    cell([P(String(s.y), { size: 40, bold: true, color: 'B7791F' }, { alignment: AlignmentType.CENTER, spacing: { after: 0 } }), P('Yellow flags', { size: 18 }, { alignment: AlignmentType.CENTER })], 1330),
    cell([P(String(s.g), { size: 40, bold: true, color: COL.g }, { alignment: AlignmentType.CENTER, spacing: { after: 0 } }), P('On track', { size: 18 }, { alignment: AlignmentType.CENTER })], 1340)] })] }));
  let sec = 0;
  if (s.C) {
    ch.push(H(++sec + ' · Where the delays are expected')); ch.push(P('Largest slip of each contractor’s committed work (days)', { color: GREY, size: 18 }));
    const bg = Object.entries(s.C.byGrp).sort((a, b) => b[1] - a[1]).slice(0, 10); await img(laHBars(bg.map(([k, v]) => ({ label: k, v, txt: '+' + v + ' d', color: v >= 14 ? '#c0392b' : v >= 7 ? '#d4a017' : '#2e8b57' })), { w: 620, lw: 220 }), 560);
    ch.push(H(++sec + ' · Plan vs actual progress')); ch.push(P('Cumulative % of the look-ahead work · weekly', { color: GREY, size: 18 }));
    const F2 = s.F, C = s.C, act = C.actual.map(a => ({ i: Math.min(C.plan.length - 1, (a.x - F2.dd) / 7), y: a.pct }));
    await img(laLineSvg([{ label: 'Look-ahead plan (frozen ' + laDs(F2.dd) + ')', color: '#1b2a41', pts: C.plan.map((p, i) => ({ i, y: p.pct })) }, { label: 'Actual from updates', color: '#c0392b', pts: act, below: true }], C.plan.map((p, i) => 'W' + i), { max: 100, w: 640 }), 560);
    ch.push(P([run('PPC ' + (C.ppc == null ? '–' : C.ppc + '%') + ' (' + C.done + ' of ' + C.committed + ' commitments met) · ' + C.slipOut + ' activities slipped out of the window · forecast finish ' + (C.finishMove > 0 ? '+' : '') + C.finishMove + ' d', { size: 18 })]));
  } else {
    ch.push(H(++sec + ' · Where the flags are')); const by = {}; [].concat(s.L.proc, s.L.fronts).filter(x => x.flag !== 'g').forEach(x => { const k = x.grp || '(no contractor code)'; by[k] = by[k] || { r: 0, y: 0 }; by[k][x.flag]++; });
    await img(laHBars(Object.entries(by).sort((a, b) => (b[1].r * 3 + b[1].y) - (a[1].r * 3 + a[1].y)).slice(0, 10).map(([k, v]) => ({ label: k, v: v.r * 3 + v.y, txt: v.r + ' red · ' + v.y + ' yellow', color: v.r ? '#c0392b' : '#d4a017' })), { w: 620, lw: 220 }), 560);
  }
  if (s.B) { ch.push(H(++sec + ' · Against the original baseline (' + laDs(s.B.dd) + ' → ' + laDs(s.B.end) + ')')); ch.push(P('Work planned in these weeks: ' + s.B.blPct.toFixed(1) + '% of the project in the baseline, ' + s.B.upPct.toFixed(1) + '% in the update · forecast finish ' + (s.B.finishVar > 0 ? '+' : '') + s.B.finishVar + ' d vs baseline', { size: 18 }));
    const colB = { over: '#c0392b', late: '#d4a017', out: '#c0392b', in: '#2b6cb0', new: '#6b46c1', on: '#2e8b57', done: '#2e8b57' }; await img(laHBars(['over', 'late', 'out', 'in', 'new', 'on', 'done'].filter(k => s.B.cnt[k]).map(k => ({ label: E.LA_BL_CAT[k], v: s.B.cnt[k], color: colB[k] })), { w: 620, lw: 240 }), 540); }
  ch.push(H(++sec + ' · Red and yellow flags – what needs a decision'));
  ch.push(s.flags.length ? grid(['', 'Issue', 'Impact', 'Mitigation proposed', 'Owner · by'], s.flags.slice(0, 14).map(f => [P([dot(f.f)], {}, { spacing: { after: 0 } }), f.issue, f.impact, f.mit, f.own]), [360, 3300, 1900, 3000, 1340]) : P('Nothing flagged.'));
  const ppcPts = laSnaps().filter(x => x.res && x.res.ppc != null).sort((a, b) => a.dd - b.dd);
  if (ppcPts.length >= 2) { ch.push(H(++sec + ' · Look-ahead reliability (PPC)')); await img(laLineSvg([{ label: 'PPC', color: '#1b2a41', pts: ppcPts.map((x, i) => ({ i, y: x.res.ppc })) }], ppcPts.map(x => laDs(x.dd)), { max: 100, w: 560, h: 220 }), 480); }
  ch.push(H(++sec + ' · Procurement watch (next ' + s.L.cfg.procWeeks + ' weeks)'));
  const pw = s.L.proc.filter(p => p.flag !== 'g').slice(0, 12); ch.push(pw.length ? grid(['', 'Item', 'Needed for', 'On site by', 'Expected', 'Status'], pw.map(p => [P([dot(p.flag)], {}, { spacing: { after: 0 } }), p.name, dtr(p.use, 50), laDs(p.reqSite), p.delivered ? 'on site' : laDs(p.expected), p.status]), [360, 2700, 2700, 1100, 1100, 1940]) : P('No material at risk in the window.'));
  ch.push(P('Red = delay to the finish, a need date missed or an order-by date passed · Yellow = buffer under the rule, a tight front, a ramp-up or a confirmation missing. Limits are in the look-ahead settings.', { size: 16, color: GREY }, { spacing: { before: 200 } }));
  const doc = new Document({ creator: S.cfg.preparedBy || 'Baseline Review Tool', title: 'Look-ahead flags report', styles: { default: { document: { run: { font: F, size: 20 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 1000, right: 1000 } } }, footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(proj + ' · Look-ahead flags report · Baseline Review Tool v' + E.VERSION + ' · page ', { size: 15, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 15, color: GREY, font: F })] })] }) }, children: ch }] });
  download(await Packer.toBlob(doc), String(proj).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '_Lookahead_Flags_' + laD(s.L.dd).replace(/ /g, '') + '_v' + E.VERSION + '.docx'); toast('Management report created', 'ok');
}
async function laExcel() {
  const s = laSummary(), L = s.L; if (!L) return; const X = await lib('exceljs'), wb = new X.Workbook(); wb.creator = S.cfg.preparedBy || 'Baseline Review Tool';
  const FILL = { r: 'FFFDE2E1', y: 'FFFEF3C7', g: 'FFD1FAE5' }, FL = { r: 'Red', y: 'Yellow', g: 'On track' };
  const sheet = (name, title, head, rows, widths, flagCol) => { const ws = wb.addWorksheet(name); ws.addRow([title + ' · ' + laFltLabel() + ' · Baseline Review Tool v' + E.VERSION]).font = { bold: true, size: 13 }; ws.addRow([]);
    const h = ws.addRow(head); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; c.alignment = { wrapText: true, vertical: 'middle' }; });
    rows.forEach(r => { const row = ws.addRow(r); row.alignment = { vertical: 'top', wrapText: true }; if (flagCol != null) { const f = Object.keys(FL).find(k => FL[k] === r[flagCol]); if (f) row.getCell(flagCol + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FILL[f] } }; } });
    ws.columns = widths.map(w => ({ width: w })); ws.views = [{ state: 'frozen', ySplit: 3 }]; ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: head.length } }; };
  sheet('Procurement', 'Material needed in the next ' + L.cfg.procWeeks + ' weeks (data date ' + laD(L.dd) + ')', ['Flag', 'Material', 'Procurement activity', 'Needed for', 'Contractor', 'Plot', 'Category', 'Installation', 'On site by', 'Buffer (days)', 'Expected delivery', 'Status', 'Order by', 'Lead time left (days)', 'Lead time from', 'Critical', 'Reason'],
    L.proc.map(p => [FL[p.flag], p.name, p.act, p.use, p.grp, p.plot, p.cat, laD(p.need), laD(p.reqSite), p.buf, p.delivered ? 'Delivered' : laD(p.expected), p.status, p.orderBy == null ? '' : laD(p.orderBy), p.leadRem == null ? '' : p.leadRem, p.leadSrc, p.crit ? 'Yes' : '', p.why]), [9, 36, 40, 40, 22, 14, 12, 12, 12, 8, 13, 22, 12, 9, 12, 7, 50], 0);
  const gs = [...new Set(L.weeks.flatMap(w => Object.keys(w.byMen)))]; sheet('Manpower', 'Average workers a day by week (' + L.cfg.hpd + ' h per man-day, ' + L.cfg.wdw + ' days a week)', ['Week from', 'Total', 'Flag'].concat(gs), L.weeks.map(w => [laD(w.from), Math.round(w.men), FL[w.flag]].concat(gs.map(g => Math.round(w.byMen[g] || 0)))), [14, 9, 9].concat(gs.map(() => 16)), 2);
  sheet('Mobilisation', 'Contractors / packages not yet started that start in the window', ['Flag', 'Contractor / package', 'First activity', 'ID', 'Starts', 'Days away', 'Reason'], L.mob.map(m => [FL[m.flag], m.grp, m.act, m.code, laD(m.start), m.days, m.why]), [9, 30, 50, 18, 12, 9, 60], 0);
  sheet('Open fronts', 'Activities starting in the next ' + L.cfg.frontWeeks + ' weeks', ['Flag', 'ID', 'Activity', 'Contractor', 'Plot', 'Start', 'Finish', 'Total float (wd)', 'Critical', 'Front'], L.fronts.map(f => [FL[f.flag], f.code, f.name, f.grp, f.plot, laD(f.start), laD(f.finish), f.tf, f.crit ? 'Yes' : '', f.why]), [9, 18, 56, 22, 14, 12, 12, 9, 7, 70], 0);
  if (s.B) sheet('Baseline vs update', 'Same weeks ' + laD(s.B.dd) + ' → ' + laD(s.B.end) + ' – baseline ' + (S.la.bName || '') + ' (planned ' + s.B.blPct.toFixed(1) + '% of the project) vs update (' + s.B.upPct.toFixed(1) + '%)', ['Where it went', 'ID', 'Activity', 'Contractor', 'Critical', 'Baseline start', 'Baseline finish', 'Start now', 'Finish now', 'Start var. (d)', 'Finish var. (d)', '% done'], s.B.rows.map(r => [E.LA_BL_CAT[r.cat], r.c, r.n, r.g, r.crit ? 'Yes' : '', laD(r.bs), laD(r.bf), laD(r.us), laD(r.uf), r.sv, r.fv, r.pct]), [30, 18, 56, 22, 8, 13, 13, 13, 13, 10, 10, 8]);
  if (s.C) { const N = s.F.notes || {}; sheet('Compare – delayed', 'Look-ahead ' + laD(s.F.dd) + ' vs update ' + laD(s.C.dd2) + ' – PPC ' + (s.C.ppc == null ? '–' : s.C.ppc + '%') + ', planned ' + Math.round(s.C.p2) + '% vs actual ' + Math.round(s.C.a2) + '%', ['Critical', 'ID', 'Activity', 'Contractor', 'Plot', 'Planned start', 'Planned finish', 'Forecast / actual finish', 'Slip (days)', '% complete', 'Needed output (+%)', 'Reason', 'Mitigation', 'Owner', 'Due'],
      s.C.delayed.map(d => { const n = N[d.c] || {}; return [d.crit ? 'Yes' : '', d.c, d.n, d.g, d.pl, laD(d.ps), laD(d.pf), laD(d.nf), d.slip, d.pct, d.rec > 0 ? d.rec : d.rec === -1 ? 'not by acceleration' : '', n.r || d.reason, n.m != null ? n.m : laMitSuggest(Object.assign({}, d, { reason: n.r || d.reason })), n.o || '', n.d || '']; }), [7, 18, 50, 20, 14, 12, 12, 13, 8, 8, 12, 20, 46, 16, 12]);
    sheet('Plan vs actual', 'Cumulative % of the look-ahead work', ['Date', 'Planned %', 'Actual %'], s.C.plan.map(p => { const a = s.C.actual.find(x => Math.abs(x.x - p.x) < 4); return [laD(p.x), Math.round(p.pct * 10) / 10, a ? Math.round(a.pct * 10) / 10 : '']; }), [14, 12, 12]); }
  download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Lookahead_' + laD(L.dd).replace(/ /g, '') + '_v' + E.VERSION + '.xlsx'); toast('Excel created', 'ok');
}
/* ---------- settings (saved in this browser) ---------- */
function laSetCard(c) {
  const n = (k, lab, min, max, step, hint) => `<label class="f"><span>${lab}</span><input type="number" min="${min}" max="${max}" step="${step || 1}" data-lac="${k}" value="${c[k]}">${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
  return `<section class="card"><h2>Look-ahead settings <small>saved in this browser · used by every project</small></h2><div class="ws-set">
  ${n('procWeeks', 'Procurement window (weeks)', 2, 26)}${n('manWeeks', 'Manpower & mobilisation window (weeks) – also the frozen commitment window', 1, 12)}${n('frontWeeks', 'Open fronts window (weeks)', 1, 8)}
  ${n('siteBuf', 'Material on site before installation (days)', 0, 180, 1, 'standard materials; categories below override it')}${n('redBuf', 'Red when delivery is less than … days before installation', 0, 60)}${n('warnDays', 'Yellow when the order-by date is within (days)', 0, 90)}
  ${n('apprDays', 'Approval time before ordering (days)', 0, 90)}${n('mobLead', 'Red when a contractor not on site starts within (days)', 0, 90)}${n('ramp', 'Manpower ramp-up flag (% over this week / on site)', 5, 200)}
  ${n('frontTight', 'Tight front: predecessor finishes less than … days before', 0, 30)}${n('hpd', 'Hours per man-day', 4, 12, 0.5)}${n('wdw', 'Working days per week', 4, 7)}${n('minSlip', 'Compare: list activities that slipped at least (days)', 1, 60)}</div>
  <h2 style="margin-top:14px">Material categories <small>a name that matches the pattern uses that buffer</small></h2><table class="tbl compact"><thead><tr><th>Category</th><th>Name pattern (words separated by |)</th><th class="n">Days on site before installation</th><th></th></tr></thead><tbody>
  ${c.cats.map((x, i) => `<tr><td><input data-lacat="${i}" data-f="label" value="${esc(x.label)}"></td><td><input data-lacat="${i}" data-f="rx" value="${esc(x.rx)}" style="width:100%"></td><td class="n"><input type="number" min="0" max="365" data-lacat="${i}" data-f="buf" value="${x.buf}" style="width:80px"></td><td><button type="button" class="btn sm ghost" data-lacatdel="${i}">✕</button></td></tr>`).join('')}</tbody></table>
  <div class="actions"><button type="button" class="btn" data-lacatadd="1">+ Category</button><button type="button" class="btn ghost" data-lareset="1">Back to the defaults</button><button type="button" class="btn ghost" data-lacolreset="1">Reset column widths</button></div></section>`;
}
/* ---------- events ---------- */
document.addEventListener('change', async e => {
  const t = e.target; if (!t || !t.matches) return;
  try {
    if (t.id === 'la-bxer' && t.files && t.files[0]) { WS.quiet = false; await laLoadBase(t.files[0]); t.value = ''; return; }
    if (t.id === 'la-xer' && t.files && t.files[0]) { await laLoad(t.files[0]); t.value = ''; S.la.step = 2; viewLa(); return; }
    if (t.matches('[data-laflt]')) { S.la[t.dataset.laflt] = t.value; S.la.show = 40; laRun(); viewLa(); return; }
    if (t.matches('[data-lac]')) { LAC.set({ [t.dataset.lac]: +t.value }); laRun(); viewLa(); return; }
    if (t.matches('[data-lacat]')) { const c = LAC.get(), i = +t.dataset.lacat; c.cats[i][t.dataset.f] = t.dataset.f === 'buf' ? +t.value : t.value; LAC.set({ cats: c.cats }); laRun(); viewLa(); return; }
    if (t.matches('[data-laonsite]')) { const p = wsP(); if (p) { p.laOnSite = +t.value || 0; await wsSave(p); } laRun(); viewLa(); return; }
    if (t.matches('[data-lacmp]')) { S.la.cmpId = t.value; S.la.cmp = null; S.la.show = 40; viewLa(); return; }
    if (t.matches('[data-lanote]')) { const F = laSnaps().find(x => x.id === S.la.cmpId); if (!F) return; F.notes = F.notes || {}; const n = F.notes[t.dataset.lanote] = F.notes[t.dataset.lanote] || {}; n[t.dataset.f] = t.value; await laSaveSnaps(); if (t.dataset.f === 'r') viewLa(); return; }
  } catch (err) { console.error(err); toast(err.message, 'bad'); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-lastep],[data-latab],[data-lafr],[data-lamore],[data-laset],[data-lafreeze],[data-ladel],[data-lago],[data-larep],[data-lacatadd],[data-lacatdel],[data-lareset],[data-lacolreset],[data-labase],[data-lablw],[data-lablc]'); if (!t) return;
  try {
    if (t.dataset.lastep) { S.la.step = +t.dataset.lastep; S.la.show = 40; viewLa(); return; }
    if (t.dataset.lago) { S.la.step = +t.dataset.lago; viewLa(); return; }
    if (t.dataset.latab) { S.la.tab = t.dataset.latab; S.la.show = 40; viewLa(); return; }
    if (t.dataset.lafr) { S.la.fr = t.dataset.lafr; S.la.show = 40; viewLa(); return; }
    if (t.dataset.lamore) { S.la.show += 100; viewLa(); return; }
    if (t.dataset.laset) { S.la.showSet = !S.la.showSet; viewLa(); return; }
    if (t.dataset.lafreeze) { await laFreeze(); return; }
    if (t.dataset.ladel) { const p = wsP(), F = laSnaps().find(x => x.id === t.dataset.ladel); if (!p || !F || !confirm('Remove the look-ahead frozen on ' + laD(F.dd) + ' with its reasons and mitigation?')) return; p.la = p.la.filter(x => x !== F); await wsSave(p); S.la.cmp = null; S.la.cmpId = ''; viewLa(); return; }
    if (t.dataset.larep === 'docx') { await laWord(); return; }
    if (t.dataset.larep === 'xlsx') { await laExcel(); return; }
    if (t.dataset.lacatadd) { const c = LAC.get(); c.cats.push({ key: 'c' + Date.now(), label: 'New category', rx: '', buf: c.siteBuf }); LAC.set({ cats: c.cats }); viewLa(); return; }
    if (t.dataset.lacatdel) { const c = LAC.get(); c.cats.splice(+t.dataset.lacatdel, 1); LAC.set({ cats: c.cats }); laRun(); viewLa(); return; }
    if (t.dataset.labase) { S.la.MB = null; S.la.bFile = null; S.la.bName = ''; S.la.BL = null; S.la.noBase = true; viewLa(); return; }
    if (t.dataset.lablw) { S.la.blWeeks = +t.dataset.lablw; S.la.show = 40; viewLa(); return; }
    if (t.dataset.lablc) { S.la.blCat = t.dataset.lablc; S.la.show = 40; viewLa(); return; }
    if (t.dataset.lacolreset) { LS.set('brt.la.cols', {}); viewLa(); toast('Column widths reset', 'ok'); return; }
    if (t.dataset.lareset) { LS.set('brt.la.cfg', {}); laRun(); viewLa(); toast('Look-ahead settings back to the defaults', 'ok'); }
  } catch (err) { console.error(err); toast(err.message, 'bad'); }
});
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('.drop'); if (d && d.querySelector('#la-bxer') && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); laLoadBase(e.dataTransfer.files[0]).catch(err => toast(err.message, 'bad')); return; } if (d && d.querySelector('#la-xer') && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); laLoad(e.dataTransfer.files[0]).then(() => { S.la.step = 2; viewLa(); }).catch(err => toast(err.message, 'bad')); } });
function viewLaReport() { S.la.step = 4; viewLa(); }
