/* ===== v2.8 Design C: one-page overview (result, before / after, figures, levers, health, steps); each step opens on its own =====
   The step cards keep their own logic and their "hidden" state (shown once they apply). The overview only adds a second class,
   "stage-off", to show one step at a time, so nothing in the steps' own code changes. */
var STAGES = [
  { k: 1, t: 'Load and check', cards: ['cardLoad', 'cardInfo', 'cardHealth'] },
  { k: 2, t: 'Recovery or revised', cards: ['cardType'] },
  { k: 3, t: 'Clean the logic', cards: ['cardPrep'] },
  { k: 4, t: 'Targets and levers', cards: ['cardSetup'] },
  { k: 5, t: 'Review and approve', cards: ['cardRes'] },
  { k: 6, t: 'Planned = actual and files', cards: ['cardExp'] }
];
var view = 0, lastLp = null, lastReval = null;
var LEVCOL = { 'Crash duration': '#0b7a75', 'Lag reduction': '#4a6fa5', 'Fast-track': '#7a5ea8', 'Illogical lag removed': '#c58a1b' };
var LEVWHY = { 'Crash duration': 'extra crews, overtime or a second shift', 'Lag reduction': 'shorter waiting time between activities', 'Fast-track': 'start the next activity before the previous one ends', 'Illogical lag removed': 'lag longer than the work it waits for', 'Calendar': 'accelerated working calendar', 'Split': 'activity split into parts' };
function dDay(s) { return s ? Date.UTC(+String(s).substr(0, 4), +String(s).substr(5, 2) - 1, +String(s).substr(8, 2)) / 864e5 : null; }
function dTxt(d) { var x = new Date(d * 864e5), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return ('0' + x.getUTCDate()).slice(-2) + ' ' + M[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); }
function firstTarget() { var r = root.querySelector('#rr-tgtRows .tgtrow'); if (!r) return null; var o = r.querySelector('.tgtSel').selectedOptions[0], d = r.querySelector('.tgtDate').value; return { code: o ? o.textContent.split(' - ')[0] : '', name: o ? o.textContent.replace(/^[^-]+ - /, '').replace(/\s*\(.*$/, '') : '', date: d }; }
function stageOf(id) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].cards.indexOf(id) >= 0) return STAGES[i].k; return 0; }
function stageAvail(k) { return STAGES[k - 1].cards.some(function (id) { return !$(id).classList.contains('hidden'); }); }
function levBase(l) { l = String(l || ''); return /^Fast-track/.test(l) ? 'Fast-track' : l.replace(/\s*\(.*\)\s*$/, ''); }
function approvedN() { return changes.filter(function (c) { return c.approved; }).length; }

