'use strict';
var TOOL_VERSION = '3.5', TOOL_NAME = 'Schedule Recovery and Revision Tool';
/* v3.1: a native section of the Baseline Review Tool. `root` is the section's element (#srrt; its element IDs carry the prefix "rr-",
   so $('file') is #rr-file); `BRT` gives what it takes from the tool: project settings, downloads, AI, messages, printing. */
var alert = function (m) { BRT.toast(String(m)); };
var LS_SET = 'srrt.settings.v2', LS_AI = 'p6rcv.ai.v1', LS_RUN = 'srrt.run.v2';
var $ = function (id) { return root.querySelector('#rr-' + id); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var lastRes = null;
var W = null, fallback = null, info = null, changes = [], aiRules = {}, texts = {}, fileBase = 'schedule';

/* ---------- engine: web worker (fallback: main thread) ---------- */
/* v3.1: the engine is part of the tool (engine part 17, E.rr); the worker runs the tool's engine source with a small message router */
var SRC = BRT.engineSrc;
var ENG = E.rr;
var DEFAULTS = ENG.defaultSettings();
function send(msg, transfer) {
  if (W) { W.postMessage(msg, transfer || []); return; }
  setTimeout(function () { var post = function (m) { onMsg({ data: m }); }; if (msg.cmd === 'readXlsx') fallback.handleXlsx(msg, post); else fallback.handle(msg, post); }, 20);
}
// ===== SECTION: Saving files (claude.ai artifact view or a normal browser download) =====
function saveFile(name, data, mime) {
  var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  BRT.download(blob, name);   // the tool's own download: checks the export permission and writes the activity log
}
var WURL = null;
function newWorker() { if (WURL) URL.revokeObjectURL(WURL); WURL = URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })); return new Worker(WURL); }
try { W = newWorker(); W.onmessage = onMsg; W.onerror = function (e) { showErr('Worker error: ' + e.message); }; }
catch (e) { W = null; fallback = ENG; }

/* ---------- settings ---------- */
/* v3.0: the settings are part of the project (saved with the project, in the full project export and on Drive).
   Settings saved in this browser by v2.x are moved into the project once. */
function loadSettings() {
  var s = BRT.cfgGet() || {};
  if (!s.setVer) { var old = null; try { old = JSON.parse(localStorage.getItem(LS_SET) || 'null'); } catch (e) {} if (old) { s = Object.assign(old, s); s.setVer = 3.0; if (s.dRes === 'dur') s.dRes = 'pct'; BRT.cfgSet(s); try { localStorage.removeItem(LS_SET); } catch (e) {} } }   // v3.1: moved once, then removed from the browser
  return Object.assign({}, DEFAULTS, s);
}
function saveSettings() { var s = readSettings(); s.setVer = 3.0; BRT.cfgSet(s); syncCaps(); }
function syncCaps() { var on = !!(root.querySelector('[data-s="noCaps"]') || {}).checked; root.querySelectorAll('[data-cap]').forEach(function (el) { el.disabled = on; el.title = on ? 'Not used: “No limits on the levers” is on' : ''; }); }
function readSettings() {
  var s = Object.assign({}, DEFAULTS);
  root.querySelectorAll('[data-s]').forEach(function (el) {
    var k = el.getAttribute('data-s');
    if (el.type === 'checkbox') s[k] = el.checked; else if (el.type === 'number') s[k] = parseFloat(el.value); else s[k] = el.value;
  });
  return s;
}
function fillSettings(s) {
  root.querySelectorAll('[data-s]').forEach(function (el) {
    var k = el.getAttribute('data-s'); if (!(k in s)) return;
    if (el.type === 'checkbox') el.checked = !!s[k]; else el.value = s[k];
  });
}
fillSettings(loadSettings());
/* v3.5: a setting shown in two places (option D in step 4 and step 6) stays the same in both; runs before the save */
root.addEventListener('change', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-s'); if (!k) return; root.querySelectorAll('[data-s="' + k + '"]').forEach(function (x) { if (x === e.target) return; if (x.type === 'checkbox') x.checked = e.target.checked; else x.value = e.target.value; }); }, true);
root.querySelectorAll('[data-s]').forEach(function (el) { el.addEventListener('change', saveSettings); });
$('resetSet').onclick = function () { BRT.cfgSet(null); try { localStorage.removeItem(LS_SET); } catch (e) {} fillSettings(DEFAULTS); syncCaps(); };
$('expSet').onclick = function () {
  saveFile('Recovery_Revision_Settings_v' + TOOL_VERSION + '.json', JSON.stringify({ tool: TOOL_NAME, version: TOOL_VERSION, settings: readSettings() }, null, 1), 'application/json');
};
$('impSetBtn').onclick = function () { $('impSet').click(); };
$('impSet').onchange = function (e) {
  var f = e.target.files[0]; if (!f) return;
  f.text().then(function (t) { var j = JSON.parse(t); fillSettings(Object.assign({}, DEFAULTS, j.settings || j)); saveSettings(); alert('Settings imported'); }).catch(function (er) { alert('Could not read settings: ' + er.message); });
};

/* AI settings: the tool's own (Setup → AI: key or server proxy, consent, model for "Schedule recovery and revision"); admin only */
(function () {
  var a = {}; try { a = JSON.parse(localStorage.getItem(LS_AI) || '{}'); } catch (e) {}
  $('aiOn').checked = !!a.on; $('aiOn').addEventListener('change', saveAI);
})();
function saveAI() { try { localStorage.setItem(LS_AI, JSON.stringify({ on: $('aiOn').checked })); } catch (e) {} updateAIButtons(); }
function aiReady() { return $('aiOn').checked && BRT.aiOk(); }
function updateAIButtons() { var r = aiReady(); $('aiScreen').disabled = !r || !info; $('aiJust').disabled = !r || !changes.length; $('aiNarr').disabled = !r || !changes.length; }

/* ---------- load ---------- */
var drop = $('drop');
drop.onclick = function () { $('file').click(); };
drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('hover'); };
drop.ondragleave = function () { drop.classList.remove('hover'); };
drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('hover'); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); };
$('file').onchange = function (e) { if (e.target.files[0]) loadFile(e.target.files[0]); };
var currentFile = null;
function loadFile(f) {
  currentFile = f; $('runBtn').disabled = true;
  fileBase = f.name.replace(/\.xer$/i, '');
  $('loadMsg').innerHTML = 'Reading <b>' + esc(f.name) + '</b> (' + (f.size / 1048576).toFixed(1) + ' MB)...';
  ['cardInfo', 'cardHealth', 'cardType', 'cardPrep', 'cardSetup', 'cardRes', 'cardExp'].forEach(function (id) { $(id).classList.add('hidden'); });
  changes = []; aiRules = {}; texts = {}; prepInfo = null; $('prepRes').classList.add('hidden'); $('prepPill').innerHTML = '';
  f.arrayBuffer().then(function (buf) { send({ cmd: 'load', buffer: buf, fileName: f.name }, [buf]); });
}

