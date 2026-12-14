/* ===== APP PART 52 (v9.83): shared project workspace – Project files page, project bar, files read once, pages use the project's files ===== */
/* Files are kept per project in this browser (IndexedDB 'brt-ws'), fingerprinted by SHA-256, and copied to the project's Drive folder when Drive is on.
   Each page takes the files it needs from the project's roles (Baseline, Previous, Current …); its own upload buttons stay as a fallback. */
const WSC = { get() { return Object.assign({ auto: 'auto', min: 60, baseMax: 1, cache: 4, drive: true, use: true }, LS.get('brt.ws.cfg', {}) || {}); }, set(o) { LS.set('brt.ws.cfg', Object.assign(WSC.get(), o)); } };
const WS = { list: [], cur: LS.get('brt.ws.cur', '') || '', mem: new Map(), src: {}, off: {}, busy: '', ready: false, drv: {} };
const wsdb = {
  db: null, open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('brt-ws', 1); r.onupgradeneeded = () => { r.result.createObjectStore('p', { keyPath: 'id' }); r.result.createObjectStore('f', { keyPath: 'sha' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(st, mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction(st, mode), rq = fn(t.objectStore(st)); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  put(st, v) { return this.tx(st, 'readwrite', s => s.put(v)); }, get(st, k) { return this.tx(st, 'readonly', s => s.get(k)); }, all(st) { return this.tx(st, 'readonly', s => s.getAll()); }, del(st, k) { return this.tx(st, 'readwrite', s => s.delete(k)); }
};
const wsKind = n => /\.(xer|txt)$/i.test(n) ? 'xer' : /\.(pdf|xlsx|xls|xlsm|csv|docx|doc)$/i.test(n) ? 'doc' : '';
const wsP = () => WS.list.find(p => p.id === WS.cur) || null;
const wsR = p => E.wsRoles((p || wsP() || {}).files || [], { baseMax: WSC.get().baseMax });
const wsFd = v => v == null || !isFinite(v) ? '–' : E.fmtDate(Math.round(v));
const wsSz = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const wsSigO = () => ({ rx: (S.cfg && S.cfg.progressRegex) || E.PROGRESS_RX });
const wsBasis = sig => !sig ? '' : sig.pctBasis === 'weight' ? 'weighted by ' + (sig.pctRsrc || 'the weightage resource') : sig.pctBasis === 'cost' ? 'weighted by budgeted cost (no weightage resource)' : 'by duration (no weightage resource or cost)';
const wsShort = n => String(n || '').replace(/\.(xer|txt)$/i, '');
const WS_ROLE_CLS = { base: 'b', cur: 'c', prev: 'p', upd: 'u', extra: 'x', doc: 'x' };
const wsRolePill = r => `<span class="ws-role ws-${WS_ROLE_CLS[r] || 'u'}">${esc(E.WS_ROLE_LABEL[r] || r)}</span>`;
/* which file roles each page takes */
const WS_PAGES = { quick: ['Quick review', 'Current update (or the baseline if no update)'], compare: ['Schedule comparison', 'Previous → Current'], delay: ['Delay analysis', 'Baseline + every update up to Current'], recovery: ['Recovery planner', 'Baseline (or Previous) → Current'], la: ['Look-ahead planner', 'Current update'], lar: ['Look-ahead planner', 'Current update'] };

async function wsInit() {
  if (!window.indexedDB) { WS.ready = true; return; }
  try { WS.list = ((await wsdb.all('p')) || []).sort((a, b) => b.updated - a.updated); } catch (e) { console.warn('workspace store unavailable', e); WS.list = []; }
  if (!wsP() && WS.list.length) WS.cur = WS.list[0].id; WS.ready = true; wsBar(); if (S.step === 'ws') viewWs();
}
async function wsSave(p) { p.updated = Date.now(); const i = WS.list.findIndex(x => x.id === p.id); if (i >= 0) WS.list[i] = p; else WS.list.unshift(p); WS.list.sort((a, b) => b.updated - a.updated); try { await wsdb.put('p', p); } catch (e) { toast('Could not keep the project files in this browser: ' + e.message, 'bad'); } }
function wsSetCur(id) { WS.cur = id || ''; LS.set('brt.ws.cur', WS.cur); wsBar(); }
async function wsFileOf(f) { const rec = await wsdb.get('f', f.sha); if (!rec) throw new Error(f.name + ' is not kept in this browser any more. Add it again.'); const file = new File([rec.buf], f.name, { type: 'application/octet-stream' }); try { file._brtSha = f.sha; } catch (e) { } return file; }

/* ---------- read once: the XER reader keeps what it read, by fingerprint ---------- */
const _wsXerStage = xerStage;
xerStage = async function (file) {
  let sha = ''; try { sha = await drHash(file); } catch (e) { }
  const c = sha && WS.mem.get(sha);
  if (c) { WS.mem.delete(sha); WS.mem.set(sha, c); // most recently used last
    if (!c.used) { c.used = true; return { T: c.T, M: c.M }; }
    progress('Using ' + (file.name.length > 34 ? file.name.slice(0, 32) + '…' : file.name) + ' (already read) – building the schedule model', 60); await sleep(0);
    try { const M = wsDedup(E.buildModel(c.T)); progress(null); return { T: c.T, M }; } catch (e) { progress(null); throw e; } }
  const x = await _wsXerStage(file); wsDedup(x.M);
  if (sha) wsKeep(sha, x, true);
  if (sha) wsResig(sha, x.M);
  if (!WS.quiet) wsNote(file, x.M).catch(e => console.warn('project files:', e));
  return x;
};
/* files added by an earlier copy carry the older progress figure: refresh it when the file is read */
function wsResig(sha, M) { for (const p of WS.list) { const f = p.files.find(y => y.sha === sha && y.kind === 'xer'); if (f && (!f.sig || f.sig.v !== 2)) { f.sig = E.wsSig(M, wsSigO()); wsSave(p).then(() => { wsBar(); if (S.step === 'ws') viewWs(); }); } } }
/* Project setup › Resource assigned twice: 'once' removes the extra copies as the file is read (check R8 still reports them) */
function wsDedup(M) { try { if (M && S.cfg && S.cfg.dupAsg === 'once' && !M._dupRemoved) E.dedupAsg(M); } catch (e) { console.warn(e); } return M; }
function wsKeep(sha, x, used) { WS.mem.set(sha, { T: x.T, M: x.M, used }); const cap = Math.max(1, +WSC.get().cache || 4); while (WS.mem.size > cap) WS.mem.delete(WS.mem.keys().next().value); }

/* ---------- adding files ---------- */
function wsNewProject(title) { const base = svId(title || 'project'); let id = base, i = 2; while (WS.list.some(p => p.id === id)) id = base + '-' + i++; return { id, name: title || 'Untitled project', created: Date.now(), updated: Date.now(), files: [] }; }
async function wsStore(p, file, entry) { const sha = entry.sha; if (!(await wsdb.get('f', sha))) await wsdb.put('f', { sha, buf: await file.arrayBuffer() }); p.files = p.files.filter(f => f.sha !== sha); p.files.push(entry); await wsSave(p); }
/* a file a page has just read: add it to its project quietly (Project files settings decide) */
async function wsNote(file, M) {
  const c = WSC.get(); if (c.auto === 'off' || !window.indexedDB || !WS.ready) return; const sha = await drHash(file);
  if (WS.list.some(p => p.files.some(f => f.sha === sha))) return;
  const sig = E.wsSig(M, wsSigO()), hit = E.wsFindProject(WS.list, sig, c.min);
  let p = hit && !hit.weak ? hit.p : null;
  if (!p) { if (c.auto !== 'auto') return; p = wsNewProject(sig.title); toast('New project in Project files: ' + p.name, 'ok'); }
  await wsStore(p, file, { sha, name: file.name, size: file.size, kind: 'xer', role: 'auto', added: Date.now(), sig });
  if (!WS.cur || WS.cur !== p.id) wsSetCur(p.id); else wsBar();
  wsSyncSoon(p);
}
/* files dropped on the Project files page or anywhere outside a page's own drop box */
async function wsDrop(files) {
  if (AUTH && AUTH.mode === 'online' && typeof canDo === 'function' && !canDo('upload')) return;
  const list = [...files].filter(f => wsKind(f.name)); if (!list.length) { toast('Only XER, PDF, Excel and Word files can be added to Project files', 'warn'); return; }
  const c = WSC.get();
  for (const file of list) {
    try {
      const sha = await drHash(file), kind = wsKind(file.name), own = WS.list.find(p => p.files.some(f => f.sha === sha));
      if (own) { toast(file.name + ' is already in ' + own.name, 'ok'); if (own.id !== WS.cur) wsSetCur(own.id); continue; }
      if (kind === 'doc') { let p = wsP(); if (!p) { p = wsNewProject('New project'); } await wsStore(p, file, { sha, name: file.name, size: file.size, kind: 'doc', role: 'auto', added: Date.now() }); if (p.id !== WS.cur) wsSetCur(p.id); toast('Added to ' + p.name + ': ' + file.name, 'ok'); wsSyncSoon(p); continue; }
      WS.quiet = true; let x; try { x = await _wsXerStage(file); } finally { WS.quiet = false; }
      wsKeep(sha, x, false);
      const sig = E.wsSig(x.M, wsSigO()), hit = E.wsFindProject(WS.list, sig, c.min), cur = wsP();
      let p = hit && !hit.weak ? hit.p : null, newP = false;
      if (!p) { const a = await wsAsk(wsAskOther(file, sig, hit, cur)); if (a === 'cancel') continue; if (a === 'cur' && cur) p = cur; else { p = wsNewProject(sig.title); newP = true; } }
      const entry = { sha, name: file.name, size: file.size, kind: 'xer', role: 'auto', added: Date.now(), sig };
      if (!newP) { const R0 = wsR(p), cdd = R0.latest && R0.latest.sig ? R0.latest.sig.dd : null;
        if (R0.latest && sig.dd != null && cdd != null && sig.dd > cdd && sig.pct > c.baseMax) { const a = await wsAsk(wsAskNewer(file, sig, p, R0)); if (a === 'cancel') continue; if (a === 'extra') entry.role = 'extra'; } }
      await wsStore(p, file, entry); if (p.id !== WS.cur) wsSetCur(p.id);
      toast((newP ? 'New project ' + p.name + ': ' : 'Added to ' + p.name + ': ') + file.name, 'ok'); wsSyncSoon(p);
    } catch (e) { console.error(e); toast(file.name + ': ' + e.message, 'bad'); WS.quiet = false; }
  }
  wsBar(); if (S.step === 'ws') viewWs(); else if (WS_PAGES[S.step]) wsFill(S.step);
}
/* ---------- small choice dialog ---------- */
function wsAsk(o) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'ws-ovl'; d.innerHTML = `<div class="ws-dlg" role="dialog" aria-modal="true"><div class="ws-k">${esc(o.kicker || 'New file')}</div><h2>${esc(o.title)}</h2>${o.body}<div class="ws-dbtn">${o.btns.map(([k, l, p]) => `<button type="button" class="btn ${p ? 'primary' : ''}" data-wsa="${k}">${esc(l)}</button>`).join('')}</div></div>`;
    const done = k => { d.remove(); document.removeEventListener('keydown', key); res(k); }; const key = e => { if (e.key === 'Escape') done('cancel'); };
    d.addEventListener('click', e => { const b = e.target.closest('[data-wsa]'); if (b) done(b.dataset.wsa); else if (e.target === d) done('cancel'); }); document.addEventListener('keydown', key); document.body.appendChild(d);
    const p = d.querySelector('.btn.primary'); if (p) p.focus();
  });
}
const wsAskRows = (sig, extra) => `<table class="ws-kv"><tr><td>Project</td><td>${extra}</td></tr><tr><td>Data date</td><td><b>${esc(wsFd(sig.dd))}</b> · progress <b>${sig.pct}%</b> <small class="hint">${esc(wsBasis(sig))}</small></td></tr><tr><td>Activities</td><td>${sig.n.toLocaleString('en-US')} · finish ${esc(wsFd(sig.finish))}</td></tr></table>`;
function wsAskNewer(file, sig, p, R) {
  const cur = R.latest; const from = R.cur ? wsShort(R.cur.name) : '';
  return { kicker: 'New file dropped', title: file.name, btns: [['cancel', 'Cancel'], ['extra', 'Keep as an extra file only'], ['cur', 'Add as current update', 1]],
    body: wsAskRows(sig, `<b>${esc(p.name)}</b> <span class="ws-ok">✓ same project</span>`) + `<div class="ws-move"><b>This is newer than ${esc(wsShort(cur.name))} (${esc(wsFd(cur.sig.dd))}). The project moves forward:</b><div class="ws-steps">${R.cur ? `<span>${wsRolePill('prev')}<small>${esc(from)} becomes Previous</small></span><i>→</i>` : ''}<span>${wsRolePill('cur')}<small>${esc(wsShort(file.name))} becomes Current</small></span></div></div><p class="hint">Then every page uses the new Current update the next time it opens: Quick review runs on it, Schedule comparison compares ${esc(R.cur ? 'it with ' + from : 'it')}, and Delay analysis gets a new window.</p>` };
}
function wsAskOther(file, sig, hit, cur) {
  const btns = [['cancel', 'Cancel']]; if (cur) btns.push(['cur', 'Add to ' + cur.name + ' anyway']); btns.push(['new', 'Start a new project: ' + sig.title, 1]);
  return { kicker: 'New file dropped', title: file.name, btns,
    body: wsAskRows(sig, `<b>${esc(sig.title)}</b> <span class="ws-warn">${hit ? 'only ' + hit.pct + '% of its activity IDs are in ' + esc(hit.p.name) : 'no project yet'}</span>`) + `<p class="hint">${WS.list.length ? 'It does not look like any project in Project files (below ' + WSC.get().min + '% of the activity IDs match), so it starts a new project unless you choose otherwise.' : 'Your first project: every page will use its files from now on.'}</p>` };
}
/* ---------- pages take their files from the project ---------- */
const wsPageShas = step => { const sh = o => o && o.file && o.file._brtSha;
  if (step === 'quick') return S.M && S.orig && S.orig.xer ? [S.orig.xer._brtSha] : [];
  if (step === 'compare') return S.cmp && S.cmp.A && S.cmp.B ? [sh(S.cmp.A), sh(S.cmp.B)] : S.cmp && (S.cmp.A || S.cmp.B) ? ['x'] : [];
  if (step === 'delay') return S.dl && S.dl.base ? [sh(S.dl.base), ...S.dl.ups.map(sh)] : S.dl && S.dl.ups.length ? ['x'] : [];
  if (step === 'recovery') return S.rp && S.rp.A && S.rp.B ? [sh(S.rp.A), sh(S.rp.B)] : S.rp && (S.rp.A || S.rp.B) ? ['x'] : [];
  if (step === 'la' || step === 'lar') return S.la && S.la.M && S.la.file ? [S.la.file._brtSha] : [];
  return []; };
/* 'project' = the page shows the project's files, 'other' = files chosen on the page, 'none' = nothing loaded, 'wait' = project lacks the files */
function wsPageState(step) {
  const p = wsP(); if (!p || !WS_PAGES[step]) return 'none'; const want = (wsR(p).use[step] || []).map(f => f.sha), have = wsPageShas(step);
  if (!want.length) return have.length ? 'other' : 'wait';
  if (!have.length) return 'none'; if (want.join('|') === have.join('|')) return 'project';
  /* the page still shows what the project gave it earlier (nothing chosen on the page since): it follows the project */
  return WS.src[step] && WS.src[step] === have.join('|') ? 'stale' : 'other';
}
async function wsFill(step, force) {
  const p = wsP(); if (!p || !WS_PAGES[step] || !WSC.get().use || WS.off[step] || WS.busy) return; const use = wsR(p).use[step] || []; if (!use.length) return;
  const st = wsPageState(step); if (st === 'project' || (st === 'other' && !force)) return;
  WS.busy = step; const key = use.map(f => f.sha).join('|');
  try {
    const files = []; for (const f of use) files.push(await wsFileOf(f));
    if (step === 'quick') { await qLoadXer(files[0], true); if (S.step === 'quick') { renderNav(); viewQuick(); } }
    else if (step === 'compare') { S.cmp.A = null; S.cmp.B = null; S.cmp.res = null; await loadCmp('A', files[0]); await loadCmp('B', files[1]); }
    else if (step === 'delay') { S.dl.base = null; S.dl.ups = []; S.dl.res = null; S.dl.upSel = ''; await loadDl('base', [files[0]]); if (files.length > 1) await loadDl('up', files.slice(1)); }
    else if (step === 'recovery') { S.rp = { paths: null, pathIdx: 0 }; await rpLoad('A', files[0]); await rpLoad('B', files[1]); }
    else if (step === 'la' || step === 'lar') { await laLoad(files[0]); const bR = wsR(p).base; if (bR && bR.sha !== use[0].sha && !S.la.noBase && (!S.la.MB || !S.la.bFile || S.la.bFile._brtSha !== bR.sha)) await laLoadBase(await wsFileOf(bR)); WS.src.la = WS.src.lar = files.map(f => f._brtSha).join('|'); if (S.la.step === 1) S.la.step = 2; if (S.step === step) viewLa(); }
    WS.src[step] = key; toast(WS_PAGES[step][0] + ': using ' + p.name + ' – ' + use.map(f => wsShort(f.name)).join(' → '), 'ok');
  } catch (e) { console.error(e); toast(e.message, 'bad'); }
  finally { WS.busy = ''; wsBar(); }
}
/* ---------- project bar (every page) ---------- */
function wsBar() {
  let el = document.getElementById('wsbar'); const main = document.getElementById('main'); if (!main) return;
  if (!el) { el = document.createElement('div'); el.id = 'wsbar'; main.parentNode.insertBefore(el, main); }
  const p = wsP(), hide = !WS.ready || ['home', 'admin', 'assess', 'bank'].includes(S.step) || (!p && !WS_PAGES[S.step] && S.step !== 'ws');
  if (hide) { el.hidden = true; el.innerHTML = ''; return; } el.hidden = false;
  if (!p) { el.innerHTML = `<div class="ws-bar ws-empty"><span>🗂 <b>Project files</b> – load each file once and every page uses it.</span>${S.step === 'ws' ? '' : '<button type="button" class="btn sm" data-go="ws">Open Project files</button>'}</div>`; return; }
  const R = wsR(p), pill = (lab, f) => f ? `<span class="ws-pill" title="${esc(f.name)}"><i>${lab}</i><b>${esc(dtr(wsShort(f.name), 30))}</b><small>${esc(wsFd(f.sig && f.sig.dd))}</small></span>` : '';
  const nx = p.files.filter(f => f.kind === 'xer').length, nd = p.files.length - nx, dv = wsDriveState(p);
  let line = '';
  if (WS_PAGES[S.step]) {
    const st = wsPageState(S.step), use = R.use[S.step] || [], need = WS_PAGES[S.step][1];
    if (WS.busy === S.step) line = `<span>⏳ Loading ${esc(use.map(f => wsShort(f.name)).join(' → '))} …</span>`;
    else if (!use.length) line = `<span class="ws-warn">This page needs ${esc(need)} – the project does not have ${S.step === 'quick' ? 'a schedule' : 'enough schedules'} yet.</span><button type="button" class="btn sm" data-go="ws">Add files</button>`;
    else if (st === 'project') line = `<span class="ws-ok">✓</span><span>Using <b>${esc(use.map(f => wsShort(f.name)).join(' → '))}</b> <small>(${esc(need)})</small></span><button type="button" class="btn sm ghost" data-wsoff="1" title="Choose other files with this page's own buttons">Use other files…</button>`;
    else if (st === 'stale') line = `<span class="ws-warn">The project has a newer update.</span><button type="button" class="btn sm primary" data-wsuse="1">Use ${esc(use.map(f => wsShort(f.name)).join(' → '))}</button>`;
    else if (st === 'other' || WS.off[S.step]) line = `<span>This page uses files chosen here, not the project's.</span><button type="button" class="btn sm" data-wsuse="1">Use project files (${esc(use.map(f => wsShort(f.name)).join(' → '))})</button>`;
    else line = `<span>Ready: ${esc(use.map(f => wsShort(f.name)).join(' → '))}</span><button type="button" class="btn sm primary" data-wsuse="1">Use project files</button>`;
  }
  el.innerHTML = `<div class="ws-bar"><div class="ws-top"><b class="ws-pn" title="${esc(p.name)}">🗂 ${esc(p.name)}</b>${pill('Baseline', R.base)}${pill('Previous', R.prev)}${pill('Current', R.cur)}<span class="ws-meta">${nx} schedule${nx === 1 ? '' : 's'}${nd ? ' · ' + nd + ' document' + (nd === 1 ? '' : 's') : ''} · ${esc(dv.txt)}</span><span class="ws-sp"></span>${WS.list.length > 1 ? `<select class="ws-sw" data-wssw="1" title="Switch project">${WS.list.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(dtr(x.name, 40))}</option>`).join('')}</select>` : ''}${S.step === 'ws' ? '' : '<button type="button" class="btn sm" data-go="ws">Project files</button>'}</div>${line ? `<div class="ws-line">${line}</div>` : ''}</div>`;
}
/* ---------- Google Drive: <project> / Source files (each file once) + <project> / Project file / BRT_files.json ---------- */
const wsDrOn = () => typeof DR !== 'undefined' && SV.get().drive && WSC.get().drive && DR.ready();
function wsDriveState(p) {
  const n = p.files.length, up = p.files.filter(f => f.drive).length;
  if (WS.drv[p.id] === 'busy') return { txt: '☁ saving to Drive…' }; if (WS.drv[p.id] && WS.drv[p.id] !== 'ok') return { txt: '☁ Drive: ' + WS.drv[p.id] };
  if (!wsDrOn()) return { txt: up && up === n ? '☁ in Drive' : 'kept in this browser' };
  return { txt: up === n ? '☁ synced with Drive' : '☁ ' + (n - up) + ' to save to Drive' };
}
let _wsSyncT; function wsSyncSoon(p) { if (!wsDrOn()) return; clearTimeout(_wsSyncT); _wsSyncT = setTimeout(() => wsSync(p, true).catch(() => { }), 1500); }
async function wsSync(p, quiet) {
  if (!wsDrOn()) { if (!quiet) throw new Error('Connect Google Drive first (Home → Google Drive, or Setup → Saved projects).'); return; }
  return drQueue(async () => {
    WS.drv[p.id] = 'busy'; wsBar(); const folder = drClean(p.name);
    try {
      for (const f of p.files) { if (f.drive) continue; const file = await wsFileOf(f), r = await drPutOnce([folder, 'Source files'], file, f.name, folder + ' / Source files'); const m = DRH.get()[f.sha]; f.drive = { id: (m && m.id) || (r.hit && r.hit.id) || '', at: Date.now() }; }
      const man = { tool: 'baseline-review-tool-files', version: 1, id: p.id, name: p.name, saved: Date.now(), files: p.files.map(f => ({ sha: f.sha, name: f.name, size: f.size, kind: f.kind, role: f.role, added: f.added, sig: f.sig, drive: f.drive })) };
      await drPut(await drPath([folder, 'Project file']), 'BRT_files.json', new Blob([JSON.stringify(man)], { type: 'application/json' }));
      await wsSave(p); WS.drv[p.id] = 'ok'; if (!quiet) toast('Project files saved to Google Drive: ' + folder, 'ok');
    } catch (e) { WS.drv[p.id] = e.message; throw e; } finally { wsBar(); if (S.step === 'ws') viewWs(); }
  });
}
async function wsDriveList() { const q = encodeURIComponent("name='BRT_files.json' and trashed=false"); return ((await (await drApi('/drive/v3/files?q=' + q + '&fields=files(id,name,modifiedTime,parents)&orderBy=modifiedTime desc')).json()).files || []); }
async function wsDriveOpen(id) {
  const man = await (await drApi('/drive/v3/files/' + id + '?alt=media')).json(); if (!man || man.tool !== 'baseline-review-tool-files') throw new Error('Not a project file list saved by this tool');
  let p = WS.list.find(x => x.id === man.id) || { id: man.id, name: man.name, created: Date.now(), files: [] }; let got = 0;
  for (const f of man.files) {
    if (p.files.some(x => x.sha === f.sha) && await wsdb.get('f', f.sha)) continue; if (!f.drive || !f.drive.id) continue;
    toast('Downloading ' + f.name + ' from Drive…'); const buf = await (await drApi('/drive/v3/files/' + f.drive.id + '?alt=media')).arrayBuffer();
    await wsdb.put('f', { sha: f.sha, buf }); p.files = p.files.filter(x => x.sha !== f.sha); p.files.push(f); got++;
  }
  await wsSave(p); wsSetCur(p.id); toast(p.name + ': ' + got + ' file' + (got === 1 ? '' : 's') + ' brought from Drive', 'ok'); viewWs();
}
/* ---------- Project files page ---------- */
function viewWs() {
  const p = wsP(), c = WSC.get();
  const head = `<header class="ph"><h1>Project files</h1><p>Load each file once – every page uses it. Files are kept in this browser${wsDrOn() ? ' and in the project’s Google Drive folder' : ''}, so they are here next time too.</p></header>`;
  if (!WS.ready) { $('#main').innerHTML = head + '<section class="card"><p class="hint">Opening the project store…</p></section>'; return; }
  const dropBox = `<section class="card ws-dropc">${drop('ws-files', '.xer,.txt,.pdf,.xlsx,.xls,.xlsm,.csv,.docx', true, 'Drop XER, PDF or Excel files here – or anywhere in the tool')}<p class="hint">A schedule is matched to its project by its activity IDs, given its role from its data date and progress, and read once. Contract documents and BOQs are kept with the project for the pages that read them.</p></section>`;
  const projBar = `<section class="card ws-projs"><div class="ws-prow">${WS.list.length ? `<label class="f" style="flex:1;min-width:220px"><span>Project</span><select data-wssw="1">${WS.list.map(x => `<option value="${esc(x.id)}" ${p && x.id === p.id ? 'selected' : ''}>${esc(x.name)} · ${x.files.length} file${x.files.length === 1 ? '' : 's'}</option>`).join('')}</select></label>` : '<p class="hint" style="flex:1;margin:0">No project yet: drop the first schedule below, or load one on any page.</p>'}
    ${p ? `<label class="f" style="flex:1;min-width:220px"><span>Name</span><input data-wsname="1" value="${esc(p.name)}"></label>` : ''}<div class="actions" style="margin:0;align-self:flex-end"><button type="button" class="btn" data-wsact="new">+ New project</button>${p ? '<button type="button" class="btn ghost" data-wsact="delp" title="Remove this project and its files from this browser">Remove project</button>' : ''}</div></div></section>`;
  if (!p) { $('#main').innerHTML = head + projBar + dropBox + wsDriveCard(null) + wsSetCard(c); return; }
  const R = wsR(p), xs = p.files.filter(f => f.kind === 'xer').sort((a, b) => ((a.sig && a.sig.dd) || 0) - ((b.sig && b.sig.dd) || 0)), ds = p.files.filter(f => f.kind === 'doc');
  const roleSel = f => `<select data-wsrole="${esc(f.sha)}" title="Role">${[['auto', 'Automatic (' + E.WS_ROLE_LABEL[R.role[f.sha]] + ')'], ['base', 'Baseline'], ['upd', 'Update'], ['prev', 'Previous'], ['cur', 'Current'], ['extra', 'Extra (not used)']].map(([k, l]) => `<option value="${k}" ${(f.role || 'auto') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const inMem = f => WS.mem.has(f.sha) ? '<span class="ws-ok" title="Read in this session – pages use it without reading it again">✓ read</span>' : '<span class="hint" title="Read when a page first needs it">kept</span>';
  const rows = xs.map(f => `<tr><td>${wsRolePill(R.role[f.sha])}</td><td><b title="${esc(f.name)}">${esc(dtr(f.name, 54))}</b><small class="ws-sub">${esc(wsSz(f.size))}${f.drive ? ' · ☁ in Drive' : ''}</small></td><td>${esc(wsFd(f.sig && f.sig.dd))}</td><td class="n" title="${esc(wsBasis(f.sig))}">${f.sig ? f.sig.pct + '%' : '–'}<small class="ws-sub">${f.sig ? esc(f.sig.pctBasis === 'weight' ? dtr(f.sig.pctRsrc || 'weightage', 22) : f.sig.pctBasis === 'cost' ? 'by cost' : 'by duration') : ''}</small></td><td class="n">${f.sig ? f.sig.n.toLocaleString('en-US') : '–'}</td><td>${esc(wsFd(f.sig && f.sig.finish))}</td><td>${inMem(f)}</td><td>${roleSel(f)}</td><td><button type="button" class="btn sm ghost" data-wsdel="${esc(f.sha)}" title="Remove from the project">✕</button></td></tr>`).join('');
  const use = Object.entries(WS_PAGES).filter(([k]) => k !== 'lar').map(([k, [t, need]]) => { const u = R.use[k] || []; return `<tr><td><button type="button" class="linkbtn" data-go="${k}">${esc(t)}</button></td><td>${u.length ? u.map(f => wsRolePill(R.role[f.sha]) + ' <small>' + esc(dtr(wsShort(f.name), 26)) + '</small>').join(' <i class="ws-arw">→</i> ') : '<span class="hint">needs ' + esc(need) + '</span>'}</td></tr>`; }).join('');
  $('#main').innerHTML = head + projBar + `<section class="card"><h2>Schedules <small>sorted by data date · roles set automatically, change any of them</small></h2>${xs.length ? `<div class="scroll"><table class="tbl ws-tbl"><thead><tr><th>Role</th><th>File</th><th>Data date</th><th class="n">Progress</th><th class="n">Activities</th><th>Finish</th><th>Read</th><th>Set role</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="hint">No schedule yet.</p>'}
    <p class="hint" style="margin:8px 0 0">Baseline = the file you mark, or the earliest one with no progress (≤ ${c.baseMax}%). Updates follow by data date: the newest is <b>Current</b>, the one before is <b>Previous</b>. Progress is weighted as in P6: each activity's weight (budgeted units of the progress weightage resource – the one Quick review uses – or, without one, its budgeted cost) × its % complete by its own % complete type (physical, units or duration), over the total weight.</p></section>
    <div class="ws-grid"><section class="card"><h2>Which page uses what</h2><table class="tbl compact ws-use"><tbody>${use}</tbody></table><p class="hint">Each page loads these by itself when you open it. On a page, <b>Use other files…</b> lets you pick other files with the page’s own buttons.</p></section>
    <section class="card"><h2>Documents <small>${ds.length}</small></h2>${ds.length ? `<table class="tbl compact"><tbody>${ds.map(f => `<tr><td>${/\.pdf$/i.test(f.name) ? '📄' : /\.docx?$/i.test(f.name) ? '📝' : '📊'} ${esc(dtr(f.name, 46))}</td><td class="n hint">${esc(wsSz(f.size))}${f.drive ? ' · ☁' : ''}</td><td><button type="button" class="btn sm ghost" data-wsdel="${esc(f.sha)}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="hint">Contract, milestone schedule, BOQ … dropped here are kept with the project.</p>'}</section></div>`
    + dropBox + wsDriveCard(p) + wsSetCard(c);
}
function wsDriveCard(p) {
  const on = wsDrOn(); const st = p ? wsDriveState(p).txt : '';
  return `<section class="card"><h2>Google Drive</h2><p class="hint">${on ? 'Connected. Each file is saved once in <b>&lt;project&gt; / Source files</b> (a file already in Drive is not uploaded again), with a file list in <b>&lt;project&gt; / Project file / BRT_files.json</b> so the project opens on another computer.' : 'Not connected in this browser – connect it on Home → Google Drive to keep the project files in Drive as well.'}${p ? ' Status: ' + esc(st) + '.' : ''}</p>
  <div class="actions">${on && p ? '<button type="button" class="btn" data-wsact="sync">Save to Drive now</button>' : ''}${on ? '<button type="button" class="btn" data-wsact="drlist">Open a project from Drive</button>' : '<button type="button" class="btn" data-go="home">Go to Home → Google Drive</button>'}</div><div id="ws-drl"></div></section>`;
}
function wsSetCard(c) {
  const o = (k, v, l) => `<option value="${v}" ${String(c[k]) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  return `<section class="card"><h2>Settings <small>saved in this browser</small></h2><div class="ws-set">
  <label class="f"><span>Files loaded on any page</span><select data-wsc="auto">${o('auto', 'auto', 'Add to Project files (start a new project if needed)')}${o('auto', 'match', 'Add only when they match an existing project')}${o('auto', 'off', 'Do not add')}</select></label>
  <label class="f"><span>Pages use the project’s files</span><select data-wsc="use">${o('use', 'true', 'Yes – load them when the page opens')}${o('use', 'false', 'No – only when I press Use project files')}</select></label>
  <label class="f"><span>Same project when at least … % of activity IDs match</span><input type="number" min="10" max="100" step="5" data-wsc="min" value="${c.min}"></label>
  <label class="f"><span>A file is a baseline at up to … % progress</span><input type="number" min="0" max="20" step="0.5" data-wsc="baseMax" value="${c.baseMax}"></label>
  <label class="f"><span>Schedules kept read in memory</span><input type="number" min="1" max="12" step="1" data-wsc="cache" value="${c.cache}"><small class="hint">more = fewer re-reads, more memory (large XERs use a lot)</small></label>
  <label class="f"><span>Save project files to Google Drive</span><select data-wsc="drive">${o('drive', 'true', 'Yes, when Drive is connected')}${o('drive', 'false', 'No')}</select></label></div></section>`;
}
/* ---------- events ---------- */
document.addEventListener('change', async e => {
  const t = e.target; if (!t || !t.matches) return;
  if (t.id === 'ws-files' && t.files && t.files.length) { await wsDrop([...t.files]); t.value = ''; return; }
  if (t.matches('[data-wssw]')) { wsSetCur(t.value); if (S.step === 'ws') viewWs(); else if (WS_PAGES[S.step]) wsFill(S.step); return; }
  if (t.matches('[data-wsname]')) { const p = wsP(); if (p && t.value.trim()) { p.name = t.value.trim(); await wsSave(p); wsBar(); } return; }
  if (t.matches('[data-wsrole]')) { const p = wsP(), f = p && p.files.find(x => x.sha === t.dataset.wsrole); if (!f) return; const v = t.value;
    if (v === 'base' || v === 'cur' || v === 'prev') p.files.forEach(x => { if (x !== f && x.role === v) x.role = 'auto'; }); f.role = v; await wsSave(p); wsBar(); viewWs(); return; }
  if (t.matches('[data-wsc]')) { const k = t.dataset.wsc; let v = t.value; if (k === 'use' || k === 'drive') v = v === 'true'; else if (k !== 'auto') v = +v; WSC.set({ [k]: v }); wsBar(); if (S.step === 'ws') viewWs(); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-wsact],[data-wsdel],[data-wsoff],[data-wsuse],[data-wsdrv]'); if (!t) return;
  try {
    if (t.dataset.wsoff) { WS.off[S.step] = true; wsBar(); toast('Choose the files with this page’s own buttons. Use project files brings the project’s files back.', 'ok'); return; }
    if (t.dataset.wsuse) { WS.off[S.step] = false; await wsFill(S.step, true); return; }
    if (t.dataset.wsdel) { const p = wsP(), f = p && p.files.find(x => x.sha === t.dataset.wsdel); if (!f || !confirm('Remove ' + f.name + ' from ' + p.name + '?')) return; p.files = p.files.filter(x => x !== f); await wsSave(p);
      if (!WS.list.some(x => x.files.some(y => y.sha === f.sha))) await wsdb.del('f', f.sha); WS.mem.delete(f.sha); wsBar(); viewWs(); return; }
    if (t.dataset.wsdrv) { await wsDriveOpen(t.dataset.wsdrv); return; }
    const a = t.dataset.wsact;
    if (a === 'new') { const p = wsNewProject('New project'); await wsSave(p); wsSetCur(p.id); viewWs(); toast('New project – drop its files below and give it a name', 'ok'); }
    if (a === 'delp') { const p = wsP(); if (!p || !confirm('Remove ' + p.name + ' and its ' + p.files.length + ' files from this browser? Copies in Google Drive are not touched.')) return;
      WS.list = WS.list.filter(x => x !== p); await wsdb.del('p', p.id); for (const f of p.files) if (!WS.list.some(x => x.files.some(y => y.sha === f.sha))) { await wsdb.del('f', f.sha); WS.mem.delete(f.sha); }
      wsSetCur(WS.list[0] ? WS.list[0].id : ''); viewWs(); toast('Project removed from this browser', 'ok'); }
    if (a === 'sync') { const p = wsP(); if (p) await wsSync(p, false); }
    if (a === 'drlist') { const box = $('#ws-drl'); box.innerHTML = '<p class="hint">Looking in Google Drive…</p>'; const l = await wsDriveList();
      box.innerHTML = l.length ? `<table class="tbl compact">${l.map(f => `<tr><td>BRT_files.json</td><td class="hint">${esc(svDate(f.modifiedTime))}</td><td><button type="button" class="btn sm primary" data-wsdrv="${esc(f.id)}">Open</button></td></tr>`).join('')}</table>` : '<p class="hint">No project file list in Drive yet. Use Save to Drive now on the computer that has the files.</p>'; }
  } catch (err) { console.error(err); toast(err.message, 'bad'); }
});
/* the page's own drop box */
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('.drop'); if (d && d.querySelector('#ws-files') && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); wsDrop([...e.dataTransfer.files]); } });
/* drop anywhere: files not taken by a page's own drop box go to Project files */
document.addEventListener('dragover', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => {
  if (e.defaultPrevented || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
  if (e.target.closest && e.target.closest('.drop,[data-cdrop],[data-qdrop],input,textarea')) return;
  e.preventDefault(); wsDrop([...e.dataTransfer.files]);
});
/* every page shows the bar; pages that use schedules load the project's files when they open */
const _wsGo = go;
/* wsHold(): the caller loads its own files right after opening the page, so the project's files are not loaded over them */
function wsHold() { WS.hold = true; }
go = function (step) { const hold = WS.hold; WS.hold = false; _wsGo(step); wsBar(); if (hold && WS_PAGES[S.step]) WS.off[S.step] = true; else if (WS_PAGES[S.step] && WS.ready) setTimeout(() => wsFill(S.step), 0); };
const _wsRenderNav = renderNav;
renderNav = function () { _wsRenderNav.apply(this, arguments); try { wsBar(); } catch (e) { console.warn(e); } };
wsInit();
