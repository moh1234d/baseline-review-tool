/* ===== APP PART 35: Quick review scorecard (Design A, v9.46) – checks, score, Fix first, float tab, cash-flow resource picker ===== */

/* ---------- loading tests: the two centre-of-gravity limits shown as one row ---------- */
function qLoadTests(L) {
  const t = L.tests.slice(), mx = t.find(x => x.id === 'cgmax'), mn = t.find(x => x.id === 'cgmin');
  if (!mx || !mn) return t;
  const one = Object.assign({}, mx, { id: 'cg', fail: mx.fail || mn.fail, side: mx.fail ? mx.side : mn.side, limTxt: 'between ' + mn.limit + '% and ' + mx.limit + '%' });
  return t.filter(x => x !== mn).map(x => x === mx ? one : x);
}

/* ---------- the checks behind the scorecard ---------- */
const QK_ST = { r: 'Fail', a: 'Review', g: 'Pass', i: 'Info', w: 'Running' };
const QK_PRIO = ['L6', 'Q1', 'Q2', 'L8', 'L2', 'CF1', 'CF2', 'CF4', 'CA1', 'CA2', 'L5', 'L3', 'MP1', 'AC1', 'CF3', 'L9', 'L17', 'L4'];
const qkMinor = () => String(S.cfg.qkMinor == null ? 'L4, L9, L17' : S.cfg.qkMinor).toUpperCase().split(/[\s,;]+/).filter(Boolean);
const qkNum = (k, d) => { const v = +S.cfg[k]; return isFinite(v) && S.cfg[k] !== '' && S.cfg[k] != null ? v : d; };
const qkPct = (a, b) => b ? Math.round(a / b * 100) : 0;
const QK_SHORT = { Q1: 'Open ends', Q2: 'Dangling activities', L2: 'Relationship types and overlap limits', L3: 'Negative lags (leads)', L4: 'Lags on Finish-to-Start links', L5: 'Date constraints', L6: 'Invalid links and loops', L17: 'Duplicate / contradictory links', L8: 'Float above the limit or negative', L9: 'Long durations', L16: 'Critical path' };

