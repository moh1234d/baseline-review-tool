/* ===== APP PART 46 (v9.74): Delay analysis – root causes (layout A: ranked table; layout C: the chain card when you open a row)
   + cause types and owners. Every origin = an activity on the driving path that added delay on its own (not carried from a predecessor),
   merged across windows and ranked by days of finish delay it explains. The cause type is suggested from the activity name / WBS
   (words per type, editable in Setup) or from how it slipped; the owner comes from the type's default owner in Setup.
   Both can be changed per origin; the owner also feeds "By responsible party" wherever you did not tag the event yourself. ===== */
const DL_CT_DEFAULT = [
  { id: 'sub', name: 'Submittals and shop drawings (contractor side)', words: 'submittal|submission|shop ?draw|mock ?-?up|sample|material approval request', owner: 'Contractor' },
  { id: 'app', name: 'Approvals and responses (employer side)', words: 'approv|review|response|\\brfi\\b|\\bifc\\b|consultant comment', owner: 'Employer' },
  { id: 'proc', name: 'Procurement and delivery', words: 'procure|purchase|\\bpo\\b|deliver|fabricat|supply|manufactur|shipping|import', owner: 'Contractor' },
  { id: 'acc', name: 'Site access and handover', words: 'access|handover|hand over|possession|site release|\\bnoc\\b to start|land', owner: 'Employer' },
  { id: 'res', name: 'Resources and productivity', words: '', owner: 'Contractor', from: 'dur' },
  { id: 'scope', name: 'Scope change and variations', words: 'variation|\\bvo\\b|change order|additional work|instruction|\\bsi\\b|re-?design', owner: 'Employer' },
  { id: 'auth', name: 'Authorities, permits and utilities', words: 'permit|authorit|civil defen[cs]e|\\bsec\\b|\\bnwc\\b|municipal|baladiya|energi[sz]|utility|utilities|\\bstc\\b|\\bdewa\\b', owner: 'Neutral' },
  { id: 'logic', name: 'Logic change and re-planning', words: '', owner: 'Contractor', from: 'logic', review: true },
  { id: 'wx', name: 'Weather and force majeure', words: 'rain|sand ?storm|weather|force majeure|heat', owner: 'Neutral' }
];
const DL_OWNERS = ['Contractor', 'Employer', 'Neutral', 'Unassigned'];
const dlCT = () => (S.cfg.dlCauses && S.cfg.dlCauses.length ? S.cfg.dlCauses : DL_CT_DEFAULT);
const dlCTById = id => dlCT().find(t => t.id === id) || null;
const dlRxCache = new Map(); const dlRx = w => { if (!w) return null; if (!dlRxCache.has(w)) { let r = null; try { r = new RegExp(w, 'i'); } catch (e) { } dlRxCache.set(w, r); } return dlRxCache.get(w); };
// suggested cause type: words in the activity name / WBS first, then how the activity slipped
function dlSuggestType(e) {
  const txt = (e.name || '') + ' | ' + (e.wbs || ''), T = dlCT();
  for (const t of T) { const r = dlRx(t.words); if (r && r.test(txt)) return { id: t.id, why: 'words in the activity name / WBS' }; }
  if (e.cause === E.DL_CAUSES.DUR) { const t = T.find(x => x.from === 'dur'); if (t) return { id: t.id, why: 'its duration grew' }; }
  if (e.cause === E.DL_CAUSES.LOGIC) { const t = T.find(x => x.from === 'logic'); if (t) return { id: t.id, why: 'its logic changed' }; }
  return { id: '', why: 'no word matched – waited / started late' };
}
const dlRcState = code => (S.dl.rc = S.dl.rc || {}, S.dl.rc[code] || {});
// type and owner in force for an origin (yours, else suggested / default)
function dlRcOf(code, e) {
  const st = dlRcState(code), sg = dlSuggestType(e || {}), type = st.type != null ? st.type : sg.id, ct = dlCTById(type);
  const owner = st.owner || (ct ? ct.owner : 'Unassigned');
  return { type, ct, owner, own: !!st.owner, typeSet: st.type != null, sg, review: !!(ct && ct.review) && !st.owner, ev: st.ev || '' };
}
// the event key carries the window and path: "W2:CODE#2" -> CODE
const dlKeyCode = k => String(k).replace(/^(A|W\d+):/, '').replace(/#\d+$/, '');
{ const _p = dlParty; dlParty = k => (S.dl.tags[k] && S.dl.tags[k].party) || (typeof S.dl.res !== 'undefined' && S.dl.res ? (() => { const x = dlEventRows(S.dl.res).find(y => y.key === k); return x ? dlRcOf(dlKeyCode(k), x.e).owner : _p(k); })() : _p(k)); }

// origins on the driving path (path 1) across all windows, merged by activity
function dlRootCauses(r) {
  const ws = r.mode === 'A' ? [{ idx: 0, paths: r.paths, target: r.target }] : r.windows, by = new Map(); let rec = 0; const recL = [];
  ws.forEach(w => { const p = w.paths[0]; if (!p) return; p.events.forEach(e => {
    if (e.own < 0) { rec += e.own; recL.push({ code: e.code, name: e.name, own: e.own, win: w.idx }); return; } if (!(e.own > 0)) return;
    let o = by.get(e.code); if (!o) by.set(e.code, o = { code: e.code, name: e.name, wbs: e.wbs, days: 0, wins: [], e, chain: [], flags: new Set() });
    o.days += e.own; if (!o.wins.includes(w.idx)) o.wins.push(w.idx); (e.flags || []).forEach(f => o.flags.add(f));
    const i = p.rows.findIndex(x => x.code === e.code); if (i >= 0) { const ch = p.rows.slice(i + 1).map(x => ({ code: x.code, name: x.name, own: x.own || 0 })); if (ch.length >= o.chain.length) o.chain = ch; } }); });
  const list = [...by.values()].sort((a, b) => b.days - a.days), slip = r.target ? r.target.slip || 0 : 0, add = list.reduce((s, o) => s + o.days, 0);
  let acc = 0; list.forEach((o, i) => { o.rank = i + 1; acc += o.days; o.cum = add ? acc / add * 100 : 0; o.share = add ? o.days / add * 100 : 0; o.flags = [...o.flags]; });
  return { list, add, rec, recL: recL.sort((a, b) => a.own - b.own), slip, other: slip - add - rec };
}
const dlWinTxt = w => w.length ? (w.every(x => x === 0) ? '–' : 'W' + (w.length > 1 && w[w.length - 1] === w[0] + w.length - 1 ? w[0] + '–' + w[w.length - 1] : w.join(', W'))) : '–';
const dlOwnCol = o => DL_PCOL[o] || '#5b6b7b';
function dlRcHtml(r) {
  const R = dlRootCauses(r); if (!R.list.length && !R.rec) return '';
  const top3 = R.list.slice(0, 3).reduce((s, o) => s + o.days, 0), N = n => Math.round(n), byO = {};
  R.list.forEach(o => { const k = dlRcOf(o.code, o.e).owner; byO[k] = (byO[k] || 0) + o.days; });
  const open = S.dl.rcOpen, show = S.dl.rcAll ? R.list : R.list.slice(0, 15);
  const typeSel = (o, x) => `<select class="dsel" data-rctype="${esc(o.code)}"><option value="">Not classified</option>${dlCT().map(t => `<option value="${esc(t.id)}" ${t.id === x.type ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${!x.typeSet && x.type ? `<span class="rc-sug" title="${esc('Suggested: ' + x.sg.why)}">suggested</span>` : ''}${x.review ? '<span class="rc-sug rc-rev">to review</span>' : ''}`;
  const ownSel = (o, x) => `<select class="dsel" data-rcown="${esc(o.code)}" style="border-color:${dlOwnCol(x.owner)};color:${dlOwnCol(x.owner)}">${DL_OWNERS.map(p => `<option ${p === x.owner ? 'selected' : ''}>${p}</option>`).join('')}</select>${x.own ? '' : '<span class="rc-sug" title="Default owner of this cause type (Setup)">default</span>'}`;
  const card = (o, x) => { const ch = o.chain.filter(c => c.code !== r.target.code), first = ch.slice(0, 3), more = Math.max(0, ch.length - 3 - 1), last = ch[ch.length - 1];
    return `<tr class="rc-card"><td colspan="${nc}"><div class="rc-c" style="border-left-color:${dlOwnCol(x.owner)}">
      <div class="rc-ch"><span class="rc-box rc-o"><b>${esc(o.code)}</b> ${esc(dtr(o.name, 40))} <b>${dsg(N(o.days))} d</b></span>${first.map(c => `<span class="rc-ar">→</span><span class="rc-box">${esc(c.code)} ${esc(dtr(c.name, 32))}${c.own >= 1 ? ' <b>+' + N(c.own) + '</b>' : ''}</span>`).join('')}${more > 0 ? `<span class="rc-ar">→ … ${more} more →</span>` : ''}${last && ch.length > 3 ? `<span class="rc-box">${esc(last.code)} ${esc(dtr(last.name, 32))}</span>` : ''}<span class="rc-ar">→</span><span class="rc-box rc-end">${esc(dtr(r.target.name, 40))}</span></div>
      <div class="rc-ev"><span>Why it is an origin: ${esc(o.flags.join('; ') || o.e.cause || '')}${o.e.cause ? ' · tool cause: ' + esc(o.e.cause) : ''}</span><label>Evidence / letter ref. <input class="dnote" data-rcev="${esc(o.code)}" value="${esc(x.ev)}" placeholder="letter, RFI, NCR, minutes…" style="width:240px"></label></div></div></td></tr>`; };
  const W = r.mode !== 'A', nc = W ? 7 : 6;
  const rows = show.map(o => { const x = dlRcOf(o.code, o.e), on = open === o.code;
    return `<tr class="rc-row${on ? ' on' : ''}" data-rcopen="${esc(o.code)}"><td>${o.rank}</td><td class="rc-act"><b>${esc(o.code)}</b> ${esc(o.name)}<br><small class="mut">${esc(dtr(o.wbs || '', 70))}${o.flags.length ? ' · ' + esc(dtr(o.flags[0], 80)) : ''}</small></td>${W ? `<td class="nw">${dlWinTxt(o.wins)}</td>` : ''}<td class="rc-sel"><div>${typeSel(o, x)}</div><div style="margin-top:4px">${ownSel(o, x)}</div></td><td class="n" style="min-width:90px"><b>${N(o.days)}</b><div class="rc-bar"><i style="width:${Math.max(2, o.days / (R.list[0].days || 1) * 100)}%;background:${dlOwnCol(x.owner)}"></i></div></td><td class="n">${N(o.cum)} %</td><td class="n">${o.chain.filter(c => c.code !== r.target.code).length}</td></tr>${on ? card(o, x) : ''}`; }).join('');
  const kp = (l, v, s) => `<div class="vt info"><span>${l}</span><b>${v}</b><small>${s || ''}</small></div>`;
  return `<section class="card" id="dl-rc"><h2>Root causes <small>origins of the delay, ranked by days of finish delay they explain</small></h2>
    <div class="verd">${kp('Finish movement', dsg(N(R.slip)) + ' d', esc(r.target.code))}${kp('Delay added by ' + R.list.length + ' origin' + (R.list.length === 1 ? '' : 's'), '+' + N(R.add) + ' d', 'ranked below')}${kp('Top 3 origins', N(top3) + ' d', R.add ? N(top3 / R.add * 100) + ' % of the delay added' : '')}${kp('Recovered on the path', dsg(N(R.rec)) + ' d', R.recL.length + ' activit' + (R.recL.length === 1 ? 'y' : 'ies'))}${kp('Other / small movements', dsg(N(R.other)) + ' d', 'under ' + (S.dl.min || 3) + ' d or not on path 1')}</div><p class="hint" style="margin:6px 0 0">Check: +${N(R.add)} added ${R.rec ? '− ' + N(-R.rec) + ' recovered ' : ''}${R.other ? (R.other > 0 ? '+ ' : '− ') + N(Math.abs(R.other)) + ' other ' : ''}= ${dsg(N(R.slip))} days finish movement.</p>
    <div class="rc-own">${DL_OWNERS.filter(k => byO[k]).map(k => `<span style="color:${dlOwnCol(k)}"><b>${esc(k)}</b> ${N(byO[k])} d</span>`).join(' · ')} <small class="mut">· cause types and default owners: Setup › Delay cause types and owners</small></div>
    <div class="bk-tw"><table class="bk-t rc-t"><thead><tr><th>#</th><th>Origin activity (first to slip on its own)</th>${W ? '<th>Window</th>' : ''}<th>Cause type / owner</th><th class="n">Days explained</th><th class="n">Cum.</th><th class="n">Activities it delayed</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${R.list.length > 15 ? `<div class="actions"><button class="btn sm" data-rcall="1">${S.dl.rcAll ? 'Show the top 15' : 'Show all ' + R.list.length}</button></div>` : ''}
    <p class="hint">Click a row for the chain it drove to the finish and to note the evidence. Days explained = delay the activity added on its own on the driving path (path 1), summed over the windows. Your cause types, owners and evidence are saved with the project. Delay assessment only – no entitlement is assessed.</p></section>`;
}
document.addEventListener('click', e => {
  if (S.step !== 'delay') return; const t = e.target.closest('[data-rcopen],[data-rcall]'); if (!t || e.target.closest('select,input')) return;
  if (t.dataset.rcopen) S.dl.rcOpen = S.dl.rcOpen === t.dataset.rcopen ? null : t.dataset.rcopen; else S.dl.rcAll = !S.dl.rcAll; viewDelay();
});
document.addEventListener('change', e => {
  if (S.step !== 'delay') return; const d = e.target.dataset; if (!d) return; S.dl.rc = S.dl.rc || {};
  if (d.rctype != null) { const o = S.dl.rc[d.rctype] = S.dl.rc[d.rctype] || {}; o.type = e.target.value; delete o.owner; viewDelay(); }
  else if (d.rcown != null) { const o = S.dl.rc[d.rcown] = S.dl.rc[d.rcown] || {}; o.owner = e.target.value; viewDelay(); }
  else if (d.rcev != null) { const o = S.dl.rc[d.rcev] = S.dl.rc[d.rcev] || {}; o.ev = e.target.value; }
  else return; if (typeof autosave === 'function') autosave();
});
// Setup › Delay cause types and owners
function dlCauseCard() {
  const T = dlCT(), custom = !!(S.cfg.dlCauses && S.cfg.dlCauses.length);
  return `<section class="card" id="st-dlct"><h2>Delay cause types and owners <small>Delay analysis › Root causes</small></h2><p class="hint" style="margin-top:0">Each origin of delay starts with the suggested cause type (from these words in the activity name or WBS, or from how it slipped) and this default owner. You can change both on any origin. Words are separated by | (a pattern).</p>
    <div class="scroll"><table class="tbl compact"><thead><tr><th>Cause type</th><th>Words that suggest it</th><th>Default owner</th><th>Mark “to review”</th><th></th></tr></thead><tbody>${T.map((t, i) => `<tr><td><input type="text" data-dlct="${i}" data-k="name" value="${esc(t.name)}" style="width:100%;min-width:220px"></td><td><input type="text" data-dlct="${i}" data-k="words" value="${esc(t.words || '')}" placeholder="${t.from === 'dur' ? '(duration growth)' : t.from === 'logic' ? '(logic changed)' : ''}" style="width:100%;min-width:240px"></td><td><select data-dlct="${i}" data-k="owner">${DL_OWNERS.map(o => `<option ${o === t.owner ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td><input type="checkbox" data-dlct="${i}" data-k="review" ${t.review ? 'checked' : ''}></td><td><button class="btn sm" data-dlctdel="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>
    <div class="actions"><button class="btn sm" data-dlctadd="1">+ Add cause type</button>${custom ? '<button class="btn sm" data-dlctreset="1">Back to defaults</button>' : ''}</div></section>`;
}
const dlCtEdit = () => { if (!S.cfg.dlCauses || !S.cfg.dlCauses.length) S.cfg.dlCauses = JSON.parse(JSON.stringify(DL_CT_DEFAULT)); return S.cfg.dlCauses; };
document.addEventListener('change', e => {
  const d = e.target.dataset; if (!d || d.dlct == null) return; const T = dlCtEdit(), t = T[+d.dlct]; if (!t) return;
  if (d.k === 'words') { try { new RegExp(e.target.value, 'i'); } catch (x) { toast('Not a valid word list', 'bad'); return; } }
  t[d.k] = d.k === 'review' ? e.target.checked : e.target.value; dlRxCache.clear(); if (typeof autosave === 'function') autosave();
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-dlctadd],[data-dlctdel],[data-dlctreset]'); if (!t) return;
  if (t.dataset.dlctreset) S.cfg.dlCauses = null;
  else { const T = dlCtEdit(); if (t.dataset.dlctadd) T.push({ id: 'c' + Date.now().toString(36), name: 'New cause type', words: '', owner: 'Unassigned' }); else T.splice(+t.dataset.dlctdel, 1); }
  dlRxCache.clear(); if (typeof autosave === 'function') autosave(); const el = $('#st-dlct'); if (el) el.outerHTML = dlCauseCard();
});
// Excel sheet and Word table
function dlRcSheet(wb, hdr, title) {
  const r = S.dl.res; if (!r) return; const R = dlRootCauses(r); if (!R.list.length) return;
  const ws = wb.addWorksheet('Root causes'); title(ws, 'Root causes – origins of the delay ranked by days explained', 'Finish movement ' + Math.round(R.slip) + ' d; explained by origins ' + Math.round(R.add) + ' d; recovered ' + Math.round(R.rec) + ' d; other ' + Math.round(R.other) + ' d. Delay assessment only.', 11);
  ws.columns = [{ width: 5 }, { width: 16 }, { width: 50 }, { width: 36 }, { width: 10 }, { width: 34 }, { width: 13 }, { width: 11 }, { width: 11 }, { width: 11 }, { width: 40 }, { width: 60 }];
  ws.getRow(4).values = ['#', 'ID', 'Origin activity', 'WBS', 'Window', 'Cause type', 'Owner', 'Days explained', 'Cumulative %', 'Activities it delayed', 'Evidence / reference', 'Why it is an origin']; hdr(ws, 4);
  R.list.forEach((o, i) => { const x = dlRcOf(o.code, o.e); ws.getRow(5 + i).values = [o.rank, o.code, o.name, o.wbs || '', dlWinTxt(o.wins), x.ct ? x.ct.name : 'Not classified', x.owner + (x.own ? '' : ' (default)'), Math.round(o.days * 10) / 10, Math.round(o.cum), o.chain.length, x.ev, o.flags.join('; ')]; });
}
function dlRcWord(ch, H2, grid, P) {
  const r = S.dl.res; if (!r) return; const R = dlRootCauses(r); if (!R.list.length) return;
  ch.push(H2('Root causes – where the delay started'));
  ch.push(P('The finish moved ' + Math.round(R.slip) + ' days. ' + R.list.length + ' origin activit' + (R.list.length === 1 ? 'y' : 'ies') + ' on the driving path added ' + Math.round(R.add) + ' days on their own; ' + Math.round(-R.rec) + ' days were recovered on the path. The table ranks the origins by the days they explain; cause types and owners are the reviewer’s classification.'));
  ch.push(grid(['#', 'Origin activity', 'Cause type', 'Owner', 'Days', 'Cum. %'], R.list.slice(0, 12).map(o => { const x = dlRcOf(o.code, o.e); return [String(o.rank), o.code + ' ' + dtr(o.name, 60), x.ct ? x.ct.name : 'Not classified', x.owner, String(Math.round(o.days)), Math.round(o.cum) + ' %']; }), [500, 4100, 2500, 1100, 800, 906]));
}
