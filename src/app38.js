/* ===== APP PART 38 (v9.48, native from v9.51): Schedule recovery and revision (src/srrt + engine part 17) =====
   The section's markup (src/srrt/body.html, element IDs prefixed "rr-") and styles (src/srrt/style.css, every rule scoped to #srrt)
   are part of the page; its engine is E.rr (engine17.js), run in a Web Worker built from the tool's engine source; its screen code
   runs inside srrtBoot(root, BRT). The section is built once and kept while you move between sections, so a run in progress,
   loaded files and decisions are not lost. File loads and drops go through the tool's own permission check and log. */
const SRRT = { host: null, root: null, api: null, err: null };
/* what the module borrows from the tool */
const SRRT_BRT = {
  ver: E.VERSION, engineSrc: (typeof ENGINE_SRC === 'string' ? ENGINE_SRC : '') + '\n;self.onmessage = function (ev) { var post = function (m, tr) { self.postMessage(m, tr || []); }; if (ev.data.cmd === \'readXlsx\') E.rr.handleXlsx(ev.data, post); else E.rr.handle(ev.data, post); };',
  /* v9.50: the section's settings are project settings (S.cfg.rr): saved with the project, the full project export and Drive */
  cfgGet: () => S.cfg.rr ? JSON.parse(JSON.stringify(S.cfg.rr)) : null,
  cfgSet: v => { S.cfg.rr = v ? JSON.parse(JSON.stringify(v)) : { noCaps: true }; autosave(); },
  download: (blob, name) => download(blob, name),
  toast: (m, k) => toast(m, k || ''),
  aiOk: () => isAdmin() && !!S.cfg.ai.on && !!(S.cfg.ai.key || aiViaProxy()) && !!S.cfg.ai.consent,
  callClaude: (prompt, maxTokens) => { if (!isAdmin()) return Promise.reject(new Error('AI is for the admin only.')); brtLog('AI request', 'Schedule recovery and revision'); return callClaude('srrt', undefined, prompt, maxTokens); },
  wordReport: () => srrtDocx().catch(e => { console.error(e); toast('Word report failed: ' + e.message, 'bad'); }),
  print: () => { if (AUTH.mode === 'online' && !canDo('export')) { brtLog('blocked', 'print Schedule recovery and revision'); toast('Exporting (and printing to PDF) is not enabled for your account. Ask the admin.', 'bad'); return; } if (AUTH.mode === 'online') brtLog('export', 'print Schedule recovery and revision'); document.body.classList.add('srrt-printing'); const off = () => { document.body.classList.remove('srrt-printing'); window.removeEventListener('afterprint', off); }; window.addEventListener('afterprint', off); window.print(); setTimeout(off, 60000); }
};
function srrtHost() {
  if (SRRT.host) return SRRT.host;
  if (!document.getElementById('srrt-css')) { const st = document.createElement('style'); st.id = 'srrt-css'; st.textContent = SRRT_CSS; document.head.appendChild(st); }
  const h = document.createElement('div'); h.id = 'srrt-host'; h.innerHTML = '<div id="srrt"><div class="srrt">' + SRRT_HTML + '</div></div>';
  const r = h.firstChild; r.getElementById = id => r.querySelector('#rr-' + id);   // the section's elements by their short names
  SRRT.host = h; SRRT.root = r;
  try { SRRT.api = srrtBoot(r, SRRT_BRT); } catch (e) { SRRT.err = e; console.error(e); }
  return h;
}
/* XER files already loaded in other sections */
function srrtOffers() {
  const o = [], add = (lab, x) => { if (x && x.file && !o.some(y => y.file === x.file)) o.push({ lab, file: x.file }); };
  if (S.rp) { add('Recovery planner – update', S.rp.B); add('Recovery planner – baseline', S.rp.A); }
  if (S.cmp) { add('Schedule comparison – current', S.cmp.B); add('Schedule comparison – previous', S.cmp.A); }
  if (S.qk && S.qk.file) add('Quick review', { file: S.qk.file });
  return o;
}
function srrtUseBar() {
  const el = SRRT.root.getElementById('brtUse'), o = srrtOffers(); if (!el) return;
  el.classList.toggle('hidden', !o.length || !SRRT.api);
  el.innerHTML = o.length ? '<b>Use a schedule already loaded in this tool:</b>' + o.map((x, i) => `<button class="sec small" data-srrtuse="${i}" title="${esc(x.file.name)}">${esc(x.lab)} · ${esc(x.file.name.length > 34 ? x.file.name.slice(0, 33) + '…' : x.file.name)}</button>`).join('') + (S.rp && S.rp.A && S.rp.A.file ? `<button class="sec small" data-srrtbl="1" title="Load it as the original baseline (optional input in step 4)">Recovery planner baseline as the original baseline</button>` : '') : '';
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.srrtuse != null) { const x = o[+b.dataset.srrtuse]; brtLog('srrt use loaded XER', x.file.name); SRRT.api.loadFile(x.file); toast('Reading ' + x.file.name + '…', 'ok'); } else if (b.dataset.srrtbl) { SRRT.api.loadBaseline(S.rp.A.file); toast('Original baseline: ' + S.rp.A.file.name, 'ok'); } };
}
function srrtAdminOnly() {
  /* AI is for the admin only: a user does not see the AI box or the AI buttons */
  const r = SRRT.root, adm = isAdmin();
  ['aiBox', 'aiJust', 'aiNarr'].forEach(id => { const x = r.getElementById(id); if (x) x.classList.toggle('hidden', !adm); });
  const st = r.getElementById('aiState'); if (st) st.textContent = adm ? (SRRT_BRT.aiOk() ? 'AI is ready (Setup → AI).' : 'Switch AI on in Setup → AI, tick the consent box, and add a key or use the server proxy.') : '';
  if (SRRT.api) SRRT.api.updateAIButtons();
}
function viewSrrt() {
  const m = $('#main'); m.classList.add('wide'); m.innerHTML = '';
  m.appendChild(srrtHost());
  if (SRRT.err) { m.insertAdjacentHTML('afterbegin', `<section class="card"><p class="bad"><b>The section could not start:</b> ${esc(SRRT.err.message)}</p></section>`); return; }
  if (SRRT.api && SRRT.api.reloadSettings) SRRT.api.reloadSettings();   // a project opened elsewhere brings its own settings
  srrtUseBar(); srrtAdminOnly();
}
/* v9.51: the levers switched on in the Recovery planner become pinned changes here (step 4 → Pinned changes). They are applied
   first and kept as they are; the section then finds the rest. Lines the user typed are kept; only the planner's own block is replaced. */
