/* ===== APP PART 48 (v9.76): Delay analysis › Hidden changes – finish bridge (A) and three finish dates with change cards (C).
   Settings (Setup): float limit for "near critical", how many single changes to value one by one, and run automatically. ===== */
const HC_DEF = { nearTf: 10, maxSingle: 10, auto: false };
const hcCfg = () => Object.assign({}, HC_DEF, S.cfg.dlHc || {});
function hcWins() {
  const r = S.dl.res; if (!r) return [];
  if (r.mode === 'A') return S.dl.base && S.dl.upUsed ? [{ idx: 1, A: S.dl.base, B: S.dl.upUsed }] : [];
  const all = dlModels(); return all.slice(1).map((m, i) => ({ idx: i + 1, A: all[i], B: m }));
}
const hcKey = () => [S.dl.mode, S.dl.target, hcWins().map(w => w.A.name + '>' + w.B.name).join('|'), JSON.stringify(hcCfg())].join('#');
async function hcRun() {
  const W = hcWins(); if (!W.length || S.dl.hcBusy) return; const key = hcKey(), c = hcCfg(), out = [];
  S.dl.hcBusy = { w: 0, n: W.length, s: 0, t: 1 }; hcPaint();
  try {
    for (const w of W) { S.dl.hcBusy.w = w.idx;
      const res = await E.hiddenChanges(w.A.M, w.B.M, { target: S.dl.target, nearTf: c.nearTf, maxSingle: c.maxSingle, tick: async (s, t) => { S.dl.hcBusy.s = s; S.dl.hcBusy.t = t; hcPaint(); await new Promise(z => setTimeout(z, 0)); } });
      out.push(Object.assign(res, { idx: w.idx, nameE: w.A.name, nameL: w.B.name })); }
    S.dl.hc = { key, wins: out };
    if (S.dl.hcSel == null || !out.find(x => x.idx === S.dl.hcSel)) S.dl.hcSel = out.slice().sort((a, b) => b.all - a.all)[0].idx;
  } catch (e) { console.error(e); toast('Hidden-change valuation failed: ' + e.message, 'bad'); }
  S.dl.hcBusy = null; hcPaint();
}
const hcRes = () => S.dl.hc && S.dl.hc.key === hcKey() ? S.dl.hc : null;
function hcPaint() { const el = document.getElementById('dl-hc'); if (el) el.outerHTML = dlHcHtml(S.dl.res); }
const hcD = d => (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(Math.round(d)) + ' d';
// Option C: the previous, reported and "without hidden changes" finish on one line
function hcTimeline(w) {
  const pts = [[w.finE, 'Previous update', w.nameE, '#8a96a3'], [w.finL, 'Reported', w.nameL + (w.slip != null ? ' · ' + hcD(w.slip) : ''), '#1b2a41'], [w.without, 'Without hidden changes', w.all ? hcD(w.slip + w.all) + ' from the previous' : 'no change', w.all ? '#c0392b' : '#2e8b57']].filter(p => p[0] != null);
  const lo = Math.min(...pts.map(p => p[0])), hi = Math.max(...pts.map(p => p[0])), span = Math.max(1, hi - lo), X = v => 110 + (v - lo) / span * 780;
  let s = `<svg viewBox="0 0 1000 130" style="width:100%;min-width:560px;height:auto;display:block;font-family:inherit"><line x1="60" y1="66" x2="940" y2="66" stroke="#cbd5e1" stroke-width="3"/>`;
  if (w.all) s += `<path d="M ${X(w.finL) + 8} 54 Q ${(X(w.finL) + X(w.without)) / 2} ${8} ${X(w.without) - 8} 54" fill="none" stroke="#c0392b" stroke-dasharray="5 4"/><text x="${(X(w.finL) + X(w.without)) / 2}" y="22" text-anchor="middle" font-size="12" font-weight="700" fill="#c0392b">${w.all} d recovered on paper</text>`;
  pts.forEach((p, i) => { const x = X(p[0]) + (i === 2 && p[0] === w.finL ? 14 : 0); s += `<circle cx="${x}" cy="66" r="8" fill="${p[3]}"/><text x="${x}" y="${i === 2 && w.all ? 46 : 44}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${p[3]}">${esc(E.fmtDate(p[0]))}</text><text x="${x}" y="92" text-anchor="middle" font-size="11.5" fill="#334155">${esc(p[1])}</text><text x="${x}" y="108" text-anchor="middle" font-size="10.5" fill="#6b7785">${esc(dtr(p[2], 34))}</text>`; });
  return s + '</svg>';
}
// Option A: bridge from the previous finish to the reported finish
function hcBridge(w) {
  const items = [{ l: 'Previous finish', sub: E.fmtDate(w.finE), v: 0, kind: 'tot' }], used = w.cats.filter(c => c.days > 0); let cum = 0;
  const delay = (w.slip || 0) + w.all; items.push({ l: 'Delay in the window', sub: 'with the changes undone', v: delay, cum, kind: delay >= 0 ? 'up' : 'dn' }); cum += delay;
  used.forEach(c => { items.push({ l: c.label, sub: c.n + ' change' + (c.n === 1 ? '' : 's'), v: -c.days, cum, kind: 'dn' }); cum -= c.days; });
  if (w.overlap) { items.push({ l: 'Overlap (same days counted twice)', sub: '', v: w.overlap, cum, kind: 'ov' }); cum += w.overlap; }
  items.push({ l: 'Reported finish', sub: E.fmtDate(w.finL), v: cum, kind: 'tot' });
  const mx = Math.max(1, ...items.map(i => Math.max(Math.abs(i.cum || 0), Math.abs((i.cum || 0) + i.v)))), L = 300, R = 190, BW = 380, RH = 30, VW = L + BW + R, VH = items.length * RH + 14, X = d => L + (d / mx) * BW * 0.92;
  let s = `<svg viewBox="0 0 ${VW} ${VH}" style="width:100%;min-width:640px;height:auto;display:block;font-family:inherit"><line x1="${X(0)}" y1="2" x2="${X(0)}" y2="${VH - 8}" stroke="#cbd5e1"/>`;
  items.forEach((it, i) => { const y = 6 + i * RH, a = it.kind === 'tot' ? 0 : it.cum, b = it.kind === 'tot' ? it.v : it.cum + it.v, x1 = X(Math.min(a, b)), x2 = X(Math.max(a, b)), col = it.kind === 'tot' ? '#1b2a41' : it.kind === 'up' ? '#c0392b' : it.kind === 'ov' ? '#7fb995' : '#2e8b57';
    s += `<text x="${L - 8}" y="${y + 16}" text-anchor="end" font-size="11.5" fill="#334155">${esc(it.l)}</text><rect x="${x1}" y="${y + 4}" width="${Math.max(3, x2 - x1)}" height="${RH - 10}" rx="3" fill="${col}"/><text x="${x2 + 7}" y="${y + 16}" font-size="11.5" font-weight="700" fill="${col}">${it.kind === 'tot' ? (i ? hcD(it.v) : '') : hcD(it.v)}${it.sub ? ' <tspan font-weight="400" fill="#6b7785">' + esc(it.sub) + '</tspan>' : ''}</text>`; });
  return s + '</svg>';
}
function dlHcHtml(r) {
  if (!r) return ''; const W = hcWins(); if (!W.length) return ''; const H = hcRes(), B = S.dl.hcBusy, c = hcCfg();
  const head = `<h2>Hidden changes <small>changes that pull the finish earlier on paper</small></h2>`;
  const intro = `<p class="hint" style="margin-top:0">Durations cut, links deleted, lags shortened, constraints and calendars changed between two updates can hide delay. The tool undoes one kind of change at a time in the newer update, recalculates, and shows how far the finish moves back. Kinds can recover the same days, so all are also undone together. Single changes within ${c.nearTf} working days of float are valued one by one (up to ${c.maxSingle} per window, see Setup).</p>`;
  if (B) return `<section class="card" id="dl-hc">${head}${intro}<p><b>Valuing window ${B.w} of ${B.n}</b> · recalculation ${B.s} of ${B.t}…</p><div class="pbar"><i style="width:${Math.round(((B.w - 1) + B.s / Math.max(1, B.t)) / B.n * 100)}%"></i></div></section>`;
  if (!H) return `<section class="card" id="dl-hc">${head}${intro}<div class="actions"><button class="btn primary" data-hcrun="1">Value hidden changes${W.length > 1 ? ' (' + W.length + ' windows)' : ''}</button></div><p class="hint">Each window takes a few seconds per kind of change. Turn on “run automatically” in Setup to value them every time.</p></section>`;
  const w = H.wins.find(x => x.idx === S.dl.hcSel) || H.wins[0], tot = H.wins.reduce((s, x) => s + x.all, 0);
  const warn = Math.abs(w.diff) > 1 ? `<div class="warnbox">The tool's recalculation of ${esc(w.nameL)} gives ${esc(E.fmtDate(w.toolFin))}, ${Math.abs(w.diff)} days ${w.diff > 0 ? 'later' : 'earlier'} than P6 (${esc(E.fmtDate(w.p6Fin))}). The days below are measured against the tool's own finish, so treat them as indicative.</div>` : '';
  const sel = H.wins.length > 1 ? `<div class="hcseg">${H.wins.map(x => `<button class="${x.idx === w.idx ? 'on' : ''}" data-hcwin="${x.idx}">W${x.idx} · ${esc(dsh(x.ddE))} → ${esc(dsh(x.dd))} <b>${x.all} d</b></button>`).join('')}</div>` : '';
  const cards = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin:10px 0">${w.cats.filter(x => x.n).map(x => `<div class="vt ${x.days ? 'bad' : 'ok'}"><span>${esc(x.label)}</span><b>${x.days} d</b><small>${x.n} change${x.n === 1 ? '' : 's'} · ${x.near} near critical${x.days ? '' : ' · no effect on the finish'}</small></div>`).join('') || '<p class="hint">No hidden changes found in this window.</p>'}</div>`;
  const kpi = `<div class="verd"><div class="vt info"><span>Reported finish movement</span><b>${w.slip == null ? '–' : hcD(w.slip)}</b><small>${esc(E.fmtDate(w.finE))} → ${esc(E.fmtDate(w.finL))}</small></div><div class="vt ${w.all ? 'bad' : 'ok'}"><span>Recovered on paper</span><b>${w.all} d</b><small>${w.n} change${w.n === 1 ? '' : 's'} found</small></div><div class="vt info"><span>Finish without these changes</span><b>${esc(E.fmtDate(w.without))}</b><small>${w.slip == null ? '' : hcD(w.slip + w.all) + ' from the previous update'}</small></div><div class="vt ${Math.abs(w.diff) > 1 ? 'bad' : 'ok'}"><span>Tool recalculation = P6</span><b>${Math.abs(w.diff) > 1 ? hcD(w.diff) : '✓'}</b><small>checked before valuing</small></div></div>`;
  const rows = w.cats.filter(x => x.n).map(x => `<tr><td>${esc(x.label)}</td><td class="n">${x.n}</td><td class="n">${x.near}</td><td class="n"><b class="${x.days ? 't-bad' : ''}">${x.days} d</b></td><td><small>${x.top.length ? x.top.map(t => `<b>${esc(t.code)}</b> ${esc(dtr(t.name, 40))} – ${esc(t.txt)}: <b>${t.days} d</b>`).join('<br>') : x.days ? 'No single change moves the finish on its own – they act together' : '<span class="t-mut">not on the driving path</span>'}</small></td></tr>`);
  const byWin = H.wins.length > 1 ? `<h3 class="bt">By window</h3>${qtbl(['Window', 'Period', 'Reported movement', 'Recovered on paper', 'Changes', ...E.HC_CATS.map(k => k[1])], H.wins.map(x => `<tr><td class="nw">W${x.idx}</td><td>${esc(dsh(x.ddE))} → ${esc(dsh(x.dd))}</td><td class="n">${x.slip == null ? '–' : hcD(x.slip)}</td><td class="n"><b class="${x.all ? 't-bad' : ''}">${x.all} d</b></td><td class="n">${x.n}</td>${x.cats.map(k => `<td class="n">${k.n ? k.days + ' d <small class="t-mut">(' + k.n + ')</small>' : '–'}</td>`).join('')}</tr>`).concat(`<tr><td colspan="3"><b>Total</b></td><td class="n"><b>${tot} d</b></td><td class="n">${H.wins.reduce((s, x) => s + x.n, 0)}</td><td colspan="5"></td></tr>`), { num: [2, 3, 4, 5, 6, 7, 8, 9], h: 300 })}` : '';
  return `<section class="card" id="dl-hc">${head}${sel}${warn}${kpi}<div class="dldia" style="margin-top:12px">${hcTimeline(w)}</div>${cards}
    <h3 class="bt">Finish bridge</h3><div class="dldia">${hcBridge(w)}</div><p class="hint">${w.overlap ? `The kinds of change overlap by ${w.overlap} d (they recover partly the same days), so the bridge adds the overlap back. ` : ''}Delay in the window = reported movement + days recovered on paper.</p>
    <h3 class="bt">By kind of change</h3>${qtbl(['Kind of change', 'Changes', 'Near critical', 'Days recovered if undone', 'Biggest single changes (valued one by one)'], rows, { num: [1, 2, 3], h: 360 })}${byWin}
    <div class="actions"><button class="btn sm" data-hcrun="1">Value again</button></div></section>`;
}
// Setup card
function dlHcCard() { const c = hcCfg();
  return `<section class="card" id="st-dlhc"><h2>Hidden changes <small>Delay analysis</small></h2><p class="hint" style="margin-top:0">How the tool values changes that pull the finish earlier on paper.</p><div class="dlset"><label>“Near critical” = total float up to <input type="number" min="0" max="200" data-dlhc="nearTf" value="${c.nearTf}" style="width:70px"> working days</label><label>Single changes valued one by one, per window <input type="number" min="0" max="50" data-dlhc="maxSingle" value="${c.maxSingle}" style="width:70px"></label><label><input type="checkbox" data-dlhc="auto" ${c.auto ? 'checked' : ''}> Run automatically after each delay analysis</label></div></section>`; }
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.dlhc; if (!k) return; const c = Object.assign({}, S.cfg.dlHc || {});
  c[k] = k === 'auto' ? e.target.checked : Math.max(0, Math.round(+e.target.value || 0)); S.cfg.dlHc = c; if (typeof autosave === 'function') autosave(); });
