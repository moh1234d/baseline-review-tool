/* ===== APP PART 36: Quick review > Build sequence, visual page (v9.47). The detection tables, settings and rule editor of v5.10 (qSeqOld) sit in a collapsed section at the bottom. ===== */
const QS_COL = ['#0b7a75', '#c58a1b', '#4a6fa5', '#b4412f', '#7a5ea8', '#6b8f3a', '#d0679d', '#3d8fa8', '#8a6d5a', '#1b2a41'];
const QS_STAGE = { engineering: ['Engineering', '#4a6fa5'], procurement: ['Procurement', '#c58a1b'], construction: ['Construction', '#0b7a75'], closeout: ['Close-out', '#7a5ea8'], general: ['General', '#8a95a6'] };
const qsD = d => { const x = new Date(d * 864e5), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return String(x.getUTCDate()).padStart(2, '0') + ' ' + M[x.getUTCMonth()] + ' ' + String(x.getUTCFullYear()).slice(2); };
const qsCut = (t, n) => { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/* time axis shared by every chart: month grid, labels that never overlap, data-date line */
function qsAxis(sp, L, iw, T, ih) {
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], w = Math.max(1, sp[1] - sp[0]), x = d => L + (Math.max(sp[0], Math.min(sp[1], d)) - sp[0]) / w * iw;
  const a = new Date(sp[0] * 864e5), b = new Date(sp[1] * 864e5), n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1, k = [1, 2, 3, 6, 12].find(v => n / v <= 14) || 12;
  let s = ''; for (let t = a.getUTCFullYear() * 12 + a.getUTCMonth() + 1; t <= b.getUTCFullYear() * 12 + b.getUTCMonth(); t++) { const y = Math.floor(t / 12), m = t % 12, d = Date.UTC(y, m, 1) / 864e5, X = x(d), major = m % k === 0;
    s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${T}" y2="${T + ih}" stroke="${m === 0 ? '#c3ccd6' : major ? '#e3e8ee' : '#f1f4f7'}"/>`; if (major) s += `<text x="${(X + 3).toFixed(1)}" y="${T - 6}" fill="#5b6b7b" font-size="11">${MN[m]}${m === 0 || t - k < a.getUTCFullYear() * 12 + a.getUTCMonth() + 1 ? ' ' + String(y).slice(2) : ''}</text>`; }
  const dd = S.M.dataDate; if (dd > sp[0] && dd < sp[1]) s += `<line x1="${x(dd).toFixed(1)}" x2="${x(dd).toFixed(1)}" y1="${T - 2}" y2="${T + ih}" stroke="#b4452a" stroke-width="1.2" stroke-dasharray="5 4"/><text x="${(x(dd) - 4).toFixed(1)}" y="${T + ih + 14}" text-anchor="end" fill="#b4452a" font-size="10.5" font-weight="700">data date ${qsD(dd)}</text>`;
  return { x, s };
}
const qsSvg = (W, H, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/>${body}</svg>`;

/* 1 · stages */
function qsStages(st) {
  const rows = st.stages.filter(s => s.a < Infinity && s.e > -Infinity && s.v !== 'general'), W = 1060, L = 150, R = 150, T = 30, rh = 34, ih = rows.length * rh, H = T + ih + 24, ax = qsAxis(st.span, L, W - L - R, T, ih);
  let s = ax.s; rows.forEach((r, i) => { const [nm, col] = QS_STAGE[r.v] || [r.v, '#8a95a6'], y = T + i * rh + 7, x0 = ax.x(r.a), x1 = ax.x(r.e);
    s += `<text x="${L - 10}" y="${y + 14}" text-anchor="end" fill="#1b2a41" font-weight="600">${esc(nm)}</text><rect x="${x0.toFixed(1)}" y="${y}" width="${Math.max(3, x1 - x0).toFixed(1)}" height="20" rx="4" fill="${col}"><title>${esc(nm)}: ${qsD(r.a)} – ${qsD(r.e)} · ${fmtN(r.n)} activities</title></rect><text x="${W - R + 8}" y="${y + 14}" fill="#5b6b7b" font-size="11">${fmtN(r.n)} act. · ${Math.round((r.e - r.a) / 30.4)} months</text>`; });
  return qsSvg(W, H, s);
}


/* 2a · building heat map: how much construction work is in progress on each floor, month by month */
function qsHeat(st) {
  const fl = new Map(), rows = []; for (const o of st.rows) { if (o.stage !== 'construction' || !o.f || o.a == null || o.e == null || /typical/i.test(o.f.label)) continue; fl.set(o.f.label, o.f.ord); rows.push(o); }
  const floors = [...fl.entries()].sort((a, b) => a[1] - b[1]).map(x => x[0]); if (floors.length < 2) return '';
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], a = new Date(st.span[0] * 864e5), b = new Date(st.span[1] * 864e5), t0 = a.getUTCFullYear() * 12 + a.getUTCMonth(), nm = b.getUTCFullYear() * 12 + b.getUTCMonth() - t0 + 1, k = nm > 48 ? 3 : nm > 30 ? 2 : 1, nc = Math.ceil(nm / k);
  const ci = d => { const x = new Date(d * 864e5); return Math.floor((x.getUTCFullYear() * 12 + x.getUTCMonth() - t0) / k); }, idx = new Map(floors.map((f, i) => [f, i])), G = floors.map(() => new Uint32Array(nc));
  for (const o of rows) { const g = G[idx.get(o.f.label)], c0 = Math.max(0, ci(o.a)), c1 = Math.min(nc - 1, ci(o.e)); for (let c = c0; c <= c1; c++) g[c]++; }
  let mx = 1; G.forEach(g => g.forEach(v => { if (v > mx) mx = v; }));
  const W = 1060, L = 96, Rm = 20, T = 30, rh = Math.max(14, Math.min(22, Math.round(500 / floors.length))), ih = floors.length * rh, cw = (W - L - Rm) / nc, H = T + ih + 40; let s = '';
  for (let c = 0; c < nc; c++) { const t = t0 + c * k, y = Math.floor(t / 12), m = t % 12; if (nc <= 16 || c % 2 === 0) s += `<text x="${(L + c * cw + cw / 2).toFixed(1)}" y="${T - 7}" text-anchor="middle" fill="#5b6b7b" font-size="10.5">${MN[m]}${m < k || c === 0 ? ' ' + String(y).slice(2) : ''}</text>`; }
  floors.forEach((f, i) => { const y = T + ih - (i + 1) * rh; s += `<text x="${L - 8}" y="${(y + rh / 2 + 4).toFixed(1)}" text-anchor="end" fill="#1b2a41" font-size="${rh < 18 ? 10.5 : 11.5}">${esc(qsCut(f, 13))}</text>`;
    G[i].forEach((v, c) => { const t = t0 + c * k; s += `<rect x="${(L + c * cw + 1).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${(cw - 2).toFixed(1)}" height="${rh - 2}" rx="2" fill="${v ? '#0b7a75' : '#f1f4f7'}" ${v ? `fill-opacity="${(0.12 + 0.88 * Math.sqrt(v / mx)).toFixed(2)}"` : ''}><title>${esc(f)} · ${MN[t % 12]} ${Math.floor(t / 12)}: ${fmtN(v)} activities in progress</title></rect>`; }); });
  const dd = S.M.dataDate; if (dd > st.span[0] && dd < st.span[1]) { const x = new Date(dd * 864e5), X = L + ((x.getUTCFullYear() * 12 + x.getUTCMonth() - t0) + (x.getUTCDate() - 1) / 30.4) / k * cw; s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${T - 2}" y2="${T + ih}" stroke="#b4452a" stroke-width="1.4" stroke-dasharray="5 4"/><text x="${(X - 4).toFixed(1)}" y="${T + ih + 14}" text-anchor="end" fill="#b4452a" font-size="10.5" font-weight="700">data date ${qsD(dd)}</text>`; }
  const lx = L, ly = T + ih + 22; s += `<text x="${lx}" y="${ly + 9}" fill="#5b6b7b" font-size="11">Fewer</text>` + [0.15, 0.35, 0.55, 0.78, 1].map((o, i) => `<rect x="${lx + 42 + i * 22}" y="${ly}" width="20" height="11" rx="2" fill="#0b7a75" fill-opacity="${o}"/>`).join('') + `<text x="${lx + 158}" y="${ly + 9}" fill="#5b6b7b" font-size="11">More activities in progress (busiest cell: ${fmtN(mx)})</text>`;
  return `<section class="card"><h2>Where the work is, month by month <small>each row is a floor, each box a month; darker = more construction activities in progress</small></h2><div class="qk-chart">${qsSvg(W, H, s)}</div><p class="hint"><b>How to read it:</b> floors are stacked as in the building. A dark band that climbs to the right means the work moves up the building floor by floor. A full dark column means every floor is busy at once – a peak that needs many crews at the same time.</p></section>`;
}

