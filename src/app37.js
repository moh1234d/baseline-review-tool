/* ===== APP PART 37: Quick review > Build sequence as a checklist (Option 1, v9.47) =====
   Is the order of work correct? One card per sequence rule, the places where the baseline does not follow it in plain sentences,
   tick a place to add it to the comment sheet for the contractor (Word, and the Excel export). The charts (app36) and the
   detection / settings / rule editor (app17–18) are in closed sections at the bottom. */
const QSC = { missing: ['No link', '#c0392b', 'nothing ties the two steps together'], overlap: ['Starts too early', '#d98a1c', 'the next step starts before the one before it is done'], relation: ['Unusual link', '#4a6fa5', 'start-to-start alone, or a negative lag'], lag: ['Lag short', '#8e5aa8', 'shorter than the standard lag (cure or test time)'] };
const QSC_WHY = {
  A1: 'Work on site starts only when its shop drawings are approved.', A2: 'Work on site starts only when its materials are bought and delivered.', A3: 'Testing cannot finish before the work it tests is finished.', A4: 'The building is handed over only after testing and commissioning.',
  B1: 'Foundations follow the excavation.', B2: 'The structure follows the foundations.', B3: 'Each floor’s structure starts after the floor below it.', B5: 'In wet areas (toilets, kitchens, balconies, terraces…) screed is laid on finished waterproofing; dry areas need no waterproofing. Roof and facade waterproofing have their own rules.', B7: 'Facade and glazing start when block work is done on all floors, for safety.', B8: 'The roof is waterproofed after its structure, and finished after the waterproofing.',
  C1: 'MEP first fix goes into the walls after the block work is built.', C2: 'Walls are plastered only after the MEP pipes and conduits inside them are installed.', C3: 'Pipes are tested before walls and ceilings are closed over them.', C4: 'Wet-area waterproofing goes on plastered walls.', C5: 'Tiles are laid on a finished and cured screed.', C6: 'Ceilings close only after the MEP above them is installed and tested.', C7: 'First-coat paint goes on finished ceilings.',
  C8a: 'Putty goes on finished plaster.', C8b: 'First-coat paint goes on finished putty.', C8c: 'First-coat paint goes on finished plaster.', C9: 'Cables are pulled after plaster and first-coat paint, so they are not damaged.', C10: 'Gypsum ceilings, paint, joinery and floor finishes need the floor closed in by the facade; plaster and block work do not.', C13: 'Wet-area walls are tiled before the ceiling closes.', C14: 'Floors are tiled after overhead work, so the tiles are not damaged.', C15: 'Tile skirting follows the floor tiles.',
  C16: 'Final-coat paint is the last wet finish, after ceilings, floors, skirting and MEP second fix.', C17: 'Timber skirting follows the floor finish.', C19: 'Doors and joinery are fixed after the final coat of paint.', C20: 'Final fixtures are fixed after the final coat of paint.', C12: 'Cleaning comes after all finishes and fixtures.', C21: 'Built-in door frames are fixed before plaster, which is finished to the frame.',
  F0: 'Where there is block behind the cladding, it must be waterproofed before the brackets and panels.', F0b: 'Fire stopping at every slab edge and cavity barriers are part of the facade, before the panels close it.', F1: 'Where there is block behind the cladding, the block is waterproofed after it is built.', F2: 'Facade waterproofing goes on the finished external plaster.', F3: 'Brackets and the subframe are fixed through finished, tested facade waterproofing (every fixing sealed).', F3b: 'The cladding goes on finished facade waterproofing.', F4: 'Panels are hung on finished brackets, subframe and insulation.', F5: 'Fire barriers and fire sealant must be in place before the panels close the cavity.', F6: 'Weather sealant is applied after the panels and glass are in place.', F6b: 'The facade is water-tested after the sealant.', F7: 'Curtain wall needs no waterproofing before it; slab-edge fire stopping and fire sealant follow the glass at each floor.', F8: 'Window openings are waterproofed (sill membrane) before the frames are set.', F9: 'Curtain wall anchors are cast or fixed before the units are hung.',
  D1: 'Lifts are tested after they are installed.', D2: 'Testing needs permanent power.', D3: 'HVAC is tested and balanced after it is installed.', D4: 'The authority inspects fire systems after they are installed.', D5a: 'The integrated systems test follows testing and commissioning.', D5b: 'Handover follows the integrated systems test.',
  B5b: 'With a membrane bonded under the tiles, the membrane goes on the screed to falls (BS EN 14891).', B9: 'Block work is built on a finished slab, after the props are removed.', B10: 'The roof membrane is laid on the screed to falls.', B11: 'The membrane is flood tested (24 h or more) after it cures.', B12: 'Nothing covers the membrane before its flood test passes.',
  C19b: 'Site-painted doors and trim are fixed before the final coat and painted with the walls.', C22: 'Plaster follows the block work.', C28: 'Off: the Al Habtoor manual lets 2nd fix piping and ducts follow the block work.', C30: 'Boards are fixed after the first paint coat (Al Habtoor manual, SS +8).', C31: 'Switches and sockets follow the boards, terminations and continuity test (Al Habtoor manual).', C29: 'Under-floor conduits and pipes are laid before the screed covers them.', C23: 'Wet-area wall tiles go over the wall membrane.', C24: 'Wall tiles are bedded on a plastered wall.', C25: 'The floor screed is laid after the walls are plastered, so it is not damaged.', C26: 'Door leaves are hung in installed frames.', C27: 'Doors are undercut to the finished floor.',
  F10: 'Curtain wall panels hang from the slab edges of the floor.', D6: 'Air balancing needs closed ceilings and fitted diffusers.', D7: 'Lift rails are fixed in a complete shaft.', D8: 'Lifts are tested on permanent power.', D9: 'The building is handed over clean.'
};
const qscName = (spec, R, j) => { const lab = new Map(R.steps.map(x => [x[0], x[1]])), n = spec.map(x => x.startsWith('stage:') ? x.slice(6)[0].toUpperCase() + x.slice(7) : x.startsWith('tr:') ? x.slice(3) : x === 'work' ? 'the construction work' : lab.get(x) || x).map((x, k) => k ? x[0].toLowerCase() + x.slice(1) : x).filter((x, k, a) => a.indexOf(x) === k); return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' ' + (j || 'and') + ' ' + n[n.length - 1]; };
const qscOrd = x => { const m = x.match(/^(\d+)/); return /^basement/i.test(x) ? -(+((x.match(/\d+/) || [1])[0])) : /^ground/i.test(x) ? 0 : /^whole/i.test(x) ? -99 : m ? +m[1] : 999; };
const qscPlace = g => { const p = String(g).split(' | ').filter(x => x && x !== '(no building)'); if (!p.length || /^\((whole )?project\)$/.test(p[0])) return 'Whole project'; return p.map(x => /^\d+(st|nd|rd|th)$/i.test(x) || /^(ground|typical|mezzanine)$/i.test(x) ? x + ' floor' : x).join(' · '); };
const qscKey = (rid, i) => rid + '|' + i.g + '|' + i.type + '|' + i.text;
function qscSentence(i, P, Sx) {
  const d = E.fmtDate, t = i.text, has = i.pa != null && i.sa != null; let m;
  if (!has) return t;
  if (i.type === 'missing') return `No link between ${P} and ${Sx}: ${Sx} (${d(i.sa)} – ${d(i.se)}) is not tied to ${P} (${d(i.pa)} – ${d(i.pe)}), so it can start and finish without waiting for it.`;
  if (/^Successor starts/.test(t)) return `${Sx} starts on ${d(i.sa)}, ${fmtN(Math.round(i.pe - i.sa))} days before ${P} finishes (${d(i.pe)}).`;
  if (/^Successor finishes/.test(t)) return `${Sx} finishes on ${d(i.se)}, before ${P} finishes (${d(i.pe)}).`;
  if (/^Overlap with a short predecessor/.test(t)) return `${P} is short (${fmtN(Math.round(i.pe - i.pa))} days), so ${Sx} should start after it finishes; but ${Sx} starts on ${d(i.sa)} and ${P} finishes on ${d(i.pe)}.`;
  if (/^Finishes \(/.test(t)) return `${Sx} finishes on ${d(i.se)}, before the work it covers (${P}) finishes on ${d(i.pe)}.`;
  if ((m = t.match(/^Finish-to-start lag (-?[\d.]+) wd, shorter than the standard ([\d.]+) wd/))) return `${Sx} follows ${P} with a lag of ${m[1]} working days; the standard is ${m[2]} working days (cure or test time).`;
  if (/^Start-to-start without finish-to-finish/.test(t)) return `${P} and ${Sx} are linked start-to-start only, so ${Sx} could finish before ${P}.`;
  if (/^Start-to-start and finish-to-finish both with zero lag/.test(t)) return `${P} and ${Sx} are linked start-to-start and finish-to-finish with no lag, so the two would run at exactly the same time.`;
  if ((m = t.match(/^Finish-to-start with a negative lag \((.+)\)/))) return `${Sx} is linked to ${P} with a negative lag (${m[1]}), so it starts before ${P} finishes.`;
  return t.replace(/\bSuccessor\b/g, Sx).replace(/\bsuccessor\b/g, Sx).replace(/\bpredecessor\b/g, P).replace(/ d /g, ' days ');
}
function qscComment(i, P, Sx) {
  if (i.need === 'fire') return 'Add facade fire stopping activities (slab-edge fire stopping and fire sealant, cavity barriers) at each floor: after the curtain wall / brackets, before the cladding panels close the cavity.';
  if (i.need) return 'Add a facade waterproofing activity for the external block work behind the cladding: after the block work (and external plaster), before the cladding brackets and panels, linked into that sequence.';
  if (i.type === 'missing') return `Add a logic link from ${P} to ${Sx}, so that ${Sx} waits for ${P}.`;
  if (i.type === 'lag') { const m = String(i.text).match(/standard ([\d.]+) wd/); return `Increase the lag from ${P} to ${Sx} to at least ${m ? m[1] : 'the standard'} working days (cure or test time), or explain the shorter lag.`; }
  if (i.type === 'relation') return `Review the link between ${P} and ${Sx}: use finish-to-start, or start-to-start together with finish-to-finish with realistic lags.`;
  return `${Sx} is planned to start before ${P} is complete. Re-sequence ${Sx} to follow ${P}, or explain why the overlap is acceptable.`;
}
/* every warning as one flat list, with plain sentences and comments */
function qscAll() {
  const R = qSeqRes(), out = [];
  R.rules.forEach(x => { if (!x.on) return; const P = qscName(x.rule.pred, R, 'and'), Sx = qscName(x.rule.succ, R, 'or'); x.items.forEach(i => out.push({ rid: x.rule.id, g: i.g, title: x.rule.title, type: i.type, place: qscPlace(i.g), text: qscSentence(i, P, Sx), comment: qscComment(i, P, Sx), key: qscKey(x.rule.id, i) })); });
  return out;
}
const qscSel = () => { S.cfg.structure = S.cfg.structure || {}; if (!Array.isArray(S.cfg.structure.seqSel)) S.cfg.structure.seqSel = []; return S.cfg.structure.seqSel; };

function qSeq() {
  const R = qSeqRes(), all = qscAll(), sel = new Set(qscSel()), f = S.qk.sqType || 'all', fl = S.qk.sqPlace || '';
  const tot = x => (x.w.missing || 0) + (x.w.overlap || 0) + (x.w.relation || 0) + (x.w.lag || 0), tested = R.rules.filter(x => x.on && x.groups > 0), warn = tested.filter(tot).sort((a, b) => tot(b) - tot(a)), clean = tested.filter(x => !tot(x)), na = R.rules.filter(x => x.on && !x.groups), off = R.rules.filter(x => !x.on);
  const sum = k => R.rules.reduce((a, x) => a + (x.w[k] || 0), 0), places = sum('missing') + sum('overlap') + sum('relation') + sum('lag'), mx = Math.max(1, ...warn.map(tot));
  if (!S.qk.sqOpen) S.qk.sqOpen = new Set(warn.slice(0, 3).map(x => x.rule.id));
  const placeList = [...new Set(all.map(i => i.place))].sort((a, b) => qscOrd(a) - qscOrd(b) || a.localeCompare(b));
  const tile = (v, l, c) => `<div class="qsc-t"><b style="color:${c || 'inherit'}">${v}</b><span>${l}</span></div>`;
  const chip = (k, l) => `<button class="qsc-f ${f === k ? 'on' : ''}" data-sqf="${k}">${l}</button>`;
  const card = x => {
    const id = x.rule.id, n = tot(x), open = S.qk.sqOpen.has(id), list = all.filter(i => i.rid === id && (f === 'all' || i.type === f) && (!fl || i.place === fl)).sort((a, b) => qscOrd(a.place) - qscOrd(b.place) || a.place.localeCompare(b.place)), showAll = S.qk.sqAll && S.qk.sqAll.has(id), shown = showAll ? list : list.slice(0, 5);
    const bar = ['missing', 'overlap', 'relation', 'lag'].map(k => x.w[k] ? `<i style="width:${(x.w[k] / mx * 100).toFixed(1)}%;background:${QSC[k][1]}" title="${QSC[k][0]}: ${x.w[k]}"></i>` : '').join('');
    const lines = shown.map(i => `<label class="qsc-ln"><input type="checkbox" data-sqsel="${esc(i.key)}" ${sel.has(i.key) ? 'checked' : ''}><span class="qsc-pl" style="color:${QSC[i.type][1]};border-color:${QSC[i.type][1]}">${QSC[i.type][0]}</span><b>${esc(i.place)}</b><span>${esc(i.text)}${/ \| /.test(String(i.g)) ? ` <a href="#" class="qsc-net" data-sqnet="${esc(String(i.g).split(' | ').slice(0, 3).join(' | '))}" title="Open this place in the network view">network ▸</a>` : ''}</span></label>`).join('');
    const more = list.length > shown.length ? `<button class="qsc-more" data-sqall="${esc(id)}">+ ${fmtN(list.length - shown.length)} more place${list.length - shown.length === 1 ? '' : 's'} · show all</button>` : showAll && list.length > 5 ? `<button class="qsc-more" data-sqall="${esc(id)}">Show fewer</button>` : '';
    const capped = n > x.items.length ? `<div class="mut qsc-cap">${fmtN(n - x.items.length)} more places are not listed (list limit in the rule settings).</div>` : '';
    const filtered = (f !== 'all' || fl) && !list.length;
    return `<div class="qsc-rule ${open ? 'open' : ''} ${filtered ? 'dim' : ''}"><button class="qsc-rh" data-sqopen="${esc(id)}"><span class="qsc-n">${fmtN(n)}</span><span class="qsc-tt"><b>${esc(x.rule.title)}</b> <small>${esc(id)}</small><em>${esc(QSC_WHY[id] || '')}</em></span><span class="qsc-mini">${bar}</span><span class="mut">${open ? '▾' : '▸'}</span></button>${open ? (list.length ? `<div class="qsc-lines">${lines}${more}${capped}</div>` : '<div class="mut qsc-cap">No place matches the filter.</div>') : ''}</div>`;
  };
  const selItems = all.filter(i => sel.has(i.key)), side = `<aside class="card qsc-side"><span class="qk-lbl">Comments to the contractor</span><h2 class="qsc-cnt">${fmtN(selItems.length)} <small>selected</small></h2>
    ${selItems.slice(0, 6).map(i => `<div class="qsc-cm"><b>${esc(i.rid)} · ${esc(i.place)}</b>${esc(i.comment)}</div>`).join('')}${selItems.length > 6 ? `<div class="mut" style="margin-top:6px">and ${fmtN(selItems.length - 6)} more</div>` : ''}
    ${selItems.length ? '' : '<p class="hint">Tick a place on the left to add it here. Each one becomes a line in the comment sheet, with the place, what the baseline shows and the comment.</p>'}
    <button class="btn primary" data-sqword="1" ${selItems.length ? '' : 'disabled'} style="width:100%;margin-top:12px">Export comment sheet (Word)</button>
    <button class="btn" data-sqfirst="1" style="width:100%;margin-top:8px">Tick the first place of every rule</button>${selItems.length ? '<button class="btn" data-sqclear="1" style="width:100%;margin-top:8px">Clear the selection</button>' : ''}
    <p class="hint">The Excel download (top right) lists every place, with a column for the ones you ticked.</p></aside>`;
  const intro = `<div class="qs-ans" style="margin-bottom:14px"><p><b>What this page answers:</b> is the order of work in the baseline correct? Each card below is one normal site practice (for example “screed before tiling”). Open a card to see, place by place, where the baseline does not follow it, in one plain sentence. Tick the places you want to send to the contractor. A warning is a question for the contractor, not an error.</p></div>`;
  const body = !tested.length ? `<section class="card"><p>No sequence rule could be tested: the tool did not find the steps (block work, plaster, screed, tiling…) in the activity names. Open “Detection, settings and rule editor” below to check the step keywords.</p></section>`
    : `<div class="qsc-tiles">${tile(fmtN(places), 'places to check')}${tile(warn.length + ' of ' + tested.length, 'rules with something to check', warn.length ? 'var(--warn)' : 'var(--ok)')}${['missing', 'overlap', 'relation', 'lag'].map(k => tile(fmtN(sum(k)), QSC[k][0] + ' – ' + QSC[k][2], QSC[k][1])).join('')}</div>
    <div class="qsc-lay"><div><div class="qsc-fs">${chip('all', 'All ' + fmtN(places))}${['missing', 'overlap', 'relation', 'lag'].map(k => chip(k, QSC[k][0] + ' · ' + fmtN(sum(k)))).join('')}<label class="qsc-fl">Place <select data-sqplace="1"><option value="">All places</option>${placeList.map(p => `<option ${p === fl ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label></div>
    ${warn.map(card).join('')}${clean.length ? `<div class="qsc-ok">✓ ${clean.length} rule${clean.length === 1 ? '' : 's'} with no warning: ${clean.map(x => esc(x.rule.title)).join(' · ')}</div>` : ''}
    ${na.length || off.length ? `<details class="qsc-na"><summary>${na.length} rule(s) found no matching activities${off.length ? ' · ' + off.length + ' switched off' : ''}</summary><p class="hint">${na.map(x => '<b>' + esc(x.rule.id) + '</b> ' + esc(x.rule.title)).join(' · ')}${off.length ? '<br>Off: ' + off.map(x => '<b>' + esc(x.rule.id) + '</b> ' + esc(x.rule.title)).join(' · ') : ''}</p></details>` : ''}</div>${side}</div>`;
  const sw = `<div class="qsc-fs" style="margin:-4px 0 12px"><span class="mut" style="margin-right:6px">View</span><button class="qsc-f ${S.qk.sqView !== 'net' ? 'on' : ''}" data-sqview="list">Checklist</button><button class="qsc-f ${S.qk.sqView === 'net' ? 'on' : ''}" data-sqview="net">Network – one place at a time</button><button class="qsc-f ${S.qk.sqView === 'cards' ? 'on' : ''}" data-sqview="cards">Standard vs programme – cards</button><button class="qsc-f ${S.qk.sqView === 'matrix' ? 'on' : ''}" data-sqview="matrix">Standard vs programme – matrix</button></div>`;
  if (S.qk.sqView === 'net') return `${intro}${sw}${qnView()}`;
  if (S.qk.sqView === 'cards' || S.qk.sqView === 'matrix') return `${intro}${sw}${qlView(S.qk.sqView)}`;   // v9.62 standard logic library
  return `${intro}${sw}${body}
  <details class="qs-adv qs-charts" ${S.qk.seqCharts ? 'open' : ''}><summary><b>Build sequence charts</b> <span class="mut">stages, busy floors, the order of one floor, trades, crews moving floor by floor</span></summary>${S.qk.seqCharts ? qSeqCharts(true) : ''}</details>
  <details class="qs-adv qs-set" ${S.qk.seqAdv ? 'open' : ''}><summary><b>Detection, settings and rule editor</b> <span class="mut">what the tool read from the file, the detailed tables, and every setting behind this page</span></summary>${S.qk.seqAdv ? qSeqOld() : ''}</details>`;
}

/* Word comment sheet */
async function qscWord() {
  const items = qscAll().filter(i => new Set(qscSel()).has(i.key)); if (!items.length) { toast('Tick at least one place first', 'bad'); return; }
  const D = await lib('docx'); const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, PageOrientation, Footer, PageNumber, AlignmentType } = D;
  const F = 'Calibri', INK = '1B2A41', run = (t, o) => new TextRun(Object.assign({ text: String(t == null ? '' : t), size: 19, font: F, color: '27323F' }, o || {}));
  const bd = { style: BorderStyle.SINGLE, size: 4, color: 'D5DCE4' }, borders = { top: bd, bottom: bd, left: bd, right: bd }, W = [600, 900, 2300, 1900, 3800, 3800, 2300];
  const cell = (t, w, o) => new TableCell({ width: { size: w, type: WidthType.DXA }, borders, shading: o && o.fill ? { type: ShadingType.CLEAR, fill: o.fill } : undefined, margins: { top: 60, bottom: 60, left: 90, right: 90 }, children: [new Paragraph({ children: [run(t, o && o.run)] })] });
  const head = new TableRow({ tableHeader: true, children: ['No.', 'Rule', 'Practice', 'Place', 'What the baseline shows', 'Comment', 'Contractor response'].map((t, k) => cell(t, W[k], { fill: INK, run: { bold: true, color: 'FFFFFF' } })) });
  const rows = items.map((i, k) => new TableRow({ cantSplit: true, children: [cell(k + 1, W[0]), cell(i.rid, W[1]), cell(i.title, W[2]), cell(i.place, W[3]), cell(QSC[i.type][0] + ': ' + i.text, W[4]), cell(i.comment, W[5]), cell('', W[6])] }));
  const info = (S.cfg.projectName || '') + ' · ' + (S.xerName || '') + ' · data date ' + E.fmtDate(S.M.dataDate);
  const doc = new Document({ creator: S.cfg.preparedBy || 'Baseline Review Tool', title: 'Build sequence comments', styles: { default: { document: { run: { font: F } } } },
    sections: [{ properties: { page: { size: { orientation: PageOrientation.LANDSCAPE, width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run('Build sequence comments · v' + E.VERSION + ' · page ', { size: 16, color: '5B6B7B' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, font: F, color: '5B6B7B' })] })] }) },
      children: [new Paragraph({ spacing: { after: 80 }, children: [run('Build sequence – comments to the contractor', { size: 32, bold: true, color: INK })] }), new Paragraph({ spacing: { after: 120 }, children: [run(info, { color: '5B6B7B' })] }),
        new Paragraph({ spacing: { after: 200 }, children: [run('Each line is a place where the baseline does not follow a normal sequence of works. Please correct the logic, or explain why the planned order is acceptable, in the last column.')] }),
        new Table({ width: { size: W.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: W, rows: [head].concat(rows) })] }] });
  download(await Packer.toBlob(doc), (S.cfg.projectName || 'Project').replace(/[^\w.-]+/g, '_') + '_Build_Sequence_Comments_v' + E.VERSION + '.docx');
}
/* Excel: every place, with the ticked ones marked (called from qExport) */
function qscSheet(wb, tableSheet, info) {
  const all = qscAll(); if (!all.length) return; const sel = new Set(qscSel());
  const ws = tableSheet('Sequence checks', 'Build sequence – places where the baseline does not follow a normal sequence of works', info, ['Rule', 'Practice', 'Place', 'Warning', 'What the baseline shows', 'Comment to the contractor', 'Ticked for comment'], all.map(i => [i.rid, i.title, i.place, QSC[i.type][0], i.text, i.comment, sel.has(i.key) ? 'Yes' : '']), [8, 40, 22, 16, 70, 60, 12]);
  ws.eachRow((r, n) => { if (n > 4) r.alignment = { vertical: 'top', wrapText: true }; });
}

document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest || S.step !== 'quick' || S.qk.tab !== 'seq') return; let b;
  if ((b = t.closest('[data-sqopen]'))) { const id = b.dataset.sqopen; S.qk.sqOpen.has(id) ? S.qk.sqOpen.delete(id) : S.qk.sqOpen.add(id); qRenderTab(); }
  else if ((b = t.closest('[data-sqall]'))) { const id = b.dataset.sqall; S.qk.sqAll = S.qk.sqAll || new Set(); S.qk.sqAll.has(id) ? S.qk.sqAll.delete(id) : S.qk.sqAll.add(id); qRenderTab(); }
  else if ((b = t.closest('[data-sqf]'))) { S.qk.sqType = b.dataset.sqf; qRenderTab(); }
  else if (t.closest('[data-sqfirst]')) { const s = qscSel(), have = new Set(s), seen = new Set(); qscAll().sort((a, b) => qscOrd(a.place) - qscOrd(b.place) || a.place.localeCompare(b.place)).forEach(i => { if (!seen.has(i.rid)) { seen.add(i.rid); if (!have.has(i.key)) s.push(i.key); } }); autosave(); qRenderTab(); }
  else if (t.closest('[data-sqclear]')) { S.cfg.structure.seqSel = []; autosave(); qRenderTab(); }
  else if (t.closest('[data-sqword]')) { try { await qscWord(); toast('Comment sheet created', 'ok'); } catch (err) { console.error(err); toast(err.message, 'bad'); } }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || S.step !== 'quick' || S.qk.tab !== 'seq') return;
  if (el.dataset.sqsel != null) { const s = qscSel(), k = el.dataset.sqsel, i = s.indexOf(k); if (el.checked && i < 0) s.push(k); else if (!el.checked && i >= 0) s.splice(i, 1); autosave(); const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
  else if (el.dataset.sqplace) { S.qk.sqPlace = el.value; qRenderTab(); }
});
