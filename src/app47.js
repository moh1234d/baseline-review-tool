/* ===== APP PART 47 (v9.75): Quick review > Out of sequence (progress updates) – all three layouts:
   A "Likely reasons" table, B pattern cards with a two-bar timeline, C area × trade heat map; plus the activity list (click a row for its timeline),
   forecast effect under the P6 setting in the file, comments for the contractor, trend against a previous update, a scorecard area
   and a button to fix the links in Schedule recovery and revision. ===== */
QTABS.splice(QTABS.findIndex(t => t[0] === 'prod') + 1, 0, ['oos', 'Out of sequence']);
const OOS_COL = { behind: '#a04545', stale: '#c0392b', approval: '#b45309', parallel: '#7b2fa8', strict: '#1d5fa8', reversed: '#1b2a41', other: '#5b6b7b' };
const OOS_KIND = { done_nostart: 'Finished before its predecessor started', start_nostart: 'Started before its predecessor started', overlap: 'Started before its predecessor finished', reversed: 'Started before its predecessor started (both running now)', ff_first: 'Finished before its predecessor finished' };
function oosCfg() { S.cfg.oos = Object.assign({ view: 'reasons', pat: 'all', q: '', open: false, crit: false, lvl: 2 }, S.cfg.oos || {}); return S.cfg.oos; }
function oosRun() { const st = qkNum('qkOosStale', 30); if (S.qk.oos && S.qk.oosFor === S.qk.q && S.qk.oosSt === st) return S.qk.oos; S.qk.oos = E.oosCheck(S.M, { staleDays: st }); S.qk.oosFor = S.qk.q; S.qk.oosSt = st; S.qk.oosTrend = null; return S.qk.oos; }
const oosD = d => d == null ? '–' : E.fmtDate(d), oosB = (t, c) => `<span class="ql-bd" style="color:${c};border-color:${c}66;background:${c}14">${esc(t)}</span>`;
const oosPat = k => oosB(E.OOS_PATTERNS[k][0], OOS_COL[k]);
const oosSt = t => ({ TK_NotStart: 'Not started', TK_Active: 'In progress', TK_Complete: 'Finished' })[t.status] || t.status;
// B: two bars (planned dashed, actual / forecast solid) for the predecessor and the successor
function oosTimeline(x, W) {
  W = W || 520; const dd = S.M.dataDate, P = x.p, T = x.t, pts = [P.ts, P.te, P.as, P.af, P.es, P.ef, T.ts, T.te, T.as, T.af, T.es, T.ef, dd].filter(v => v != null);
  const a = Math.min(...pts), b = Math.max(...pts) + 1, L = 150, w = W - L - 10, X = v => L + (v - a) / (b - a) * w;
  const bar = (y, s, e, col, dash) => s == null || e == null ? '' : `<rect x="${X(s).toFixed(1)}" y="${y}" width="${Math.max(6, X(e) - X(s)).toFixed(1)}" height="9" rx="2" fill="${dash ? 'none' : col}" stroke="${col}" ${dash ? 'stroke-dasharray="4 2"' : ''}/>`;
  const row = (y, t, lab) => { const act = t.as != null, s = act ? t.as : t.es, e = t.af != null ? t.af : act ? (t.ef != null ? t.ef : dd) : t.ef;
    return `<text x="0" y="${y + 13}" font-size="11" fill="#1b2a41">${esc(lab)}</text><text x="0" y="${y + 25}" font-size="10" fill="#5b6b7b">${esc(oosSt(t))}</text>${bar(y + 2, t.ts, t.te, '#8a96a3', true)}${bar(y + 14, s, e, t.status === 'TK_Complete' ? '#2e7d4f' : t.status === 'TK_Active' ? '#1d5fa8' : '#c7d1dc', false)}`; };
  return `<svg viewBox="0 0 ${W} 74" width="100%" style="max-width:${W}px" font-family="Segoe UI,Arial,sans-serif">${row(0, P, 'Predecessor')}${row(36, T, 'Successor')}${dd != null ? `<line x1="${X(dd).toFixed(1)}" x2="${X(dd).toFixed(1)}" y1="0" y2="70" stroke="#c0392b" stroke-dasharray="3 3"/><text x="${(X(dd) + 3).toFixed(1)}" y="72" font-size="9" fill="#c0392b">data date</text>` : ''}</svg>
    <div class="mut" style="font-size:11px">dashed = planned (baseline / target dates) · solid = actual and remaining · ${esc(x.l.type)}${x.l.lagWd ? ' ' + (x.l.lagWd > 0 ? '+' : '') + Math.round(x.l.lagWd) + ' wd' : ''}</div>`;
}
function oosComments(R) {
  const C = { stale: n => `${n} relationships have a predecessor with no progress although it was planned to start more than ${qkNum('qkOosStale', 30)} days before the data date, while its successor went ahead. Please actualise these predecessors, or delete them if the work is no longer required.`,
    approval: n => `${n} activities started or finished before their approval, submittal, delivery, clearance or milestone predecessor was actualised. Please enter the actual dates of these predecessors, and confirm whether any work started before approval or delivery.`,
    parallel: n => `${n} relationships link work in the same area that is done side by side, and the successor keeps finishing or starting first. Please revise these links to SS / FF without lag, or remove them, so the logic reflects the way the work is done.`,
    strict: n => `${n} finish-to-start relationships have both activities in progress at the same time. Please change them to start-to-start with a realistic lag (keeping a finish-to-finish link) so the remaining logic is realistic.`,
    behind: n => `${n} relationships have a successor that is already finished while its predecessor is still open. Please update the progress of these predecessors, or remove the links that are not needed.`,
    reversed: n => `${n} successors started before their predecessors started. Please confirm the actual sequence and reverse or re-link these relationships to the as-built order.`,
    other: n => `${n} further out-of-sequence relationships – please confirm the intended sequence.` };
  const out = R.pats.map(p => C[p.pat](p.n));
  out.unshift(`The update has ${fmtN(R.acts)} activities (${R.progressed ? (R.acts / R.progressed * 100).toFixed(1) : 0} % of the progressed activities) with out-of-sequence progress, on ${fmtN(R.links.length)} relationships. The schedule is calculated with “${R.setting}”${R.retained ? ': the remaining work of ' + fmtN(R.holding) + ' in-progress activities still waits for an unfinished predecessor' + (R.holdingCrit ? ', ' + fmtN(R.holdingCrit) + ' of them critical' : '') + '.' : ': P6 does not apply these links to the remaining work, so the forecast does not respect them and may be optimistic.'}`);
  return out;
}
function qOos(q) {
  const c = oosCfg(), R = oosRun();
  if (!R.hasProgress) return `<section class="card"><h2>Out of sequence</h2><p class="hint">This file has no actual dates – it looks like a baseline, so there is no out-of-sequence progress to check. Load a progress update.</p></section>`;
  const kp = (l, v, s, cl) => `<div class="pbq-k"><span>${l}</span><b class="${cl || ''}">${v}</b>${s ? `<small>${s}</small>` : ''}</div>`, pct = R.progressed ? R.acts / R.progressed * 100 : 0;
  const head = `<section class="card"><h2>Out of sequence <small>progress the logic does not allow yet · data date ${oosD(R.dd)}</small></h2>
    <div class="pbq-ks">${kp('Activities out of sequence', fmtN(R.acts), pct.toFixed(1) + ' % of ' + fmtN(R.progressed) + ' progressed', pct > qkNum('qkOosReview', 5) ? 'pbq-r' : pct > qkNum('qkOosPass', 2) ? 'pbq-a' : 'pbq-g')}${kp('Relationships broken', fmtN(R.links.length))}${kp('Finished before a predecessor started', fmtN(R.doneNoStart), '', R.doneNoStart ? 'pbq-a' : '')}${kp('Still open (successor in progress)', fmtN(R.holding), R.retained ? 'remaining work waits – Retained logic' : 'ignored by P6 – ' + R.setting)}${kp('Open on the critical path', fmtN(R.holdingCrit), 'total float ≤ 0', R.holdingCrit ? 'pbq-r' : '')}</div>
    <p class="hint">P6 setting in the file: <b>${esc(R.setting)}</b>. ${R.retained ? 'The remaining work of an out-of-sequence activity waits for its unfinished predecessor, so these links can still push the forecast.' : 'P6 ignores these links for the remaining work, so the forecast does not respect them and may be optimistic.'}</p>
    <div class="actions"><span class="ql-seg sm">${[['reasons', 'Likely reasons'], ['cards', 'Pattern cards'], ['map', 'Where it happens']].map(([k, l]) => `<button class="${c.view === k ? 'on' : ''}" data-oosv="${k}">${l}</button>`).join('')}</span>
      <button class="btn sm" data-oosfix="1" title="Open this file in Schedule recovery and revision, which rewrites out-of-sequence links (work in progress and history)">Fix these links in Schedule recovery and revision</button></div></section>`;
  let body = '';
  if (c.view === 'reasons') body = `<section class="card"><h2>Likely reasons <small>the broken links grouped by pattern</small></h2>${qtbl(['Pattern', 'Links', 'Activities', 'What it usually means', 'Where it repeats', 'Suggested action'], R.pats.map(p => { const P = E.OOS_PATTERNS[p.pat]; return `<tr data-oospat="${p.pat}" style="cursor:pointer"><td>${oosPat(p.pat)}</td><td class="n"><b>${fmtN(p.n)}</b></td><td class="n">${fmtN(p.acts)}</td><td>${esc(P[1])}</td><td><small>${p.top.map(([k, n]) => fmtN(n) + ' × ' + esc(k)).join('<br>')}</small></td><td>${esc(P[2])}</td></tr>`; }), { num: [1, 2], h: 520 })}<p class="hint">Click a pattern to list its activities below. The pattern is the tool's reading of the dates, names and WBS – confirm it with the contractor.</p></section>`;
  else if (c.view === 'cards') body = `<div class="oos-cards">${R.pats.map(p => { const P = E.OOS_PATTERNS[p.pat]; return `<section class="card oos-card" style="border-left-color:${OOS_COL[p.pat]}"><div class="ql-top"><b style="font-size:15px">${esc(P[0])}</b><b style="font-size:19px">${fmtN(p.n)} <small class="mut" style="font-size:12px">links · ${fmtN(p.acts)} activities</small></b></div><p class="mut" style="margin:4px 0 8px;font-size:12.5px">${esc(P[1])}</p>${p.ex ? `<div style="font-size:12px;margin-bottom:4px"><b>Example:</b> ${esc(p.ex.p.code)} ${esc(dtr(p.ex.p.name, 50))} → ${esc(p.ex.t.code)} ${esc(dtr(p.ex.t.name, 50))}</div>${oosTimeline(p.ex, 520)}` : ''}<div style="font-size:12px;margin-top:6px"><b>Repeats in:</b> ${p.top.map(([k, n]) => fmtN(n) + ' × ' + esc(k)).join(' · ')}</div><div style="margin-top:6px;font-size:12.5px">${oosB('Fix', '#2e7d4f')} ${esc(P[2])} <button class="btn sm" data-oospat="${p.pat}">List them</button></div></section>`; }).join('')}</div>`;
  else { // C: area × trade
    const lv = Math.max(1, +c.lvl || 2), area = x => { const s = String(x.t.wbsPath || '').split(' / '); return s.slice(0, Math.min(s.length - 0, lv + 1)).slice(1).join(' / ') || s[0] || '–'; };
    const A = {}, tr = {}; R.links.forEach(x => { const a = area(x); A[a] = A[a] || {}; A[a][x.trade] = (A[a][x.trade] || 0) + 1; tr[x.trade] = (tr[x.trade] || 0) + 1; });
    const cols = Object.entries(tr).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => x[0]), rows = Object.entries(A).map(([a, o]) => [a, o, Object.values(o).reduce((s, v) => s + v, 0)]).sort((a, b) => b[2] - a[2]);
    const top = rows.slice(0, 14), rest = rows.slice(14), mx = Math.max(1, ...top.flatMap(r => cols.map(k => r[1][k] || 0)));
    const cell = v => v ? `<td class="n" style="background:rgba(192,57,43,${(0.08 + 0.6 * v / mx).toFixed(2)});font-weight:600">${fmtN(v)}</td>` : '<td class="n mut">·</td>';
    const share = R.links.length && top[0] ? Math.round(top[0][2] / R.links.length * 100) : 0;
    body = `<section class="card"><h2>Where it happens <small>broken links by WBS area (rows) and trade of the successor (columns)</small></h2><div class="ql-ctl"><label>WBS level <select data-ooslvl>${[1, 2, 3, 4].map(v => `<option ${v === lv ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      ${qtbl(['Area'].concat(cols).concat(['Total']), top.map(r => `<tr><td>${esc(dtr(r[0], 60))}</td>${cols.map(k => cell(r[1][k] || 0)).join('')}<td class="n"><b>${fmtN(r[2])}</b></td></tr>`).concat(rest.length ? [`<tr><td class="mut">${rest.length} other areas</td>${cols.map(k => `<td class="n mut">${fmtN(rest.reduce((s, r) => s + (r[1][k] || 0), 0)) || '·'}</td>`).join('')}<td class="n">${fmtN(rest.reduce((s, r) => s + r[2], 0))}</td></tr>`] : []), { num: cols.map((_, i) => i + 1).concat([cols.length + 1]), h: 480 })}
      <p class="hint">${top[0] ? `“${esc(dtr(top[0][0], 60))}” holds ${share} % of the broken links. ` : ''}A few dark cells mean one systematic logic issue; an even spread means progress reporting across the job.</p></section>`;
  }
  return head + body + oosTrendCard(R) + oosCommentsCard(R) + oosList(R, c);
}
function oosTrendCard(R) {
  const T = S.qk.oosTrend;
  return `<section class="card"><h2>Trend <small>against the previous update (optional)</small></h2>${T ? `<div class="pbq-ks"><div class="pbq-k"><span>Previous update</span><b>${fmtN(T.prevLinks)}</b><small>${fmtN(T.prevActs)} activities · ${esc(T.name)}</small></div><div class="pbq-k"><span>New this update</span><b class="${T.newN ? 'pbq-r' : 'pbq-g'}">${fmtN(T.newN)}</b></div><div class="pbq-k"><span>Cleared since</span><b class="pbq-g">${fmtN(T.cleared)}</b></div><div class="pbq-k"><span>Still open from before</span><b class="${T.still ? 'pbq-a' : ''}">${fmtN(T.still)}</b></div></div>` : '<p class="hint" style="margin-top:0">Load the previous update to see which broken links are new, which were cleared and which are still there.</p>'}
    <div class="actions"><label class="btn sm">Load the previous update (XER)<input type="file" accept=".xer" data-oosprev hidden></label>${T ? '<button class="btn sm" data-oosprevx="1">Clear</button>' : ''}</div></section>`;
}
function oosCommentsCard(R) { const L = oosComments(R); return `<section class="card"><h2>Comments for the contractor</h2><ol class="oos-com">${L.map(t => `<li>${esc(t)}</li>`).join('')}</ol><div class="actions"><button class="btn sm" data-ooscopy="1">Copy the comments</button></div></section>`; }
function oosList(R, c) {
  const q = String(c.q || '').toLowerCase(), MAX = 300;
  const L = R.links.filter(x => (c.pat === 'all' || x.pat === c.pat) && (!c.open || x.open) && (!c.crit || (x.open && x.crit)) && (!q || (x.t.code + ' ' + x.t.name + ' ' + x.p.code + ' ' + x.p.name + ' ' + (x.t.wbsPath || '')).toLowerCase().includes(q)))
    .sort((a, b) => (b.open && b.crit) - (a.open && a.crit) || b.hold - a.hold || String(a.t.code).localeCompare(String(b.t.code)));
  const sel = `<select data-oospatsel><option value="all">All patterns (${fmtN(R.links.length)})</option>${R.pats.map(p => `<option value="${p.pat}" ${c.pat === p.pat ? 'selected' : ''}>${esc(E.OOS_PATTERNS[p.pat][0])} (${fmtN(p.n)})</option>`).join('')}</select>`;
  const rows = L.slice(0, MAX).map((x, i) => { const on = S.qk.oosSel === x.key;
    return `<tr class="oos-row${on ? ' on' : ''}" data-oossel="${esc(x.key)}"><td><b>${esc(x.t.code)}</b> ${esc(x.t.name)}<br><small class="mut">${esc(dtr(x.t.wbsPath || '', 70))}</small></td><td class="nw">${esc(oosSt(x.t))}<br><small class="mut">${oosD(x.t.as)}${x.t.af != null ? ' → ' + oosD(x.t.af) : ''}</small></td><td>${esc(x.p.code)} ${esc(dtr(x.p.name, 60))}</td><td class="nw">${esc(oosSt(x.p))}<br><small class="mut">${x.p.as != null ? oosD(x.p.as) : 'planned ' + oosD(x.p.ts != null ? x.p.ts : x.p.es)}</small></td><td class="nw">${esc(x.l.type)}${x.l.lagWd ? (x.l.lagWd > 0 ? '+' : '') + Math.round(x.l.lagWd) : ''}</td><td>${oosPat(x.pat)}</td><td class="nw">${x.open ? (R.retained ? (x.hold ? `<b class="pbq-r">holds ${fmtN(x.hold)} d</b>` : 'open') : '<span class="mut">ignored by P6</span>') + (x.crit ? ' · <b class="pbq-r">critical</b>' : '') : '<span class="mut">none (done)</span>'}</td></tr>${on ? `<tr class="oos-det"><td colspan="7"><div class="oos-dg"><div>${oosTimeline(x, 560)}</div><div style="font-size:12.5px"><b>${esc(OOS_KIND[x.kind])}.</b><br>${esc(E.OOS_PATTERNS[x.pat][1])}<br><b>Suggested:</b> ${esc(E.OOS_PATTERNS[x.pat][2])}${x.open && !R.retained && x.holdIf ? `<br><span class="mut">With retained logic it would hold the remaining work about ${fmtN(x.holdIf)} days.</span>` : ''}</div></div></td></tr>` : ''}`; }).join('');
  return `<section class="card" style="min-width:0"><h2>Activities <small>successors with out-of-sequence progress</small></h2><div class="ql-ctl" style="flex-wrap:wrap">${sel}<label><input type="checkbox" data-oosopen ${c.open ? 'checked' : ''}> Still open only</label><label><input type="checkbox" data-ooscrit ${c.crit ? 'checked' : ''}> Open on the critical path</label><label><input type="search" data-oosq value="${esc(c.q || '')}" placeholder="Search ID, name, WBS" style="width:200px"></label></div>
    <div class="mut" style="font-size:12.5px;margin:6px 0">${fmtN(L.length)} relationship${L.length === 1 ? '' : 's'}${L.length > MAX ? ' (first ' + MAX + ' shown – the Excel download has all)' : ''} · critical and longest holds first · click a row for its timeline</div>
    <div class="bk-tw"><table class="bk-t"><thead><tr><th style="width:28%">Successor (out of sequence)</th><th>Status / actual</th><th style="width:24%">Predecessor</th><th>Status</th><th>Link</th><th>Pattern</th><th>Forecast effect</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="mut">Nothing in this filter.</td></tr>'}</tbody></table></div></section>`;
}
function oosRedraw() { if (typeof autosave === 'function') autosave(); const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  if (S.step !== 'quick' || S.qk.tab !== 'oos') return; const t = e.target.closest('[data-oosv],[data-oospat],[data-oossel],[data-oosfix],[data-ooscopy],[data-oosprevx]'); if (!t || e.target.closest('select,input,label')) return; const d = t.dataset, c = oosCfg();
  if (d.oosv) c.view = d.oosv;
  else if (d.oospat) { c.pat = d.oospat; oosRedraw(); const el = document.querySelector('[data-oospatsel]'); if (el) el.closest('section').scrollIntoView({ behavior: 'smooth' }); return; }
  else if (d.oossel) S.qk.oosSel = S.qk.oosSel === d.oossel ? null : d.oossel;
  else if (d.oosfix) { if (!S.qk.file) { toast('Load the XER again first.', 'bad'); return; } brtLog('oos fix in srrt', S.qk.file.name); go('srrt'); setTimeout(() => { try { SRRT.api.loadFile(S.qk.file); toast('Reading ' + S.qk.file.name + ' – the health check and clean-up rewrite the out-of-sequence links', 'ok'); } catch (x) { toast('Open Schedule recovery and revision and use the file loaded in Quick review.', 'warn'); } }, 300); return; }
  else if (d.ooscopy) { const txt = oosComments(oosRun()).map((s, i) => (i + 1) + '. ' + s).join('\n'); try { navigator.clipboard.writeText(txt).then(() => toast('Comments copied', 'ok'), () => toast('Copy failed – select the text', 'warn')); } catch (x) { toast('Copy failed – select the text', 'warn'); } return; }
  else if (d.oosprevx) S.qk.oosTrend = null;
  oosRedraw();
});
document.addEventListener('change', async e => {
  if (S.step !== 'quick' || S.qk.tab !== 'oos') return; const d = e.target.dataset, c = oosCfg();
  if ('oospatsel' in d) c.pat = e.target.value; else if ('oosopen' in d) c.open = e.target.checked; else if ('ooscrit' in d) c.crit = e.target.checked; else if ('ooslvl' in d) c.lvl = +e.target.value;
  else if ('oosprev' in d) { const f = e.target.files && e.target.files[0]; if (!f) return; try { toast('Reading ' + f.name + '…', 'ok'); const x = await xerStage(f), P = E.oosCheck(x.M, { staleDays: qkNum('qkOosStale', 30) }); S.qk.oosTrend = Object.assign(E.oosTrend(oosRun(), P), { name: f.name }); } catch (x) { toast(x.message, 'bad'); return; } }
  else return; oosRedraw();
});
document.addEventListener('input', e => {
  if (S.step !== 'quick' || S.qk.tab !== 'oos' || !('oosq' in e.target.dataset)) return; oosCfg().q = e.target.value; clearTimeout(S.qk.oosqt);
  S.qk.oosqt = setTimeout(() => { const el = $('[data-oosq]'), pos = el ? el.selectionStart : 0; oosRedraw(); const n = $('[data-oosq]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } }, 250);
});
// scorecard area
function oosScoreGroup() {
  if (S.cfg.qkOosTile === 'no') return null; const R = oosRun(); if (!R.hasProgress) return null;
  const pct = R.progressed ? R.acts / R.progressed * 100 : 0, pass = qkNum('qkOosPass', 2), rev = qkNum('qkOosReview', 5), it = [];
  it.push({ id: 'OS1', title: 'Out-of-sequence progress', st: pct <= pass ? 'g' : pct <= rev ? 'a' : 'r', val: pct.toFixed(1) + '%', note: fmtN(R.acts) + ' of ' + fmtN(R.progressed) + ' progressed activities (' + fmtN(R.links.length) + ' relationships). Pass up to ' + pass + ' %, review up to ' + rev + ' %.', tab: 'oos' });
  if (R.retained) it.push({ id: 'OS2', title: 'Out-of-sequence links holding critical work', st: R.holdingCrit ? 'r' : 'g', val: fmtN(R.holdingCrit), note: 'In-progress critical activities whose remaining work waits for an unfinished predecessor (Retained logic).', tab: 'oos' });
  else it.push({ id: 'OS2', title: 'Out-of-sequence links ignored by P6', st: R.holding ? 'a' : 'g', val: fmtN(R.holding), note: 'The file uses “' + R.setting + '”: P6 does not apply these links to the remaining work, so the forecast may be optimistic.', tab: 'oos' });
  const st = R.pats.find(p => p.pat === 'stale'); if (st) it.push({ id: 'OS3', title: 'Predecessors never updated', st: 'a', val: fmtN(st.n), note: 'Predecessors with no progress although planned more than ' + qkNum('qkOosStale', 30) + ' days ago, while their successors went ahead.', tab: 'oos' });
  return { name: 'Out of sequence', tab: 'oos', items: it };
}
// Excel sheets for the Quick review download
function qOosSheet(wb, tableSheet, info) {
  if (!S.M) return; const R = oosRun(); if (!R.hasProgress || !R.links.length) return;
  tableSheet('Out of sequence', 'Out-of-sequence relationships (P6 setting: ' + R.setting + ')', info, ['Successor', 'Successor name', 'Successor WBS', 'Successor status', 'Actual start', 'Actual finish', 'Predecessor', 'Predecessor name', 'Predecessor status', 'Predecessor actual start', 'Predecessor planned start', 'Link', 'Lag (wd)', 'What broke', 'Pattern', 'Still open', 'Holds remaining work (d, retained logic)', 'Critical', 'Suggested action'],
    R.links.map(x => [x.t.code, x.t.name, x.t.wbsPath || '', oosSt(x.t), oosD(x.t.as), oosD(x.t.af), x.p.code, x.p.name, oosSt(x.p), oosD(x.p.as), oosD(x.p.ts != null ? x.p.ts : x.p.es), x.l.type, x.l.lagWd ? Math.round(x.l.lagWd) : 0, OOS_KIND[x.kind], E.OOS_PATTERNS[x.pat][0], x.open ? 'Yes' : '', x.open ? x.holdIf : '', x.crit && x.open ? 'Yes' : '', E.OOS_PATTERNS[x.pat][2]]),
    [22, 44, 36, 11, 12, 12, 22, 44, 11, 12, 12, 6, 7, 34, 30, 8, 12, 8, 50]);
  tableSheet('Out-of-sequence comments', 'Comments for the contractor', info, ['#', 'Comment'], oosComments(R).map((t, i) => [i + 1, t]), [5, 140]);
}
