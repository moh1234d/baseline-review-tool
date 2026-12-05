/* ===== APP PART 43 (v9.66): Relationship Bank – its own section (Knowledge > Relationship bank).
   Three switchable views chosen by the planner: A library table with detail panel, B package lanes, C trade matrix;
   plus Our projects (practice of the 14 sample projects), Productivity and Lead times. Company relations and edits are saved in the settings. ===== */
const BK_STR = { 'Mandatory': '#c0392b', 'Best practice': '#1d5fa8', 'Check (soft)': '#b45309' };
const BK_VIEWS = [['lib', 'Library'], ['lanes', 'Package lanes'], ['matrix', 'Trade matrix'], ['prac', 'Our projects'], ['prod', 'Productivity'], ['lead', 'Lead times']];
const BK_TYPES = [['All', 'All types'], ['Building', 'Building'], ['Hotel', 'Hotel'], ['Infrastructure', 'Infrastructure']];
const BK_SRC = [['All', 'All sources'], ['Book', 'Books'], ['Web research', 'Web research'], ['Tool library', 'Tool rules'], ['Company', 'Company (yours)']];
const BK_STRS = [['All', 'Any strength'], ['Mandatory', 'Mandatory'], ['Best practice', 'Best practice'], ['Check (soft)', 'Check']];
S.bk = S.bk || { sel: null, add: false, node: null };
function bkCfg() { S.cfg.bank = Object.assign({ view: 'lib', type: 'All', pkg: 'All', str: 'All', src: 'All', q: '', verdict: 'Common', mxPkg: '' }, S.cfg.bank || {}); S.cfg.bankUser = S.cfg.bankUser || []; S.cfg.bankEdit = S.cfg.bankEdit || {}; return S.cfg.bank; }
// one relation as an object, with the planner's edits applied
function bkObj(r) {
  const o = { id: r[0], type: r[1], pred: r[2], pp: r[3], pt: r[4], ps: r[5], succ: r[6], sp: r[7], st: r[8], ss: r[9], std: r[10], fast: r[11], cons: r[12], strength: r[13], scope: r[14], why: r[15], gulf: r[16], srcType: r[17], src: r[18], page: r[19], link: r[20], ourUse: r[21], ourRel: r[22], ourLag: r[23], vs: r[24] };
  const e = S.cfg.bankEdit[o.id]; if (e) { if (e.std) o.std = e.std; if (e.strength) o.strength = e.strength; o.note = e.note || ''; o.edited = true; }
  return o;
}
function bkAll() { bkCfg(); return BANK.rel.concat(S.cfg.bankUser).map(bkObj); }
function bkTypeOk(o, t) { if (t === 'All') return true; const x = String(o.type || ''); if (t === 'Infrastructure') return /^Infra/.test(x); if (t === 'Hotel') return /^Hotel|^Building/.test(x); return /^Building/.test(x); }
function bkFilter(list, noPkg) {
  const c = bkCfg(), q = String(c.q || '').trim().toLowerCase();
  return list.filter(o => bkTypeOk(o, c.type) && (noPkg || c.pkg === 'All' || o.pp === c.pkg || o.sp === c.pkg) && (c.str === 'All' || o.strength === c.str) && (c.src === 'All' || o.srcType === c.src)
    && (!q || [o.pred, o.succ, o.pt, o.st, o.ps, o.ss, o.why, o.src].join(' ').toLowerCase().includes(q)));
}
const bkPkgs = list => [...new Set(list.flatMap(o => [o.pp, o.sp]).filter(Boolean))].sort();
const bkBadge = (s, c) => `<span class="ql-bd" style="color:${c};border-color:${c}66;background:${c}14">${esc(s)}</span>`;
const bkStr = s => bkBadge(s || '—', BK_STR[s] || '#5b6b7b');
const bkSeg = (attr, v, opts) => `<span class="ql-seg sm bk-seg">${opts.map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-${attr}="${esc(k)}">${esc(l)}</button>`).join('')}</span>`;
const bkSel = (attr, v, opts) => `<select data-${attr}>${opts.map(([k, l]) => `<option value="${esc(k)}" ${v === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

function viewBank() {
  const c = bkCfg(), all = bkAll(), list = bkFilter(all), pk = bkPkgs(all);
  const nU = S.cfg.bankUser.length, nE = Object.keys(S.cfg.bankEdit).length;
  const top = `<header class="ph"><h1>Relationship bank <small class="mut" style="font-size:14px;font-weight:600">data v${BANK.v} · tool v${esc(E.VERSION)}</small></h1>
    <p>The reference for construction logic: ${BANK.rel.length} relations from the Al Habtoor Building Services Planning Manual, the MEP Guide, web research (Gulf focus) and the tool rules, each with package, trade and system, the standard relation and lag, and how the 14 sample projects link it.${nU ? ' ' + nU + ' company relation' + (nU > 1 ? 's' : '') + ' added.' : ''}${nE ? ' ' + nE + ' relation' + (nE > 1 ? 's' : '') + ' edited.' : ''}</p></header>`;
  const filt = ['lib', 'lanes', 'matrix'].includes(c.view) ? `<div class="ql-ctl">
      <label>Type ${bkSel('bktype', c.type, BK_TYPES)}</label><label>Package ${bkSel('bkpkg', c.pkg, [['All', 'All packages']].concat(pk.map(p => [p, p])))}</label>
      <label>Strength ${bkSel('bkstr', c.str, BK_STRS)}</label><label>Source ${bkSel('bksrc', c.src, BK_SRC)}</label>
      <label><input type="search" data-bkq value="${esc(c.q || '')}" placeholder="Search activity, trade, reason" style="width:200px"></label></div>` : '';
  const bar = `<section class="card"><div class="ql-top"><div class="ql-ctl">${bkSeg('bkview', c.view, BK_VIEWS)}</div>
    <div class="ql-act"><button class="btn sm" data-bkadd>+ Add company relation</button><button class="btn sm" data-bkx>Export Excel</button></div></div>${filt ? '<div style="margin-top:10px">' + filt + '</div>' : ''}</section>`;
  let body;
  if (c.view === 'lanes') body = bkLanes(list);
  else if (c.view === 'matrix') body = bkMatrix(list, pk);
  else if (c.view === 'prac') body = bkPrac();
  else if (c.view === 'prod') body = bkProd();
  else if (c.view === 'lead') body = bkLead();
  else body = bkLib(list);
  $('#main').classList.add('wide');
  $('#main').innerHTML = top + bar + body;
}

// ---- A: library table + detail panel
function bkLib(list) {
  const MAX = 400, rows = list.slice(0, MAX).map(o => `<tr class="${S.bk.sel === o.id ? 'on' : ''}" data-bksel="${esc(o.id)}"><td>${esc(o.pred)}<br><small class="mut">${esc(o.pp)} · ${esc(o.pt)}</small></td><td>${esc(o.succ)}<br><small class="mut">${esc(o.sp)} · ${esc(o.st)}</small></td>
    <td class="nw"><b>${esc(o.std || '—')}</b>${o.edited ? ' <small title="edited by you">✎</small>' : ''}</td><td class="nw">${bkStr(o.strength)}</td><td class="nw">${esc(o.ourUse || '')}${o.ourRel ? ' · ' + esc(o.ourRel) : ''}</td><td><small>${esc(o.srcType)}</small></td></tr>`).join('');
  return `<div class="ql-lay"><section class="card" style="min-width:0"><div class="mut" style="font-size:12.5px;margin-bottom:6px">${list.length} relation${list.length === 1 ? '' : 's'}${list.length > MAX ? ' (first ' + MAX + ' shown – narrow the filter)' : ''}</div>
    <div class="bk-tw"><table class="bk-t"><thead><tr><th style="width:30%">Predecessor</th><th style="width:30%">Successor</th><th>Standard</th><th>Strength</th><th>Our projects</th><th>Source</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="mut">No relation matches the filter.</td></tr>'}</tbody></table></div></section>
    <aside class="card ql-side">${bkSide()}</aside></div>`;
}
function bkSide() {
  if (S.bk.add) return bkAddForm();
  const o = S.bk.sel && bkAll().find(x => x.id === S.bk.sel);
  if (S.bk.node && !o) return bkNodeSide(S.bk.node);
  if (!o) return '<h3>Relation details</h3><p class="mut">Click a relation to see why, the sources, the fast-track and conservative options, and how the 14 sample projects link it. You can edit the standard or add your own company relations.</p>';
  const e = S.cfg.bankEdit[o.id] || {}, row = (k, v) => v === '' || v == null ? '' : `<div><span class="mut">${k}</span><br>${v}</div>`;
  return `<h3>${esc(o.pred)} → ${esc(o.succ)}</h3><div>${bkStr(o.strength)} <small class="mut">${esc(o.id)} · ${esc(o.type)}</small></div>
   <div class="ql-sb">${row('Standard', '<b>' + esc(o.std || '—') + '</b>' + (o.edited ? ' <small>(edited by you)</small>' : ''))}${row('Fast-track (book minimum)', esc(o.fast))}${row('Conservative (book maximum)', esc(o.cons))}
   ${row('Scope', esc(o.scope))}${row('Why', esc(o.why))}${row('Gulf note', esc(o.gulf))}${row('Your note', esc(o.note || ''))}
   ${row('Predecessor', esc(o.pp) + ' · ' + esc(o.pt) + ' · ' + esc(o.ps))}${row('Successor', esc(o.sp) + ' · ' + esc(o.st) + ' · ' + esc(o.ss))}
   ${row('Our 14 projects', o.ourUse ? esc(o.ourUse) + ' projects link it' + (o.ourRel ? ', usually ' + esc(o.ourRel) : '') + (o.ourLag !== '' ? ', median lag ' + esc(o.ourLag) + ' wd' : '') + (o.vs ? ' · <b>' + esc(o.vs) + '</b>' : '') : (o.vs ? esc(o.vs) : 'Not measured yet'))}
   ${row('Source', esc(o.srcType) + ' – ' + esc(o.src) + (o.page ? ', p. ' + esc(o.page) : '') + (o.link ? ` · <a href="${esc(o.link)}" target="_blank" rel="noopener">open</a>` : ''))}</div>
   <div class="ql-ed"><b>Edit for your company</b><div class="ql-edr"><label>Standard <input data-bkestd value="${esc(e.std || o.std || '')}" placeholder="e.g. FS +3" style="width:110px"></label>
   <label>Strength ${bkSel('bkestr', e.strength || o.strength, BK_STRS.slice(1))}</label></div><label>Note <input data-bkenote value="${esc(e.note || '')}" style="flex:1;min-width:0"></label>
   <div class="ql-edr"><button class="btn sm" data-bksave="${esc(o.id)}">Save</button>${o.edited ? `<button class="btn sm ghost" data-bkreset="${esc(o.id)}">Back to source</button>` : ''}${o.srcType === 'Company' ? `<button class="btn sm ghost" data-bkdel="${esc(o.id)}">Delete</button>` : ''}</div></div>`;
}
function bkNodeSide(n) {
  const all = bkFilter(bkAll(), true), inn = all.filter(o => o.succ === n), out = all.filter(o => o.pred === n);
  const li = (o, other) => `<div class="bk-li" data-bksel="${esc(o.id)}">${esc(other)} <b>${esc(o.std || '')}</b> ${bkStr(o.strength)}</div>`;
  return `<h3>${esc(n)}</h3><div class="ql-sb"><div><span class="mut">Comes after</span>${inn.map(o => li(o, o.pred)).join('') || '<div class="mut">—</div>'}</div><div><span class="mut">Comes before</span>${out.map(o => li(o, o.succ)).join('') || '<div class="mut">—</div>'}</div></div>`;
}
function bkAddForm() {
  const pk = bkPkgs(bkAll()), P = pk.map(p => [p, p]);
  return `<h3>Add a company relation</h3><div class="ql-ed" style="background:none;padding:0">
   <label>Project type ${bkSel('bkntype', 'Building (tower, hotel, residential, office)', [['Building (tower, hotel, residential, office)', 'Building'], ['Hotel', 'Hotel'], ['Infrastructure (roads & utilities)', 'Infrastructure']])}</label>
   <label>Predecessor <input data-bknp style="flex:1;min-width:0"></label><label>Its package ${bkSel('bknpp', 'Finishing', P)}</label>
   <label>Successor <input data-bkns style="flex:1;min-width:0"></label><label>Its package ${bkSel('bknsp', 'Finishing', P)}</label>
   <div class="ql-edr"><label>Standard <input data-bknstd placeholder="FS +0" style="width:100px"></label><label>Strength ${bkSel('bknstr', 'Best practice', BK_STRS.slice(1))}</label></div>
   <label>Scope ${bkSel('bknsc', 'Floor / zone', [['Floor / zone', 'Floor / zone'], ['Building / project', 'Building / project'], ['Wet area', 'Wet area'], ['Shaft (every 3 floors)', 'Shaft'], ['Street / area', 'Street / area'], ['System', 'System']])}</label>
   <label>Why <input data-bknwhy style="flex:1;min-width:0"></label>
   <div class="ql-edr"><button class="btn sm" data-bknsave>Add</button><button class="btn sm ghost" data-bkncancel>Cancel</button></div></div>`;
}

// ---- B: package lanes – each package's activities in build order (longest-path layers)
function bkLanes(list) {
  const lanes = new Map(), cross = [];
  for (const o of list) { if (o.pp && o.pp === o.sp) { if (!lanes.has(o.pp)) lanes.set(o.pp, []); lanes.get(o.pp).push(o); } else cross.push(o); }
  const html = [...lanes.entries()].sort((a, b) => b[1].length - a[1].length).map(([p, rs]) => {
    const nodes = [...new Set(rs.flatMap(o => [o.pred, o.succ]))], lay = new Map(nodes.map(n => [n, 0]));
    for (let it = 0; it < nodes.length; it++) { let ch = false; for (const o of rs) { const v = lay.get(o.pred) + 1; if (v > lay.get(o.succ) && v < 60) { lay.set(o.succ, v); ch = true; } } if (!ch) break; }
    const cols = []; for (const n of nodes) { const l = lay.get(n); (cols[l] = cols[l] || []).push(n); }
    const mand = new Set(rs.filter(o => o.strength === 'Mandatory').flatMap(o => [o.pred + '|' + o.succ]));
    const colHtml = cols.filter(Boolean).map(cl => `<div class="bk-col">${cl.map(n => `<button class="bk-node ${S.bk.node === n ? 'on' : ''}" data-bknode="${esc(n)}" title="${esc(n)}">${esc(n)}</button>`).join('')}</div>`).join('<div class="bk-arr">→</div>');
    return `<section class="card"><div class="ql-ch"><h3 style="margin:0">${esc(p)}</h3><small class="mut">${rs.length} relation${rs.length === 1 ? '' : 's'} · ${[...mand].length} mandatory</small></div>
      <div class="bk-lane">${colHtml}</div>
      <details><summary class="mut" style="font-size:12.5px;cursor:pointer">Links in this package</summary><div class="bk-links">${rs.map(o => `<div class="bk-li" data-bksel="${esc(o.id)}">${esc(o.pred)} → ${esc(o.succ)} <b>${esc(o.std || '')}</b> ${bkStr(o.strength)}</div>`).join('')}</div></details></section>`;
  }).join('');
  const cr = cross.length ? `<section class="card"><h3 style="margin:0 0 6px">Between packages (${cross.length})</h3><div class="bk-links">${cross.slice(0, 300).map(o => `<div class="bk-li" data-bksel="${esc(o.id)}"><small class="mut">${esc(o.pp)} → ${esc(o.sp)}:</small> ${esc(o.pred)} → ${esc(o.succ)} <b>${esc(o.std || '')}</b> ${bkStr(o.strength)}</div>`).join('')}</div></section>` : '';
  return `<div class="ql-lay"><div style="min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px">${html || '<section class="card mut">No relation matches the filter.</section>'}${cr}</div><aside class="card ql-side">${bkSide()}</aside></div>`;
}

// ---- C: trade matrix (predecessor × successor) for one package
function bkMatrix(list, pk) {
  const c = bkCfg(), p = c.pkg !== 'All' ? c.pkg : (c.mxPkg && pk.includes(c.mxPkg) ? c.mxPkg : (pk.includes('MEP') ? 'MEP' : pk[0]));
  const rs0 = list.filter(o => o.pp === p || o.sp === p), tc = new Map(); rs0.forEach(o => [o.pt, o.st].forEach(t => { if (t) tc.set(t, (tc.get(t) || 0) + 1); }));
  const trs = [...tc.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]), tr = c.mxTrade === 'All' ? 'All' : (trs.includes(c.mxTrade) ? c.mxTrade : (trs[0] || 'All'));
  const rs = tr === 'All' ? rs0 : rs0.filter(o => o.pt === tr || o.st === tr), cnt = (a) => { const m = new Map(); a.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]); };
  const nodes = [...new Set(rs.flatMap(o => [o.pred, o.succ]))], lay = new Map(nodes.map(n => [n, 0]));
  for (let it = 0; it < nodes.length; it++) { let ch = false; for (const o of rs) { const v = lay.get(o.pred) + 1; if (v > lay.get(o.succ) && v < 60) { lay.set(o.succ, v); ch = true; } } if (!ch) break; }
  const ordr = (a) => { const top = new Set(cnt(a).slice(0, 35)); return [...top].sort((x, y) => lay.get(x) - lay.get(y) || x.localeCompare(y)); };
  const P = ordr(rs.map(o => o.pred)), Q = ordr(rs.map(o => o.succ)), at = new Map(rs.map(o => [o.pred + '|' + o.succ, o]));
  const pick = `<div class="ql-ctl">${c.pkg === 'All' ? `<label class="mut" style="font-size:12.5px">Package ${bkSel('bkmx', p, pk.map(x => [x, x]))}</label>` : ''}<label class="mut" style="font-size:12.5px">Trade ${bkSel('bkmxt', tr, [['All', 'All trades']].concat(trs.map(x => [x, x + ' (' + tc.get(x) + ')'])))}</label></div>`;
  const head = `<tr><th class="ql-corner">Predecessor ↓ / successor →</th>${Q.map(s => `<th class="ql-vh"><span title="${esc(s)}">${esc(s.length > 34 ? s.slice(0, 33) + '…' : s)}</span></th>`).join('')}</tr>`;
  const body = P.map(a => `<tr><th class="ql-rh" title="${esc(a)}">${esc(a.length > 40 ? a.slice(0, 39) + '…' : a)}</th>${Q.map(b => { const o = at.get(a + '|' + b); if (!o) return '<td><div class="ql-e"></div></td>'; const col = o.srcType === 'Company' ? '#2e7d4f' : (BK_STR[o.strength] || '#5b6b7b');
    return `<td><button class="ql-cell" data-bksel="${esc(o.id)}" style="border-color:${col};color:${col};background:${col}12" title="${esc(a + ' → ' + b + ': ' + (o.std || ''))}"><b>${esc(String(o.std || '•').slice(0, 9))}</b></button></td>`; }).join('')}</tr>`).join('');
  return `<div class="ql-lay"><section class="card" style="min-width:0"><div class="ql-ch">${pick}<small class="mut">${esc(p || '')}${tr !== 'All' ? ' · ' + esc(tr) : ''}: ${rs.length} relations${P.length >= 35 || Q.length >= 35 ? ' · the 35 most-linked rows and columns' : ''}</small></div>
   <div style="margin:6px 0">${bkStr('Mandatory')} ${bkStr('Best practice')} ${bkStr('Check (soft)')} ${bkBadge('Company', '#2e7d4f')}</div>
   <div class="ql-mx"><table>${head}${body}</table></div></section><aside class="card ql-side">${bkSide()}</aside></div>`;
}

// ---- Our projects (practice), productivity, lead times
function bkPrac() {
  const c = bkCfg(), q = String(c.q || '').toLowerCase(), V = { Common: 'Common practice', Frequent: 'Frequent', Some: 'Some projects' };
  const rows = BANK.prac.filter(r => (c.verdict === 'All' || String(r[8]).startsWith(V[c.verdict])) && (!q || (r[0] + ' ' + r[3]).toLowerCase().includes(q)));
  return `<section class="card"><div class="ql-top"><div class="ql-ctl">${bkSeg('bkverd', c.verdict, [['Common', 'Common (≥ 80 %)'], ['Frequent', 'Frequent (50–79 %)'], ['Some', 'Some (< 50 %)'], ['All', 'All']])}
    <label><input type="search" data-bkq value="${esc(c.q || '')}" placeholder="Search trade" style="width:180px"></label></div><small class="mut">One project = one vote · a project links a pair with at least 2 direct links</small></div>
    <div class="bk-tw" style="margin-top:10px"><table class="bk-t"><thead><tr><th>Predecessor</th><th>Successor</th><th>Projects linking / with both</th><th>Usual relation</th><th>Votes</th><th>Median lag (wd)</th><th>Other way</th><th>Tool rule</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r[0])}<br><small class="mut">${esc(r[2])}</small></td><td>${esc(r[3])}<br><small class="mut">${esc(r[5])}</small></td><td class="nw"><b>${r[7]} of ${r[6]}</b> (${Math.round(100 * r[7] / Math.max(1, r[6]))} %)</td><td>${esc(r[9])}</td><td><small>${esc(r[10])}</small></td><td>${esc(r[11])}</td><td>${esc(r[13])}</td><td>${esc(r[14])}</td></tr>`).join('') || '<tr><td colspan="8" class="mut">Nothing matches.</td></tr>'}</tbody></table></div></section>`;
}
function bkProd() {
  return `<section class="card"><p class="mut" style="margin-top:0">Production rates from the Al Habtoor Building Services Planning Manual (Table 5.1), 8-hour day. Man-hours per unit = crew × 8 ÷ quantity per day.</p><div class="bk-tw"><table class="bk-t"><thead><tr><th>Trade</th><th>Group</th><th>Description</th><th>Unit</th><th>Qty / day</th><th>Crew</th><th>Man-hours / unit</th></tr></thead><tbody>
  ${BANK.prod.map(r => `<tr><td>${esc(r[0])}</td><td><small>${esc(r[1])}</small></td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td>${esc(r[4])}</td><td>${esc(r[6])}</td><td>${r[4] ? (r[6] * 8 / r[4]).toFixed(2) : ''}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function bkLead() {
  return `<section class="card"><p class="mut" style="margin-top:0">Material lead times in days to first delivery on site (Al Habtoor manual, Section 6; minimum durations).</p><div class="bk-tw"><table class="bk-t"><thead><tr><th>Code</th><th>Material</th><th>Unit</th><th>Submittal</th><th>Approval</th><th>Procurement</th><th>Manufacture &amp; delivery</th><th>Total</th></tr></thead><tbody>
  ${BANK.lead.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td><b>${r[7]}</b></td></tr>`).join('')}</tbody></table></div></section>`;
}

async function bkExport() {
  const X = await lib('exceljs'), wb = new X.Workbook(); wb.creator = S.cfg.preparedBy || 'Baseline Review Tool';
  const sheet = (name, title, head, rows, widths) => { const ws = wb.addWorksheet(name); ws.addRow([title + ' · Relationship bank data v' + BANK.v + ' · Baseline Review Tool v' + E.VERSION]).font = { bold: true, size: 13 }; ws.addRow([]);
    const h = ws.addRow(head); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; });
    rows.forEach(r => { ws.addRow(r).alignment = { vertical: 'top', wrapText: true }; }); ws.columns = widths.map(w => ({ width: w })); ws.views = [{ state: 'frozen', ySplit: 3 }]; ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: head.length } }; };
  sheet('Relationships', 'Relationships (your edits applied)', ['ID', 'Project type', 'Predecessor', 'Pred. package', 'Pred. trade', 'Pred. system', 'Successor', 'Succ. package', 'Succ. trade', 'Succ. system', 'Standard', 'Fast-track', 'Conservative', 'Strength', 'Scope', 'Why', 'Gulf note', 'Your note', 'Source type', 'Source', 'Page', 'Link', 'Our projects', 'Usual relation', 'Median lag', 'Standard vs our projects', 'Edited'],
    bkAll().map(o => [o.id, o.type, o.pred, o.pp, o.pt, o.ps, o.succ, o.sp, o.st, o.ss, o.std, o.fast, o.cons, o.strength, o.scope, o.why, o.gulf, o.note || '', o.srcType, o.src, o.page, o.link, o.ourUse, o.ourRel, o.ourLag, o.vs, o.edited ? 'Yes' : '']),
    [7, 16, 30, 13, 16, 16, 30, 13, 16, 16, 12, 10, 10, 12, 14, 36, 30, 24, 12, 30, 6, 24, 10, 9, 8, 16, 7]);
  sheet('Our projects', 'Company practice from the 14 sample projects', ['Predecessor', 'Pred. package', 'Pred. trade', 'Successor', 'Succ. package', 'Succ. trade', 'Projects with both', 'Projects linking', 'Verdict', 'Usual relation', 'Votes', 'Median lag', 'Places linked', 'Other way', 'Tool rule', 'Projects', 'Example'], BANK.prac, [26, 12, 16, 26, 12, 16, 9, 9, 20, 9, 16, 8, 8, 8, 10, 40, 60]);
  sheet('Productivity', 'Production rates (Al Habtoor manual, Table 5.1)', ['Trade', 'Group', 'Description', 'Unit', 'Qty per day', 'Qty per hour', 'Crew'], BANK.prod, [18, 28, 50, 7, 10, 10, 8]);
  sheet('Lead times', 'Material lead times, days (Al Habtoor manual, Section 6)', ['Code', 'Material', 'Unit', 'Submittal', 'Approval', 'Procurement', 'Manufacture & delivery', 'Total', 'Table'], BANK.lead, [9, 46, 7, 10, 10, 11, 13, 9, 9]);
  sheet('Sources', 'Sources', ['Source', 'Type', 'Used for', 'Link / note'], BANK.src, [60, 28, 60, 60]);
  download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Relationship_Bank_data_v' + BANK.v + '_tool_v' + E.VERSION + '.xlsx');
}

function bkRedraw() { autosave(); const y = window.scrollY; viewBank(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  if (S.step !== 'bank') return; const t = e.target.closest('[data-bkview],[data-bksel],[data-bknode],[data-bkadd],[data-bkx],[data-bksave],[data-bkreset],[data-bkdel],[data-bknsave],[data-bkncancel],[data-bkverd]'); if (!t) return;
  const d = t.dataset, c = bkCfg();
  if (d.bkview) { c.view = d.bkview; S.bk.add = false; }
  else if (d.bkverd) c.verdict = d.bkverd;
  else if (d.bksel) { S.bk.sel = d.bksel; S.bk.add = false; S.bk.node = null; }
  else if (d.bknode) { S.bk.node = S.bk.node === d.bknode ? null : d.bknode; S.bk.sel = null; S.bk.add = false; }
  else if ('bkadd' in d) { S.bk.add = true; S.bk.sel = null; if (!['lib', 'lanes', 'matrix'].includes(c.view)) c.view = 'lib'; }
  else if ('bkncancel' in d) S.bk.add = false;
  else if ('bkx' in d) { bkExport(); return; }
  else if (d.bksave) { const v = s => ($('[data-' + s + ']') || {}).value || ''; S.cfg.bankEdit[d.bksave] = { std: v('bkestd').trim(), strength: v('bkestr'), note: v('bkenote').trim() };
    const u = S.cfg.bankUser.find(r => r[0] === d.bksave); if (u) { u[10] = S.cfg.bankEdit[d.bksave].std; u[13] = S.cfg.bankEdit[d.bksave].strength; delete S.cfg.bankEdit[d.bksave]; } toast('Saved for your company', 'ok'); }
  else if (d.bkreset) { delete S.cfg.bankEdit[d.bkreset]; toast('Back to the source value', 'ok'); }
  else if (d.bkdel) { S.cfg.bankUser = S.cfg.bankUser.filter(r => r[0] !== d.bkdel); delete S.cfg.bankEdit[d.bkdel]; S.bk.sel = null; toast('Company relation deleted', 'ok'); }
  else if ('bknsave' in d) {
    const v = s => (($('[data-' + s + ']') || {}).value || '').trim(), p = v('bknp'), s = v('bkns');
    if (!p || !s) { toast('Enter the predecessor and the successor', 'bad'); return; }
    const n = S.cfg.bankUser.reduce((m, r) => Math.max(m, +String(r[0]).slice(1) || 0), 0) + 1, id = 'U' + String(n).padStart(3, '0');
    S.cfg.bankUser.push([id, v('bkntype'), p, v('bknpp'), '', '', s, v('bknsp'), '', '', v('bknstd') || 'FS', '', '', v('bknstr'), v('bknsc'), v('bknwhy'), '', 'Company', 'Your company', '', '', '', '', '', '']);
    S.bk.add = false; S.bk.sel = id; toast('Company relation added', 'ok');
  }
  bkRedraw();
});
document.addEventListener('change', e => {
  if (S.step !== 'bank') return; const d = e.target.dataset, c = bkCfg(), v = e.target.value;
  if ('bktype' in d) c.type = v; else if ('bkpkg' in d) c.pkg = v; else if ('bkstr' in d) c.str = v; else if ('bksrc' in d) c.src = v; else if ('bkmx' in d) { c.mxPkg = v; c.mxTrade = ''; } else if ('bkmxt' in d) c.mxTrade = v; else return;
  bkRedraw();
});
document.addEventListener('input', e => {
  if (S.step !== 'bank' || !('bkq' in e.target.dataset)) return; bkCfg().q = e.target.value; clearTimeout(S.bk.qt);
  S.bk.qt = setTimeout(() => { const el = $('[data-bkq]'), pos = el ? el.selectionStart : 0; bkRedraw(); const n = $('[data-bkq]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } }, 250);
});