function qChecks(q) {
  const rules = S.qk.rules, minor = qkMinor(), G = [];
  const ruleItem = (id, tab) => {
    const c = rules && rules.find(x => x.id === id);
    if (!rules) return { id, title: QK_SHORT[id] || id, st: 'w', val: '…', note: 'Running the rules…', tab };
    if (!c) return null;
    const st = c.status === 'pass' ? 'g' : c.status === 'info' ? 'i' : c.status === 'fail' ? (minor.includes(id) ? 'a' : 'r') : 'i';
    return { id, title: QK_SHORT[id] || c.title, st, val: c.status === 'pass' ? 'Pass' : fmtN(c.count), note: c.summary || '', tab };
  };
  G.push({ name: 'Network logic', tab: 'rel', items: E.QUICK_REL.map(id => ruleItem(id, 'rel')).filter(Boolean) });
  G.push({ name: 'Float and durations', tab: 'float', items: E.QUICK_FLOAT.map(id => ruleItem(id, 'float')).filter(Boolean) });
  // cash flow
  const C = q.cash, L = q.load, cf = [];
  if (C.none) cf.push({ id: 'CF1', title: 'Budget', st: 'r', val: 'None', note: 'No resource carries a budget – pick the cash-flow resource in the Cash flow tab.', tab: 'cash' });
  else {
    if (L && !L.none) {
      const nm = { back: 'Back-loaded', front: 'Front-loaded', mixed: 'Mixed', balanced: 'Balanced' }[L.verdict];
      cf.push({ id: 'CF1', title: 'Loading profile', st: L.verdict === 'balanced' ? 'g' : L.verdict === 'mixed' ? 'a' : 'r', val: nm, note: L.remain + '% of the budget remains after ' + L.timePct + '% of the time.', tab: 'cash' });
      const pk = L.tests.find(t => t.id === 'peak');
      if (pk) cf.push({ id: 'CF2', title: 'Peak month', st: pk.fail ? 'r' : 'g', val: L.peakMult + '×', note: fmtM(L.peakYm) + ' carries SAR ' + fmtN(Math.round(C.peak ? C.peak.cost : 0)) + ' – ' + L.peakPct + '% of the budget (limit ' + pk.limit + '× the average month).', tab: 'cash' });
    }
    const nm = q.over.nonMile, cov = qkPct(nm - C.zeroCostTasks, nm), need = qkNum('qkBudgetCover', 95);
    cf.push({ id: 'CF3', title: 'Budget coverage', st: cov >= need ? 'g' : cov >= need - 15 ? 'a' : 'r', val: cov + '%', note: fmtN(C.zeroCostTasks) + ' of ' + fmtN(nm) + ' activities carry no budget (needed: ' + need + '% covered).', tab: 'cash' });
    const used = q.res.filter(r => C.used.includes(r.id));
    cf.push(used.length > 1 ? { id: 'CF4', title: 'Budget source', st: 'a', val: used.length + ' resources', note: 'The budget adds ' + used.map(r => r.name).join(' + ') + '. Check that one of them is not a progress weight counted twice.', tab: 'cash' }
      : { id: 'CF4', title: 'Budget source', st: 'g', val: 'One resource', note: 'The cash flow uses ' + (used[0] ? used[0].name : '–') + '.', tab: 'cash' });
  }
  G.push({ name: 'Cash flow', tab: 'cash', items: cf });
  // resources
  const m = q.man, lp = qkPct(m.labTasks, m.nonMile), lmin = qkNum('qkLabourMin', 80), mp = [];
  mp.push({ id: 'MP1', title: 'Labour loaded', st: !m.labTasks ? 'r' : lp >= lmin ? 'g' : 'a', val: m.labTasks ? lp + '%' : 'None', note: m.labTasks ? fmtN(m.consNoLab.length) + ' construction activities have no labour (needed: ' + lmin + '% of activities).' : 'No labour is assigned to any activity.', tab: 'man' });
  if (m.labTasks) { let pm = m.months[0]; m.months.forEach(x => { if (x.lab > (pm ? pm.lab : 0)) pm = x; }); mp.push({ id: 'MP2', title: 'Peak labour', st: 'i', val: fmtN(Math.round(m.labPeak)), note: 'People on the busiest day; the monthly average peaks at ' + fmtN(Math.round(pm.lab)) + ' in ' + fmtM(pm.ym) + '.', tab: 'man' }); }
  if (S.cfg.projectType === 'infrastructure') mp.push({ id: 'MP3', title: 'Equipment loaded', st: m.eqTasks ? 'g' : 'r', val: m.eqTasks ? qkPct(m.eqTasks, m.nonMile) + '%' : 'None', note: fmtN(m.consNoEq.length) + ' construction activities have no equipment.', tab: 'man' });
  G.push({ name: 'Resources', tab: 'man', items: mp });
  // out of sequence (v9.75): progress updates only
  if (typeof oosScoreGroup === 'function') { try { const g = oosScoreGroup(); if (g) G.push(g); } catch (e) { console.error(e); } }
  // productivity against the bank (v9.69): counts in the score unless switched off in Settings
  if (typeof pbqRun === 'function' && S.cfg.qkProdTile !== 'no') { try {
    const P = pbqRun(), K = P.kpi, pr = [], base = K.fast + K.slow + K.ok, fp = base ? Math.round(K.fast / base * 100) : 0, fMax = qkNum('qkProdFastMax', 10), gMax = qkNum('qkProdGapMax', 33);
    pr.push({ id: 'PR1', title: 'Quantities matched to the bank', st: K.withQty ? 'i' : 'i', val: K.withQty ? Math.round(K.matched / K.withQty * 100) + '%' : 'None', note: K.withQty ? fmtN(K.matched) + ' of ' + fmtN(K.withQty) + ' activities with quantities found a bank activity.' : 'No quantities in the file (material resources or an activity field) – productivity cannot be checked.', tab: 'prod' });
    if (base) pr.push({ id: 'PR2', title: 'Faster than the bank', st: fp <= fMax ? 'g' : fp <= 2 * fMax ? 'a' : 'r', val: fmtN(K.fast), note: fp + '% of the activities checked against High / Medium rates are faster than the bank allows (limit ' + fMax + '%).', tab: 'prod' });
    const pk = K.pkBank; if (pk && pk.bank && K.labMH) { const gap = Math.round((pk.bank - pk.lab) / pk.bank * 100); pr.push({ id: 'PR3', title: 'Labour at the bank peak', st: gap <= gMax / 2 ? 'g' : gap <= gMax ? 'a' : 'r', val: (gap > 0 ? '−' : '+') + Math.abs(gap) + '%', note: 'In ' + fmtM(pk.ym) + ' the bank needs ' + fmtN(Math.round(pk.bank)) + ' men on the matched activities; ' + fmtN(Math.round(pk.lab)) + ' are loaded (limit −' + gMax + '%).', tab: 'prod' }); }
    if (K.check + K.unit) pr.push({ id: 'PR4', title: 'Quantities or units to check', st: 'a', val: fmtN(K.check + K.unit), note: 'Activities whose quantity or unit looks wrong against the bank (beyond the check limit or a unit that does not fit).', tab: 'prod' });
    G.push({ name: 'Productivity', tab: 'prod', items: pr });
  } catch (e) { console.error(e); } }
  // codes
  const cd = q.codes, cp = qkPct(cd.any, q.over.tasks), ac = [];
  ac.push({ id: 'AC1', title: 'Activities coded', st: cd.noTypes || !cd.any ? 'r' : cd.any === q.over.tasks ? 'g' : cp >= 90 ? 'a' : 'r', val: cd.noTypes ? 'None' : cp + '%', note: cd.noTypes ? 'No activity code types are defined.' : fmtN(cd.any) + ' of ' + fmtN(q.over.tasks) + ' activities carry at least one code.', tab: 'codes' });
  if (!cd.noTypes) { const low = cd.types.filter(t => t.pct < 50); ac.push({ id: 'AC2', title: 'Code types', st: 'i', val: String(cd.types.length), note: low.length ? low.length + ' type(s) cover under half of the activities: ' + low.slice(0, 3).map(t => t.name).join(', ') + (low.length > 3 ? '…' : '') + '.' : 'Every code type covers at least half of the activities.', tab: 'codes' }); }
  G.push({ name: 'Activity codes', tab: 'codes', items: ac });
  // calendars
  const cl = q.cal, miss = cl.rows ? cl.rows.filter(r => r.hsMiss > 0).length : 0, ca = [];
  ca.push({ id: 'CA1', title: 'Calendar per category', st: cl.wrong ? 'r' : 'g', val: cl.wrong ? fmtN(cl.wrong) : 'Pass', note: cl.wrong ? fmtN(cl.wrong) + ' activities are on a calendar whose working week does not match their category.' : 'Every category uses the expected working week.', tab: 'cal' });
  ca.push({ id: 'CA2', title: 'Public holidays', st: cl.holGaps ? 'r' : 'g', val: cl.holGaps ? miss + ' of ' + cl.used.length : 'Pass', note: cl.holGaps ? miss + ' of ' + cl.used.length + ' calendars in use still work on public holidays (' + cl.holGaps + ' gap(s)).' + (cl.approxEid ? ' Eid dates are approximate.' : '') : 'All public holidays are set as non-working.', tab: 'cal' });
  G.push({ name: 'Calendars', tab: 'cal', items: ca });
  G.forEach(g => { const s = g.items.map(i => i.st); g.st = s.includes('r') ? 'r' : s.includes('w') ? 'w' : s.includes('a') ? 'a' : 'g'; });
  return G;
}