function fmtD(s) { if (!s) return ''; s = String(s); if (s.length === 10) s += ' 00:00'; var d = new Date(s.replace(' ', 'T') + ':00Z'); if (isNaN(d)) return s; return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
function kpi(l, v, cls) { return '<div class="kpi"><div class="l">' + l + '</div><div class="v ' + (cls || '') + '">' + v + '</div></div>'; }
function fmtPaths(n) { return n >= 1e15 ? '> 10^15' : Math.round(n).toLocaleString(); }

function onMsg(ev) {
  var m = ev.data;
  if (m.type === 'progress') { (busyBox || $('loadMsg')).textContent = m.text; return; }
  if (m.type === 'prepared') return onPrepared(m);
  if (m.type === 'baseline') return onBaseline(m);
  if (m.type === 'file') return onFile(m);
  if (m.type === 'xlsxRead') return onXlsx(m);
  if (m.type === 'xlsxError') { $(m.tag === 'scope' ? 'scopeMsg' : 'revMsg').innerHTML = '<span class="pill bad">' + esc(m.message) + '</span>'; return; }
  if (m.type === 'error') { showErr(m.message); return; }
  if (m.type === 'loaded') { onLoaded(m); if (rePrep) { rePrep = false; $('prepBtn').onclick(); } return; }
  if (m.type === 'lpFor') { info.endIdx = m.endIdx; info.finish = m.finish; info.lpList = m.lpList; showLpStats(m); renderLP(m.lpList); updateTargetHelp(); runHealth(); return; }
  if (m.type === 'candidates') return aiScreenRun(m.list);
  if (m.type === 'runProgress') return onProgress(m);
  if (m.type === 'health') return renderHealth(m.checks);
  if (m.type === 'holidaysApplied') return onHolidays(m);
  if (m.type === 'result') return onResult(m);
  if (m.type === 'revalidated') return onReval(m);
  if (m.type === 'exported') return onExported(m);
}
function showErr(t) {
  var running = !$('runBox').classList.contains('hidden') && $('runBtn').disabled;
  if (running) { logLine('ERROR: ' + t); $('stopBtn').classList.add('hidden'); }
  var box = running ? $('runHint') : busyBox ? busyBox : ($('cardRes').classList.contains('hidden') ? $('loadMsg') : $('resMsg'));
  busyBox = null; $('prepBtn').disabled = false; $('expBtn').disabled = false;
  box.innerHTML = '<div class="note bad">' + esc(t) + '</div>';
  $('runBtn').disabled = false; $('bar').classList.add('hidden');
}

function onLoaded(m) {
  var prevEnd = info && info.project === m.project ? info.endIdx : null;
  info = m; info.endIdx = m.endIdx;
  $('runBtn').disabled = false; $('runHint').textContent = 'Large schedules take about 5-60 s.';
  $('loadMsg').innerHTML = '<span class="pill ok">Loaded</span> ' + esc(m.project);
  $('kpis').innerHTML = kpi('Project', esc(m.project)) + kpi('Data date', fmtD(m.dataDate)) + kpi('Current finish', fmtD(m.finish)) + kpi('Must finish by (project)', m.mustFinish ? fmtD(m.mustFinish) : '-') +
    kpi('Activities', m.counts.total.toLocaleString() + '<span class="tag"> (' + m.counts.notStarted.toLocaleString() + ' not started / ' + m.counts.active.toLocaleString() + ' in progress)</span>') + kpi('Relationships', m.rels.toLocaleString()) +
    kpi('Scheduling', (m.options.retainedLogic ? 'Retained logic' : 'Progress override') + '<span class="tag"> / lag cal: ' + esc(String(m.options.lagCal).replace('rcal_', '')) + '</span>') +
    kpi('Engine check vs P6 dates', (m.validation.mismatches === 0 ? '<span class="pill ok">dates: exact match</span>' + (m.validation.rounding ? '<span class="tag"> (' + m.validation.rounding + ' within 1 minute)</span>' : '') : '<span class="pill warn">dates: ' + m.validation.mismatches + ' differ</span>') +
      (m.validation.tf && m.validation.tf.checked ? ' <span class="pill ' + (m.validation.tf.matches / m.validation.tf.checked >= 0.99 ? 'ok' : 'warn') + '">float: ' + (Math.floor(1000 * m.validation.tf.matches / m.validation.tf.checked) / 10) + '% match</span>' : ''));
  var ch = [];
  if (m.validation.mismatches) ch.push('<div class="note warn">' + m.validation.mismatches + ' of ' + m.validation.checked + ' activities have stored dates that differ from the engine (e.g. ' + esc(m.validation.examples.join(', ')) + '). Usually the XER was exported without scheduling (F9) first, or uses a setting this tool does not model. Results may differ from P6.</div>');
  if (m.options.externalLinks) ch.push('<div class="note warn">' + m.options.externalLinks + ' relationships point to activities outside this XER and are ignored.</div>');
  if (m.options.multiProject > 1) ch.push('<div class="note warn">The XER holds ' + m.options.multiProject + ' projects; data date and IDs are taken from the first.</div>');
  (m.warnings || []).forEach(function (w) { ch.push('<div class="note warn">' + esc(w) + '</div>'); });
  m.calendars.forEach(function (c) {
    if (c.used && !c.lastHoliday) ch.push('<div class="note warn">Calendar "' + esc(c.name) + '" (' + c.used + ' activities) has no holidays defined at all - check public holidays.</div>');
    else if (c.used && c.lastHoliday && c.lastHoliday < m.finish.substr(0, 10)) ch.push('<div class="note warn">Calendar "' + esc(c.name) + '" (' + c.used + ' activities) has no holidays after ' + fmtD(c.lastHoliday) + ' - check public holidays (e.g. Eid) in the remaining period.</div>');
  });
  $('checks').innerHTML = ch.join('');
  var sel = $('endSel'); sel.innerHTML = '';
  var seen = {}; var opt = function (i, t) { if (seen[i]) return; seen[i] = 1; var o = document.createElement('option'); o.value = i; o.textContent = t; sel.appendChild(o); };
  opt(m.endIdx, m.endCode + ' - ' + m.endName + ' (' + fmtD(m.finish) + ')  [auto]');
  m.finishActs.forEach(function (a) { opt(a.i, a.code + ' - ' + a.name + ' (' + fmtD(a.ef) + ')'); });
  sel.onchange = function () { send({ cmd: 'lpFor', endIdx: +sel.value }); };
  if (prevEnd !== null && prevEnd !== m.endIdx && sel.querySelector('option[value="' + prevEnd + '"]')) { sel.value = prevEnd; sel.onchange(); }
  showLpStats(m);
  renderLP(m.lpList);
  var cs = $('calSel'); cs.innerHTML = '<option value="">- choose calendar -</option>' + m.calendars.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + ' (' + c.dayHrs + ' h/day, used by ' + c.used + ')</option>'; }).join('');
  cs.value = loadSettings().accelCalId || '';
  ['cardInfo', 'cardHealth', 'cardType', 'cardPrep', 'cardSetup'].forEach(function (id) { $(id).classList.remove('hidden'); });
  $('holCals').innerHTML = m.calendars.filter(function (c) { return c.used; }).map(function (c) { return '<div class="rr-chk"><input type="checkbox" data-cal="' + esc(c.id) + '" checked><span>' + esc(c.name) + ' (' + c.used + ' activities)</span></div>'; }).join('');
  $('holMsg').textContent = ''; $('tgtRows').innerHTML = '';
  if (info.endIdx0 === undefined) { info.endIdx0 = m.endIdx; info.endCode0 = m.endCode; info.endName0 = m.endName; info.finish0 = m.finish; }
  applyPendingTargets();
  if (!$('tgtRows').children.length) addTargetRow(m.endIdx, revFinUsed() || blDate(m.endCode).substr(0, 10) || (m.mustFinish ? m.mustFinish.substr(0, 10) : ''));
  updateTargetHelp(); updateAIButtons(); runHealth();
}
function showLpStats(m) {
  $('lpStats').innerHTML = '<div class="grid g3">' + kpi('Longest-path activities', m.lpCount) + kpi('Parallel driving paths', fmtPaths(m.paths)) + kpi('Merge points', m.merges) + '</div>';
}
function renderLP(list) {
  var q = ($('lpSearch').value || '').toLowerCase();
  var rows = list.filter(function (x) { return !q || (x.code + ' ' + x.name).toLowerCase().indexOf(q) >= 0; });
  $('lpTbl').innerHTML = '<tr><th>Activity ID</th><th>Name</th><th>Status</th><th>Rem. (d)</th><th>Start</th><th>Finish</th></tr>' +
    rows.map(function (x) { return '<tr><td>' + esc(x.code) + '</td><td>' + esc(x.name) + '</td><td>' + ['NS', 'IP', 'C'][x.status] + '</td><td>' + x.rem + '</td><td>' + fmtD(x.es) + '</td><td>' + fmtD(x.ef) + '</td></tr>'; }).join('');
}
$('lpSearch').oninput = function () { if (info) renderLP(info.lpList); };

/* target */
function updateTargetHelp() {
  if (!info) return;
  root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) {
    var o = r.querySelector('.tgtSel').selectedOptions[0], d = r.querySelector('.tgtDate').value, box = r.querySelector('.tgtInfo'); if (!o) { box.textContent = ''; return; }
    var ef = o.getAttribute('data-ef') || '', bd = blDate(o.textContent.split(' - ')[0]), bt = BL ? (bd ? 'baseline ' + fmtD(bd) + ' &middot; ' : '<span class="tag">not in the baseline</span> &middot; ') : '';
    if (!d) { box.innerHTML = bt + 'forecast ' + fmtD(ef) + ' - <b>enter the date</b>'; return; }
    var days = Math.round((new Date(ef.substr(0, 10) + 'T00:00:00Z') - new Date(d + 'T00:00:00Z')) / 864e5);
    box.innerHTML = bt + 'forecast ' + fmtD(ef) + (bd && d !== bd.substr(0, 10) ? ' <span class="tag">(target differs from the baseline)</span>' : '') + (d <= info.dataDate.substr(0, 10) ? ' - <span class="pill bad">date is before the data date</span>' : days > 0 ? ' - <b>' + days + ' calendar days</b> to recover' : ' - <span class="pill ok">already met</span>');
  });
}
// ===== SECTION: Run type (recovery / revised) =====
function runLabel() { return $('runType').value === 'revised' ? 'REVISED' : 'RECOVERY'; }
function syncType() {
  var rv = $('rtRev').checked; $('runType').value = rv ? 'revised' : 'recovery';
  $('optRec').classList.toggle('on', !rv); $('optRev').classList.toggle('on', rv); $('revOpts').classList.toggle('hidden', !rv);
  $('revFinBox').classList.toggle('hidden', !$('revHasDate').checked); $('revScopeHint').classList.toggle('hidden', !$('revHasScope').checked);
  if (rv && $('revHasScope').checked) $('scopeBox').open = true;
  $('revScopeState').innerHTML = scopeList ? '<span class="pill ok">Excel list loaded</span>' : prevXerBuf ? '<span class="pill ok">previous XER loaded</span>' : '<span class="pill warn">nothing loaded yet</span>';
  $('sufIn').value = (rv ? '-REV-' : '-RCV-') + ($('verIn').value.trim() || 'V1'); updateNames();
}
$('runType').onchange = function () { $('rtRev').checked = $('runType').value === 'revised'; $('rtRec').checked = !$('rtRev').checked; syncType(); saveRun(); };
['rtRec', 'rtRev', 'revHasDate', 'revHasScope'].forEach(function (id) { $(id).addEventListener('change', function () { syncType(); saveRun(); }); });
function revFinUsed() { return $('rtRev').checked && $('revHasDate').checked ? $('revFin').value : ''; }
$('revFin').onchange = function () { var r = root.querySelector('#rr-tgtRows .tgtrow .tgtDate'); if ($('revFin').value && r) { r.value = $('revFin').value; updateTargetHelp(); } saveRun(); };
function runInputs() { return { runType: $('runType').value, hasDate: $('revHasDate').checked, hasScope: $('revHasScope').checked, revFin: $('revFin').value, targets: currentTargets(), mode: $('mode').value, verIn: $('verIn').value }; }
function setRunInputs(r) {
  if (!r) return; $('rtRev').checked = r.runType === 'revised'; $('rtRec').checked = !$('rtRev').checked; $('revHasDate').checked = !!r.hasDate || !!r.revFin; $('revHasScope').checked = !!r.hasScope; $('revFin').value = r.revFin || '';
  if (r.targets && r.targets.length && !pendingTargets) pendingTargets = r.targets;
  if (r.mode) $('mode').value = r.mode; if (r.verIn) $('verIn').value = r.verIn;
  syncType();
}
function saveRun() { try { localStorage.setItem(LS_RUN, JSON.stringify(runInputs())); } catch (e) {} }

$('mode').addEventListener('change', saveRun);