document.addEventListener('click', e => { const t = e.target.closest('[data-hcrun],[data-hcwin]'); if (!t) return;
  if (t.dataset.hcrun) { S.dl.hc = null; hcRun(); } else { S.dl.hcSel = +t.dataset.hcwin; hcPaint(); } });
// run automatically after a delay analysis when chosen in Setup
{ const _run = runDl; runDl = function () { _run.apply(this, arguments); if (hcCfg().auto && S.dl.res && !hcRes()) setTimeout(hcRun, 50); }; }
// Excel sheet and Word section
function dlHcSheet(wb, hdr, title) {
  const H = hcRes(); if (!H) return; const ws = wb.addWorksheet('Hidden changes');
  title(ws, 'Hidden changes – days recovered on paper by changes between updates', 'Each kind of change was undone in the newer update and the schedule recalculated. Kinds can overlap, so “all together” is the measure. Delay assessment only.', 9);
  ws.columns = [{ width: 8 }, { width: 24 }, { width: 22 }, { width: 18 }, { width: 50 }, { width: 46 }, { width: 10 }, { width: 14 }, { width: 50 }];
  ws.getRow(4).values = ['Window', 'Period', 'Kind of change', 'ID', 'Activity', 'Change', 'Float (wd)', 'Days if undone', 'Note']; hdr(ws, 4); let r = 5;
  for (const w of H.wins) { ws.getRow(r++).values = ['W' + w.idx, dsh(w.ddE) + ' → ' + dsh(w.dd), 'All together', '', w.nameE + ' → ' + w.nameL, w.n + ' changes', '', w.all, 'Reported movement ' + (w.slip == null ? '–' : w.slip) + ' d; finish without the changes ' + E.fmtDate(w.without)];
    for (const c of w.cats) { if (!c.n) continue; ws.getRow(r++).values = ['W' + w.idx, '', c.label, '', '', c.n + ' changes', '', c.days, ''];
      c.list.slice().sort((a, b) => (b.days || 0) - (a.days || 0) || (a.tf == null ? 999 : a.tf) - (b.tf == null ? 999 : b.tf)).forEach(x => { ws.getRow(r++).values = ['W' + w.idx, '', c.label, x.code, x.name, x.what + ': ' + x.txt, x.tf == null ? '' : Math.round(x.tf), x.days == null ? '' : x.days, x.days == null ? 'not valued on its own' : '']; }); } }
}
function dlHcWord(ch, H2, grid, P) {
  const H = hcRes(); if (!H) return; ch.push(H2('Hidden changes – delay recovered on paper'));
  for (const w of H.wins) { ch.push(P((H.wins.length > 1 ? 'Window ' + w.idx + ': ' : '') + w.nameE + ' → ' + w.nameL + '. The reported finish moved ' + (w.slip == null ? '–' : w.slip) + ' days. ' + w.n + ' changes were found; undoing them together moves the finish back ' + w.all + ' days, to ' + E.fmtDate(w.without) + '.'));
    const used = w.cats.filter(c => c.n); if (used.length) ch.push(grid(['Kind of change', 'Changes', 'Days if undone', 'Biggest single change'], used.map(c => [c.label, String(c.n), String(c.days), c.top[0] ? c.top[0].code + ' – ' + c.top[0].txt + ' (' + c.top[0].days + ' d)' : '–']), [2400, 1100, 1400, 4206])); }
}