function setView(k, focusId) {
  view = k;
  STAGES.forEach(function (s) { s.cards.forEach(function (id) { $(id).classList.toggle('stage-off', k === 0 ? !(id === 'cardLoad' && !info) : s.k !== k); }); });
  dashRender();
  var el = focusId ? $(focusId) : $('dash'); if (el && el.scrollIntoView) setTimeout(function () { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 30);
}

/* before / after timeline: data date, target, finish before, finish after (and with the approved changes) */
function dashTimeline(o) {
  /* drawn at the width it is shown, so the text stays readable on a phone or a tablet */
  var cw = ($('dash') && $('dash').clientWidth) || (window.innerWidth - 24), W = o.W ? o.W : Math.round(Math.max(300, Math.min(980, (window.innerWidth <= 760 ? cw : cw - 316) - 40))), H = W < 520 ? 150 : 128, L = 14, R = 14, pts = [o.dd, o.tg, o.b, o.a, o.ap].filter(function (x) { return x != null; });
  var d0 = Math.min.apply(null, pts) - 12, d1 = Math.max.apply(null, pts) + 16, x = function (d) { return L + (d - d0) / (d1 - d0) * (W - L - R); };
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Finish before and after against the target" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">';
  var m0 = new Date(d0 * 864e5), y = m0.getUTCFullYear(), mo = m0.getUTCMonth() + 1, MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], n = 0, step = Math.max(1, Math.ceil((d1 - d0) / 30.4 / Math.max(3, Math.floor(W / 85))));
  for (var t = Date.UTC(y, mo, 1) / 864e5; t < d1; t = Date.UTC(y, mo + (++n) * step, 1) / 864e5) { var dt = new Date(t * 864e5); s += '<line x1="' + x(t).toFixed(1) + '" x2="' + x(t).toFixed(1) + '" y1="22" y2="' + (H - 22) + '" stroke="#eef1f4"/><text x="' + (x(t) + 4).toFixed(1) + '" y="' + (H - 8) + '" fill="#8a95a6">' + MN[dt.getUTCMonth()] + ' ' + String(dt.getUTCFullYear()).slice(2) + '</text>'; }
  var narrow = W < 520, gap = narrow ? 30 : 22;
  var bar = function (yy, to, fill, txtCol, label) { var w = Math.max(4, x(to) - x(o.dd)); return '<rect x="' + x(o.dd).toFixed(1) + '" y="' + yy + '" width="' + w.toFixed(1) + '" height="' + (narrow ? 10 : 15) + '" rx="5" fill="' + fill + '"/><text x="' + (narrow ? x(o.dd) + 2 : x(o.dd) + 8).toFixed(1) + '" y="' + (narrow ? yy - 3 : yy + 11.5) + '" fill="' + (narrow ? '#1b2a41' : txtCol) + '" font-weight="600">' + esc(label) + '</text>'; };
  var yb = narrow ? 44 : 34; s += bar(yb, o.b, '#efc3bb', '#7a2a1f', (o.a != null ? 'Before: ' : 'Current: ') + 'finish ' + dTxt(o.b));
  if (o.a != null) s += bar(yb + gap, o.a, '#0b7a75', '#fff', 'After: finish ' + dTxt(o.a));
  if (o.ap != null && o.ap !== o.a) s += bar(yb + 2 * gap, o.ap, '#4a6fa5', '#fff', 'With your approved changes: finish ' + dTxt(o.ap));
  /* v3.1: the two top labels must not run into each other when the target is close to the data date */
  var ddL = 'Data date ' + dTxt(o.dd), tgL = o.tg != null ? 'Target ' + dTxt(o.tg) : '', cw6 = 6.4, tRight = false;
  if (o.tg != null && x(o.tg) - 5 - tgL.length * cw6 < x(o.dd) + 4 + ddL.length * cw6 + 6) { if (x(o.tg) + 5 + tgL.length * cw6 < W - 2) tRight = true; else ddL = 'Data date'; }
  if (o.tg != null) s += '<line x1="' + x(o.tg).toFixed(1) + '" x2="' + x(o.tg).toFixed(1) + '" y1="22" y2="' + (H - 22) + '" stroke="#1b2a41" stroke-width="2"/><text x="' + (tRight ? x(o.tg) + 5 : x(o.tg) - 5).toFixed(1) + '" y="16" text-anchor="' + (tRight ? 'start' : 'end') + '" fill="#1b2a41" font-weight="700">' + tgL + '</text>';
  s += '<line x1="' + x(o.dd).toFixed(1) + '" x2="' + x(o.dd).toFixed(1) + '" y1="22" y2="' + (H - 22) + '" stroke="#c0392b" stroke-dasharray="4 3"/><text x="' + (x(o.dd) + 4).toFixed(1) + '" y="16" fill="#c0392b" font-weight="600">' + ddL + '</text>';
  if (o.a != null && o.b !== o.a) s += '<text x="' + (narrow ? x(o.b) : (x(o.a) + x(o.b)) / 2).toFixed(1) + '" y="' + (narrow ? yb + 2 * gap + 4 : yb - 5) + '" text-anchor="middle" fill="#0b7a75" font-weight="800">' + (o.a < o.b ? '−' : '+') + Math.abs(o.b - o.a) + ' days</text>';
  return s + '</svg>';
}

