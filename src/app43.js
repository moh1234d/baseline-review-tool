/* ===== APP PART 43 (v9.66): Relationship Bank – its own section (Knowledge > Relationship bank).
   Three switchable views chosen by the planner: A library table with detail panel, B package lanes, C trade matrix;
   plus Our projects (practice of the 14 sample projects), Productivity (v9.67: productivity bank v2 from app44) and Lead times. Company relations and edits are saved in the settings. ===== */
const BK_STR = { 'Mandatory': '#c0392b', 'Best practice': '#1d5fa8', 'Check (soft)': '#b45309', 'Method step': '#7c8794' };
const BK_VIEWS = [['lib', 'Library'], ['lanes', 'Package lanes'], ['matrix', 'Trade matrix'], ['prac', 'Our projects'], ['prod', 'Productivity'], ['lead', 'Lead times']];
const BK_TYPES = [['All', 'All types'], ['Building', 'Building'], ['Hotel', 'Hotel'], ['Infrastructure', 'Infrastructure']];
const BK_SRC = [['All', 'All sources'], ['Book', 'Books'], ['Web research', 'Web research'], ['Tool library', 'Tool rules'], ['Company', 'Company (yours)']];
const BK_STRS = [['All', 'Any strength'], ['Mandatory', 'Mandatory'], ['Best practice', 'Best practice'], ['Check (soft)', 'Check'], ['Method step', 'Method step']];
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
  return list.filter(o => bkTypeOk(o, c.type) && (noPkg || c.pkg === 'All' || o.pp === c.pkg || o.sp === c.pkg) && (c.str === 'All' ? (c.steps || o.strength !== 'Method step') : o.strength === c.str) && (c.src === 'All' || o.srcType === c.src)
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
      <label>Strength ${bkSel('bkstr', c.str, BK_STRS)}</label><label title="Steps inside one activity (from the source books) – hidden by default"><input type="checkbox" data-bksteps ${c.steps ? 'checked' : ''}> Show method steps</label><label>Source ${bkSel('bksrc', c.src, BK_SRC)}</label>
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
   <div class="ql-edr"><button class="btn sm" data-bksave="${esc(o.id)}">Save</button>${o.edited ? `<button class="btn sm" data-bkreset="${esc(o.id)}">Back to source</button>` : ''}${o.srcType === 'Company' ? `<button class="btn sm" data-bkdel="${esc(o.id)}">Delete</button>` : ''}</div></div>`;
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
   <div class="ql-edr"><button class="btn sm" data-bknsave>Add</button><button class="btn sm" data-bkncancel>Cancel</button></div></div>`;
}

