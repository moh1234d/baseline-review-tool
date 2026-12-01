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
  print: () => { document.body.classList.add('srrt-printing'); const off = () => { document.body.classList.remove('srrt-printing'); window.removeEventListener('afterprint', off); }; window.addEventListener('afterprint', off); window.print(); setTimeout(off, 60000); }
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
/* from the Recovery planner: open this section with the update already loaded */
function srrtFromRecovery() {
  if (!canSee('srrt')) { toast('Schedule recovery and revision is not enabled for your account. Ask the admin.', 'bad'); return; }
  const f = S.rp && S.rp.B && S.rp.B.file; go('srrt');
  if (f && SRRT.api) { brtLog('srrt use loaded XER', f.name); SRRT.api.loadFile(f); if (S.rp.A && S.rp.A.file) SRRT.api.loadBaseline(S.rp.A.file); toast('Reading ' + f.name + (S.rp.A && S.rp.A.file ? ' and the baseline ' + S.rp.A.file.name : '') + '…', 'ok'); }
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-srrtgo]')) srrtFromRecovery(); });