// ===== SECTION: Project file (settings, targets, decisions, scope list, logic review answers) =====
$('projSave').onclick = function () {
  var tg = []; root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) { var o = r.querySelector('.tgtSel').selectedOptions[0]; if (o) tg.push({ code: o.textContent.split(' - ')[0], date: r.querySelector('.tgtDate').value }); });
  var dec = changes.length ? currentDecisions() : prevDecisions;
  var pf = { baseline: BL, tool: TOOL_NAME, version: TOOL_VERSION, kind: 'project', saved: new Date().toISOString().substr(0, 16).replace('T', ' '), project: info ? info.project : '', settings: readSettings(), run: runInputs(), targets: tg, decisions: dec || null, scope: scopeList, review: reviewList };
  saveFile((info ? fileBase : 'project') + '_recovery_project_v' + TOOL_VERSION + '.json', JSON.stringify(pf, null, 1), 'application/json');
};
$('projOpen').onclick = function () { $('projFile').click(); };
$('projFile').onchange = function (e) {
  var f = e.target.files[0]; if (!f) return; e.target.value = '';
  f.text().then(function (t) {
    var j = JSON.parse(t); if (!j.settings) throw new Error('not a project file');
    fillSettings(Object.assign({}, DEFAULTS, j.settings)); saveSettings(); setRunInputs(j.run); saveRun();
    scopeList = j.scope || null; reviewList = j.review || null; if (j.baseline) { BL = j.baseline; showBl(); } showScopeMsg(); showRevMsg();
    if (j.decisions) { prevDecisions = j.decisions; $('prevMsg').innerHTML = '<span class="pill ok">Loaded</span> ' + Object.keys(prevDecisions).length + ' decisions from the project file.'; $('prevClear').classList.remove('hidden'); }
    pendingTargets = (j.targets || []).length ? j.targets : null; if (info) { applyPendingTargets(); updateTargetHelp(); updateNames(); }
    $('loadMsg').innerHTML = ($('loadMsg').innerHTML || '') + ' <span class="pill ok">project file opened' + (info ? '' : ' - now load the XER') + '</span>';
  }).catch(function (er) { alert('Could not read the project file: ' + er.message); });
};

// ===== SECTION: Health check & holidays =====
var lastHealth = [];
function runHealth() { if (info) send({ cmd: 'health', holidays: readSettings().holidays, endIdx: info.endIdx }); }
function renderHealth(checks) {
  lastHealth = checks;
  var nWarn = checks.filter(function (c) { return c.status === 'warn' || c.status === 'fail'; }).length;
  $('hcTbl').innerHTML = '<tr><th>Check</th><th>Status</th><th>Value</th><th>Detail</th><th>Examples</th></tr>' + checks.map(function (c) {
    return '<tr><td>' + esc(c.title) + '</td><td class="st-' + c.status + '">' + c.status.toUpperCase() + '</td><td>' + esc(c.value) + '</td><td>' + esc(c.detail) + '</td><td class="tag">' + esc((c.examples || []).join(', ')) + '</td></tr>';
  }).join('');
  $('cardHealth').querySelector('h2').innerHTML = '<span class="step">&#10003;</span>Schedule health check <span class="pill ' + (nWarn ? 'warn' : 'ok') + '">' + (nWarn ? nWarn + ' to review' : 'all clear') + '</span>';
}
$('hcRun').onclick = function () { saveSettings(); runHealth(); };
$('holApply').onclick = function () {
  var ids = Array.prototype.map.call(root.querySelectorAll('#rr-holCals input:checked'), function (x) { return x.getAttribute('data-cal'); });
  if (!ids.length) { alert('Select at least one calendar.'); return; }
  if (!confirm('Add the missing holidays to ' + ids.length + ' calendar(s)? The current finish will be recalculated and the exported XER will carry the updated calendars.')) return;
  saveSettings(); $('holMsg').textContent = 'Updating calendars...';
  send({ cmd: 'holidays', holidays: readSettings().holidays, calIds: ids, endIdx: info.endIdx });
};
function onHolidays(m) {
  var days = m.report.reduce(function (a, r) { return a + r.days; }, 0);
  $('holMsg').innerHTML = days ? '<span class="pill warn">' + days + ' holiday days added</span> Finish moved ' + fmtD(m.finishBefore) + ' &rarr; <b>' + fmtD(m.finish) + '</b>. ' + esc(m.report.map(function (r) { return r.calendar + ': ' + r.holidays.join('; '); }).join(' | ')) : 'No missing holidays in the selected calendars.';
  info.finish = m.finish; info.lpList = m.lpList; info.holidaysAdded = (info.holidaysAdded || 0) + days;
  showLpStats(m); renderLP(m.lpList); updateTargetHelp(); runHealth();
  $('kpis').querySelectorAll('.kpi')[2].querySelector('.v').innerHTML = fmtD(m.finish) + ' <span class="tag">(holidays added)</span>';
  ['cardRes', 'cardExp'].forEach(function (id) { $(id).classList.add('hidden'); });
}

