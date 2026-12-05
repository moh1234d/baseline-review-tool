/* ===== APP PART 39 (v9.57): Quick review > Build sequence > Network view =====
   A – the expected chain of one place (floor and zone): the steps of the sequence rules as boxes in their normal order, each arrow coloured
       by what the baseline does there (in order / no link / starts too early / unusual link), with the findings of the place underneath.
   C – trace logic around one activity: its predecessors and successors in the baseline, plus the ones a rule expects but the baseline does
       not have (dashed red), walked by clicking. Data: qStruct() rows (step, floor, zone) and the rule results of qSeqRes(). */
const QN_INT = ['fffloor', 'block', 'ffsupp', 'ffwall', 'firstfix', 'ptest', 'doorframe', 'plaster', 'waterproof', 'screed', 'walltile', 'ceil', 'putty', 'paintFirst', 'secondfix', 'secwire', 'secboard', 'floortile', 'skirtT', 'skirtW', 'paintFinal', 'doorjoin', 'finalfix', 'clean'];
const QN_FAC = ['extblock', 'extplaster', 'facadewp', 'openwp', 'cwanchor', 'cladbrkt', 'cladins', 'cw', 'fcfire', 'acp', 'facade', 'wsealant', 'fwtest'];
const QN_COL = { ok: '#2e8b57', missing: '#c0392b', overlap: '#d98a1c', relation: '#4a6fa5', none: '#aab4c0' };
const QN_LBL = { ok: 'In order', missing: 'No link', overlap: 'Starts too early', relation: 'Unusual link', none: 'Other order (no rule)' };
const qnKey = (st, o) => o.f ? (o.loc || '(no building)') + ' | ' + o.f.label + (st.zoneSystem || !o.z ? '' : ' | ' + o.z) : null;
function qnData() {
  const st = qStruct(), R = qSeqRes(); if (S.qk.qn && S.qk.qn.st === st && S.qk.qn.R === R) return S.qk.qn;
  const places = new Map();
  for (const o of st.rows) { if (!o.step) continue; const k = qnKey(st, o); if (!k) continue; let p = places.get(k); if (!p) places.set(k, p = { key: k, rows: [], steps: new Map(), n: 0 }); p.rows.push(o); let a = p.steps.get(o.step); if (!a) p.steps.set(o.step, a = []); a.push(o); }
  /* findings per place (floor-level rules), and which rules apply per step pair */
  const rules = R.rules.filter(x => x.on);
  for (const x of rules) for (const i of x.items) { const k = String(i.g); for (const [pk, p] of places) if (k === pk || k.startsWith(pk + ' | ')) { (p.items = p.items || []).push({ rid: x.rule.id, i }); p.n++; } }
  const list = [...places.values()].filter(p => p.steps.size >= 2).sort((a, b) => { const pa = a.key.split(' | '), pb = b.key.split(' | '); return (pa[0] || '').localeCompare(pb[0] || '') || qscOrd(pa[1] || '') - qscOrd(pb[1] || '') || a.key.localeCompare(b.key); });
  return (S.qk.qn = { st, R, rules, list, byKey: new Map(list.map(p => [p.key, p])), lab: new Map(R.steps.map(s => [s[0], s[1]])) });
}
/* status of a rule in one place: the worst warning, or ok */
function qnStatus(D, p, rule) { const its = (p.items || []).filter(x => x.rid === rule.id).map(x => x.i.type); return its.includes('missing') ? 'missing' : its.includes('overlap') ? 'overlap' : its.includes('relation') ? 'relation' : 'ok'; }
const qnRulesFor = (D, a, b) => D.rules.filter(x => x.rule.pred.includes(a) && x.rule.succ.includes(b) && x.rule.scope !== 'building' && x.rule.scope !== 'package');
const qnShort = n => String(n || '').replace(/^\s*[^/]{0,24}floor\s*\/\s*(zone [^/]+\/)?\s*/i, '').trim();
function qnChainSvg(D, p, order, title) {
  const steps = order.filter(s => p.steps.has(s)); if (steps.length < 2) return '';
  const per = 5, W = 196, H = 84, GX = 38, GY = 92, top = 46, rows = Math.ceil(steps.length / per), VW = per * W + (per - 1) * GX + 40, VH = top + rows * H + (rows - 1) * GY + 70;
  const pos = new Map(); steps.forEach((s, i) => { const r = Math.floor(i / per), c = i % per, cc = r % 2 ? per - 1 - c : c; pos.set(s, [20 + cc * (W + GX), top + r * (H + GY)]); });
  const span = a => { let x = Infinity, y = -Infinity; for (const o of a) { if (o.a != null && o.a < x) x = o.a; if (o.e != null && o.e > y) y = o.e; } return [x, y]; };
  const d = v => v === Infinity || v === -Infinity ? '–' : E.fmtDate(v);
  const sel = S.qk.qnStep, out = [`<svg class="qn-svg" viewBox="0 0 ${VW} ${VH}" width="100%" preserveAspectRatio="xMinYMin meet" xmlns="http://www.w3.org/2000/svg" font-family="inherit"><defs>${Object.entries(QN_COL).map(([k, c]) => `<marker id="qn-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`).join('')}</defs><text x="20" y="22" font-size="12" font-weight="700" fill="var(--mut)" letter-spacing="1">${esc(title.toUpperCase())}</text>`];
  const pill = (x, y, st, t) => `<g class="qn-pill" data-qnrule="${esc(t)}"><rect x="${x - 21}" y="${y - 9}" width="42" height="17" rx="8.5" fill="${QN_COL[st]}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">${esc(t)}</text></g>`;
  const line = (a, b, st, lab, thin) => {
    const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b); let A, B;
    if (y1 === y2) { A = x2 > x1 ? [x1 + W, y1 + H / 2] : [x1, y1 + H / 2]; B = x2 > x1 ? [x2, y2 + H / 2] : [x2 + W, y2 + H / 2]; } else { A = [x1 + W / 2, y1 + H]; B = [x2 + W / 2, y2]; }
    out.push(`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${QN_COL[st]}" stroke-width="${thin ? 1.6 : 3}" ${st === 'missing' ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#qn-${st})"/>`);
    if (lab) out.push(pill((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 12, st, lab));
  };
  const curve = (a, b, st, lab, k) => {
    const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b), dash = st === 'missing' ? 'stroke-dasharray="6 5"' : '';
    if (y1 !== y2) { const ax = x1 + 30, ay = y1 + H, bx = x2 + W - 30, by = y2; out.push(`<path d="M${ax},${ay} C${ax},${ay + 55} ${bx},${by - 55} ${bx},${by}" fill="none" stroke="${QN_COL[st]}" stroke-width="2.6" ${dash} marker-end="url(#qn-${st})"/>`); out.push(pill((ax + bx) / 2, (ay + by) / 2, st, lab)); return; }
    const up = Math.floor(steps.indexOf(a) / per) === 0, sy = up ? y1 : y1 + H, cy = up ? y1 - 34 - (k % 2) * 10 : y1 + H + 34 + (k % 2) * 10, ax = x1 + W / 2 + (k % 3 - 1) * 14, bx = x2 + W / 2 - (k % 3 - 1) * 14;
    out.push(`<path d="M${ax},${sy} C${ax},${cy} ${bx},${cy} ${bx},${sy}" fill="none" stroke="${QN_COL[st]}" stroke-width="2.6" ${dash} marker-end="url(#qn-${st})"/>`); out.push(pill((ax + bx) / 2, (sy + cy) / 2 + (up ? 6 : 8), st, lab));
  };
  const done = new Set();
  for (let i = 0; i + 1 < steps.length; i++) { const a = steps[i], b = steps[i + 1], rs = qnRulesFor(D, a, b); if (rs.length) { const st = rs.map(x => qnStatus(D, p, x.rule)).sort((u, v) => ['missing', 'overlap', 'relation', 'ok'].indexOf(u) - ['missing', 'overlap', 'relation', 'ok'].indexOf(v))[0]; line(a, b, st, rs.map(x => x.rule.id).join('/'), false); rs.forEach(x => done.add(x.rule.id + a + b)); } else line(a, b, 'none', '', true); }
  let k = 0; for (const x of D.rules) { if (x.rule.scope === 'building' || x.rule.scope === 'package') continue; for (const a of x.rule.pred) for (const b of x.rule.succ) { if (a === b || !pos.has(a) || !pos.has(b) || done.has(x.rule.id + a + b) || Math.abs(steps.indexOf(a) - steps.indexOf(b)) < 2) continue; const st = qnStatus(D, p, x.rule); if (st === 'ok') continue; done.add(x.rule.id + a + b); curve(a, b, st, x.rule.id, k++); } }
  for (const s of steps) {
    const [x, y] = pos.get(s), a = p.steps.get(s), [s0, s1] = span(a), first = a.slice().sort((u, v) => (u.a || 0) - (v.a || 0))[0], on = sel === s;
    out.push(`<g class="qn-node" data-qnstep="${esc(s)}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10" fill="var(--surface)" stroke="${on ? 'var(--accent)' : 'var(--line)'}" stroke-width="${on ? 2.5 : 1}"/><path d="M${x},${y + 22} V${y + 10} a10,10 0 0 1 10,-10 H${x + W - 10} a10,10 0 0 1 10,10 V${y + 22} Z" fill="#1b2a41"/>`
      + `<text x="${x + 10}" y="${y + 15}" fill="#fff" font-size="10.5" font-weight="700">${esc((D.lab.get(s) || s).toUpperCase().slice(0, 26))}${a.length > 1 ? ' · ' + a.length : ''}</text>`
      + `<text x="${x + 10}" y="${y + 39}" font-size="12" font-weight="600" fill="var(--ink)">${esc(qnShort(first.t.name).slice(0, 30))}</text>`
      + `<text x="${x + 10}" y="${y + 55}" font-size="11" fill="var(--mut)">${esc(String(first.t.code || '').slice(-18))}${a.length > 1 ? ' + ' + (a.length - 1) + ' more' : ''}</text>`
      + `<text x="${x + 10}" y="${y + 71}" font-size="11" fill="var(--mut)">${d(s0)} → ${d(s1)}</text></g>`);
  }
  out.push('</svg>'); return out.join('');
}
/* C – trace logic around one activity */
function qnTrace(D, p, t) {
  const st = D.st, byId = new Map(st.rows.map(o => [o.t.id, o])), me = byId.get(t.id), place = p ? p.key : (me ? qnKey(st, me) : null);
  const lag = l => (l.lagWd ? (l.lagWd > 0 ? '+' : '') + fmtN(Math.round(l.lagWd * 10) / 10) : '+0');
  const box = (o, tt, badge, col, sub, ghost) => `<button class="qn-box ${ghost ? 'ghost' : ''}" data-qnfocus="${esc(tt.id)}" style="border-color:${col}"><span class="qn-b" style="color:${col}">${esc(badge)}</span><b>${esc(qnShort(tt.name))}</b><span class="mut">${esc(tt.code || '')} · ${o && o.a != null ? E.fmtDate(o.a) + ' → ' + E.fmtDate(o.e) : ''}</span>${sub ? `<span class="mut">${esc(sub)}</span>` : ''}</button>`;
  const exp = (side) => {   // what a rule expects on this side, in the same place, and is not linked
    if (!me || !me.step || !p) return [];
    const res = [], links = side === 'pre' ? t.pre.map(l => l.from.id) : t.succ.map(l => l.to.id), linked = new Set(links);
    for (const x of D.rules) { const r = x.rule; if (r.scope === 'building' || r.scope === 'package') continue; const mine = side === 'pre' ? r.succ : r.pred, other = side === 'pre' ? r.pred : r.succ; if (!mine.includes(me.step)) continue;
      for (const s of other) { if (s === me.step) continue; const a = p.steps.get(s); if (!a || !a.length || a.some(o => linked.has(o.t.id))) continue;
        const o = side === 'pre' ? a.slice().sort((u, v) => (v.e || 0) - (u.e || 0))[0] : a.slice().sort((u, v) => (u.a || 0) - (v.a || 0))[0]; res.push({ o, r, s }); } }
    return res;
  };
  const pre = t.pre.slice(0, 10), suc = t.succ.slice(0, 10), eP = exp('pre'), eS = exp('suc');
  const inPl = tt => { const o = byId.get(tt.id); return o && place && qnKey(st, o) === place; };
  const L = eP.map(x => box(x.o, x.o.t, 'EXPECTED BY ' + x.r.id + ' · NO LINK', QN_COL.missing, (D.lab.get(x.s) || x.s) + ' should come before', true)).join('')
    + pre.map(l => box(byId.get(l.from.id), l.from, l.type + lag(l) + (inPl(l.from) ? '' : ' · other place'), inPl(l.from) ? QN_COL.ok : QN_COL.none, '', false)).join('') + (t.pre.length > 10 ? `<div class="mut">+ ${t.pre.length - 10} more</div>` : '') + (!t.pre.length && !eP.length ? '<div class="mut">No predecessor.</div>' : '');
  const Rr = eS.map(x => box(x.o, x.o.t, 'EXPECTED BY ' + x.r.id + ' · NO LINK', QN_COL.missing, (D.lab.get(x.s) || x.s) + ' should come after', true)).join('')
    + suc.map(l => box(byId.get(l.to.id), l.to, l.type + lag(l) + (inPl(l.to) ? '' : ' · other place'), inPl(l.to) ? QN_COL.ok : QN_COL.none, '', false)).join('') + (t.succ.length > 10 ? `<div class="mut">+ ${t.succ.length - 10} more</div>` : '') + (!t.succ.length && !eS.length ? '<div class="mut">No successor.</div>' : '');
  const trail = (S.qk.qnTrail || []).map(id => { const o = byId.get(id); return o ? `<button class="qsc-f ${id === t.id ? 'on' : ''}" data-qnfocus="${esc(id)}">${esc((D.lab.get(o.step) || '') || qnShort(o.t.name).slice(0, 18))}</button>` : ''; }).join('<span class="mut">›</span>');
  return `<section class="card qn-trace"><div class="qn-th"><b>Trace logic</b><span class="mut">click any box to move to it · dashed red = a link the sequence rules expect but the baseline does not have</span><button class="btn" data-qnclose="1">Close</button></div>
    <div class="qn-cols"><div><div class="qk-lbl">Predecessors</div>${L}</div>
    <div class="qn-me"><div class="qk-lbl" style="color:#7fd4cf">${esc((D.lab.get(me && me.step) || 'Selected activity').toUpperCase())}${place ? ' · ' + esc(qscPlace(place)) : ''}</div><b>${esc(qnShort(t.name))}</b><span>${esc(t.code || '')}</span><span>${me && me.a != null ? E.fmtDate(me.a) + ' → ' + E.fmtDate(me.e) : ''}</span>${eP.length + eS.length ? `<span class="qn-warn">${eP.length + eS.length} expected link${eP.length + eS.length > 1 ? 's' : ''} missing</span>` : '<span style="color:#9fe0b8">The rules find no missing link here</span>'}</div>
    <div><div class="qk-lbl">Successors</div>${Rr}</div></div>${trail ? `<div class="qn-trail"><span class="mut">Trail</span> ${trail}</div>` : ''}</section>`;
}
function qnView() {
  const D = qnData(); if (!D.list.length) return `<section class="card"><p>No place with two or more sequence steps was found (floors are needed for this view). Check the floor detection under “Detection, settings and rule editor”.</p></section>`;
  if (!S.qk.qnPlace || !D.byKey.has(S.qk.qnPlace)) S.qk.qnPlace = D.list.slice().sort((a, b) => b.n - a.n)[0].key;
  const p = D.byKey.get(S.qk.qnPlace), idx = D.list.indexOf(p), all = qscAll().filter(i => i.g === p.key || String(i.g).startsWith(p.key + ' | '));
  const opts = D.list.map(x => `<option value="${esc(x.key)}" ${x === p ? 'selected' : ''}>${esc(qscPlace(x.key))}${x.n ? ' · ' + x.n + ' to check' : ''}</option>`).join('');
  const leg = ['ok', 'missing', 'overlap', 'relation', 'none'].map(k => `<span><i style="border-color:${QN_COL[k]};${k === 'missing' ? 'border-top-style:dashed' : ''}${k === 'none' ? 'border-top-width:1.5px' : ''}"></i>${QN_LBL[k]}</span>`).join('');
  const chains = qnChainSvg(D, p, QN_INT, 'Inside the floor') + qnChainSvg(D, p, QN_FAC, 'Facade');
  const stepActs = S.qk.qnStep && p.steps.get(S.qk.qnStep) ? `<div class="qn-acts"><span class="qk-lbl">${esc(D.lab.get(S.qk.qnStep) || S.qk.qnStep)} · ${p.steps.get(S.qk.qnStep).length} activit${p.steps.get(S.qk.qnStep).length === 1 ? 'y' : 'ies'} – pick one to trace its logic</span><div>${p.steps.get(S.qk.qnStep).slice().sort((a, b) => (a.a || 0) - (b.a || 0)).map(o => `<button class="qsc-f" data-qnfocus="${esc(o.t.id)}">${esc(qnShort(o.t.name).slice(0, 44))} <small class="mut">${o.a != null ? E.fmtDate(o.a) : ''}</small></button>`).join('')}</div></div>` : '<p class="hint" style="margin:6px 0 0">Click a box to list its activities, then pick one to trace its logic.</p>';
  const lines = all.map(i => `<div class="qn-ln"><b>${esc(i.rid)}</b><span><span class="qsc-pl" style="color:${QSC[i.type][1]};border-color:${QSC[i.type][1]}">${QSC[i.type][0]}</span></span><span>${esc(i.text)}</span></div>`).join('');
  const focus = S.qk.qnFocus && D.st.M.tasks.find(t => t.id === S.qk.qnFocus);
  return `<section class="card qn"><div class="qn-head"><div><span class="qk-lbl">Place</span><select data-qnplace="1">${opts}</select></div><div><button class="btn" data-qnmove="-1" ${idx <= 0 ? 'disabled' : ''}>◂ Previous</button> <button class="btn" data-qnmove="1" ${idx >= D.list.length - 1 ? 'disabled' : ''}>Next ▸</button></div></div>
    <p class="hint" style="margin:4px 0 8px">The steps of this place in their normal order. Each arrow is coloured by what the baseline does here; the label is the sequence rule. Curved arrows are rules between steps further apart.</p>
    ${chains || '<p class="hint">Only one sequence step was found in this place.</p>'}<div class="qn-leg">${leg}</div>${stepActs}</section>
    ${focus ? qnTrace(D, p, focus) : ''}
    <section class="card"><b>What to check here (${all.length})</b>${lines || '<p class="hint">No warning in this place.</p>'}<p class="hint" style="margin-top:8px">Tick these in the checklist view to add them to the comment sheet.</p></section>`;
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest || S.step !== 'quick' || S.qk.tab !== 'seq') return; let b;
  if ((b = t.closest('[data-sqview]'))) { S.qk.sqView = b.dataset.sqview; qRenderTab(); }
  else if ((b = t.closest('[data-sqnet]'))) { e.preventDefault(); S.qk.sqView = 'net'; S.qk.qnPlace = b.dataset.sqnet; S.qk.qnStep = null; S.qk.qnFocus = null; S.qk.qnTrail = []; qRenderTab(); window.scrollTo(0, 0); }
  else if ((b = t.closest('[data-qnmove]'))) { const D = qnData(), i = D.list.findIndex(x => x.key === S.qk.qnPlace) + +b.dataset.qnmove; if (D.list[i]) { S.qk.qnPlace = D.list[i].key; S.qk.qnStep = null; S.qk.qnFocus = null; S.qk.qnTrail = []; qRenderTab(); } }
  else if ((b = t.closest('[data-qnstep]'))) { S.qk.qnStep = S.qk.qnStep === b.dataset.qnstep ? null : b.dataset.qnstep; qRenderTab(); }
  else if ((b = t.closest('[data-qnfocus]'))) { const id = b.dataset.qnfocus; S.qk.qnFocus = id; const tr = S.qk.qnTrail = (S.qk.qnTrail || []).filter(x => x !== id); tr.push(id); if (tr.length > 8) tr.shift(); qRenderTab(); const el = document.querySelector('.qn-trace'); if (el) el.scrollIntoView({ block: 'nearest' }); }
  else if (t.closest('[data-qnclose]')) { S.qk.qnFocus = null; S.qk.qnTrail = []; qRenderTab(); }
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.qnplace && S.step === 'quick') { S.qk.qnPlace = el.value; S.qk.qnStep = null; S.qk.qnFocus = null; S.qk.qnTrail = []; qRenderTab(); } });