function qScore(G) {
  const all = G.flatMap(g => g.items), n = k => all.filter(i => i.st === k).length;
  const r = n('r'), a = n('a'), g = n('g'), w = n('w'), tot = r + a + g;
  const score = tot ? Math.round(100 * (g + 0.5 * a) / tot) : 0, good = qkNum('qkScoreGood', 80), fair = qkNum('qkScoreFair', 60);
  const verdict = w ? 'Checking…' : score >= good && !r ? 'Acceptable' : score >= fair ? 'Acceptable with comments' : 'Revise before acceptance';
  const vst = w ? 'w' : score >= good && !r ? 'g' : score >= fair ? 'a' : 'r';
  const fix = all.filter(i => i.st === 'r').sort((x, y) => { const px = QK_PRIO.indexOf(x.id), py = QK_PRIO.indexOf(y.id); return (px < 0 ? 99 : px) - (py < 0 ? 99 : py); }).slice(0, Math.max(1, Math.min(10, qkNum('qkFixFirst', 5))));
  return { r, a, g, w, score, verdict, vst, fix, all };
}

/* ---------- charts for the overview ---------- */
const QK_COL = { r: '#c0392b', a: '#d98a1c', g: '#2e8b57', i: '#4a6fa5', w: '#8a95a6' };
const qLabSVG = (q, w) => qBarSVG(q.man.months, [{ key: 'lab', color: '#4a6fa5', label: 'Labour – average people per working day' }], null, { w: w || 1060, h: w ? 330 : 300, fmt: v => v >= 100 ? fmtN(Math.round(v)) : String(Math.round(v * 10) / 10), lab: v => fmtN(Math.round(v)) });
function qFloatBins(q) {
  const lim = +S.cfg.floatLimit || 60, T = S.M.tasks.filter(t => !t.isMile && t.type !== 'TT_LOE' && t.type !== 'TT_WBS' && t.status !== 'TK_Complete' && t.tfCal != null);
  const half = Math.max(2, Math.round(lim / 2)), B = [['Negative', -Infinity, -1e-6, '#c0392b'], ['0', -1e-6, 0.5, '#1b2a41'], ['1–10', 0.5, 10.5, '#0b7a75'], ['11–' + half, 10.5, half + .5, '#0b7a75'], [(half + 1) + '–' + lim, half + .5, lim + .5, '#0b7a75'], [(lim + 1) + '–' + 2 * lim, lim + .5, 2 * lim + .5, '#d98a1c'], ['> ' + 2 * lim, 2 * lim + .5, Infinity, '#c0392b']];
  return { lim, n: T.length, bins: B.map(([l, a, b, c]) => ({ l, c, v: T.filter(t => t.tfCal > a && t.tfCal <= b).length })) };
}
function qFloatSVG(q, W, H) {
  const F = qFloatBins(q); W = W || 1060; H = H || 300; const L = 60, R = 16, T = 30, B = 56, iw = W - L - R, ih = H - T - B, n = F.bins.length, mx = Math.max(1, ...F.bins.map(b => b.v)), bw = iw / n;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let i = 0; i <= 4; i++) { const y = T + ih - ih * i / 4; s += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e3e8ee"/><text x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#5b6b7b">${fmtN(Math.round(mx * i / 4))}</text>`; }
  F.bins.forEach((b, i) => { const h = ih * b.v / mx, x = L + i * bw + bw * .18, w = bw * .64, y = T + ih - h;
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${b.c}"><title>${b.l} days: ${fmtN(b.v)} activities</title></rect>`;
    s += `<text x="${(x + w / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="#1b2a41" font-weight="600">${fmtN(b.v)}${F.n ? ' · ' + Math.round(b.v / F.n * 100) + '%' : ''}</text><text x="${(x + w / 2).toFixed(1)}" y="${H - B + 20}" text-anchor="middle" fill="#5b6b7b">${b.l}</text>`; });
  const xl = L + 5 * bw; s += `<line x1="${xl.toFixed(1)}" x2="${xl.toFixed(1)}" y1="${T - 8}" y2="${T + ih}" stroke="#c0392b" stroke-dasharray="5 4"/><text x="${(xl + 5).toFixed(1)}" y="${T - 12}" fill="#c0392b" font-weight="700">limit ${F.lim} days</text>`;
  s += `<text x="${L}" y="${H - 8}" fill="#5b6b7b">Total float of open activities, calendar days (${fmtN(F.n)} activities)</text>`;
  return s + '</svg>';
}