// ===== SECTION: Logic clean-up, scope changes, logic review (v2.0) =====
var rePrep = false, prepInfo = null, busyBox = null, scopeList = null, reviewList = null, prevXerBuf = null, pendingTargets = null;
function tblHtml(head, rows, max) { return '<tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + rows.slice(0, max || 400).map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join(''); }
function valHtml(rows) { return '<tr><th>Check</th><th>Count</th><th>Result</th><th>Examples</th></tr>' + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="st-' + (r[2] === 'OK' ? 'ok' : 'warn') + '">' + esc(r[2]) + '</td><td class="tag">' + esc(r[3]) + '</td></tr>'; }).join(''); }
$('scopeBtn').onclick = function () { $('scopeFile').click(); };
$('scopeFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; $('scopeMsg').textContent = 'Reading ' + f.name + '...'; f.arrayBuffer().then(function (b) { send({ cmd: 'readXlsx', tag: 'scope', buffer: b, fileName: f.name }, [b]); }); e.target.value = ''; };
$('scopeTpl').onclick = function () { send({ cmd: 'scopeTemplate' }); };
$('scopeClear').onclick = function () { scopeList = null; showScopeMsg(); };
$('revBtn').onclick = function () { $('revFile').click(); };
$('revFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; $('revMsg').textContent = 'Reading ' + f.name + '...'; f.arrayBuffer().then(function (b) { send({ cmd: 'readXlsx', tag: 'review', buffer: b, fileName: f.name }, [b]); }); e.target.value = ''; };
$('revClear').onclick = function () { reviewList = null; showRevMsg(); };
$('prevXerBtn').onclick = function () { $('prevXerFile').click(); };
$('prevXerFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; f.arrayBuffer().then(function (b) { prevXerBuf = { buf: b, name: f.name }; $('prevXerMsg').innerHTML = '<span class="pill ok">Loaded</span> ' + esc(f.name) + ' - compared on the next clean-up run.'; $('prevXerClear').classList.remove('hidden'); }); e.target.value = ''; };
$('prevXerClear').onclick = function () { prevXerBuf = null; $('prevXerClear').classList.add('hidden'); $('prevXerMsg').textContent = 'Cleared.'; };
function showScopeMsg() {
  $('scopeClear').classList.toggle('hidden', !scopeList);
  $('scopeMsg').innerHTML = scopeList ? '<span class="pill ok">Loaded</span> ' + scopeList.added.length + ' to add, ' + scopeList.removed.length + ' to remove - applied on the next clean-up run.' : 'Not-started activities can be removed (the logic around them is reconnected). Completed and in-progress work is kept.';
}
function showRevMsg() {
  $('revClear').classList.toggle('hidden', !reviewList);
  var a = reviewList ? reviewList.filter(function (d) { return /^(acc|edit)/i.test(d.decision); }).length : 0;
  $('revMsg').innerHTML = reviewList ? '<span class="pill ok">Loaded</span> ' + a + ' to add, ' + (reviewList.length - a) + ' rejected - applied on the next clean-up run.' : 'After the first run, download the logic review, fill the Decision column (Accept / Reject / Edit), load it here and run again.';
}
function onXlsx(m) { if (m.tag === 'scope') { scopeList = m.scope; showScopeMsg(); syncType(); } else { reviewList = m.review; showRevMsg(); } }
function onFile(m) {
  if (m.tag === 'review') saveFile(fileBase + '_logic_review_v' + TOOL_VERSION + '.xlsx', m.data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  else if (m.tag === 'scopeTemplate') saveFile('scope_changes_template_v' + TOOL_VERSION + '.xlsx', m.data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
$('revDl').onclick = function () { send({ cmd: 'reviewXlsx', toolVersion: TOOL_VERSION }); };
$('prepBtn').onclick = function () {
  if (!info) return; var s = readSettings(); saveSettings();
  $('prepBtn').disabled = true; busyBox = $('prepMsg'); busyBox.textContent = 'Working...';
  ['cardRes', 'cardExp'].forEach(function (id) { $(id).classList.add('hidden'); });
  var opts = { cfg: { oosMode: s.oosMode, asBuilt: s.asBuilt, tieStart: s.tieStart, logicMode: s.logicMode } };
  if (scopeList) opts.scope = scopeList; if (reviewList) opts.review = reviewList; if (prevXerBuf) opts.prevBuffer = prevXerBuf.buf.slice(0);
  send({ cmd: 'prepare', opts: opts });
};
function onPrepared(m) {
  busyBox = null; $('prepBtn').disabled = false;
  var keep = []; root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) { var o = r.querySelector('.tgtSel').selectedOptions[0]; if (o) keep.push({ code: o.textContent.split(' - ')[0], date: r.querySelector('.tgtDate').value }); });
  pendingTargets = keep.length ? keep : pendingTargets;
  if (m.prep.scoped) info = null;
  onLoaded(m);
  var p = m.prep; prepInfo = p;
  var allOk = p.validation.every(function (r) { return r[2] === 'OK'; });
  $('prepPill').innerHTML = '<span class="pill ' + (allOk && !p.reviewCount ? 'ok' : 'warn') + '">' + (allOk && !p.reviewCount ? 'clean' : (p.reviewCount ? p.reviewCount + ' for your review' : 'check validation')) + '</span>';
  $('prepMsg').innerHTML = '<span class="pill ok">Done</span> The steps below now use the cleaned logic.';
  $('loadMsg').innerHTML = '<span class="pill ok">Loaded</span> ' + esc(m.project) + ' <span class="pill ok">logic cleaned</span>';
  var moved = p.finishAfter !== p.finishBefore || p.finishBefore !== p.finishFile;
  $('prepKpis').innerHTML = kpi('Out-of-sequence links found', p.oosBefore.toLocaleString()) + kpi('Relinked (work in progress)', p.relinked.toLocaleString()) + kpi('History links rewritten / deleted', p.fixed.toLocaleString() + ' / ' + p.deleted.toLocaleString()) + kpi('Open starts tied to project start', p.tied.toLocaleString()) +
    kpi('Out of sequence remaining', p.oosAfterCount.toLocaleString(), p.oosAfterCount ? '' : 'ok') + kpi('Waiting for your review', p.reviewCount.toLocaleString(), p.reviewCount ? 'bad' : 'ok') + kpi('Finish before clean-up', fmtD(p.finishBefore)) + kpi('Finish after clean-up', fmtD(p.finishAfter), moved ? 'bad' : 'ok');
  var notes = [];
  if (p.finishBefore !== p.finishFile) notes.push('<div class="note warn">The finish moved from ' + fmtD(p.finishFile) + ' to ' + fmtD(p.finishBefore) + ' before the clean-up (scope changes, holidays or the scheduling logic chosen above).</div>');
  if (p.finishAfter !== p.finishBefore) notes.push('<div class="note warn">The clean-up moved the finish from ' + fmtD(p.finishBefore) + ' to ' + fmtD(p.finishAfter) + '. Check the logic changes below before recovering.</div>');
  else notes.push('<div class="note ok">The clean-up did not move the forecast finish.</div>');
  if (p.reviewApplied) notes.push('<div class="note ' + (p.reviewApplied.invalid.length ? 'warn' : 'ok') + '">Your review decisions: ' + p.reviewApplied.added + ' added, ' + p.reviewApplied.existing + ' already in place, ' + p.reviewApplied.rejected + ' rejected' + (p.reviewApplied.invalid.length ? ', ' + p.reviewApplied.invalid.length + ' could not be applied (' + esc(p.reviewApplied.invalid.slice(0, 5).map(function (x) { return 'item ' + x.item + ': ' + x.why; }).join('; ')) + ')' : '') + '.</div>');
  if (p.goneLinks) notes.push('<div class="note ' + (p.goneOpen ? 'bad' : 'ok') + '"><b>' + p.goneLinks + ' invalid link(s) deleted</b> (no relationship type fits the actual dates, e.g. the predecessor has not started but the successor is complete: check the progress). ' + (p.goneOpen ? '<b>' + p.goneOpen + ' open end(s) they left are listed first in the logic review below with a recommended link - choose the link for each (Accept, Edit or Reject) in the review workbook.</b>' : 'None of them left an open end.') + '</div>');
  if (p.oosAfterCount) notes.push('<div class="note warn">' + p.oosAfterCount + ' out-of-sequence link(s) remain. They do not move any date; each is listed with the action needed in the Excel log.</div>');
  $('prepNotes').innerHTML = notes.join('');
  $('prepVal').innerHTML = valHtml(p.validation);
  $('prepRevBox').classList.toggle('hidden', !p.reviewCount);
  $('revCount').textContent = p.reviewCount + ' item(s). ' + (p.reviewCount > 400 ? 'The first 400 are shown; the workbook holds all of them.' : '');
  $('prepRev').innerHTML = tblHtml(['#', 'Issue', 'Activity', 'Name', 'Status', 'Recommended predecessor', 'Recommended successor', 'Type', 'Lag', 'Why'], p.reviewRows.map(function (r) { return r.slice(0, 10); }));
  root.querySelectorAll('#rr-prepRev tr').forEach(function (tr) { var c = tr.children[1]; if (c && c.tagName === 'TD' && /^Invalid link deleted/.test(c.textContent)) tr.classList.add('rr-hl'); });   // v3.3: the deleted-link open ends stand out
  $('prepFixNote').textContent = p.fixCount + ' change(s)' + (p.fixCount > 400 ? '; the first 400 are shown, the Excel log holds all of them.' : '.');
  $('prepFix').innerHTML = tblHtml(['Predecessor', 'Successor', 'Old', 'New', 'Reason'], p.fixes.map(function (f) { return [f.pred, f.succ, f.old, f.nw, f.why]; }));
  var sc = (p.compare || []).map(function (x) { return ['Previous XER: ' + x[0], x[1], x[2], x[3], '']; }).concat(p.scopeLog.map(function (x) { return ['Excel list: ' + x[0], x[1], x[2], x[3], x[4]]; }));
  $('prepScopeBox').classList.toggle('hidden', !sc.length);
  $('prepScope').innerHTML = tblHtml(['Action', 'Activity', 'Name', 'Result', 'Reason'], sc, 500) + (p.compareCount > 500 ? '<tr><td colspan="5" class="tag">' + p.compareCount + ' differences in total; the Excel log holds all of them.</td></tr>' : '');
  $('prepRes').classList.remove('hidden');
  if (p.scoped) { $('rtRev').checked = true; $('rtRec').checked = false; $('revHasScope').checked = true; }
  syncType(); saveRun();
}
function applyPendingTargets() {
  if (!pendingTargets) return; var list = pendingTargets; pendingTargets = null; $('tgtRows').innerHTML = '';
  list.forEach(function (t) { addTargetRow(); var row = $('tgtRows').lastElementChild, sel = row.querySelector('.tgtSel'), o = Array.prototype.find.call(sel.options, function (x) { return x.textContent.indexOf(t.code + ' - ') === 0; }); if (o) { sel.value = o.value; row.querySelector('.tgtDate').value = t.date || ''; } else row.remove(); });
}

// ===== SECTION: Original baseline (v2.6, optional) =====
var BL = null;   // { name, project, dataDate, mustFinish, finish, milestones: {code: {name, date}} }
function blDate(code) { return BL && BL.milestones[code] ? BL.milestones[code].date : ''; }
function showBl() {
  ['blUse', 'blAddLate', 'blClear'].forEach(function (id) { $(id).classList.toggle('hidden', !BL); });
  $('blMsg').innerHTML = BL ? '<span class="pill ok">Baseline</span> ' + esc(BL.name) + ' - project ' + esc(BL.project) + ', data date ' + fmtD(BL.dataDate) + ', ' + BL.count + ' milestones, baseline finish ' + fmtD(BL.finish) + (BL.mustFinish ? ', must finish by ' + fmtD(BL.mustFinish) : '') + '. Add any approved extensions to the dates yourself.'
    : 'With the baseline, the tool shows each milestone\'s approved date next to its forecast and can fill the target dates from it. Approved extensions still need to be added by you.';
  updateTargetHelp();
}
$('blBtn').onclick = function () { $('blFile').click(); };
$('blFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; e.target.value = ''; $('blMsg').textContent = 'Reading ' + f.name + '...'; f.arrayBuffer().then(function (b) { send({ cmd: 'baseline', buffer: b, fileName: f.name }, [b]); }); };
$('blClear').onclick = function () { BL = null; showBl(); };
function onBaseline(m) {
  BL = Object.assign({ name: m.fileName }, m.bl);
  var rows = root.querySelectorAll('#rr-tgtRows .tgtrow'), matched = 0;
  rows.forEach(function (r) { if (blDate(rowCode(r))) matched++; });
  showBl();
  if (info && info.finishActs && info.finishActs.length) { var found = info.finishActs.filter(function (x) { return BL.milestones[x.code]; }).length, pc = Math.round(100 * found / info.finishActs.length); if (pc < 50) $('blMsg').innerHTML += ' <span class="pill warn">only ' + pc + '% of the open milestones are in this baseline - check it is the right file</span>'; }
  if (matched && confirm('Fill the target dates of ' + matched + ' milestone row(s) with their baseline dates?')) $('blUse').onclick();
}
function rowCode(r) { var o = r.querySelector('.tgtSel').selectedOptions[0]; return o ? o.textContent.split(' - ')[0] : ''; }
$('blUse').onclick = function () {
  var n = 0, miss = [];
  root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) { var c = rowCode(r), d = blDate(c); if (d) { r.querySelector('.tgtDate').value = d.substr(0, 10); n++; } else miss.push(c); });
  updateTargetHelp(); saveRun();
  $('blMsg').innerHTML = $('blMsg').innerHTML.replace(/ <span class="tag">.*$/, '') + ' <span class="tag">' + n + ' row(s) set from the baseline' + (miss.length ? '; not in the baseline: ' + esc(miss.join(', ')) : '') + '.</span>';
};
$('blAddLate').onclick = function () {
  if (!info || !BL) return; var have = {}; root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) { have[rowCode(r)] = 1; });
  var late = (info.finishActs || []).filter(function (a) { var d = blDate(a.code); return d && !have[a.code] && a.ef.substr(0, 10) > d.substr(0, 10) && d.substr(0, 10) > info.dataDate.substr(0, 10); });
  var past = (info.finishActs || []).filter(function (a) { var d = blDate(a.code); return d && a.ef.substr(0, 10) > d.substr(0, 10) && d.substr(0, 10) <= info.dataDate.substr(0, 10); }).length;
  if (!late.length) { alert('No other milestone is late against the baseline' + (past ? ' (' + past + ' baseline date(s) are already before the data date and cannot be recovered)' : '') + '.'); return; }
  if (!confirm('Add ' + late.length + ' late milestone(s) as targets with their baseline dates?' + (past ? '\n\n' + past + ' other late milestone(s) have baseline dates before the data date; they cannot be recovered and are not added.' : '') + (late.length > 20 ? '\n\nMany targets make the run slower and the recovery larger.' : ''))) return;
  late.forEach(function (a) { addTargetRow(a.i, blDate(a.code).substr(0, 10)); });
  updateTargetHelp(); saveRun();
};

// ===== SECTION: Target milestones (v2.5) =====
function msOptions() {
  var html = '', seen = {}, add = function (i, code, name, ef, tag) { if (seen[i]) return; seen[i] = 1; html += '<option value="' + i + '" data-ef="' + esc(ef) + '">' + esc(code + ' - ' + name + ' (' + fmtD(ef) + ')' + (tag || '')) + '</option>'; };
  add(info.endIdx0 !== undefined ? info.endIdx0 : info.endIdx, info.endCode0 || info.endCode, info.endName0 || info.endName, info.finish0 || info.finish, '  [project finish]');
  (info.finishActs || []).forEach(function (a) { add(a.i, a.code, a.name, a.ef); });
  return html;
}
function addTargetRow(endIdx, date) {
  var row = document.createElement('div'); row.className = 'tgtrow';
  row.innerHTML = '<select class="tgtSel" aria-label="Target milestone">' + msOptions() + '</select><input type="date" class="tgtDate" aria-label="Target date"><span class="tgtInfo"></span><button class="sec small tgtDel" title="Remove">&times;</button>';
  if (endIdx !== undefined && endIdx !== null) row.querySelector('.tgtSel').value = endIdx;
  if (date) row.querySelector('.tgtDate').value = date;
  row.querySelector('.tgtDel').onclick = function () { row.remove(); updateTargetHelp(); saveRun(); };
  ['.tgtSel', '.tgtDate'].forEach(function (c) { row.querySelector(c).addEventListener('change', function () { updateTargetHelp(); saveRun(); }); });
  $('tgtRows').appendChild(row); return row;
}
$('tgtAdd').onclick = function () { if (!info) return; addTargetRow(); updateTargetHelp(); };
function currentTargets() { var out = []; root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) { var o = r.querySelector('.tgtSel').selectedOptions[0]; if (o) out.push({ code: o.textContent.split(' - ')[0], date: r.querySelector('.tgtDate').value }); }); return out; }
function targetRows() {
  var out = [], bad = '';
  root.querySelectorAll('#rr-tgtRows .tgtrow').forEach(function (r) {
    var d = r.querySelector('.tgtDate').value, e = +r.querySelector('.tgtSel').value, nm = r.querySelector('.tgtSel').selectedOptions[0].textContent.split(' - ')[0];
    if (!d) { bad = bad || 'Enter the target date for ' + nm + '.'; return; }
    if (d <= info.dataDate.substr(0, 10)) { bad = bad || 'The target date for ' + nm + ' is not after the data date (' + fmtD(info.dataDate) + ').'; return; }
    if (out.some(function (x) { return x.endIdx === e; })) { bad = bad || nm + ' is listed twice.'; return; }
    out.push({ endIdx: e, targetDate: d, code: nm });
  });
  if (!out.length && !bad) bad = 'Add at least one target milestone with its date.';
  return bad ? bad : out;
}

// ===== SECTION: Previous decisions =====
var prevDecisions = null;
$('prevBtn').onclick = function () { $('prevFile').click(); };
$('prevFile').onchange = function (e) {
  var f = e.target.files[0]; if (!f) return;
  f.text().then(function (t) {
    var j = JSON.parse(t); prevDecisions = j.changes || j;
    var n = Object.keys(prevDecisions).length, rej = Object.keys(prevDecisions).filter(function (k) { return prevDecisions[k].approved === false; }).length;
    $('prevMsg').innerHTML = '<span class="pill ok">Loaded</span> ' + n + ' decisions from ' + esc(j.generated || f.name) + (j.project && info && j.project !== info.project ? ' <span class="pill warn">other project: ' + esc(j.project) + '</span>' : '') + ' - ' + rej + ' rejected levers will be blocked.';
    $('prevClear').classList.remove('hidden');
  }).catch(function (er) { alert('Could not read decisions file: ' + er.message); });
  e.target.value = '';
};
$('prevClear').onclick = function () { prevDecisions = null; $('prevClear').classList.add('hidden'); $('prevMsg').textContent = 'Cleared.'; };

// ===== SECTION: Gantt =====
var ganttRows = [];
function dnum(s) { return s ? Date.UTC(+s.substr(0, 4), +s.substr(5, 2) - 1, +s.substr(8, 2)) / 864e5 + (+s.substr(11, 2) || 0) / 24 : null; }
function renderGantt() {
  var f = $('gFilter').value;
  var rows = ganttRows.filter(function (r) { return f === 'all' || (f === 'chg' && r.refs) || (f === 'mile' && r.mile); });
  if (!rows.length) { $('gantt').innerHTML = '<div class="muted" style="padding:10px">No rows.</div>'; return; }
  var lo = Infinity, hi = -Infinity;
  rows.forEach(function (r) { [r.bS, r.bF, r.aS, r.aF].forEach(function (x) { var v = dnum(x); if (v !== null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
  var dd = info ? dnum(info.dataDate) : null; if (dd !== null) lo = Math.max(lo, dd - 7);
  lo = Math.floor(lo) - 2; hi = Math.ceil(hi) + 3;
  var LW = 250, RH = 18, W = Math.max(700, Math.min(2600, (hi - lo) * 5)), sc = W / (hi - lo), H = rows.length * RH + 30;
  var x = function (v) { return LW + (v - lo) * sc; };
  var svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + (LW + W + 10) + '" height="' + H + '" font-family="Segoe UI,Arial" font-size="11">'];
  for (var t = lo; t <= hi; t++) { var dt = new Date(t * 864e5); if (dt.getUTCDate() === 1) { svg.push('<line x1="' + x(t) + '" y1="16" x2="' + x(t) + '" y2="' + H + '" stroke="#E3E8F1"/><text x="' + (x(t) + 3) + '" y="12" fill="#5B6578">' + dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) + " '" + String(dt.getUTCFullYear()).substr(2) + '</text>'); } }
  if (dd !== null) svg.push('<line x1="' + x(dd) + '" y1="16" x2="' + x(dd) + '" y2="' + H + '" stroke="#A12A2A" stroke-dasharray="3,3"/>');
  if (lastRes && lastRes.target) { var tg = dnum(lastRes.target + ' 23:59'); svg.push('<line x1="' + x(tg) + '" y1="16" x2="' + x(tg) + '" y2="' + H + '" stroke="#1E7B4A" stroke-width="1.5" stroke-dasharray="5,3"/><text x="' + (x(tg) + 3) + '" y="26" fill="#1E7B4A">target</text>'); }
  rows.forEach(function (r, i) {
    var y = 30 + i * RH;
    svg.push('<text x="4" y="' + (y + 10) + '" fill="' + (r.onAfter === 'Yes' ? '#1C2433' : '#9A5B00') + '">' + esc((r.id + '  ' + r.name).substr(0, 42)) + '</text><title>' + esc(r.id + ' ' + r.name) + '</title>');
    var bs = dnum(r.bS), bf = dnum(r.bF), as = dnum(r.aS), af = dnum(r.aF), col = r.refs ? '#C55A11' : '#1F3864';
    if (r.mile) {
      if (bf !== null) svg.push('<path d="M' + x(bf) + ' ' + (y + 1) + ' l4 4 l-4 4 l-4 -4z" fill="#C9D2E0"/>');
      if (af !== null) svg.push('<path d="M' + x(af) + ' ' + (y + 6) + ' l5 5 l-5 5 l-5 -5z" fill="' + col + '"/>');
    } else {
      if (bs !== null && bf !== null) svg.push('<rect x="' + x(bs) + '" y="' + (y + 2) + '" width="' + Math.max(1.5, x(bf) - x(bs)) + '" height="5" fill="#C9D2E0"/>');
      if (as !== null && af !== null) svg.push('<rect x="' + x(as) + '" y="' + (y + 8) + '" width="' + Math.max(1.5, x(af) - x(as)) + '" height="7" fill="' + col + '"><title>' + esc(r.id + ': ' + fmtD(r.aS) + ' - ' + fmtD(r.aF) + (r.refs ? ' (' + r.refs + ')' : '')) + '</title></rect>');
    }
  });
  svg.push('</svg>');
  $('gantt').innerHTML = svg.join('');
}
$('gFilter').onchange = renderGantt;
$('wordBtn').onclick = $('dlW').onclick = function () { if (!lastRes) { alert('Run the recovery first.'); return; } BRT.wordReport(); };
$('printBtn').onclick = function () { $('ganttBox').open = true; $('gFilter').value = 'all'; renderGantt(); setTimeout(function () { BRT.print(); }, 200); };

/* ---------- stop: terminate the worker and reload the same file ---------- */
$('stopBtn').onclick = function () {
  if (!W) { alert('Stop is not available in this browser mode.'); return; }
  W.terminate();
  W = newWorker(); W.onmessage = onMsg; W.onerror = function (e) { showErr('Worker error: ' + e.message); };
  logLine('Stopped by user - reloading the schedule...');
  $('runBtn').disabled = true; $('stopBtn').classList.add('hidden'); $('bar').classList.add('hidden'); $('runHint').textContent = 'Reloading the schedule...';
  rePrep = !!prepInfo;
  currentFile.arrayBuffer().then(function (buf) { send({ cmd: 'load', buffer: buf, fileName: currentFile.name }, [buf]); });
};

/* ---------- run ---------- */
var t0 = 0;
function logLine(t) { var l = $('log'); l.textContent += t + '\n'; l.scrollTop = l.scrollHeight; }
$('runBtn').onclick = function () {
  if (!info) return;
  var s = readSettings(); saveSettings();
  if (s.allowCalendar && !s.accelCalId) { alert('Choose the accelerated calendar or untick "Allow accelerated calendar".'); return; }
  var tg = targetRows(); if (typeof tg === 'string') { alert(tg); return; }
  var late = tg.filter(function (x) { var o = $('tgtRows').querySelector('.tgtSel option[value="' + x.endIdx + '"]'); return o && o.getAttribute('data-ef').substr(0, 10) > x.targetDate; });
  if (!late.length && !confirm('Every target milestone already meets its date - nothing to recover. Run anyway?')) return;
  var opts = { mode: $('mode').value, endIdx: tg[0].endIdx, targetDate: tg[0].targetDate };
  if (tg.length > 1) opts.targets = tg.map(function (x) { return { endIdx: x.endIdx, targetDate: x.targetDate }; });
  if (prevDecisions) opts.prev = prevDecisions;
  $('runBtn').disabled = true; $('stopBtn').classList.remove('hidden'); $('runBox').classList.remove('hidden'); $('bar').classList.remove('hidden'); $('log').textContent = '';
  ['cardRes', 'cardExp'].forEach(function (id) { $(id).classList.add('hidden'); });
  t0 = Date.now(); logLine('Mode: ' + (opts.mode === 'maintain' ? 'maintain longest path' : 'ignore longest path') + ' | targets: ' + tg.map(function (x) { return x.code + ' by ' + fmtD(x.targetDate); }).join(', '));
  if (Object.keys(aiRules).length) logLine('Using AI screening for ' + Object.keys(aiRules).length + ' activities');
  send({ cmd: 'run', opts: opts, settings: s, aiRules: aiApplied() });
};
var lastIt = 0;
function onProgress(p) {
  var t = '[' + p.elapsed + 's] ';
  if (p.phase === 'start') logLine(t + 'Target ' + (p.target || '') + ': start finish ' + p.finish);
  else if (p.phase === 'iter') { if (p.note || Date.now() - lastIt > 700) { lastIt = Date.now(); logLine(t + 'Step ' + p.iter + ': finish ' + p.finish + (p.note ? '  - ' + p.note : '  (' + p.levers + ' levers)')); } }
  else if (p.phase === 'retie') logLine(t + 'Re-tying parallel branches...');
  else if (p.phase === 'exactTie') logLine(t + 'Exact tie (part-day give-back)...');
  else if (p.phase === 'note') logLine(t + p.text);
  else if (p.phase === 'prune') { if (!p.done) logLine(t + 'Pruning ' + p.total + ' changes...'); }
  else if (p.phase === 'relax') logLine(t + 'Relax pass ' + p.pass + ' over ' + p.total + ' changes...');
}
function onResult(m) {
  $('runBtn').disabled = false; $('stopBtn').classList.add('hidden'); $('bar').classList.add('hidden');
  var r = m.res; changes = m.changes; texts = {}; lastRes = r;
  logLine('[' + r.elapsed + 's] Done: finish ' + r.finishAfter + ' (' + r.status + ')');
  var met = r.status === 'met';
  var cls = met ? (r.lpAdded || r.lpRemoved ? 'warn' : 'ok') : 'bad';
  var msg = met ? 'Target met.' : 'Target NOT met - best achievable with the current rules is shown.';
  if (r.message) msg += ' ' + r.message;
  $('resMsg').innerHTML = '<div class="note ' + cls + '">' + esc(msg) + '</div>';
  var gain = Math.round((new Date(r.finishBefore.substr(0, 10)) - new Date(r.finishAfter.substr(0, 10))) / 864e5);
  var a = changes.filter(function (c) { return c.category[0] === 'A'; }).length;
  $('resKpis').innerHTML = kpi('Finish before', fmtD(r.finishBefore)) + kpi('Finish after', fmtD(r.finishAfter), met ? 'ok' : 'bad') + kpi('Calendar days gained', gain + ' / target ' + fmtD(r.target)) +
    kpi('Longest path (activities)', r.lpBefore + ' &rarr; ' + r.lpAfter + (r.lpAdded ? ' <span class="pill warn">+' + r.lpAdded + ' new</span>' : '') + (r.lpRemoved ? ' <span class="pill warn">' + r.lpRemoved + ' ahead</span>' : '')) +
    kpi('Changes proposed', changes.length) + kpi('On longest path (A)', a) + kpi('Protection / other (B/C)', changes.length - a) + kpi('Run time', r.elapsed + ' s');
  if (r.totalCost) $('resKpis').innerHTML += kpi('Estimated cost', Math.round(r.totalCost).toLocaleString() + ' ' + esc(readSettings().currency || ''));
  if (r.dropped !== undefined) $('resKpis').innerHTML += kpi('Last week vs now', changes.filter(function (c) { return c.prevStatus === 'same'; }).length + ' same / ' + changes.filter(function (c) { return c.prevStatus === 'changed'; }).length + ' changed / ' + changes.filter(function (c) { return c.prevStatus === 'new'; }).length + ' new / ' + r.dropped + ' dropped');
  var tHtml = '';
  if (r.targets && r.targets.length > 1) tHtml += '<table class="tbl" style="margin-top:10px"><tr><th>Milestone</th><th>Finish before</th><th>Target</th><th>Finish after</th><th>Status</th><th>Longest path</th></tr>' + r.targets.map(function (t) { return '<tr><td><b>' + esc(t.code) + '</b> ' + esc(t.name) + '</td><td>' + fmtD(t.finishBefore) + '</td><td>' + fmtD(t.target) + '</td><td>' + fmtD(t.finishAfter) + '</td><td><span class="pill ' + (t.status === 'met' ? 'ok' : 'bad') + '">' + t.status + '</span></td><td>' + t.lpBefore + ' &rarr; ' + t.lpAfter + (t.lpAdded ? ' +' + t.lpAdded : '') + (t.lpRemoved ? ' (' + t.lpRemoved + ' ahead)' : '') + '</td></tr>'; }).join('') + '</table>';
  if (r.warnings && r.warnings.length) tHtml += r.warnings.map(function (w) { return '<div class="note warn">' + esc(w) + '</div>'; }).join('');
  if (r.holidayReport && r.holidayReport.length) tHtml += '<div class="note warn">Calendars include holidays added in this session: ' + esc(r.holidayReport.map(function (h) { return h.calendar + ' (' + h.days + ' days)'; }).join('; ')) + '</div>';
  $('resTargets').innerHTML = tHtml;
  ganttRows = m.gantt || []; renderGantt();
  renderChanges();
  $('cardRes').classList.remove('hidden'); $('cardExp').classList.remove('hidden'); $('revalMsg').textContent = '';
  $('narrBox').classList.add('hidden'); $('narr').textContent = '';
  updateNames(); updateAIButtons();
  $('cardRes').scrollIntoView({ behavior: 'smooth' });
}
function shownIdx() {
  var c = $('fCat').value, q = ($('fTxt').value || '').toLowerCase();
  return changes.map(function (x, i) { return i; }).filter(function (i) { var x = changes[i]; return (!c || x.category[0] === c) && (!q || (x.actId + ' ' + x.actName + ' ' + x.predId + ' ' + x.lever).toLowerCase().indexOf(q) >= 0); });
}
function renderChanges() {
  var idx = shownIdx();
  $('chTbl').innerHTML = '<tr><th>OK</th><th>Ref</th><th>Cat</th><th>Lever</th><th>Activity</th><th>Predecessor (links)</th><th>Original</th><th>New</th><th>&Delta; d</th><th>Finish before &rarr; after</th><th>Cost</th><th>vs last</th><th>Required action</th><th>Resources</th><th>Justification (click to edit)</th></tr>' +
    idx.map(function (i) {
      var c = changes[i], w = texts[i] ? texts[i].why : c.why;
      return '<tr class="' + (c.onLP ? 'lp ' : '') + (c.approved ? '' : 'off') + '"><td><input type="checkbox" data-i="' + i + '"' + (c.approved ? ' checked' : '') + '></td><td>' + c.ref + '</td><td>' + c.category[0] + '</td><td>' + esc(c.lever) + '</td><td><b>' + esc(c.actId) + '</b><br><span class="tag">' + esc(c.actName) + '</span></td><td>' + esc(c.predId) + (c.predName ? '<br><span class="tag">' + esc(c.predName) + '</span>' : '') + '</td><td>' + esc(c.oldVal) + '</td><td>' + esc(c.newVal) + '</td><td>' + (c.delta === '' ? '' : c.delta) + '</td><td>' + fmtD(c.bF) + ' &rarr; ' + fmtD(c.aF) + '</td><td>' + (c.cost ? Math.round(c.cost).toLocaleString() : '') + '</td><td>' + (c.prevStatus ? '<span class="badge ' + c.prevStatus + '">' + c.prevStatus + '</span>' : '') + '</td><td class="why">' + esc(c.action || '') + (c.resp && c.resp !== 'Contractor' ? '<br><span class="tag">' + esc(c.resp) + '</span>' : '') + '</td><td>' + esc(c.resources || '') + '</td><td class="why" contenteditable="true" data-w="' + i + '">' + esc(w) + '</td></tr>';
    }).join('');
}
$('chTbl').addEventListener('change', function (e) { var i = e.target.getAttribute('data-i'); if (i !== null) { changes[+i].approved = e.target.checked; e.target.closest('tr').classList.toggle('off', !e.target.checked); selChanged(); } });
var revalT = null;
function selChanged() {
  hideDownloads();
  if (!readSettings().autoReval) { $('revalMsg').innerHTML = '<span class="pill warn">selection changed - re-validate</span>'; return; }
  $('revalMsg').textContent = 'Re-scheduling...'; clearTimeout(revalT); revalT = setTimeout(function () { $('revalBtn').onclick(); }, 500);
}
$('chTbl').addEventListener('input', function (e) { var i = e.target.getAttribute('data-w'); if (i !== null) { texts[+i] = texts[+i] || { why: changes[+i].why, risk: changes[+i].risk }; texts[+i].why = e.target.textContent; } });
$('fCat').onchange = renderChanges; $('fTxt').oninput = renderChanges;
$('selAll').onclick = function () { shownIdx().forEach(function (i) { changes[i].approved = true; }); renderChanges(); selChanged(); };
$('selNone').onclick = function () { shownIdx().forEach(function (i) { changes[i].approved = false; }); renderChanges(); selChanged(); };
$('revalBtn').onclick = function () { $('revalMsg').textContent = 'Re-scheduling...'; send({ cmd: 'revalidate', approved: changes.map(function (c) { return c.approved; }) }); };
function onReval(m) {
  var r = m.res; if (m.gantt) { ganttRows = m.gantt; renderGantt(); }
  $('revalMsg').innerHTML = 'Approved selection: finish <b>' + fmtD(r.finish) + '</b> ' + (m.met ? '<span class="pill ok">target met</span>' : '<span class="pill bad">target not met</span>') +
    ' | longest path ' + r.lpCount + (r.added ? ' <span class="pill bad">' + r.added + ' new driving</span>' : '') + (r.removed ? ' <span class="pill warn">' + r.removed + ' original not driving</span>' : '') +
    (r.targets && r.targets.length > 1 ? ' | ' + r.targets.map(function (t) { return t.code + ' ' + fmtD(t.finish) + (t.met ? ' &#10003;' : ' &#10007;'); }).join(', ') : '');
}

/* ---------- export ---------- */
function updateNames() {
  var v = $('verIn').value.trim() || 'V1', L = runLabel();
  $('fnames').innerHTML = esc(fileBase + '_' + L + '_' + v + '.xer') + '<br>' + esc(fileBase + '_' + L + '_LOG_' + v + '.xlsx');
}
$('verIn').oninput = function () { $('sufIn').value = (runLabel() === 'REVISED' ? '-REV-' : '-RCV-') + ($('verIn').value.trim() || 'V1'); updateNames(); saveRun(); };
function currentDecisions() { var d = {}; changes.forEach(function (c, i) { var tx = texts[i]; d[c.key] = { approved: !!c.approved, newVal: c.newVal0 !== undefined ? c.newVal0 : c.newVal, why: tx ? tx.why : c.why, risk: tx ? tx.risk : c.risk }; }); return d; }
var outFiles = null;
function hideDownloads() { $('expAl').classList.add('hidden'); outFiles = null; ['dlP', 'dlX', 'dlL', 'dlD'].forEach(function (id) { $(id).classList.add('hidden'); }); $('expVal').classList.add('hidden'); if ($('expMsg').textContent.indexOf('Ready') === 0) $('expMsg').textContent = 'The selection changed - build the files again.'; }
$('expBtn').onclick = function () {
  if ($('rtRev').checked && $('revHasDate').checked && !$('revFin').value) { alert('Enter the revised contract finish date in step 3, or untick "Different finish date".'); return; }
  if ($('rtRev').checked && $('revHasScope').checked && !(prepInfo && (prepInfo.scoped || prepInfo.compareCount)) && !confirm('"Scope change" is ticked but no scope change was applied or compared in step 4. Continue anyway?')) return;
  saveSettings();
  busyBox = $('expMsg'); busyBox.textContent = 'Building files...'; $('expBtn').disabled = true; hideDownloads();
  var tx = changes.map(function (c, i) { return texts[i] || null; });
  var now = new Date();
  send({ cmd: 'export', approved: changes.map(function (c) { return c.approved; }), texts: tx, idSuffix: $('sufIn').value, versionTag: $('verIn').value.trim() || 'V1', runType: $('runType').value, revisedFinish: revFinUsed(), settings: readSettings(),
    generated: new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().substr(0, 16).replace('T', ' '), toolVersion: TOOL_VERSION, narrative: $('narr').textContent || '', notes: aiNotes(), health: lastHealth });
};
function onExported(m) {
  busyBox = null;
  var v = $('verIn').value.trim() || 'V1', L = m.label || runLabel(), XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (m.changes) m.changes.forEach(function (c, i) { if (changes[i]) { changes[i].newVal = c.newVal; changes[i].newVal0 = c.newVal0; changes[i].action = c.action; } });
  renderChanges();
  var dec = { tool: TOOL_NAME, version: TOOL_VERSION, project: info.project, generated: new Date().toISOString().substr(0, 16).replace('T', ' '), recoveryVersion: v, finishAfter: m.finishAfter, changes: currentDecisions() };
  outFiles = { xer: { name: fileBase + '_' + L + '_' + v + '.xer', data: m.xer }, log: { name: fileBase + '_' + L + '_LOG_' + v + '.xlsx', data: m.xlsx }, dec: { name: fileBase + '_' + L + '_DECISIONS_' + v + '.json', data: new TextEncoder().encode(JSON.stringify(dec, null, 1)) }, zip: fileBase + '_' + L + '_' + v + '_package.zip' };
  ['dlP', 'dlX', 'dlL', 'dlD'].forEach(function (id) { $(id).classList.remove('hidden'); });
  var bad = (m.validation || []).filter(function (r) { return r[2] !== 'OK'; }).length;
  $('expValTbl').innerHTML = valHtml(m.validation || []); $('expVal').classList.remove('hidden');
  $('expMsg').innerHTML = 'Ready - ' + (L === 'REVISED' ? 'revised' : 'recovered') + ' finish <b>' + fmtD(m.finishAfter) + '</b> ' + (bad ? '<span class="pill warn">' + bad + ' validation check(s) to review</span>' : '<span class="pill ok">written XER validated</span>') + (m.ties ? ' <span class="tag">' + m.ties + ' finish tie(s) added to fast-tracked links</span>' : '');
  $('expBtn').disabled = false;
  var a = m.align; $('expAl').classList.toggle('hidden', !a);
  if (a) {
    var c = a.cnt, f2 = function (x) { return x.toFixed(2) + '%'; }, g0 = a.prog0.pv - a.prog0.ev, g1 = a.prog1.pv - a.prog1.ev; if (Math.abs(g1) < 0.005) g1 = 0; if (Math.abs(g0) < 0.005) g0 = 0;
    var rs = a.restart; $('alKpis').innerHTML = (a.rOn ? kpi('Restart at the data date (step 4)', !rs || !rs.found ? 'all' : rs.fixed + ' of ' + rs.found + ' fixed', rs && rs.still ? 'bad' : 'ok') : '') + (a.roundOn ? kpi('Remaining rounded to whole days (step 6)', String(a.rounded)) : '') + (a.abc ? kpi('Aligned by A / B / C', (c.A || 0) + ' / ' + (c.B || 0) + ' / ' + (c.C || 0)) : kpi('Methods A / B / C', 'off')) + kpi('Split by D', a.split ? a.split.n.toLocaleString() + (a.split.skipped ? ' <span class="tag">(' + a.split.skipped + ' not split)</span>' : '') : '0') + kpi('Already aligned / left unchanged', ((c['Already aligned'] || 0) + (c['Duration % - aligned'] || 0)) + ' / ' + (c['None - left unchanged'] || 0), (c['None - left unchanged'] || 0) ? '' : 'ok') +
      kpi('Planned % vs actual % before', f2(a.prog0.pv) + ' / ' + f2(a.prog0.ev)) + kpi('Planned % vs actual % after', f2(a.prog1.pv) + ' / ' + f2(a.prog1.ev), Math.abs(g1) <= Math.abs(g0) ? 'ok' : 'bad');
    var nn = ['<div class="note ' + (Math.abs(g1) < 0.5 ? 'ok' : 'warn') + '">Planned minus actual: ' + g0.toFixed(2) + ' points before, ' + g1.toFixed(2) + ' after' + (a.prog1.weighted ? ' (cost weighted).' : ' (no budget in the file: activities weighted equally).') + ((c['None - left unchanged'] || 0) ? ' ' + c['None - left unchanged'] + ' in-progress activities fit no enabled method; switch on more methods or raise the limits above, then build again.' : '') + '</div>'];
    if (rs && rs.found) nn.push('<div class="note ' + (rs.still ? 'warn' : 'ok') + '">Guide step 4: ' + rs.found + ' in-progress activit' + (rs.found > 1 ? 'ies' : 'y') + ' restarted after the data date. ' + rs.fixed + ' now restart at the data date (' + rs.links + ' link' + (rs.links === 1 ? '' : 's') + ' changed' + (rs.ties ? ', ' + rs.ties + ' FF+0 added' : '') + ').' + (rs.still ? ' <b>' + rs.still + ' still restart later</b> - held by a predecessor\'s finish (FF), a constraint or a calendar' + (a.dGap && a.split ? '; option D split them into a completed and a not-started part, so they no longer affect planned = actual.' : ': relink them in P6 to a completed or in-progress activity, or split them with option D (Apply D to: activities that still restart after the data date).') : '') + ' Listed in the "Restart at data date" sheet.</div>');
    if (a.split) nn.push('<div class="note ' + (a.split.moved ? 'warn' : 'ok') + '">Option D: ' + a.split.n + ' activities split into Part 1 (completed) and Part 2 (not started). ' + (a.split.evBad ? '<b>' + a.split.evBad + ' changed earned value</b> (budget not split by the % complete type). ' : 'Earned value kept on every split. ') + (a.split.moved ? a.split.moved + ' activit' + (a.split.moved > 1 ? 'ies' : 'y') + ' changed early finish because of the split (e.g. ' + esc(a.split.movedEx.join(', ')) + ').' : 'No P6 date moved because of the split.') + (a.split.skipped ? ' Not split: ' + esc(a.split.skippedEx.map(function (x) { return x[0] + ' (' + x[1] + ')'; }).join('; ')) + '.' : '') + ' Each split is listed in the "Split activities (D)" sheet.</div>');
    if (a.nShift) nn.push('<div class="note warn">' + a.nShift + ' actual start(s) moved by method C' + (a.nBig ? ', ' + a.nBig + ' by more than the flag limit - review them in the "Original actual starts" sheet' : '') + '. Keep site records that support each new date.</div>');
    if (a.finish !== a.finishBefore) nn.push('<div class="note warn">The alignment used the buffer: finish moved from ' + fmtD(a.finishBefore) + ' to ' + fmtD(a.finish) + '.</div>');
    $('alNotes').innerHTML = nn.join('');
    $('alRestartBox').classList.toggle('hidden', !(a.restartRows && a.restartRows.length)); if (a.restartRows && a.restartRows.length) $('alRestartTbl').innerHTML = tblHtml(['Activity', 'Name', 'Gap before (d)', 'Predecessor', 'Link before', 'Link after', 'Gap after (d)', 'Result'], a.restartRows, 300);
    $('alSplitBox').classList.toggle('hidden', !a.split); if (a.split) $('alSplitTbl').innerHTML = tblHtml(['Original', 'Part 1', 'Part 1 finish', 'Part 1 d', 'Part 2', 'Part 2 start', 'Part 2 finish', 'Part 2 d', '% type', 'Earned % before', 'Part 1 share %', 'EV kept', 'Preds P1/P2', 'Succs P1/P2', 'Note'], a.split.rows.map(function (r) { return [r[0], r[2], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], r[13], r[15], r[16], r[17]]; }), 300);
    $('alTbl').innerHTML = tblHtml(['Activity', 'Name', 'Elapsed d', 'Rem. before', 'Rem. after', '% before', '% after', 'Method', 'Change'], a.rows.map(function (r) { return [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[14], r[15]]; }), 300);
  }
}
$('dlX').onclick = function () { if (outFiles) saveFile(outFiles.xer.name, outFiles.xer.data); };
$('dlL').onclick = function () { if (outFiles) saveFile(outFiles.log.name, outFiles.log.data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); };
$('dlD').onclick = function () { if (outFiles) saveFile(outFiles.dec.name, outFiles.dec.data, 'application/json'); };
$('dlP').onclick = function () {
  if (!outFiles) return; var o = outFiles; $('expMsg').textContent = 'Packing...';
  ENG.zipDeflate([o.xer, o.log, o.dec, { name: 'settings_v' + TOOL_VERSION + '.json', data: new TextEncoder().encode(JSON.stringify({ tool: TOOL_NAME, version: TOOL_VERSION, settings: readSettings(), run: runInputs() }, null, 1)) }]).then(function (z) { saveFile(o.zip, z, 'application/zip'); $('expMsg').textContent = 'Ready - package saved.'; });
};

/* ---------- AI (Claude API) ---------- */
function aiApplied() {
  var out = {};
  Object.keys(aiRules).forEach(function (k) { if (aiRules[k].use) out[k] = aiRules[k]; });
  return out;
}
function aiNotes() { var n = Object.keys(aiApplied()).length; return n ? ['AI screening (Claude API) was applied to ' + n + ' activities before the run; see settings for the model used.'] : []; }
function callClaude(prompt, maxTokens) { return BRT.callClaude(prompt, maxTokens || 8000); }
function parseJSON(t) { var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < 0) throw new Error('AI did not return JSON'); return JSON.parse(t.substring(a, b + 1)); }
function chunk(arr, n) { var o = []; for (var i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; }

$('aiScreen').onclick = function () { $('aiScreenMsg').textContent = 'Collecting activities...'; send({ cmd: 'candidates', endIdx: info.endIdx, floatDays: +$('aiFloat').value || 0, max: 600 }); };
function aiScreenRun(list) {
  var batches = chunk(list, 120), done = 0;
  $('aiScreenMsg').textContent = 'Asking Claude about ' + list.length + ' activities (' + batches.length + ' batches)...';
  var ctx = 'Project: ' + info.project + '. You are a senior construction planning engineer preparing a recovery (acceleration) schedule in Primavera P6.';
  var jobs = batches.map(function (b) {
    var p = ctx + '\nFor each activity below decide if its remaining duration can realistically be crashed by the contractor (more crews, shifts, expediting). Mark crashable=false for authority/regulator/utility processing, approvals, permits, inspections by third parties, fixed lead-time manufacturing or deliveries that cannot be expedited, curing/testing periods fixed by standards, and contractual milestones. For crashable ones give a realistic max_reduction_pct (0-40).\n' +
      'Return ONLY JSON: {"<activity id>": {"crashable": true|false, "category": "<short category>", "max_reduction_pct": <number>, "reason": "<max 12 words>"}}\nActivities (id | name | on longest path | total float days):\n' +
      b.map(function (x) { return x.code + ' | ' + x.name + ' | ' + (x.lp ? 'LP' : '-') + ' | ' + x.tf; }).join('\n');
    return callClaude(p, 8000).then(function (t) { var j = parseJSON(t); Object.keys(j).forEach(function (k) { aiRules[k] = Object.assign({ use: true }, j[k]); }); done++; $('aiScreenMsg').textContent = 'Batches done: ' + done + '/' + batches.length; });
  });
  Promise.all(jobs).then(function () { $('aiScreenMsg').innerHTML = '<span class="pill ok">Screened ' + Object.keys(aiRules).length + '</span> Untick any rule you do not accept; ticked rules are used in the next run.'; renderAI(list); })
    .catch(function (e) { $('aiScreenMsg').innerHTML = '<span class="pill bad">AI error</span> ' + esc(e.message); });
}
function renderAI(list) {
  var names = {}; list.forEach(function (x) { names[x.code] = x; });
  var keys = Object.keys(aiRules).sort(function (a, b) { return (aiRules[a].crashable === false ? 0 : 1) - (aiRules[b].crashable === false ? 0 : 1); });
  $('aiTbl').innerHTML = '<tr><th>Use</th><th>Activity</th><th>LP</th><th>Crashable</th><th>Max %</th><th>Category / reason</th></tr>' + keys.map(function (k) {
    var r = aiRules[k], n = names[k] || {};
    return '<tr><td><input type="checkbox" data-ai="' + esc(k) + '"' + (r.use ? ' checked' : '') + '></td><td><b>' + esc(k) + '</b><br><span class="tag">' + esc(n.name || '') + '</span></td><td>' + (n.lp ? 'Yes' : '') + '</td><td>' + (r.crashable === false ? '<span class="pill bad">No</span>' : '<span class="pill ok">Yes</span>') + '</td><td>' + (r.max_reduction_pct != null ? r.max_reduction_pct : '') + '</td><td>' + esc((r.category || '') + ' - ' + (r.reason || '')) + '</td></tr>';
  }).join('');
  $('aiTblWrap').classList.remove('hidden');
}
$('aiTbl').addEventListener('change', function (e) { var k = e.target.getAttribute('data-ai'); if (k !== null) aiRules[k].use = e.target.checked; });

$('aiJust').onclick = function () {
  var idx = changes.map(function (c, i) { return i; }).filter(function (i) { return changes[i].approved; });
  var batches = chunk(idx, 50), done = 0;
  $('aiResMsg').textContent = 'Writing justifications (' + batches.length + ' batches)...';
  var jobs = batches.map(function (b) {
    var p = 'You are a senior planning engineer (PMC) writing the change log of a recovery schedule for project ' + info.project + '. For each change write a concise, professional justification (the practical recovery measure: resources, shifts, overlaps, expediting; max 35 words) and the pre-condition / risk (max 20 words). Category A = on the longest path; B = near-critical path compressed only to keep the original longest path driving; C = other critical path. Do not invent facts beyond the activity names.\nReturn ONLY JSON: {"<ref>": {"why": "...", "risk": "..."}}\nChanges:\n' +
      b.map(function (i) { var c = changes[i]; return c.ref + ' | ' + c.category[0] + ' | ' + c.lever + ' | ' + c.changeType + ' | ' + c.actId + ' ' + c.actName + (c.predId ? ' | pred ' + c.predId + ' ' + c.predName : '') + ' | ' + c.oldVal + ' -> ' + c.newVal; }).join('\n');
    return callClaude(p, 8000).then(function (t) { var j = parseJSON(t); b.forEach(function (i) { var r = j[changes[i].ref]; if (r) texts[i] = { why: r.why || changes[i].why, risk: r.risk || changes[i].risk }; }); done++; $('aiResMsg').textContent = 'Batches done: ' + done + '/' + batches.length; });
  });
  Promise.all(jobs).then(function () { renderChanges(); $('aiResMsg').innerHTML = '<span class="pill ok">Justifications updated</span> (review and edit as needed)'; })
    .catch(function (e) { $('aiResMsg').innerHTML = '<span class="pill bad">AI error</span> ' + esc(e.message); });
};
$('aiNarr').onclick = function () {
  var appr = changes.filter(function (c) { return c.approved; });
  var byLever = {}; appr.forEach(function (c) { var k = c.category[0] + ' ' + c.lever; byLever[k] = (byLever[k] || 0) + 1; });
  var top = appr.filter(function (c) { return c.onLP; }).slice(0, 60).map(function (c) { return c.actId + ' ' + c.actName + ': ' + c.oldVal + ' -> ' + c.newVal; }).join('\n');
  var p = 'Write a concise recovery-schedule narrative (5 short paragraphs, plain text, no markdown) for senior management of project ' + info.project + '. Data date ' + info.dataDate + '. Finish moves from ' + lastRes.finishBefore + ' to ' + lastRes.finishAfter + ' (target ' + lastRes.target + '); longest-path activities ' + lastRes.lpBefore + ' -> ' + lastRes.lpAfter + '.\nMode: ' + $('mode').value + ' longest path. Change counts by category/lever: ' + JSON.stringify(byLever) + '\nLongest-path changes:\n' + top +
    '\nCover: objective, strategy (where the time comes from), key assumptions and pre-conditions (resources, authority overlaps), risks, and what must be monitored weekly.';
  $('aiResMsg').textContent = 'Drafting narrative...';
  callClaude(p, 2000).then(function (t) { $('narr').textContent = t.trim(); $('narrBox').classList.remove('hidden'); $('narrBox').open = true; $('aiResMsg').innerHTML = '<span class="pill ok">Narrative drafted</span> (editable; included in the Excel summary)'; })
    .catch(function (e) { $('aiResMsg').innerHTML = '<span class="pill bad">AI error</span> ' + esc(e.message); });
};
$('aiOn').addEventListener('change', updateAIButtons);
syncType(); (function () { var r = null; try { r = JSON.parse(localStorage.getItem(LS_RUN) || 'null'); } catch (e) {} if (r) setRunInputs(r); })();
$('verTag').textContent = 'v' + TOOL_VERSION; $('verFoot').textContent = 'v' + TOOL_VERSION + ' (Baseline Review Tool v' + BRT.ver + ')';
updateAIButtons();