function dashRender() {
  var box = $('dash'); if (!box) return;
  var r = lastRes, tg = firstTarget(), tgd = tg && tg.date ? dDay(tg.date) : null, k = function (l, v, sub, cls) { return '<div class="dk"><span class="lbl">' + l + '</span><b class="' + (cls || '') + '">' + v + '</b><small>' + (sub || '') + '</small></div>'; };
  var typ = $('runType').value === 'revised' ? 'Revised schedule' : 'Recovery schedule';
  /* step status */
  var st = [
    info ? ['done', esc(info.project) + ' · ' + info.counts.total.toLocaleString() + ' activities · data date ' + fmtD(info.dataDate)] : ['now', 'Load the update XER exported from P6 after scheduling (F9)'],
    info ? ['done', typ + ($('runType').value === 'revised' ? ' – new finish date and / or scope' : ' – same finish date and scope')] : ['todo', 'Recovery schedule, or revised schedule (new finish date or scope)'],
    prepInfo ? ['done', 'Logic cleaned and validated'] : [info ? 'opt' : 'todo', 'Optional – out-of-sequence links, open ends, scope changes'],
    r ? ['done', (tg ? esc(tg.code) + ' → ' + (tg.date ? dTxt(tgd) : 'no date') : 'targets set') + ' · run in ' + r.elapsed + ' s'] : [info ? 'now' : 'todo', info ? (tg && tg.date ? esc(tg.code) + ' → ' + dTxt(tgd) + ' · ready to run' : 'Set the target date, then run') : 'Target milestones, levers and limits, then run'],
    r ? [outFiles ? 'done' : 'now', changes.length + ' proposed · ' + approvedN() + ' approved'] : ['todo', 'Approve the proposed changes, by group or one by one'],
    outFiles ? ['done', 'Files built – download the XER, the change log and the package'] : [r ? 'next' : 'todo', 'Planned = actual (methods A / B / C / D), then the XER and the Excel change log']
  ];
  var SL = { done: ['✓ Done', 'ds-ok'], now: ['Your turn', 'ds-turn'], opt: ['Optional', 'ds-mut'], next: ['Next', 'ds-mut'], todo: ['Later', 'ds-mut'] };
  /* one step open: a slim bar with the steps, back to the overview, previous / next */
  if (view) {
    var s0 = STAGES[view - 1];
    box.innerHTML = '<div class="dnav noprint"><button class="sec small" data-dv="0">← Overview</button><div class="dpills">' + STAGES.map(function (s) { var a = stageAvail(s.k); return '<button class="dp ' + (s.k === view ? 'on ' : '') + 'ds-' + st[s.k - 1][0] + '" data-dv="' + s.k + '"' + (a ? '' : ' disabled') + '><i>' + (st[s.k - 1][0] === 'done' ? '✓' : s.k) + '</i>' + esc(s.t) + '</button>'; }).join('') + '</div>' +
      (r ? '<span class="dchip ' + (r.status === 'met' ? 'ds-ok' : 'ds-bad') + '">' + (r.status === 'met' ? 'Target met' : 'Target not met') + ' · finish ' + fmtD(r.finishAfter) + '</span>' : '') + '</div>' +
      '<div class="dstep-h"><span class="lbl">Step ' + view + ' of 6</span><h2>' + esc(s0.t) + '</h2></div>';
    return;
  }
  /* overview */
  var h = '';
  if (!info) {
    h = '<div class="dwel"><div><span class="lbl">Schedule recovery and revision</span><h2>Build a recovery or a revised schedule from the P6 update</h2><p>Load the update XER below. The tool checks it, proposes changes that bring the finish back to the target, and lets you approve each one before it writes the new XER and an Excel change log.</p></div></div>';
  } else {
    var dd = dDay(info.dataDate), b = dDay(r ? r.finishBefore : info.finish), a = r ? dDay(r.finishAfter) : null, ap = lastReval && lastReval.res ? dDay(lastReval.res.finish) : null;
    var tgt = r && r.target ? dDay(r.target) : tgd;
    var big;
    if (r) { var gain = b - a, met = r.status === 'met'; big = '<div class="dbig ' + (met ? '' : 'ds-bad') + '"><span class="lbl">' + (met ? 'Recovery result' : 'Best achievable') + '</span><b>' + gain + ' days</b><small>gained · finish ' + dTxt(b) + ' → ' + dTxt(a) + '</small><span class="dtag">' + (met ? '✓ Target met' : '✗ Target not met') + (met && !(r.lpAdded || r.lpRemoved) ? ' · longest path kept' : '') + '</span>' + (ap != null && ap !== a ? '<small style="margin-top:6px">With your approved changes: <b style="font-size:inherit;display:inline">' + dTxt(ap) + '</b> ' + (lastReval.met ? '(target met)' : '(target not met)') + '</small>' : '') + '</div>'; }
    else if (tgt != null) { var need = b - tgt; big = '<div class="dbig ds-pre"><span class="lbl">To recover</span><b>' + (need > 0 ? need + ' days' : 'On time') + '</b><small>current finish ' + dTxt(b) + ' · target ' + dTxt(tgt) + '</small><span class="dtag">Not run yet</span></div>'; }
    else big = '<div class="dbig ds-pre"><span class="lbl">Current finish</span><b>' + dTxt(b) + '</b><small>no target date yet</small><span class="dtag">Set the target in step 4</span></div>';
    h += '<div class="dhero">' + big + '<div class="card dtl"><div class="dth"><h2>' + (r ? 'Before and after' : 'Where the finish is now') + '</h2><span class="muted">' + typ + (tg ? ' · ' + esc(tg.code) + ' ' + esc(tg.name).slice(0, 60) : '') + '</span></div>' + dashTimeline({ dd: dd, b: b, a: a, ap: ap, tg: tgt }) + '</div></div>';
    /* figures */
    var A = changes.filter(function (c) { return c.category[0] === 'A'; }).length;
    var crews = changes.filter(function (c) { return /\+\s*\d+\s*crew/i.test(c.resources || ''); }), ot = changes.filter(function (c) { return /overtime/i.test(c.resources || ''); }).length, fr = changes.filter(function (c) { return /front|shift/i.test(c.resources || ''); }).length, wk = crews.reduce(function (s, c) { return s + (+c.workers || 0); }, 0);
    var v = info.validation, tfp = v.tf && v.tf.checked ? Math.floor(1000 * v.tf.matches / v.tf.checked) / 10 : null;
    h += '<div class="dk5">' + k('Activities', info.counts.total.toLocaleString(), info.counts.active.toLocaleString() + ' in progress · ' + info.counts.notStarted.toLocaleString() + ' not started') +
      k('Longest path', lastLp ? lastLp.lpCount.toLocaleString() : '–', lastLp ? 'activities · ' + lastLp.merges + ' merge points' : '') +
      k('Changes proposed', r ? changes.length : '–', r ? A + ' on the longest path · ' + approvedN() + ' approved' : 'after the run') +
      k('Resources needed', r ? (crews.length ? crews.length + ' crews' : (ot ? 'Overtime' : 'None')) : '–', r ? (crews.length ? '≈ +' + wk.toLocaleString() + ' workers in total · ' : '') + 'overtime on ' + ot + (fr ? ' · ' + fr + ' second fronts / shifts' : '') : 'after the run') +
      k('Engine vs P6', v.mismatches === 0 ? 'Exact' : v.mismatches + ' differ', v.mismatches === 0 ? 'dates match' + (tfp != null ? '; float ' + tfp + '%' : '') : 'check the XER was scheduled (F9)', v.mismatches === 0 ? 'ds-ok' : 'ds-warn') + '</div>';
    /* levers, or the next action */
    var left;
    if (r) {
      var g = {}; changes.forEach(function (c) { var key = levBase(c.lever); g[key] = g[key] || { a: 0, b: 0, ok: 0 }; if (c.category[0] === 'A') g[key].a++; else g[key].b++; if (c.approved) g[key].ok++; });
      var keys = Object.keys(g).sort(function (x, y) { return (g[y].a + g[y].b) - (g[x].a + g[x].b); });
      left = '<div class="card"><h2>How the ' + (b - a) + ' days are recovered</h2><p class="muted" style="margin:0 0 4px">Every change is listed with the action and the resources it needs. You approve each group or each change.</p>' +
        keys.map(function (kk) { var x = g[kk], tot = x.a + x.b; return '<div class="dlv"><span class="ic" style="background:' + (LEVCOL[kk] || '#8a95a6') + '"></span><div><b>' + esc(kk) + '</b><small>' + esc(LEVWHY[kk] || '') + '</small></div><strong>' + tot + '</strong><em>' + x.a + ' on the path · ' + x.b + ' protecting<br>' + x.ok + ' of ' + tot + ' approved</em></div>'; }).join('') +
        '<div class="drow"><button data-dv="5">Review and approve the ' + changes.length + ' changes →</button><button class="sec" data-dv="5" data-dgantt="1">Before / after Gantt</button><button class="sec" data-dv="6">Build the files →</button></div></div>';
    } else {
      left = '<div class="card"><h2>Next: set the target and run</h2><p class="muted" style="margin:0 0 8px">Check the target milestone and date, choose the levers and limits if needed, then run. The tool proposes the changes; nothing is written until you approve them and build the files.</p>' +
        '<div class="dlv"><span class="ic" style="background:#1b2a41"></span><div><b>' + (tg ? esc(tg.code) : 'No target milestone') + '</b><small>' + (tg ? esc(tg.name) : 'add one in step 4') + '</small></div><strong style="font-size:14px">' + (tgd != null ? dTxt(tgd) : '–') + '</strong><em>target date</em></div>' +
        '<div class="drow"><button data-drun="1"' + ($('runBtn').disabled ? ' disabled' : '') + '>Run recovery now</button><button class="sec" data-dv="4">Targets and levers →</button><button class="sec" data-dv="3">Clean the logic first (optional)</button></div></div>';
    }
    /* health */
    var C = { ok: '#2e8b57', warn: '#d98a1c', fail: '#c0392b', info: '#4a6fa5' }, hcl = lastHealth.slice().sort(function (x, y) { var o = { fail: 0, warn: 1, info: 2, ok: 3 }; return o[x.status] - o[y.status]; });
    var hol = lastHealth.some(function (c) { return /holiday/i.test(c.title) && (c.status === 'warn' || c.status === 'fail'); });
    var nW = lastHealth.filter(function (c) { return c.status === 'warn' || c.status === 'fail'; }).length;
    var right = '<div class="card"><h2>Schedule health <span class="pill ' + (nW ? 'warn' : 'ok') + '">' + (lastHealth.length ? (nW ? nW + ' to review' : 'all clear') : 'checking…') + '</span></h2><p class="muted" style="margin:0">Checked before recovery; illogical lags are squeezed first.</p><div class="dhc">' +
      hcl.slice(0, 10).map(function (c) { return '<div title="' + esc(c.detail || '') + '"><span class="rr-dot" style="background:' + (C[c.status] || '#8a95a6') + '"></span><span>' + esc(c.title.replace(/\s*\(.*\)$/, '')) + '</span><b>' + esc(c.value) + '</b></div>'; }).join('') +
      '</div>' +
      '<div class="drow"><button class="sec small" data-dv="1" data-dfocus="cardHealth">Open the health check</button>' + (hol ? '<button class="sec small" data-dv="1" data-dfocus="cardHealth" data-dhol="1">Add missing holidays</button>' : '') + '</div></div>';
    h += '<div class="d2">' + left + right + '</div>';
  }
  h += '<div class="card dsteps"><h2>Steps</h2><p class="muted" style="margin:0 0 6px">Open any step to see or change it; run again and the overview updates.</p>' + STAGES.map(function (s, i) { var x = st[i], av = stageAvail(s.k); return '<div class="dsg ds-' + x[0] + '"><span class="n">' + (x[0] === 'done' ? '✓' : s.k) + '</span><div class="dsx"><b>' + esc(s.t) + '</b><div class="muted">' + x[1] + '</div></div><span class="dst ' + SL[x[0]][1] + '">' + SL[x[0]][0] + '</span><button class="sec small" data-dv="' + s.k + '"' + (av ? '' : ' disabled') + '>' + (x[0] === 'now' ? 'Go →' : 'Open') + '</button></div>'; }).join('') + '</div>';
  box.innerHTML = h;
}
$('dash').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.hasAttribute('data-drun')) { setView(4, 'runBtn'); $('runBtn').click(); return; }
  if (b.hasAttribute('data-dv')) { var k = +b.getAttribute('data-dv'); setView(k, b.getAttribute('data-dfocus') || (k ? STAGES[k - 1].cards.filter(function (id) { return !$(id).classList.contains('hidden'); })[0] : null));
    if (b.hasAttribute('data-dgantt')) { $('ganttBox').open = true; renderGantt(); }
    if (b.hasAttribute('data-dhol')) { var d = $('cardHealth').querySelector('details:last-of-type'); if (d) d.open = true; } }
});
/* keep the overview up to date: wrap the steps' own handlers (they stay unchanged) */
(function () {
  var after = function (f, g) { return function () { var r = f.apply(this, arguments); try { g.apply(this, arguments); } catch (e) { console.error(e); } return r; }; };
  showLpStats = after(showLpStats, function (m) { lastLp = m; dashRender(); });
  onLoaded = after(onLoaded, function () { lastRes = null; lastReval = null; setView(0); });
  renderHealth = after(renderHealth, dashRender);
  onResult = after(onResult, function () { lastReval = null; setView(0); });
  onReval = after(onReval, function (m) { lastReval = m; dashRender(); });
  onPrepared = after(onPrepared, dashRender);
  onExported = after(onExported, dashRender);
  selChanged = after(selChanged, dashRender);
  renderChanges = after(renderChanges, function () { var t = $('chTbl'), hd = t.rows[0] ? [].map.call(t.rows[0].cells, function (c) { return c.textContent.replace(/\s*\(click to edit\)/, ''); }) : []; for (var i = 1; i < t.rows.length; i++) [].forEach.call(t.rows[i].cells, function (c, j) { c.setAttribute('data-l', hd[j] || ''); }); });
  syncType = after(syncType, dashRender);
  updateTargetHelp = after(updateTargetHelp, dashRender);
  hideDownloads = after(hideDownloads, dashRender);
})();
var rsz = null; window.addEventListener('resize', function () { clearTimeout(rsz); rsz = setTimeout(function () { if (!view && root.isConnected) dashRender(); }, 200); });
syncCaps();
setView(0);