// ---- B: package lanes – each package's activities in build order (longest-path layers)
function bkLanes(list) {
  const lanes = new Map(), cross = [];
  for (const o of list) { if (o.pp && o.pp === o.sp) { if (!lanes.has(o.pp)) lanes.set(o.pp, []); lanes.get(o.pp).push(o); } else cross.push(o); }
  const html = [...lanes.entries()].sort((a, b) => b[1].length - a[1].length).map(([p, rs]) => {
    const nodes = [...new Set(rs.flatMap(o => [o.pred, o.succ]))], lay = new Map(nodes.map(n => [n, 0]));
    for (let it = 0; it < nodes.length; it++) { let ch = false; for (const o of rs) { if (o.pred === o.succ) continue; const v = lay.get(o.pred) + 1; if (v > lay.get(o.succ) && v < 60) { lay.set(o.succ, v); ch = true; } } if (!ch) break; }
    // v9.78: one row per connected chain – unrelated chains no longer share columns (they looked like one sequence)
    const grp = new Map(nodes.map(n => [n, n])), root = n => { while (grp.get(n) !== n) n = grp.get(n); return n; };
    for (const o of rs) grp.set(root(o.pred), root(o.succ));
    const chains = new Map(); for (const n of nodes) { const r = root(n); if (!chains.has(r)) chains.set(r, []); chains.get(r).push(n); }
    const mand = new Set(rs.filter(o => o.strength === 'Mandatory').flatMap(o => [o.pred + '|' + o.succ]));
    const colHtml = [...chains.values()].sort((a, b) => b.length - a.length).map(ch => { const cols = []; for (const n of ch) { const l = lay.get(n); (cols[l] = cols[l] || []).push(n); }
      return `<div class="bk-chain">${cols.filter(Boolean).map(cl => `<div class="bk-col">${cl.map(n => `<button class="bk-node ${S.bk.node === n ? 'on' : ''}" data-bknode="${esc(n)}" title="${esc(n)}">${esc(n)}</button>`).join('')}</div>`).join('<div class="bk-arr">→</div>')}</div>`; }).join('');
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
// ---- Productivity bank (v9.67): key activities with confidence + all source rates; company overrides and hours per day saved in the settings
const PB_CONF = { 'High': '#2e7d4f', 'Medium': '#1d5fa8', 'Low': '#b45309', 'Low (single Gulf source)': '#b45309', 'No data': '#5b6b7b' };
function pbCfg() { const c = bkCfg(); c.pv = c.pv || 'key'; c.ppkg = c.ppkg || 'All'; c.pconf = c.pconf || 'All'; c.pfam = c.pfam == null ? 'All' : c.pfam; c.pq = c.pq || '';
  S.cfg.bankProd = Object.assign({ hpd: 8, ov: {} }, S.cfg.bankProd || {}); S.cfg.bankProd.ov = S.cfg.bankProd.ov || {}; return c; }
// one key activity as an object, with the company override applied
function pbKey(k) {
  const o = { key: k[0], pkg: k[1], trade: k[2], act: k[3], unit: k[4], rec: k[5], crew: k[6], conf: k[7], basis: k[8], fam: k[9], note: k[10] };
  o.nSrc = o.fam.filter(v => v != null).length; o.srcRec = o.rec; o.srcCrew = o.crew;
  const ov = S.cfg.bankProd.ov[o.key]; if (ov) { if (ov.mh > 0) o.rec = ov.mh; if (ov.crew > 0) o.crew = ov.crew; o.myNote = ov.note || ''; o.edited = true; }
  return o;
}
function pbKeys() { pbCfg(); return PB.keys.map(pbKey); }
const pbN = (v, d) => v == null || !isFinite(v) ? '—' : (+v).toFixed(d == null ? (v >= 10 ? 1 : v >= 1 ? 2 : 3) : d);
const pbConf = s => bkBadge(s === 'Low (single Gulf source)' ? 'Low · 1 Gulf source' : s, PB_CONF[s] || '#5b6b7b');
function bkProd() {
  const c = pbCfg(), H = S.cfg.bankProd.hpd || 8;
  const tabs = bkSeg('pbv', c.pv, [['key', 'Key activities (' + PB.keys.length + ')'], ['all', 'All source rates (' + PB.rates.length.toLocaleString() + ')']]);
  const hpd = `<label title="Working hours per man-day, used for output per day. Saved in your settings.">Hours / day <input type="number" data-pbhpd min="1" max="24" step="0.5" value="${H}" style="width:64px"></label>`;
  const nOv = Object.keys(S.cfg.bankProd.ov).length;
  const head = `<section class="card"><div class="ql-top"><div class="ql-ctl">${tabs}${hpd}</div><small class="mut">Productivity bank data v${PB.v} · man-hours per unit (MH/unit) · output per man-day = hours ÷ MH/unit${nOv ? ' · ' + nOv + ' company rate' + (nOv > 1 ? 's' : '') : ''}</small></div></section>`;
  return head + (c.pv === 'all' ? pbAll(c, H) : pbKeyView(c, H));
}
function pbKeyView(c, H) {
  const all = pbKeys(), pk = [...new Set(all.map(o => o.pkg))], q = c.pq.trim().toLowerCase();
  const list = all.filter(o => (c.ppkg === 'All' || o.pkg === c.ppkg) && (c.pconf === 'All' || o.conf.startsWith(c.pconf)) && (!q || [o.key, o.trade, o.act, o.note].join(' ').toLowerCase().includes(q)));
  const ctl = `<div class="ql-ctl" style="margin-bottom:8px"><label>Package ${bkSel('pbpkg', c.ppkg, [['All', 'All packages']].concat(pk.map(p => [p, p])))}</label>
    <label>Confidence ${bkSel('pbconf', c.pconf, [['All', 'Any'], ['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low'], ['No data', 'No data']])}</label>
    <label><input type="search" data-pbq value="${esc(c.pq)}" placeholder="Search activity or trade" style="width:190px"></label></div>`;
  const rows = list.map(o => `<tr class="${S.bk.pk === o.key ? 'on' : ''}" data-pbsel="${esc(o.key)}"><td class="nw"><small class="mut">${esc(o.key)}</small></td><td>${esc(o.act)}<br><small class="mut">${esc(o.pkg)} · ${esc(o.trade)}</small></td><td>${esc(o.unit)}</td>
    <td class="nw"><b>${pbN(o.rec)}</b>${o.edited ? ' <small title="your company rate">✎</small>' : ''}</td><td class="nw">${pbN(o.rec ? H / o.rec : null, null)}</td><td class="nw">${o.crew ? pbN(o.crew, 1) : '—'}</td><td class="nw">${o.rec && o.crew ? pbN(o.crew * H / o.rec, null) : '—'}</td><td class="nw">${pbConf(o.conf)}</td><td class="nw">${o.nSrc}</td></tr>`).join('');
  return `<div class="ql-lay"><section class="card" style="min-width:0">${ctl}<div class="mut" style="font-size:12.5px;margin-bottom:6px">${list.length} key activit${list.length === 1 ? 'y' : 'ies'} · click a row for the sources and your company rate</div>
    <div class="bk-tw"><table class="bk-t"><thead><tr><th>Code</th><th style="width:38%">Activity</th><th>Unit</th><th>MH / unit</th><th>Unit / man-day</th><th>Crew</th><th>Unit / crew-day</th><th>Confidence</th><th>Sources</th></tr></thead><tbody>${rows || '<tr><td colspan="9" class="mut">No activity matches the filter.</td></tr>'}</tbody></table></div></section>
    <aside class="card ql-side">${pbSide(all, H)}</aside></div>`;
}
function pbSide(all, H) {
  const o = all.find(x => x.key === S.bk.pk);
  if (!o) return `<h3 style="margin-top:0">How the rates were set</h3><p class="mut" style="font-size:13px">Each source rate was converted to man-hours per unit (crew × hours ÷ output). Methvin rates are tradesman- or machine-hours, so they are shown but not used for the recommendation.</p>
    <p style="font-size:13px"><b>Recommended</b> = median of the crew-based sources when there are 3 or more, otherwise the Gulf crew-based sources.</p>
    <p style="font-size:13px">${pbConf('High')} 3+ sources within 2× (2+ crew-based) · ${pbConf('Medium')} 2+ within 3×, or within 4× with a Gulf source · ${pbConf('Low')} otherwise.</p><p class="mut" style="font-size:13px">Set your own company rate on any activity; it replaces the recommendation in the tool and is saved in your settings.</p>`;
  const vals = o.fam.map((v, i) => [i, v]).filter(x => x[1] != null), mx = Math.max(...vals.map(x => x[1]), o.rec || 0) || 1;
  const bars = vals.map(([i, v]) => `<div style="margin:5px 0"><div style="font-size:12px">${esc(PB.fams[i])}</div><div style="display:flex;align-items:center;gap:6px"><div style="height:9px;border-radius:3px;background:${i === 5 ? '#8a96a3' : '#1d5fa8'};width:${Math.max(2, 100 * v / mx * 0.7)}%"></div><small><b>${pbN(v)}</b></small></div></div>`).join('');
  const src = PB.rates.filter(r => r[6] === o.key), ov = S.cfg.bankProd.ov[o.key] || {};
  return `<h3 style="margin-top:0">${esc(o.act)}</h3><div class="mut" style="font-size:12.5px">${esc(o.key)} · ${esc(o.pkg)} · ${esc(o.trade)} · per ${esc(o.unit)}</div>
    <p style="margin:8px 0">${pbConf(o.conf)} <small class="mut">${esc(o.basis)}</small></p>
    <div style="font-size:13px">Recommended <b>${pbN(o.srcRec)}</b> MH/${esc(o.unit)} = <b>${pbN(o.srcRec ? H / o.srcRec : null)}</b> ${esc(o.unit)}/man-day${o.srcCrew ? ' · typical crew ' + pbN(o.srcCrew, 1) : ''}</div>
    ${o.note ? `<p style="font-size:13px;background:var(--chip);padding:6px 8px;border-radius:6px">${esc(o.note)}</p>` : ''}
    <h4 style="margin:12px 0 4px">By source (MH/${esc(o.unit)})</h4>${bars || '<p class="mut">No source rate.</p>'}<small class="mut">Grey = Methvin tradesman-hours (shown, not used).</small>
    <h4 style="margin:14px 0 4px">Your company rate</h4>
    <div class="ql-ctl" style="flex-wrap:wrap"><label>MH / ${esc(o.unit)} <input type="number" data-pbomh min="0" step="0.01" value="${ov.mh || ''}" placeholder="${pbN(o.srcRec)}" style="width:80px"></label><label>Crew <input type="number" data-pbocrew min="0" step="0.5" value="${ov.crew || ''}" placeholder="${o.srcCrew ? pbN(o.srcCrew, 1) : ''}" style="width:64px"></label></div>
    <input type="text" data-pbonote value="${esc(ov.note || '')}" placeholder="Note (project, method, source)" style="width:100%;margin-top:6px">
    <div style="margin-top:6px;display:flex;gap:6px"><button class="btn sm primary" data-pbosave="${esc(o.key)}">Save company rate</button>${o.edited ? `<button class="btn sm" data-pboreset="${esc(o.key)}">Back to recommended</button>` : ''}</div>
    <h4 style="margin:14px 0 4px">Contributing rates (${src.length})</h4><div style="max-height:260px;overflow:auto;font-size:12px">${src.slice(0, 80).map(r => `<div style="padding:3px 0;border-bottom:1px solid var(--line)"><b>${pbN(r[3])}</b> · ${esc(r[1])}<br><small class="mut">${esc(PB.fams[r[0]].split(' (')[0])} · ${esc(r[4])} · ${esc(r[5])}</small></div>`).join('') || '<span class="mut">None linked.</span>'}${src.length > 80 ? '<div class="mut">… and ' + (src.length - 80) + ' more in All source rates</div>' : ''}</div>`;
}
function pbAll(c, H) {
  const q = c.pq.trim().toLowerCase(), MAX = 400, KN = {}; PB.keys.forEach(k => { KN[k[0]] = k[3]; });
  const list = PB.rates.filter(r => (c.pfam === 'All' || String(r[0]) === String(c.pfam)) && (!q || (r[1] + ' ' + r[7] + ' ' + r[6]).toLowerCase().includes(q)));
  const ctl = `<div class="ql-ctl" style="margin-bottom:8px"><label>Source ${bkSel('pbfam', String(c.pfam), [['All', 'All sources']].concat(PB.fams.map((f, i) => [String(i), f])))}</label>
    <label><input type="search" data-pbq value="${esc(c.pq)}" placeholder="Search description or category" style="width:220px"></label></div>`;
  const rows = list.slice(0, MAX).map(r => `<tr><td><small>${esc(PB.fams[r[0]].split(' (')[0])}</small></td><td>${esc(r[1])}<br><small class="mut">${esc(r[7])}</small></td><td>${esc(r[2])}</td><td class="nw"><b>${pbN(r[3])}</b></td><td class="nw">${pbN(r[3] ? H / r[3] : null)}</td><td><small>${esc(r[4])}</small></td><td><small class="mut">${esc(r[5])}</small></td><td>${r[6] ? `<button class="btn sm" data-pbgo="${esc(r[6])}" title="${esc(KN[r[6]] || '')}">${esc(r[6])}</button>` : ''}</td></tr>`).join('');
  return `<section class="card" style="min-width:0">${ctl}<div class="mut" style="font-size:12.5px;margin-bottom:6px">${list.length.toLocaleString()} rate${list.length === 1 ? '' : 's'}${list.length > MAX ? ' (first ' + MAX + ' shown – narrow the search)' : ''} · duplicates across sheets removed · the key code links a rate to a key activity</div>
    <div class="bk-tw"><table class="bk-t"><thead><tr><th>Source</th><th style="width:40%">Description</th><th>Unit</th><th>MH / unit</th><th>Unit / man-day</th><th>As published</th><th>Ref</th><th>Key</th></tr></thead><tbody>${rows || '<tr><td colspan="8" class="mut">Nothing matches.</td></tr>'}</tbody></table></div></section>`;
}
function bkLead() {
  /* v9.73: durations are editable (your company values, saved in the settings); "Unit" is the material's quantity unit from the book, every duration is in days */
  const ed = S.cfg.bankLead = S.cfg.bankLead || {}, n = Object.keys(ed).length, F = ['sub', 'app', 'proc', 'mfg'];
  const row = r => { const e = ed[r[0]] || {}, v = F.map((f, i) => e[f] != null && e[f] !== '' ? +e[f] : r[3 + i]), tot = v.reduce((s, x) => s + (+x || 0), 0), ch = F.some(f => e[f] != null && e[f] !== '');
    return `<tr class="${ch ? 'on' : ''}"><td class="nw">${esc(r[0])}</td><td>${esc(r[1])}${e.note ? `<br><small class="mut">${esc(e.note)}</small>` : ''}</td><td>${esc(r[2])}</td>
      ${F.map((f, i) => { const own = e[f] != null && e[f] !== ''; return `<td><input type="number" min="0" step="1" data-bklt="${esc(r[0])}" data-f="${f}" value="${own ? +e[f] : ''}" placeholder="${r[3 + i]}" title="Book: ${r[3 + i]} days" style="width:64px;${own ? 'font-weight:700' : ''}"></td>`; }).join('')}
      <td class="nw"><b>${tot}</b>${ch ? ` <small class="mut" title="Book total">(${r[7]})</small>` : ''}</td><td><input type="text" data-bklt="${esc(r[0])}" data-f="note" value="${esc(e.note || '')}" placeholder="Note / source" style="width:140px"></td><td>${ch || e.note ? `<button class="btn sm" data-bkltreset="${esc(r[0])}">Book value</button>` : ''}</td></tr>`; };
  return `<section class="card"><p class="mut" style="margin-top:0">Material lead times to first delivery on site, <b>all durations are in days</b> (Al Habtoor manual, Section 6; minimum durations). "Material unit" is how the material is measured (m, nos) – not the unit of the duration. Type your own days over any value (grey = book value); totals add up again and your values are saved in the settings and used in the Excel export.${n ? ' <b>' + n + ' material' + (n > 1 ? 's' : '') + ' edited.</b> <button class="btn sm" data-bkltall>Back to book values for all</button>' : ''}</p><div class="bk-tw"><table class="bk-t"><thead><tr><th>Code</th><th>Material</th><th>Material unit</th><th>Submittal (days)</th><th>Approval (days)</th><th>Procurement (days)</th><th>Manufacture &amp; delivery (days)</th><th>Total (days)</th><th>Your note</th><th></th></tr></thead><tbody>
  ${BANK.lead.map(row).join('')}</tbody></table></div></section>`;
}
const bkLeadRows = () => { const ed = S.cfg.bankLead || {}, F = ['sub', 'app', 'proc', 'mfg']; return BANK.lead.map(r => { const e = ed[r[0]] || {}, v = F.map((f, i) => e[f] != null && e[f] !== '' ? +e[f] : r[3 + i]); return [r[0], r[1], r[2]].concat(v).concat([v.reduce((s, x) => s + (+x || 0), 0), r[8], F.some(f => e[f] != null && e[f] !== '') ? 'Yes' : '', e.note || '', r[7]]); }); };

async function bkExport() {
  const X = await lib('exceljs'), wb = new X.Workbook(); wb.creator = S.cfg.preparedBy || 'Baseline Review Tool';
  const sheet = (name, title, head, rows, widths) => { const ws = wb.addWorksheet(name); ws.addRow([title + ' · Relationship bank data v' + BANK.v + ' · Baseline Review Tool v' + E.VERSION]).font = { bold: true, size: 13 }; ws.addRow([]);
    const h = ws.addRow(head); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A41' } }; });
    rows.forEach(r => { ws.addRow(r).alignment = { vertical: 'top', wrapText: true }; }); ws.columns = widths.map(w => ({ width: w })); ws.views = [{ state: 'frozen', ySplit: 3 }]; ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: head.length } }; };
  sheet('Relationships', 'Relationships (your edits applied)', ['ID', 'Project type', 'Predecessor', 'Pred. package', 'Pred. trade', 'Pred. system', 'Successor', 'Succ. package', 'Succ. trade', 'Succ. system', 'Standard', 'Fast-track', 'Conservative', 'Strength', 'Scope', 'Why', 'Gulf note', 'Your note', 'Source type', 'Source', 'Page', 'Link', 'Our projects', 'Usual relation', 'Median lag', 'Standard vs our projects', 'Edited'],
    bkAll().map(o => [o.id, o.type, o.pred, o.pp, o.pt, o.ps, o.succ, o.sp, o.st, o.ss, o.std, o.fast, o.cons, o.strength, o.scope, o.why, o.gulf, o.note || '', o.srcType, o.src, o.page, o.link, o.ourUse, o.ourRel, o.ourLag, o.vs, o.edited ? 'Yes' : '']),
    [7, 16, 30, 13, 16, 16, 30, 13, 16, 16, 12, 10, 10, 12, 14, 36, 30, 24, 12, 30, 6, 24, 10, 9, 8, 16, 7]);
  sheet('Our projects', 'Company practice from the 14 sample projects', ['Predecessor', 'Pred. package', 'Pred. trade', 'Successor', 'Succ. package', 'Succ. trade', 'Projects with both', 'Projects linking', 'Verdict', 'Usual relation', 'Votes', 'Median lag', 'Places linked', 'Other way', 'Tool rule', 'Projects', 'Example'], BANK.prac, [26, 12, 16, 26, 12, 16, 9, 9, 20, 9, 16, 8, 8, 8, 10, 40, 60]);
  const H = (S.cfg.bankProd || {}).hpd || 8;
  sheet('Productivity key', 'Key activities, productivity bank data v' + PB.v + ' (your company rates applied; ' + H + ' h per man-day)', ['Code', 'Package', 'Trade', 'Activity', 'Unit', 'MH per unit', 'Unit per man-day', 'Crew', 'Unit per crew-day', 'Confidence', 'Basis', 'Recommended MH per unit', 'Your company rate', 'Your note'].concat(PB.fams.map(f => f.split(' (')[0] + ' MH/unit')).concat(['Note']),
    pbKeys().map(o => [o.key, o.pkg, o.trade, o.act, o.unit, o.rec, o.rec ? +(H / o.rec).toFixed(3) : '', o.crew, o.rec && o.crew ? +(o.crew * H / o.rec).toFixed(3) : '', o.conf, o.basis, o.srcRec, o.edited ? 'Yes' : '', o.myNote || ''].concat(o.fam.map(v => v == null ? '' : v)).concat([o.note])),
    [7, 12, 16, 44, 6, 9, 9, 7, 9, 12, 26, 11, 9, 24].concat(PB.fams.map(() => 11)).concat([60]));
  sheet('Productivity rates', 'All source rates normalised to man-hours per unit', ['Source', 'Description', 'Category', 'Unit', 'MH per unit', 'As published', 'Reference', 'Key activity'], PB.rates.map(r => [PB.fams[r[0]], r[1], r[7], r[2], r[3], r[4], r[5], r[6]]), [30, 60, 26, 7, 10, 46, 18, 9]);
  sheet('Lead times', 'Material lead times, days (Al Habtoor manual, Section 6; your values applied)', ['Code', 'Material', 'Material unit', 'Submittal (days)', 'Approval (days)', 'Procurement (days)', 'Manufacture & delivery (days)', 'Total (days)', 'Table', 'Edited by you', 'Your note', 'Book total (days)'], bkLeadRows(), [9, 46, 9, 10, 10, 11, 13, 9, 9, 9, 30, 10]);
  sheet('Sources', 'Sources', ['Source', 'Type', 'Used for', 'Link / note'], BANK.src, [60, 28, 60, 60]);
  download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Relationship_Bank_data_v' + BANK.v + '_tool_v' + E.VERSION + '.xlsx');
}

function bkRedraw() { autosave(); const y = window.scrollY; viewBank(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  if (S.step !== 'bank') return; const t = e.target.closest('[data-bkview],[data-bksel],[data-bknode],[data-bkadd],[data-bkx],[data-bksave],[data-bkreset],[data-bkdel],[data-bknsave],[data-bkncancel],[data-bkverd],[data-pbv],[data-pbsel],[data-pbosave],[data-pboreset],[data-pbgo],[data-bkltreset],[data-bkltall]'); if (!t) return;
  const d = t.dataset, c = bkCfg();
  if (d.bkview) { c.view = d.bkview; S.bk.add = false; }
  else if (d.bkverd) c.verdict = d.bkverd;
  else if (d.bkltreset) { delete (S.cfg.bankLead || {})[d.bkltreset]; toast('Back to the book value', 'ok'); }
  else if ('bkltall' in d) { S.cfg.bankLead = {}; toast('All lead times back to the book values', 'ok'); }
  else if (d.pbv) { pbCfg().pv = d.pbv; }
  else if (d.pbsel) S.bk.pk = S.bk.pk === d.pbsel ? null : d.pbsel;
  else if (d.pbgo) { const p = pbCfg(); p.pv = 'key'; p.ppkg = 'All'; p.pconf = 'All'; p.pq = ''; S.bk.pk = d.pbgo; }
  else if (d.pbosave) { const n = s => +(($('[data-' + s + ']') || {}).value || 0), mh = n('pbomh'), crew = n('pbocrew'), note = (($('[data-pbonote]') || {}).value || '').trim();
    pbCfg(); if (!(mh > 0) && !(crew > 0) && !note) { delete S.cfg.bankProd.ov[d.pbosave]; toast('Enter a rate or a crew', 'bad'); }
    else { S.cfg.bankProd.ov[d.pbosave] = { mh: mh > 0 ? mh : 0, crew: crew > 0 ? crew : 0, note }; toast('Company rate saved', 'ok'); } }
  else if (d.pboreset) { pbCfg(); delete S.cfg.bankProd.ov[d.pboreset]; toast('Back to the recommended rate', 'ok'); }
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
  if (d.bklt) { const ed = S.cfg.bankLead = S.cfg.bankLead || {}, o = ed[d.bklt] = ed[d.bklt] || {}; if (d.f === 'note') o.note = v.trim(); else { const x = v === '' ? null : Math.max(0, Math.round(+v)); if (x == null || isNaN(x)) delete o[d.f]; else o[d.f] = x; } if (!['sub', 'app', 'proc', 'mfg', 'note'].some(k => o[k] != null && o[k] !== '')) delete ed[d.bklt]; bkRedraw(); return; }
  if ('bksteps' in d) c.steps = e.target.checked; else if ('bktype' in d) c.type = v; else if ('bkpkg' in d) c.pkg = v; else if ('bkstr' in d) c.str = v; else if ('bksrc' in d) c.src = v; else if ('bkmx' in d) { c.mxPkg = v; c.mxTrade = ''; } else if ('bkmxt' in d) c.mxTrade = v; else if ('pbpkg' in d) pbCfg().ppkg = v; else if ('pbconf' in d) pbCfg().pconf = v; else if ('pbfam' in d) pbCfg().pfam = v; else if ('pbhpd' in d) { pbCfg(); const h = +v; if (h > 0 && h <= 24) S.cfg.bankProd.hpd = h; } else return;
  bkRedraw();
});
document.addEventListener('input', e => {
  if (S.step !== 'bank') return; const d = e.target.dataset, k = 'bkq' in d ? 'bkq' : 'pbq' in d ? 'pbq' : ''; if (!k) return;
  if (k === 'bkq') bkCfg().q = e.target.value; else pbCfg().pq = e.target.value; clearTimeout(S.bk.qt);
  S.bk.qt = setTimeout(() => { const el = $('[data-' + k + ']'), pos = el ? el.selectionStart : 0; bkRedraw(); const n = $('[data-' + k + ']'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } }, 250);
});