/* ---------- overview (scorecard) ---------- */
function qOver(q) {
  const G = qChecks(q), SC = qScore(G), O = q.over, C = q.cash;
  const dot = st => `<span class="qk-dot ${st}"></span>`, R2 = 2 * Math.PI * 52;
  const ring = `<svg width="124" height="124" viewBox="0 0 124 124" aria-label="Score ${SC.score} of 100"><circle cx="62" cy="62" r="52" fill="none" stroke="var(--chip)" stroke-width="12"/><circle cx="62" cy="62" r="52" fill="none" stroke="${QK_COL[SC.vst]}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(R2 * SC.score / 100).toFixed(1)} ${R2.toFixed(1)}" transform="rotate(-90 62 62)"/><text x="62" y="70" text-anchor="middle" font-size="30" font-weight="700" fill="currentColor">${SC.w ? '…' : SC.score}</text></svg>`;
  const score = `<section class="card qk-score">${ring}<div><div class="qk-lbl">Baseline health</div><h2 class="qk-verd" style="color:${QK_COL[SC.vst]}">${SC.verdict}</h2><div class="qk-cnt"><span>${dot('r')}${SC.r} fail</span><span>${dot('a')}${SC.a} review</span><span>${dot('g')}${SC.g} pass</span></div>
    <p class="qk-note">Score = pass + half of review, over all graded checks. Limits in <a href="#" data-go="setup">Project setup</a>.</p></div></section>`;
  const f = (l, v) => `<div><span class="qk-lbl">${l}</span><b>${v}</b></div>`;
  const glance = `<section class="card qk-glance"><div class="qk-lbl" style="margin-bottom:10px">Schedule at a glance</div><div class="qk-facts">${f('Activities', fmtN(O.nonMile))}${f('Milestones', fmtN(O.miles))}${f('Links', fmtN(O.links))}${f('Links / activity', q.rel.perAct.toFixed(2))}
    ${f('Start', esc(E.fmtDate(O.start)))}${f('Finish', esc(E.fmtDate(O.finish)))}${f('Data date', esc(E.fmtDate(O.dataDate)))}${f('Budget', C.none ? '–' : 'SAR ' + qkMoney(C.total))}</div></section>`;
  const fix = `<section class="card qk-fix"><div class="qk-lbl">Fix first · the ${SC.fix.length || ''} most serious</div>${SC.fix.length ? `<ol>${SC.fix.map((c, i) => `<li><button data-qtab="${c.tab}"><span class="qk-n">${i + 1}</span><span class="qk-ft"><b>${esc(c.title)}</b> <small>${esc(c.id)}</small><em>${esc(c.note)}</em></span><strong>${esc(c.val)}</strong></button></li>`).join('')}</ol>` : SC.w ? '<p class="hint">Running the rules…</p>' : '<p class="ok" style="margin:10px 0 0"><b>No check fails.</b> See the areas below for items to review.</p>'}</section>`;
  const cash = `<section class="card qk-cash"><div class="qk-lbl">Cash flow · budgeted cost by month and cumulative % ${C.none ? '' : '· ' + esc(qkCashName(q))}</div>${C.none ? '<p class="bad">No budget found – choose the cash-flow resource in the <a href="#" data-qtab="cash">Cash flow</a> tab.</p>' : `<div class="qk-chart">${qCashSVG(q, 900, 330)}</div>`}</section>`;
  const tiles = G.map(g => `<section class="card qk-tile ${g.st}"><button class="qk-th" data-qtab="${g.tab}"><h3>${esc(g.name)}</h3><span class="qk-pill ${g.st}">${({ r: 'Action needed', a: 'Review', g: 'Good', w: 'Checking…' })[g.st]}</span></button>
    ${g.items.map(c => `<button class="qk-row" data-qtab="${c.tab}" title="${esc(c.note)}">${dot(c.st)}<span>${esc(c.title)}</span><b class="${c.st}">${esc(c.val)}</b></button>`).join('')}</section>`).join('');
  const labC = q.man.labTasks ? `<section class="card"><div class="qk-lbl">Labour · average people per working day</div><div class="qk-chart">${qLabSVG(q, 640)}</div></section>` : `<section class="card"><div class="qk-lbl">Labour</div><p class="bad">No labour assigned.</p></section>`;
  const fltC = `<section class="card"><div class="qk-lbl">Total float · open activities</div><div class="qk-chart">${qFloatSVG(q, 640, 330)}</div></section>`;
  return `<div class="qk-hero">${score}${glance}${fix}${cash}</div><div class="qk-tiles">${tiles}</div><div class="qk-charts">${labC}${fltC}</div>
  <p class="hint">Rules and limits (float, lags, calendar rules per category, holidays, the score) come from <b>Project setup</b>; defaults apply if you have not changed them. Categories are read from the WBS names – <a href="#" data-go="confirm">change them in Confirmations</a>.</p>`;
}
const qkMoney = v => v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : fmtN(Math.round(v));
const qkCashName = q => { const u = q.res.filter(r => q.cash.used.includes(r.id)); return u.length === 1 ? u[0].name : u.length ? u.length + ' resources combined' : 'no resource'; };