/* what the rest of the tool may call */
return {
  version: TOOL_VERSION,
  loadFile: loadFile,
  loadBaseline: function (f) { $('blMsg').textContent = 'Reading ' + f.name + '...'; f.arrayBuffer().then(function (b) { send({ cmd: 'baseline', buffer: b, fileName: f.name }, [b]); }); },
  updateAIButtons: updateAIButtons,
  hasSchedule: function () { return !!info; },
  reloadSettings: function () { fillSettings(loadSettings()); syncCaps(); },
  view: function (k) { setView(+k || 0); },
  /* v3.1: a plain copy of the run for the tool's Word recovery report (null before a run) */
  report: function () {
    if (!info || !lastRes) return null;
    var r = lastRes, st = readSettings(), tg = firstTarget(), b = dDay(r.finishBefore), a = dDay(r.finishAfter), ap = lastReval && lastReval.res ? dDay(lastReval.res.finish) : null;
    var tgt = r.target ? dDay(r.target) : (tg && tg.date ? dDay(tg.date) : null);
    var ch = changes.map(function (c, i) { var w = texts[i] ? texts[i].why : c.why; return { ref: c.ref, cat: c.category, lever: c.lever, onLP: !!c.onLP, actId: c.actId, actName: c.actName, predId: c.predId || '', predName: c.predName || '', oldVal: c.oldVal, newVal: c.newVal, delta: c.delta, bF: fmtD(c.bF), aF: fmtD(c.aF), action: c.action || '', resp: c.resp || '', resources: c.resources || '', workers: +c.workers || 0, cost: c.cost || 0, why: w || '', approved: !!c.approved }; });
    return {
      tool: TOOL_NAME, version: TOOL_VERSION, project: info.project, file: currentFile ? currentFile.name : '', dataDate: fmtD(info.dataDate), counts: info.counts,
      runType: $('runType').value === 'revised' ? 'Revised schedule' : 'Recovery schedule', revisedFinish: revFinUsed() ? fmtD(revFinUsed()) : '',
      status: r.status, met: r.status === 'met', message: r.message || '', warnings: (r.warnings || []).slice(), finishBefore: fmtD(r.finishBefore), finishAfter: fmtD(r.finishAfter), target: r.target ? fmtD(r.target) : '',
      gain: b != null && a != null ? b - a : 0, withApproved: ap != null && ap !== a ? dTxt(ap) : '', approved: approvedN(), lpBefore: r.lpBefore, lpAfter: r.lpAfter, lpAdded: r.lpAdded || 0, lpRemoved: r.lpRemoved || 0, elapsed: r.elapsed,
      targets: (r.targets || []).map(function (t) { return { code: t.code, name: t.name, before: fmtD(t.finishBefore), target: fmtD(t.target), after: fmtD(t.finishAfter), status: t.status }; }),
      changes: ch, health: lastHealth.map(function (c) { return { title: c.title, value: c.value, status: c.status, detail: c.detail || '' }; }),
      narrative: ($('narr').textContent || '').trim(), noCaps: !!st.noCaps, currency: st.currency || '', totalCost: r.totalCost || 0,
      engineExact: info.validation ? info.validation.mismatches === 0 : null,
      timelineSvg: dashTimeline({ dd: dDay(info.dataDate), b: b, a: a, ap: ap, tg: tgt, W: 820 })
    };
  }
};