/* 2 · time–location chart: where each step starts, floor by floor */
function qsStepData(st, R) {
  const lab = new Map(R.steps.map(x => [x[0], x[1]])), by = new Map(), fl = new Map();
  for (const o of st.rows) { if (o.stage !== 'construction' || !o.f || !o.step || o.a == null || o.e == null || /typical/i.test(o.f.label)) continue;
    fl.set(o.f.label, o.f.ord); let m = by.get(o.step); if (!m) by.set(o.step, m = new Map()); let c = m.get(o.f.label); if (!c) m.set(o.f.label, c = { a: Infinity, e: -Infinity, n: 0 }); if (o.a < c.a) c.a = o.a; if (o.e > c.e) c.e = o.e; c.n++; }
  const floors = [...fl.entries()].sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const steps = [...by.entries()].map(([k, m]) => { const st = [...m.values()].map(c => c.a).sort((a, b) => a - b); return { k, label: lab.get(k) || k, m, floors: m.size, med: st[Math.floor(st.length / 2)], n: [...m.values()].reduce((s, c) => s + c.n, 0) }; });
  return { floors, steps };
}
function qsLob(st, D) {
  const all = D.steps.filter(x => x.floors >= 3).sort((a, b) => b.floors - a.floors || b.n - a.n).slice(0, 10);
  if (!S.qk.seqHide) { S.qk.seqHide = {}; all.slice().sort((a, b) => b.n - a.n).slice(4).forEach(x => S.qk.seqHide[x.k] = true); }
  const hide = S.qk.seqHide; all.sort((a, b) => a.med - b.med);
  if (!all.length || D.floors.length < 3) return { svg: '', chips: '', n: 0 };
  const used = D.floors.filter(f => all.some(x => x.m.has(f))), W = 1060, L = 96, Rm = 20, T = 30, rh = Math.max(15, Math.min(24, Math.round(520 / used.length))), ih = used.length * rh, H = T + ih + 24, ax = qsAxis(st.span, L, W - L - Rm, T, ih);
  const yOf = f => T + ih - (used.indexOf(f) + 0.5) * rh; let s = ax.s;
  used.forEach((f, i) => { const y = yOf(f); s += `${i % 2 ? `<rect x="${L}" y="${(y - rh / 2).toFixed(1)}" width="${W - L - Rm}" height="${rh}" fill="#1b2a41" fill-opacity=".025"/>` : ''}<text x="${L - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#1b2a41" font-size="${rh < 18 ? 10.5 : 11.5}">${esc(qsCut(f, 13))}</text>`; });
  all.forEach((x, i) => { x.col = QS_COL[i % QS_COL.length]; if (hide[x.k]) return; const pts = used.filter(f => x.m.has(f)).map(f => [ax.x(x.m.get(f).a), yOf(f), f, x.m.get(f)]);
    s += `<polyline fill="none" stroke="${x.col}" stroke-width="2" stroke-linejoin="round" points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>` + pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" fill="${x.col}" stroke="#fff" stroke-width="1"><title>${esc(x.label)} · ${esc(p[2])}: starts ${qsD(p[3].a)}, finishes ${qsD(p[3].e)} · ${fmtN(p[3].n)} activities</title></circle>`).join(''); });
  const chips = all.map(x => `<button class="qs-chip ${hide[x.k] ? 'off' : ''}" data-qsstep="${esc(x.k)}"><i style="background:${x.col}"></i>${esc(x.label)}</button>`).join('');
  return { svg: qsSvg(W, H, s), chips, n: all.length };
}

/* 3 · the order of work on one floor */
function qsFloor(st, D) {
  const cnt = f => D.steps.filter(x => x.m.has(f)).length; if (!D.floors.length) return '';
  let f = S.qk.seqFloor; if (!f || !D.floors.includes(f)) { /* a typical floor: the step count most floors share, and the middle floor of that group */ const tally = new Map(); D.floors.forEach(x => { const c = cnt(x); if (c >= 3) tally.set(c, (tally.get(c) || 0) + 1); }); const mode = [...tally.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0], best = mode ? D.floors.filter(x => cnt(x) === mode[0]) : D.floors; f = S.qk.seqFloor = best[Math.floor(best.length / 2)]; }
  const rows = D.steps.filter(x => x.m.has(f)).map(x => ({ x, c: x.m.get(f) })).sort((a, b) => a.c.a - b.c.a || a.c.e - b.c.e); if (!rows.length) return '';
  const sp = [Math.min(...rows.map(r => r.c.a)) - 10, Math.max(...rows.map(r => r.c.e)) + 10], W = 1060, L = 250, Rm = 120, T = 30, rh = 26, ih = rows.length * rh, H = T + ih + 24, ax = qsAxis(sp, L, W - L - Rm, T, ih);
  let s = ax.s; rows.forEach((r, i) => { const y = T + i * rh + 5, x0 = ax.x(r.c.a), x1 = ax.x(r.c.e), late = i && r.c.a < rows[i - 1].c.a;
    s += `<text x="${L - 10}" y="${y + 12}" text-anchor="end" fill="#1b2a41"><tspan fill="#8a95a6" font-size="10.5">${i + 1}  </tspan>${esc(qsCut(r.x.label, 34))}</text><rect x="${x0.toFixed(1)}" y="${y}" width="${Math.max(3, x1 - x0).toFixed(1)}" height="16" rx="3" fill="${QS_COL[i % QS_COL.length]}"><title>${esc(r.x.label)}: ${qsD(r.c.a)} – ${qsD(r.c.e)} · ${fmtN(r.c.n)} activities</title></rect><text x="${(Math.max(x1, x0 + 3) + 6).toFixed(1)}" y="${y + 12}" fill="#5b6b7b" font-size="10.5">${qsD(r.c.a)} · ${fmtN(r.c.n)} act.</text>`; });
  const sel = `<label class="qs-sel">Floor <select data-qsfloor="1">${D.floors.slice().reverse().map(x => `<option ${x === f ? 'selected' : ''} value="${esc(x)}">${esc(x)} · ${cnt(x)} steps</option>`).join('')}</select></label>`;
  return `<section class="card"><h2>Order of work on one floor <small>each step from its first start to its last finish on that floor, in the order they start</small>${sel}</h2><div class="qk-chart">${qsSvg(W, H, s)}</div><p class="hint">Read it top to bottom: this is the sequence the baseline plans on this floor. Long bars are steps spread over many rooms or zones.</p></section>`;
}

/* 4 · trades as a Gantt, shaded by how busy each month is */
function qsTrades(st) {
  const all = st.vals.trade.filter(t => t.a < Infinity && t.e > -Infinity), full = !!S.qk.seqAllTr, list = (full ? all : all.slice().sort((a, b) => b.n - a.n).slice(0, 18)).slice().sort((a, b) => a.a - b.a || a.e - b.e);
  if (!list.length) return ''; const by = new Map(); for (const o of st.rows) { if (o.a == null || o.e == null) continue; let l = by.get(o.tr); if (!l) by.set(o.tr, l = []); l.push(o); }
  const W = 1060, L = 250, Rm = 84, T = 30, rh = 24, ih = list.length * rh, H = T + ih + 24, ax = qsAxis(st.span, L, W - L - Rm, T, ih), months = qTradeMonths(st.span); let s = ax.s;
  list.forEach((t, i) => { const y = T + i * rh + 4, rows = by.get(t.v) || [], c = months.map(([a, e]) => { let n = 0; for (const o of rows) if (o.a <= e && o.e >= a) n++; return n; }), pk = Math.max(1, ...c);
    s += `<text x="${L - 10}" y="${y + 12}" text-anchor="end" fill="#1b2a41">${esc(qsCut(t.v, 36))}</text><rect x="${ax.x(t.a).toFixed(1)}" y="${y}" width="${Math.max(3, ax.x(t.e) - ax.x(t.a)).toFixed(1)}" height="16" rx="3" fill="#0b7a75" fill-opacity=".14"/>`;
    months.forEach(([a, e], j) => { if (!c[j]) return; const x0 = ax.x(Math.max(a, t.a)), x1 = ax.x(Math.min(e + 1, t.e)); if (x1 > x0) s += `<rect x="${x0.toFixed(1)}" y="${y}" width="${(x1 - x0).toFixed(1)}" height="16" fill="#0b7a75" fill-opacity="${(0.18 + 0.82 * c[j] / pk).toFixed(2)}"><title>${esc(t.v)} · ${esc(months[j][3])}: ${fmtN(c[j])} activities in progress</title></rect>`; });
    s += `<text x="${W - Rm + 8}" y="${y + 12}" fill="#5b6b7b" font-size="10.5">${fmtN(t.n)} act.</text>`; });
  return `<section class="card"><h2>When each trade works <small>${full ? 'all ' + all.length + ' trades' : 'the ' + list.length + ' largest of ' + all.length + ' trades'}, in the order they start · darker = more activities in progress</small></h2><div class="qk-chart">${qsSvg(W, H, s)}</div>${all.length > 18 ? `<div class="actions"><button class="btn sm" data-qsalltr="1">${full ? 'Show the largest 18 only' : 'Show all ' + all.length + ' trades'}</button></div>` : ''}</section>`;
}

/* 5 · hand-overs between trades, and where the links go */
function qsFlow(st) {
  const top = st.matrix.filter(x => x.a !== x.b).sort((a, b) => b.n - a.n).slice(0, 10), mx = Math.max(1, ...top.map(x => x.n));
  const bars = top.map(x => `<div class="qs-flow" title="FS ${fmtN(x.FS)} · SS ${fmtN(x.SS)} · FF ${fmtN(x.FF)}${x.SF ? ' · SF ' + fmtN(x.SF) : ''}"><span><b>${esc(qsCut(x.a, 30))}</b> <em>→</em> <b>${esc(qsCut(x.b, 30))}</b></span><i><u style="width:${(x.n / mx * 100).toFixed(1)}%"></u></i><strong>${fmtN(x.n)}</strong></div>`).join('');
  const sc = st.scope, parts = [['Same floor and zone', sc.sameFloor, '#0b7a75'], ['Across floors', sc.crossFloor, '#4a6fa5'], ['Across zones', sc.crossZone, '#7a5ea8'], ['Across buildings', sc.crossBuilding, '#b4412f'], ['From engineering / procurement', sc.sharedToLocation, '#c58a1b'], ['Location not known', sc.unknown, '#b8c1cc']].filter(p => p[1] > 0), tot = parts.reduce((a, p) => a + p[1], 0) || 1;
  const stack = `<div class="qs-stack">${parts.map(p => `<i style="width:${(p[1] / tot * 100).toFixed(2)}%;background:${p[2]}" title="${p[0]}: ${fmtN(p[1])} links"></i>`).join('')}</div><div class="qs-leg">${parts.map(p => `<span><i style="background:${p[2]}"></i>${p[0]} <b>${Math.round(p[1] / tot * 100)}%</b> <small>${fmtN(p[1])}</small></span>`).join('')}</div>`;
  return `<div class="qs-two"><section class="card"><h2>Biggest hand-overs between trades <small>number of links from one trade to the next</small></h2>${bars || '<p class="hint">No links between different trades.</p>'}</section>
  <section class="card"><h2>Where the links go <small>${fmtN(tot)} links</small></h2>${stack}<p class="hint">A healthy baseline ties most work inside its own floor and zone, with fewer links across floors to carry the crews from one floor to the next.</p></section></div>`;
}

/* 6 · sequence checks as a list with lights, and the direction through the floors as small pictures */
function qsChecks(R) {
  const T = { missing: 'Missing logic', overlap: 'Date overlap', relation: 'Relation' }, C = { missing: '#c0392b', overlap: '#d98a1c', relation: '#4a6fa5' };
  const tested = R.rules.filter(x => x.on && x.groups > 0), tot = x => (x.w.missing || 0) + (x.w.overlap || 0) + (x.w.relation || 0), warn = tested.filter(x => tot(x)), clean = tested.length - warn.length, na = R.rules.filter(x => x.on && !x.groups), off = R.rules.filter(x => !x.on);
  const sum = k => R.rules.reduce((a, x) => a + (x.w[k] || 0), 0), mx = Math.max(1, ...tested.map(tot));
  const row = x => { const n = tot(x), bar = ['missing', 'overlap', 'relation'].map(k => x.w[k] ? `<u style="width:${(x.w[k] / mx * 100).toFixed(1)}%;background:${C[k]}" title="${T[k]}: ${x.w[k]}"></u>` : '').join('');
    const head = `<span class="qk-dot ${n ? 'a' : 'g'}"></span><span class="qs-rt"><b>${esc(x.rule.id)}</b> ${esc(x.rule.title)}</span><i>${bar}</i><strong class="${n ? 'a' : 'g'}">${n ? fmtN(n) + ' to check' : 'OK'}</strong><small>${fmtN(x.groups)} place${x.groups === 1 ? '' : 's'} tested</small>`;
    return n && x.items.length ? `<details class="qs-rule"><summary>${head}</summary><div class="qs-items">${x.items.map(i => `<div><b style="color:${C[i.type]}">${esc(T[i.type])}</b> · ${esc(i.g)}: ${esc(i.text)}</div>`).join('')}${n > x.items.length ? `<div class="mut">Showing ${x.items.length} of ${fmtN(n)}.</div>` : ''}</div></details>` : `<div class="qs-rule"><div class="qs-sum">${head}</div></div>`; };
  const tile = (v, l, c) => `<div class="qs-kpi"><b style="color:${c || 'inherit'}">${v}</b><span>${l}</span></div>`;
  return `<section class="card"><h2>Sequence checks <small>the order of works compared with normal site practice · a warning means “check with the contractor”, not an error</small></h2>
  <div class="qs-kpis">${tile(fmtN(tested.length), 'rules tested')}${tile(fmtN(clean), 'with no warning', 'var(--ok)')}${tile(fmtN(warn.length), 'with warnings', warn.length ? 'var(--warn)' : '')}${tile(fmtN(sum('missing')), 'missing logic', C.missing)}${tile(fmtN(sum('overlap')), 'date overlaps', C.overlap)}${tile(fmtN(sum('relation')), 'relation types', C.relation)}</div>
  <div class="qs-leg" style="margin:4px 0 8px"><span><i style="background:${C.missing}"></i>Missing logic: no logic path between the two steps</span><span><i style="background:${C.overlap}"></i>Date overlap: the next step starts too early</span><span><i style="background:${C.relation}"></i>Relation: SS without FF, or a lead</span></div>
  ${warn.sort((a, b) => tot(b) - tot(a)).map(row).join('')}${tested.filter(x => !tot(x)).map(row).join('')}
  ${na.length || off.length ? `<details style="margin-top:10px"><summary>${na.length} rule(s) found no matching activities${off.length ? ' · ' + off.length + ' switched off' : ''}</summary><p class="hint">${na.map(x => '<b>' + esc(x.rule.id) + '</b> ' + esc(x.rule.title)).join(' · ')}${off.length ? '<br>Off: ' + off.map(x => '<b>' + esc(x.rule.id) + '</b> ' + esc(x.rule.title)).join(' · ') : ''}</p></details>` : ''}</section>`;
}
function qsDirection(R, D, st) {
  if (!R.e1.length) return ''; const ord = new Map(D.floors.map((f, i) => [f, i])), key = new Map(R.steps.map(x => [x[1], x[0]]));
  /* the full order of start for one crew (every floor, not only the first 14 the engine lists) */
  const full = x => { const k = key.get(x.step), fld = /contractor/i.test(x.kind || '') ? 'c' : /build|plot/i.test(x.kind || '') ? 'b' : 'u', m = new Map(); if (!k) return null;
    for (const o of st.rows) { if (o.step !== k || o.stage !== 'construction' || !o.f || o.a == null || o[fld] !== x.k || !ord.has(o.f.label)) continue; const v = m.get(o.f.label); if (v == null || o.a < v) m.set(o.f.label, o.a); }
    return m.size >= 2 ? [...m.entries()].sort((a, b) => a[1] - b[1] || ord.get(a[0]) - ord.get(b[0])).map(e => e[0]) : null; };
  const cards = R.e1.map(x => { const seq = full(x) || x.order.split(' → ').filter(f => ord.has(f)), n = seq.length, W = 220, H = 70, mxo = Math.max(1, D.floors.length - 1), col = x.warn ? '#d98a1c' : '#2e8b57';
    const pts = seq.map((f, i) => [(n > 1 ? 8 + i / (n - 1) * (W - 16) : W / 2), H - 8 - ord.get(f) / mxo * (H - 16)]);
    const pic = n > 1 ? `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(x.order)}"><line x1="4" x2="${W - 4}" y1="${H - 4}" y2="${H - 4}" stroke="#e3e8ee"/><polyline fill="none" stroke="${col}" stroke-width="2" points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${col}"><title>${i + 1}. ${esc(seq[i])}</title></circle>`).join('')}</svg>` : '';
    return `<div class="qs-dir ${x.warn ? 'w' : ''}"><b>${esc(x.step)}</b><small>${esc(x.k)}</small>${pic}<div><span class="qk-pill ${x.warn ? 'a' : 'g'}">${x.warn ? 'Jumps between floors' : (x.dir === 'upward' ? '↑ Works upward' : '↓ Works downward')}</span> <small>${fmtN(x.floors)} floors</small></div><em title="${esc(x.order)}">${esc(qsCut(x.order, 64))}</em></div>`; }).join('');
  return `<section class="card"><h2>Does each crew move floor by floor? <small>each picture: order of start (left to right) against floor height (bottom to top)</small></h2><p class="hint" style="margin-top:0">A line that climbs steadily means the crew works upward floor by floor; a falling line, downward. A zig-zag means the crew jumps between floors – worth asking the contractor why.</p><div class="qs-dirs">${cards}</div></section>`;
}

/* page */
function qSeq() {
  const st = qStruct(), R = qSeqRes(), D = qsStepData(st, R), sp = st.span, lob = qsLob(st, D);
  const stg = st.stages.filter(s => s.a < Infinity && s.v !== 'general').sort((a, b) => a.a - b.a), con = st.stages.find(s => s.v === 'construction');
  const trs = st.vals.trade.filter(t => t.a < Infinity), sc = st.scope, lt = Object.values(sc).reduce((a, b) => a + b, 0) || 1;
  const wtot = R.rules.reduce((a, x) => a + (x.w.missing || 0) + (x.w.overlap || 0) + (x.w.relation || 0), 0), wr = R.rules.filter(x => (x.w.missing || 0) + (x.w.overlap || 0) + (x.w.relation || 0)).length;
  const up = R.e1.filter(x => x.dir === 'upward').length, jump = R.e1.filter(x => x.warn).length;
  const k = (l, v, sub, c) => `<div class="qs-top ${c || ''}"><span class="qk-lbl">${l}</span><b>${v}</b><small>${sub}</small></div>`;
  const tiles = `<div class="qs-tops">${k('Stages', stg.map(s => (QS_STAGE[s.v] || [s.v])[0]).join(' → ') || '–', 'in the order they start')}
    ${k('Construction', con && con.a < Infinity ? qsD(con.a) + ' – ' + qsD(con.e) : '–', con && con.a < Infinity ? Math.round((con.e - con.a) / 30.4) + ' months · ' + fmtN(con.n) + ' activities' : 'not detected')}
    ${k('Trades and floors', fmtN(trs.length) + ' trades · ' + fmtN(D.floors.length) + ' floors', st.vals.contractor.length ? fmtN(st.vals.contractor.length) + ' contractors' : 'read from codes, WBS and names')}
    ${k('Floor direction', R.e1.length ? (up >= R.e1.length - up ? 'Mostly upward' : 'Mostly downward') : '–', R.e1.length ? jump + ' of ' + R.e1.length + ' crews jump between floors' : 'not enough floors per trade', jump ? 'a' : '')}
    ${k('Sequence checks', wtot ? fmtN(wtot) + ' to check' : 'No warnings', wtot ? 'in ' + wr + ' rule(s)' : 'all tested rules are clean', wtot ? 'a' : 'g')}</div>`;
  const lobCard = lob.svg ? `<section class="card"><h2>Step by step through the floors <small>each line is one step; each dot is the day that step starts on that floor · the four largest steps are shown, click a name to add or remove a line</small></h2><div class="qs-chips">${lob.chips}</div><div class="qk-chart">${lob.svg}</div>
    <p class="hint"><b>How to read it:</b> floors are stacked as in the building, time runs left to right. A line leaning to the right as it climbs = the crew works upward, one floor after the other. Lines that follow each other without crossing = the steps keep their order on every floor. A line crossing another = on those floors the order is swapped. Click a name to hide or show its line.</p></section>` : `<section class="card"><h2>Step by step through the floors</h2><p class="hint">Not enough floors and steps were detected to draw this chart. Open “Detection, settings and rule editor” below and check the floor and trade detection.</p></section>`;
  return `${tiles}
  <section class="card"><h2>The project in one picture <small>${fmtN(st.n)} activities · ${E.fmtDate(sp[0])} – ${E.fmtDate(sp[1])}</small></h2><div class="qk-chart">${qsStages(st)}</div></section>
  ${qsHeat(st)}${lobCard}${qsFloor(st, D)}${qsTrades(st)}${qsFlow(st)}${qsDirection(R, D, st)}${qsChecks(R)}
  <details class="qs-adv" ${S.qk.seqAdv ? 'open' : ''}><summary><b>Detection, settings and rule editor</b> <span class="mut">what the tool read from the file, the detailed tables, and every setting behind this page</span></summary>${S.qk.seqAdv ? qSeqOld() : ''}</details>`;
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest || S.step !== 'quick' || S.qk.tab !== 'seq') return; let b;
  if ((b = t.closest('[data-qsstep]'))) { const h = S.qk.seqHide || (S.qk.seqHide = {}); h[b.dataset.qsstep] = !h[b.dataset.qsstep]; qRenderTab(); }
  else if (t.closest('[data-qsalltr]')) { S.qk.seqAllTr = !S.qk.seqAllTr; qRenderTab(); }
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.qsfloor) { S.qk.seqFloor = e.target.value; qRenderTab(); } });
document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('qs-adv')) { const was = !!S.qk.seqAdv; S.qk.seqAdv = d.open; if (d.open !== was) qRenderTab(); } }, true);