/* ---------- float & durations tab ---------- */
function qFloat(q) {
  const F = qFloatBins(q), b = F.bins, rules = S.qk.rules;
  let h = `<section class="card"><h2>Total float <small>open activities, calendar days · limit ${F.lim} days (Project setup)</small></h2>
  <div class="kv"><span>Open activities <b>${fmtN(F.n)}</b></span><span>Negative float <b class="${b[0].v ? 'bad' : ''}">${fmtN(b[0].v)}</b></span><span>Zero float <b>${fmtN(b[1].v)}</b></span><span>Above the limit <b class="${b[5].v + b[6].v ? 'bad' : ''}">${fmtN(b[5].v + b[6].v)} · ${qkPct(b[5].v + b[6].v, F.n)}%</b></span></div>
  <div class="qk-chart" style="margin-top:10px">${qFloatSVG(q)}</div><div class="actions"><button class="btn sm" data-qx="floatpng">Download chart (PNG)</button></div>
  <p class="hint">A large share of activities above the limit usually means missing successors: the work is not tied to what it really drives. The float and duration limits are set in <a href="#" data-go="setup">Project setup</a>.</p></section>`;
  if (!rules) return h + `<section class="card"><p class="hint">Running the float and duration rules…</p></section>`;
  rules.filter(x => E.QUICK_FLOAT.includes(x.id)).forEach(c => h += qRuleCard(c));
  return h;
}