const SRRT_PIN_A = '# --- From the Recovery planner (levers switched on) ---', SRRT_PIN_B = '# --- End of the Recovery planner levers ---';
function srrtPlannerPins() {
  const D = typeof trSt === 'function' ? trSt('rp') : null, R = S.rp; if (!D || !D.lev || !D.levOn || !R || !R.B || !R.B.M) return null;
  const links = new Map(), rem = new Map(), extra = [], r2 = v => Math.round(v * 100) / 100, M = R.B.M;
  const hrs = (lk, wd) => { const c = M.cal && lk.from && M.cal[lk.from.clndr]; return r2((wd || 0) * (c && c.dayHr || 8)); };   // the planner's lag days are on the predecessor's calendar: written in hours, so the engine's own lag calendar cannot change them
  const code = id => { const t = (M.byId && M.byId[id]) || M.tasks.find(q => q.id === id); return t ? t.code : null; };
  for (const i of [...D.levOn].sort((a, b) => a - b)) { const l = D.lev.levers[i]; if (!l || !l.ch) continue;
    for (const [lk, arr] of l.ch.links) { const a = arr && arr[0]; if (!a || !lk.from || !lk.to) continue; const k = lk.from.code + ' > ' + lk.to.code; links.set(k, k + ', ' + a.type + ', ' + hrs(lk, a.lagWd) + 'h');
      if (arr.length > 1) extra.push('# ' + k + ': also ' + arr.slice(1).map(x => x.type + (x.lagWd ? '+' + r2(x.lagWd) : '')).join(' & ') + ' (a new link: add it in P6)'); }
    for (const [id, v] of l.ch.rem) { const c = code(id); if (c) rem.set(c, Math.min(v, rem.has(c) ? rem.get(c) : Infinity)); } }
  const lines = [...links.values(), ...[...rem].map(([c, v]) => c + ', ' + r2(v)), ...extra];
  return { lines, n: links.size + rem.size, levers: D.levOn.size, extra: extra.length };
}
function srrtMergePins(txt, lines) {
  const out = [], src = String(txt || '').split('\n'), isPin = l => /^\s*(#|.+>.+[,;\t]\s*(FS|SS|FF|SF)\s*[,;\t]|[^,;=\t>]+[,;=\t]\s*[\d.]+\s*$)/i.test(l); let skip = false;
  for (let i = 0; i < src.length; i++) { const ln = src[i], t = ln.trim();
    if (t === SRRT_PIN_A) { skip = src.slice(i + 1).some(x => x.trim() === SRRT_PIN_B) ? 'block' : 'pins'; continue; }   // end marker deleted: drop only the planner's pin lines that follow
    if (t === SRRT_PIN_B) { skip = false; continue; }
    if (skip === 'pins' && (!t || !isPin(ln))) skip = false;
    if (!skip) out.push(ln); }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  if (lines.length) { if (out.length) out.push(''); out.push(SRRT_PIN_A, ...lines, SRRT_PIN_B); }
  return out.join('\n');
}
/* from the Recovery planner: open this section with the update (and the baseline) already loaded, and the switched-on levers pinned */
function srrtFromRecovery() {
  if (!canSee('srrt')) { toast('Schedule recovery and revision is not enabled for your account. Ask the admin.', 'bad'); return; }
  const f = S.rp && S.rp.B && S.rp.B.file, pins = srrtPlannerPins();
  { const rr = Object.assign({ noCaps: true }, S.cfg.rr || {}), was = rr.pinned || ''; rr.pinned = srrtMergePins(was, pins ? pins.lines : []); if (rr.pinned !== was) { S.cfg.rr = rr; autosave(); } }   // no levers: an older planner block is removed
  go('srrt');
  if (f && SRRT.api) { brtLog('srrt use loaded XER', f.name); SRRT.api.loadFile(f); if (S.rp.A && S.rp.A.file) SRRT.api.loadBaseline(S.rp.A.file); toast('Reading ' + f.name + (S.rp.A && S.rp.A.file ? ' and the baseline ' + S.rp.A.file.name : '') + '…' + (pins && pins.n ? ' ' + pins.n + ' change' + (pins.n > 1 ? 's' : '') + ' from the ' + pins.levers + ' switched-on lever' + (pins.levers > 1 ? 's are' : ' is') + ' pinned (step 4 → Pinned changes).' + (pins.extra ? ' ' + pins.extra + ' overlap' + (pins.extra > 1 ? 's also need' : ' also needs') + ' a second link (FF) that is not modelled in the run – add it in P6 (see the # lines).' : '') : ''), 'ok'); }
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-srrtgo]')) srrtFromRecovery(); });

/* ---------- v9.51: Word recovery report, in the tool's Word layout (as the Recovery planner report) ---------- */
async function srrtDocx() {
  const X = SRRT.api && SRRT.api.report && SRRT.api.report(); if (!X) { toast('Run the recovery first.', 'warn'); return; }
  const Dx = await lib('docx'); const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle, ImageRun, Footer, PageNumber, TableLayoutType, VerticalAlign } = Dx;
  const INK = '1B2A41', GREY = '5B6B7B', RED = 'C0392B', GRN = '2E8B57', AMB = 'B26A00', TEAL = '0B7A75', F = 'Calibri';
  const run = (t, o) => new TextRun(Object.assign({ text: String(t == null ? '' : t), size: 20, font: F, color: '27323F' }, o || {}));
  const P = (kids, o) => new Paragraph(Object.assign({ spacing: { after: 80, line: 260 }, children: (Array.isArray(kids) ? kids : [kids]).map(k => typeof k === 'string' ? run(k) : k) }, o || {}));
  const H = t => new Paragraph({ spacing: { before: 200, after: 80 }, keepNext: true, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'C9D2DB', space: 2 } }, children: [run(t, { size: 24, bold: true, color: INK })] });
  const bd = { style: BorderStyle.SINGLE, size: 4, color: 'D5DCE4' };
  const cell = (kids, w, fill, o) => new TableCell(Object.assign({ children: (Array.isArray(kids) ? kids : [kids]).map(k => typeof k === 'string' ? P(k, { spacing: { after: 0 } }) : k), width: { size: w, type: WidthType.DXA }, borders: { top: bd, bottom: bd, left: bd, right: bd }, shading: fill ? { type: ShadingType.CLEAR, fill } : undefined, margins: { top: 50, bottom: 50, left: 90, right: 90 }, verticalAlign: VerticalAlign.CENTER }, o || {}));
  const tbl = (rows, cols) => new Table({ rows, columnWidths: cols, layout: TableLayoutType.FIXED, width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA } });
  const hdr = (cols, ws) => new TableRow({ tableHeader: true, children: cols.map((c, i) => cell(P(run(c, { bold: true, color: 'FFFFFF', size: 17 }), { spacing: { after: 0 } }), ws[i], INK)) });
  const sm = (t, o) => P(run(t, Object.assign({ size: 17 }, o || {})), { spacing: { after: 20 } });
  const tile = (lab, val, sub, col, w) => cell([sm(lab.toUpperCase(), { color: GREY, size: 14, bold: true }), P(run(val, { size: 28, bold: true, color: col }), { spacing: { after: 10 } }), sm(sub, { color: GREY })], w, 'F4F6F9', { borders: { top: { style: BorderStyle.SINGLE, size: 18, color: col }, bottom: bd, left: bd, right: bd } });
  const png = async (svg, maxW) => { const [w, h] = dlSize(svg), b = await svgToPng(dlPngSvg(svg), 2), buf = new Uint8Array(await b.arrayBuffer()), k = Math.min(1, (maxW || 640) / w); return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40, after: 60 }, children: [new ImageRun({ data: buf, transformation: { width: Math.round(w * k), height: Math.round(h * k) }, type: 'png' })] }); };
  const proj = S.cfg.projectName || X.project || 'Project', rev = X.runType === 'Revised schedule', apr = X.changes.filter(c => c.approved), lev = c => /^Fast-track/.test(c.lever) ? 'Fast-track' : String(c.lever || '').replace(/\s*\(.*\)\s*$/, '');
  const ch = [];
  ch.push(P(run(rev ? 'REVISED SCHEDULE REPORT' : 'RECOVERY SCHEDULE REPORT', { size: 15, bold: true, color: TEAL, characterSpacing: 50 }), { spacing: { after: 20 } }),
    P(run(proj + ': finish ' + X.finishBefore + ' → ' + X.finishAfter + (X.gain > 0 ? ' (' + X.gain + ' days gained)' : ''), { size: 34, bold: true, color: INK }), { spacing: { after: 20 } }),
    P(run(X.runType + (X.revisedFinish ? ' · revised contract finish ' + X.revisedFinish : '') + '   ·   ' + (X.file || X.project) + '   ·   data date ' + X.dataDate + '   ·   prepared by ' + (S.cfg.preparedBy || 'PMC') + '   ·   Baseline Review Tool v' + E.VERSION + ' (' + X.tool + ' v' + X.version + ')', { size: 16, color: GREY }), { spacing: { after: 120 } }));
  const w4 = [2551, 2551, 2552, 2552];
  ch.push(tbl([new TableRow({ children: [tile('Finish before', X.finishBefore, 'current update', RED, w4[0]), tile('Target', X.target || '–', X.targets.length > 1 ? X.targets.length + ' milestones' : 'must finish by', INK, w4[1]), tile('Finish after', X.finishAfter, X.met ? 'target met' : 'target not met', X.met ? GRN : RED, w4[2]), tile('Days gained', X.gain + ' d', X.changes.length + ' changes · ' + apr.length + ' approved', X.met ? GRN : AMB, w4[3])] })], w4));
  const nA = X.changes.filter(c => c.cat[0] === 'A').length;
  ch.push(P([run('In short: ', { bold: true, color: INK }), run(`the ${rev ? 'revised' : 'recovery'} schedule moves the finish from ${X.finishBefore} to ${X.finishAfter}${X.target ? ' against the target of ' + X.target : ''}. `), run(X.met ? 'The target is met' + (X.lpAdded || X.lpRemoved ? '' : ' and the original longest path is kept') + '. ' : 'The target is not met; the best achievable finish is shown. ', { bold: true, color: X.met ? GRN : RED }), run(`${X.changes.length} changes are proposed (${nA} on the longest path, ${X.changes.length - nA} protecting parallel paths or other); ${apr.length} are approved${X.withApproved ? ', which gives a finish of ' + X.withApproved : ''}. `), run(X.noCaps ? (X.met ? 'The levers had no upper limits: the tool kept going until the target was met, within each activity’s minimum duration.' : 'The levers had no upper limits; the target still could not be met within each activity’s minimum duration and the exclusions (the reason is given below).') : 'The levers were held within the limits set for the project.')], { spacing: { before: 140, after: 100 } }));
  if (X.message && (!X.met || X.lpAdded || X.lpRemoved)) ch.push(P(run(X.message, { color: X.met ? GREY : RED }), { spacing: { after: 80 } }));
  ch.push(H('1. Before and after'));
  ch.push(await png(X.timelineSvg, 640));
  if (X.targets.length > 1) { const wt = [3900, 1550, 1550, 1550, 1656]; ch.push(tbl([hdr(['Milestone', 'Finish before', 'Target', 'Finish after', 'Status'], wt), ...X.targets.map(t => new TableRow({ cantSplit: true, children: [cell(sm(t.code + ' ' + t.name), wt[0]), cell(sm(t.before), wt[1]), cell(sm(t.target), wt[2]), cell(sm(t.after, { bold: true }), wt[3]), cell(sm(t.status === 'met' ? 'Met' : 'Not met', { bold: true, color: t.status === 'met' ? GRN : RED }), wt[4])] }))], wt)); }
  ch.push(sm('Longest path: ' + X.lpBefore + ' → ' + X.lpAfter + ' activities' + (X.lpAdded ? ' · ' + X.lpAdded + ' new on the path' : '') + (X.lpRemoved ? ' · ' + X.lpRemoved + ' now ahead of the path' : '') + '.', { color: GREY }));
  /* levers */
  ch.push(H('2. How the days are recovered'));
  const g = new Map(); for (const c of X.changes) { const k = lev(c), o = g.get(k) || { a: 0, b: 0, ok: 0, days: 0 }; if (c.cat[0] === 'A') o.a++; else o.b++; if (c.approved) o.ok++; if (+c.delta < 0) o.days += -c.delta; g.set(k, o); }
  const wl = [3600, 1650, 1650, 1650, 1656];
  if (!g.size) ch.push(P('No changes were proposed.')); else ch.push(tbl([hdr(['Lever', 'On the longest path', 'Protecting / other', 'Approved', 'Days cut (sum)'], wl), ...[...g].sort((x, y) => (y[1].a + y[1].b) - (x[1].a + x[1].b)).map(([k, o]) => new TableRow({ cantSplit: true, children: [cell(P(run(k, { bold: true }), { spacing: { after: 0 } }), wl[0]), cell(sm(String(o.a)), wl[1]), cell(sm(String(o.b)), wl[2]), cell(sm(o.ok + ' of ' + (o.a + o.b)), wl[3]), cell(sm(o.days ? Math.round(o.days * 10) / 10 + ' d' : '–'), wl[4])] }))], wl));
  /* resources */
  const crews = apr.filter(c => /\+\s*\d+\s*crew/i.test(c.resources)), ot = apr.filter(c => /overtime/i.test(c.resources)).length, fr = apr.filter(c => /front|shift/i.test(c.resources)).length, wk = crews.reduce((s, c) => s + c.workers, 0);
  ch.push(H('3. Resources required (approved changes)'));
  ch.push(P(!apr.length ? 'No changes are approved yet.' : crews.length || ot || fr ? [run(`${crews.length} activit${crews.length === 1 ? 'y needs' : 'ies need'} extra crews`, { bold: true }), run(wk ? ` (about ${wk.toLocaleString()} more workers in total)` : ''), run(`; overtime on ${ot}; ${fr} second fronts or shifts.`), run(X.totalCost ? ` Estimated cost ${Math.round(X.totalCost).toLocaleString()} ${X.currency}.` : '')] : 'The approved changes need no extra crews, overtime or shifts (logic and lag changes only).'));
  ch.push(sm('Whether the crews, materials, access and supervision are available on site is for the contractor to confirm.', { color: GREY }));
  /* change list */
  ch.push(H('4. The approved changes'));
  if (apr.length < X.changes.length) ch.push(sm((X.changes.length - apr.length) + ' proposed changes were not approved and are left out of this list (they are in the Excel change log).', { color: GREY }));
  const wc = [840, 440, 2200, 1850, 1450, 3426];
  if (!apr.length) ch.push(P('No approved changes.')); else ch.push(tbl([hdr(['Ref', 'Cat', 'Activity', 'Change', 'Finish before → after', 'Action · resources · why'], wc), ...apr.map(c => new TableRow({ cantSplit: true, children: [cell(sm(c.ref, { bold: true }), wc[0], c.onLP ? 'FCE4D6' : undefined), cell(sm(c.cat[0]), wc[1]), cell([sm(c.actId, { bold: true }), sm(c.actName, { color: GREY, size: 15 })], wc[2]), cell([sm(c.lever, { bold: true, size: 15 }), sm((c.predId ? 'link from ' + c.predId + ': ' : '') + c.oldVal + ' → ' + c.newVal + (c.delta !== '' && c.delta != null ? ' (' + c.delta + ' d)' : ''), { size: 15 })], wc[3]), cell(sm(c.bF + ' → ' + c.aF, { size: 15 }), wc[4]), cell([c.action ? sm(c.action, { size: 15 }) : null, c.resources ? sm(c.resources, { size: 15, color: TEAL }) : null, c.why ? sm(c.why, { size: 15, color: GREY }) : null].filter(Boolean).concat(c.action || c.resources || c.why ? [] : [sm('')]), wc[5])] }))], wc));
  ch.push(sm('Cat: A = longest-path recovery · B = path protection · C = other critical path · P = pinned by the user. Shaded refs are on the original longest path.', { color: GREY }));
  /* health */
  if (X.health.length) { ch.push(H('5. Schedule health (checked before recovery)')); const wh = [4200, 1300, 1100, 3606], SC = { ok: [GRN, 'OK'], warn: [AMB, 'Review'], fail: [RED, 'Fail'], info: ['4A6FA5', 'Info'] };
    ch.push(tbl([hdr(['Check', 'Value', 'Status', 'Detail'], wh), ...X.health.map(c => new TableRow({ cantSplit: true, children: [cell(sm(c.title), wh[0]), cell(sm(String(c.value), { bold: true }), wh[1]), cell(sm((SC[c.status] || [GREY, c.status])[1], { bold: true, color: (SC[c.status] || [GREY])[0] }), wh[2]), cell(sm(c.detail.length > 220 ? c.detail.slice(0, 219) + '…' : c.detail, { color: GREY, size: 15 }), wh[3])] }))], wh)); }
  /* narrative */
  if (X.narrative) { ch.push(H((X.health.length ? '6' : '5') + '. Narrative')); X.narrative.split(/\n\s*\n|\n/).filter(t => t.trim()).forEach(t => ch.push(P(t.trim()))); }
  if (X.warnings.length) { ch.push(H('Notes from the run')); X.warnings.forEach(w => ch.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [run(w, { size: 18 })] }))); }
  ch.push(H('Assumptions and limits'));
  for (const t of ['Dates come from the tool’s recalculation of the P6 update (activity calendars, constraints, retained logic or progress override as in the XER; no resource levelling)' + (X.engineExact ? '; before recovery the engine reproduced every P6 early date in the file.' : '.'), 'Actual dates and completed work are never changed; an activity keeps its minimum remaining duration and a lag never goes below zero.', 'Approval, authority and curing steps are not shortened by crews.', 'Changes are proposals until approved; always open the new XER in P6, schedule it (F9) and review it before issue.']) ch.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 50 }, children: [run(t, { size: 18 })] }));
  const doc = new Document({ styles: { default: { document: { run: { font: F } } } }, sections: [{ properties: { page: { margin: { top: 850, bottom: 850, left: 850, right: 850 } } }, footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run((rev ? 'Revised schedule report' : 'Recovery schedule report') + ' · ' + proj + ' · page ', { size: 15, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 15, color: GREY, font: F })] })] }) }, children: ch }] });
  brtLog('srrt Word report', X.file || proj);
  download(await Packer.toBlob(doc), (rev ? 'Revised_schedule_report_' : 'Recovery_schedule_report_') + proj.replace(/[^\w-]+/g, '_') + '_v' + E.VERSION + '.docx'); toast('Word report created', 'ok');
}