/* ---------- cash flow: pick the resource that makes the cash flow ---------- */
function qCashPick(q) {
  const C = q.cash, cand = q.res.filter(r => r.cost > 0 || r.qty > 0), used = q.res.filter(r => C.used.includes(r.id));
  const cur = used.length === 1 ? used[0].id : used.length ? 'mix' : '';
  const opt = r => `<option value="${esc(r.id)}" ${cur === r.id ? 'selected' : ''}>${esc(r.name)} · ${esc(r.typeName || 'untyped')} · ${r.cost > 0 ? 'SAR ' + qkMoney(r.cost) : fmtN(Math.round(r.qty)) + ' units'}${r.isProgress ? ' · progress weight' : ''}</option>`;
  const u1 = used.length === 1 ? used[0] : null, meas = u1 ? u1.measure : '';
  const def = String(S.cfg.qkCashRes || '').trim();
  let h = `<section class="card qk-pick"><h2>Cash flow based on</h2><div class="qk-pickrow">
    <label class="f"><span>Resource</span><select data-qpick="1">${cur === '' ? '<option value="" selected>– none –</option>' : ''}${cur === 'mix' ? '<option value="mix" selected>Several resources combined (see the table below)</option>' : ''}${cand.map(opt).join('')}</select></label>
    <label class="f"><span>Read the budget from</span><select data-qpickm="1" ${u1 ? '' : 'disabled'}><option value="cost" ${meas === 'cost' ? 'selected' : ''} ${u1 && !(u1.cost > 0) ? 'disabled' : ''}>Budgeted cost</option><option value="units" ${meas === 'units' ? 'selected' : ''} ${u1 && !(u1.qty > 0) ? 'disabled' : ''}>Units, read as SAR</option></select></label>
    <div class="f"><span>&nbsp;</span>${u1 ? (def && u1.name.toLowerCase() === def.toLowerCase() ? '<span class="ok" style="font-size:13px;padding:8px 0">✓ Default for new files</span>' : `<button class="btn sm" data-qpickdef="1">Use this resource for new files</button>`) : ''}</div></div>`;
  if (used.length > 1) h += `<p class="bad" style="margin:10px 0 0"><b>The budget adds ${used.length} resources:</b> ${used.map(r => esc(r.name) + ' (SAR ' + qkMoney(r.measure === 'cost' ? r.cost : r.qty) + ')').join(' + ')}. If one of them is a progress weight, the budget is counted twice – pick one resource above.</p>`;
  const pw = q.res.filter(r => r.isProgress);
  if (pw.length) h += `<p class="hint">${pw.map(r => '<b>' + esc(r.name) + '</b>').join(', ')} is the progress-weight resource. It is left out of the cash flow and the manpower unless you pick it here. The name pattern is set in <a href="#" data-go="setup">Project setup</a>.</p>`;
  if (def && !q.res.some(r => r.name.toLowerCase().includes(def.toLowerCase()))) h += `<p class="hint">The default cash-flow resource “${esc(def)}” (Project setup) is not in this file, so the tool chose automatically.</p>`;
  return h + `</section>`;
}
document.addEventListener('change', e => {
  const el = e.target; if (!S.qk || !S.qk.q) return;
  if (el.dataset.qpick) { const id = el.value; if (!id || id === 'mix') return; const r = S.qk.q.res.find(x => String(x.id) === id); if (!r) return;
    S.qk.measure = {}; S.qk.q.res.forEach(x => S.qk.measure[x.id] = 'exclude'); S.qk.measure[r.id] = r.cost > 0 ? 'cost' : 'units'; qCompute(); qRenderTab(); toast('Cash flow now based on ' + r.name, 'ok'); }
  if (el.dataset.qpickm) { const r = S.qk.q.res.find(x => S.qk.q.cash.used.includes(x.id)); if (!r) return; S.qk.q.res.forEach(x => { if (S.qk.measure[x.id] == null) S.qk.measure[x.id] = x.measure; }); S.qk.measure[r.id] = el.value; qCompute(); qRenderTab(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-qpickdef]'); if (!b || !S.qk.q) return;
  const r = S.qk.q.res.find(x => S.qk.q.cash.used.includes(x.id)); if (!r) return;
  S.cfg.qkCashRes = r.name; autosave(); qRenderTab(); toast('New files will use ' + r.name + ' for the cash flow (Project setup)', 'ok');
});
