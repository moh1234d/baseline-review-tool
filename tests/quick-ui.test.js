/* v9.46 (UI): Quick review scorecard (Design A), float tab, cash-flow resource picker, progress weight not counted twice. */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('quick ui: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'); const { project } = require('./fixtures');
const DIST = path.join(__dirname, '..', 'dist', 'index.html'), f = (name, txt) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(txt, 'latin1') });
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + DIST); await p.waitForTimeout(400); await p.evaluate(() => { S.cfg.qkCashRes = ''; go('quick'); });
  await p.setInputFiles('#q-xer', f('hotel.xer', project({ name: 'HOTEL', dd: '2026-02-20', res: true }))); await p.waitForFunction(() => S.qk && S.qk.q && S.qk.rules, null, { timeout: 60000 }); await p.waitForTimeout(300);
  const acts = await p.evaluate(() => S.qk.q.over.nonMile);
  ok(await p.evaluate(() => S.qk.q.res.find(r => r.name === 'HOTEL WEIGHTAGE').isProgress), 'a resource named “weightage” is taken as the progress weight');
  ok(await p.evaluate(n => Math.round(S.qk.q.cash.total) === 1000 * n && S.qk.q.cash.used.length === 1, acts), 'the cash flow uses the BOQ only – the weight is not added to it');
  ok(await p.evaluate(() => S.qk.q.man.eqTasks === 0 && S.qk.q.man.labTasks > 0), 'the progress weight is not counted as equipment');
  ok(await p.$('.qk-score') && await p.$('.qk-fix') && (await p.$$('.qk-tile')).length === 7 + (await p.evaluate(() => oosScoreGroup() ? 1 : 0)), 'overview: score, Fix first and the areas (v9.69 Productivity, v9.75 Out of sequence on progress updates)');
  ok(await p.evaluate(() => { const G = qChecks(S.qk.q), s = qScore(G); return s.score >= 0 && s.score <= 100 && !s.w && G.flatMap(g => g.items).every(i => 'ragi'.includes(i.st)); }), 'every check is graded once the rules have run');
  ok(await p.evaluate(() => [...document.querySelectorAll('.qk-chart svg')].every(s => s.getBoundingClientRect().width <= s.closest('.card').getBoundingClientRect().width)), 'overview charts fit their cards');
  await p.click('.qk-tile [data-qtab="float"]'); await p.waitForTimeout(150); ok(await p.evaluate(() => S.qk.tab === 'float' && /L8 · /.test(document.querySelector('#q-body').innerText)), 'a tile opens its tab (float and durations)');
  ok(await p.evaluate(() => !/L8 · /.test(qRel(S.qk.q))), 'the relationships tab keeps the logic rules only');
  await p.click('[data-qtab="cash"]'); await p.waitForTimeout(150);
  ok(await p.$('[data-qpick]'), 'cash flow: resource picker shown');
  await p.selectOption('[data-qpick]', '1'); await p.waitForTimeout(200);
  ok(await p.evaluate(n => Math.round(S.qk.q.cash.total) === 100 * n && S.qk.q.cash.used.join() === '1', acts), 'picking a resource makes it the only one in the cash flow');
  await p.evaluate(() => { S.qk.measure['2'] = 'units'; qCompute(); qRenderTab(); }); await p.waitForTimeout(100);
  ok(await p.evaluate(() => /The budget adds 2 resources/.test(document.querySelector('#q-body').innerText) && qChecks(S.qk.q).find(g => g.name === 'Cash flow').items.find(i => i.id === 'CF4').st === 'a'), 'two resources combined: warning and a Review item');
  await p.selectOption('[data-qpick]', '2'); await p.waitForTimeout(150); await p.click('[data-qpickdef]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => S.cfg.qkCashRes === 'HOTEL COST - BOQ'), 'the picked resource can be the default for new files (Setup)');
  await p.evaluate(() => { S.cfg.qkCashRes = 'weightage'; S.qk.measure = {}; qCompute(); });
  ok(await p.evaluate(n => Math.round(S.qk.q.cash.total) === 100 * n, acts), 'the Setup default (by name) chooses the cash-flow resource');
  await p.evaluate(() => { S.cfg.qkCashRes = ''; S.qk.measure = {}; qCompute(); qRenderTab(); });
  ok(await p.evaluate(() => qLoadTests(S.qk.q.load).filter(t => /Centre of gravity/.test(t.name)).length === 1), 'centre of gravity shown as one row');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-qx="xlsx"]')]); const fp = await dl.path();
  const X = require('exceljs'); const wb = new X.Workbook(); await wb.xlsx.readFile(fp); const sc = wb.getWorksheet('Scorecard');
  ok(sc && /Score \d+ \/ 100/.test(String(sc.getCell('A3').value)), 'Excel has a Scorecard sheet with the score');
  ok(/_Quick_Review_v\d+\.\d+\.xlsx$/.test(dl.suggestedFilename()), 'Excel file name carries the version');
  /* v9.47: Build sequence as a checklist (Option 1) */
  await p.click('[data-qtab="seq"]'); await p.waitForTimeout(400);
  ok(await p.$('.qsc-tiles') || await p.evaluate(() => /No sequence rule could be tested/.test(document.querySelector('#q-body').innerText)), 'build sequence: checklist summary (or a plain message when no rule can be tested)');
  ok(await p.evaluate(() => { const a = qscAll(); return a.every(i => i.text && i.comment && i.place && !/\b[Ss]uccessor\b|\bpredecessor\b/.test(i.text)); }), 'every place is written in plain words (no “successor / predecessor”)');
  ok(await p.evaluate(() => { const st = qStruct(); st.rows.forEach(o => {}); const i = { g: '(no building) | 5th', type: 'overlap', text: 'Successor starts 27 Sep 2025, 390 d before the predecessor finishes (22 Oct 2026).', pa: 20300, pe: 20748, sa: 20358, se: 20700 }; const t = qscSentence(i, 'Screed', 'Floor tiling'); return /^Floor tiling starts on .+, 390 days before Screed finishes/.test(t) && qscPlace(i.g) === '5th floor'; }), 'a warning becomes a sentence with the step names and the floor');
  ok(await p.evaluate(() => !document.querySelector('#q-body [data-qst]')), 'detection tables and settings are collapsed at first');
  await p.click('.qs-set > summary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !!document.querySelector('.qs-set[open] [data-qst]') && !!document.querySelector('.qs-set [data-sqon]')), 'opening the last section shows detection, settings and the rule editor');
  await p.click('.qs-charts > summary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /When does each stage happen/.test(document.querySelector('.qs-charts').innerText)), 'the charts are in their own closed section');
  /* a real warning on the fixture: tiling before screed on one floor */
  await p.setInputFiles('#q-xer', f('seq.xer', require('./fixtures').mk({ dd: '2026-01-10', name: 'SEQ', tasks: [
    { code: 'S1', name: 'Screed 5th floor', wbs: 'Level 05', es: '2026-03-01', ef: '2026-03-30', dur: 30 }, { code: 'T1', name: 'Floor tiling 5th floor', wbs: 'Level 05', es: '2026-03-10', ef: '2026-04-20', dur: 40 },
    { code: 'S2', name: 'Screed 6th floor', wbs: 'Level 06', es: '2026-04-01', ef: '2026-04-30', dur: 30 }, { code: 'T2', name: 'Floor tiling 6th floor', wbs: 'Level 06', es: '2026-05-05', ef: '2026-06-10', dur: 37 },
    { code: 'FIN', name: 'Completion', wbs: 'Milestones', type: 'TT_FinMile', es: '2026-06-11', ef: '2026-06-11', dur: 0 }], links: [['S1', 'T1', 'SS', 0], ['S2', 'T2', 'FS', 0], ['T1', 'FIN', 'FS', 0], ['T2', 'FIN', 'FS', 0]] })));
  await p.waitForFunction(() => S.xerName === 'seq.xer' && document.querySelector('.qk-bar') && /seq\.xer/.test(document.querySelector('.qk-bar').innerText), null, { timeout: 60000 }); await p.click('[data-qtab="seq"]'); await p.waitForTimeout(300);
  const C5 = await p.evaluate(() => qscAll().filter(i => i.rid === 'C5'));
  ok(C5.length >= 1 && C5.some(i => /5th floor/.test(i.place) && /Floor tiling and flooring starts on .* before Screed finishes/.test(i.text)), 'screed → tiling: the 5th floor is reported in plain words');
  ok(!C5.some(i => /6th floor/.test(i.place) && i.type === 'overlap'), 'the 6th floor (tiling after screed, FS link) is not reported');
  if (!(await p.$('.qsc-rule.open'))) await p.click('[data-sqopen="C5"]');
  await p.check('.qsc-rule.open [data-sqsel]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.cfg.structure.seqSel.length === 1 && /1\s*selected/.test(document.querySelector('.qsc-side').innerText)), 'ticking a place adds it to the comment list');
  const [wd] = await Promise.all([p.waitForEvent('download'), p.click('[data-sqword]')]);
  ok(/_Build_Sequence_Comments_v\d+\.\d+\.docx$/.test(wd.suggestedFilename()), 'Word comment sheet exported, with the version in the name');
  const [xd] = await Promise.all([p.waitForEvent('download'), p.click('[data-qx="xlsx"]')]); const wb2 = new (require('exceljs').Workbook)(); await wb2.xlsx.readFile(await xd.path()); const sq = wb2.getWorksheet('Sequence checks');
  ok(sq && sq.rowCount >= 5 && [...Array(sq.rowCount).keys()].some(r => sq.getRow(r + 1).getCell(7).value === 'Yes'), 'Excel has a Sequence checks sheet with the ticked place marked');
  /* v9.62: standard vs programme – cards and matrix, the library (standard per rule), check against the standard or the programme */
  const c5 = () => p.evaluate(() => { const x = qSeqRes().rules.find(r => r.rule.id === 'C5'); return { w: x.w, notes: x.notes || 0, cmp: x.cmp, m: E.seqMatch(x.rule, x.cmp), std: E.seqStd(x.rule) }; });
  let k5 = await c5();
  ok(k5.std.rel === 'FS' && k5.std.lag === 18 && k5.w.lag === 1 && k5.cmp.places === 2 && k5.cmp.FS === 1 && k5.cmp.SS === 1, 'library: screed → tiling standard FS + 18 wd; the FS + 0 link on the 6th floor is "lag short"; links counted per type (' + JSON.stringify(k5.w) + ')');
  await p.click('[data-sqview="cards"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('.ql-card').length >= 1 && /Screed → Floor tiling/i.test(document.querySelector('.ql-grid').innerText) && !!document.querySelector('[data-qlbasis="std"].on')), 'cards view: one card per trade pair, standard drawn above the programme, check against = Standard');
  await p.click('[data-qledit="C5"]'); await p.waitForTimeout(200); await p.fill('.ql-ed [data-qle="lag"]', '0'); await p.click('[data-qlsave="C5"]'); await p.waitForTimeout(300);
  k5 = await c5(); ok(k5.std.lag === 0 && !k5.w.lag && /"lag":0/.test(await p.evaluate(() => JSON.stringify(S.cfg.structure.seq.rules.find(r => r.id === 'C5').std))), 'editing the standard (lag 0) is saved to the rule set and the lag warning goes');
  await p.click('[data-qlrb="C5|prog"]'); await p.waitForTimeout(300); k5 = await c5();
  ok(!k5.w.overlap && k5.notes >= 1 && k5.w.missing === undefined, 'check against "Programme" for one pair: the SS-linked overlap becomes a note (' + JSON.stringify(k5) + ')');
  await p.click('[data-qlrb="C5|std"]'); await p.waitForTimeout(300); k5 = await c5(); ok(k5.w.overlap === 1, 'back to "Standard": the overlap is a warning again');
  await p.click('[data-sqview="matrix"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('.ql-cell').length >= 1 && !!document.querySelector('.ql-side [data-qlsave]')), 'matrix view: trade cells and the side panel with the editor');
  await p.selectOption('[data-qlset="wpSystem"]', 'onscreed'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const R = qSeqRes(); return !R.rules.find(x => x.rule.id === 'B5').on && R.rules.find(x => x.rule.id === 'B5b').on && S.cfg.structure.seq.wpSystem === 'onscreed'; }), 'waterproofing system setting: membrane on the screed switches B5 off and B5b on, saved');
  await p.selectOption('[data-qlset="wpSystem"]', 'under'); const [qx] = await Promise.all([p.waitForEvent('download'), p.click('[data-qlx]')]);
  ok(/_Sequence_Standard_vs_Programme_v\d+\.\d+\.xlsx$/.test(qx.suggestedFilename()), 'standard vs programme exported to Excel');
  await p.click('[data-sqview="list"]'); await p.waitForTimeout(200);
  /* v9.56: waterproofing → screed only in wet areas, matched by area; facade sequence (block → waterproofing → brackets → fire stopping → ACP) */
  const T = (code, name, wbs, es, ef) => ({ code, name, wbs, es, ef, dur: Math.max(1, Math.round((new Date(ef) - new Date(es)) / 864e5)) });
  await p.setInputFiles('#q-xer', f('wet.xer', require('./fixtures').mk({ dd: '2026-01-10', name: 'WET', res: true, tasks: [
    T('W1', 'Waterproofing toilets 3rd floor', 'Level 03', '2026-03-01', '2026-03-20'), T('W2', 'Waterproofing kitchen 3rd floor', 'Level 03', '2026-04-01', '2026-04-20'),
    T('S1', 'Screed toilets 3rd floor', 'Level 03', '2026-03-10', '2026-03-30'), T('S2', 'Screed kitchen 3rd floor', 'Level 03', '2026-04-25', '2026-05-10'), T('S3', 'Screed corridor 3rd floor', 'Level 03', '2026-02-01', '2026-02-20'),
    T('B1', 'External block work 4th floor', 'Level 04', '2026-02-01', '2026-03-01'), T('P1', 'Facade waterproofing 4th floor', 'Level 04', '2026-02-15', '2026-03-05'),
    T('K1', 'Cladding brackets and subframe 4th floor', 'Level 04', '2026-03-10', '2026-03-30'), T('A1', 'ACP cladding panels 4th floor', 'Level 04', '2026-03-20', '2026-04-20'),
    { code: 'FIN', name: 'Completion', wbs: 'Milestones', type: 'TT_FinMile', es: '2026-06-11', ef: '2026-06-11', dur: 0 }],
    links: [['W1', 'S1', 'SS', 0], ['W2', 'S2', 'FS', 0], ['B1', 'P1', 'SS', 5], ['P1', 'K1', 'FS', 0], ['K1', 'A1', 'SS', 5], ['S1', 'FIN', 'FS', 0], ['S2', 'FIN', 'FS', 0], ['S3', 'FIN', 'FS', 0], ['A1', 'FIN', 'FS', 0]] })));
  await p.waitForFunction(() => S.xerName === 'wet.xer', null, { timeout: 60000 }); await p.click('[data-qtab="seq"]'); await p.waitForTimeout(300);
  const wet = await p.evaluate(() => { const all = qscAll(), st = qStruct(); return { B5: all.filter(i => i.rid === 'B5').map(i => [i.place, i.type]), F0b: all.filter(i => i.rid === 'F0b').length, F4: all.filter(i => i.rid === 'F4').map(i => i.type), steps: Object.fromEntries(st.rows.map(o => [o.t.code || o.t.name, o.step])) }; });
  ok(wet.B5.some(x => /toilet/.test(x[0]) && x[1] === 'overlap') && !wet.B5.some(x => /kitchen/.test(x[0])) && !wet.B5.some(x => /corridor/.test(x[0])), 'B5: toilet screed before its waterproofing is reported; kitchen (in order) and corridor (dry area) are not: ' + JSON.stringify(wet.B5));
  ok(wet.steps.P1 === 'facadewp' && wet.steps.B1 === 'extblock' && wet.steps.K1 === 'cladbrkt' && wet.steps.A1 === 'acp', 'facade steps detected: ' + JSON.stringify(wet.steps));
  ok(wet.F0b === 1 && wet.F4.includes('relation'), 'facade: no fire stopping activity is reported (F0b); panels linked to the brackets start-to-start only are reported (F4): ' + JSON.stringify([wet.F0b, wet.F4]));
  /* v9.57: network view – the chain of one place, then trace logic around one activity */
  await p.click('[data-sqview="net"]'); await p.waitForTimeout(300);
  const nv = await p.evaluate(() => ({ nodes: document.querySelectorAll('.qn-node').length, b5: [...document.querySelectorAll('.qn-pill')].some(g => /B5/.test(g.textContent)), opts: document.querySelectorAll('[data-qnplace] option').length }));
  ok(nv.nodes >= 2 && nv.b5 && nv.opts >= 1, 'network view: the steps of a place are drawn with the rule on the arrow: ' + JSON.stringify(nv));
  await p.click('[data-qnstep="screed"]'); await p.waitForTimeout(200); await p.click('.qn-acts [data-qnfocus]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.querySelector('.qn-trace .qn-me') && document.querySelectorAll('.qn-trace .qn-box').length >= 1), 'trace logic opens for the picked activity with its predecessors / successors');
  await p.click('[data-sqview="list"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!document.querySelector('.qsc-rule')), 'back to the checklist view');
  /* v9.58: By month – look-ahead list and month board, with the month's Excel */
  await p.click('[data-qtab="month"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { S.qk.qmMonth = 2026 * 12 + 2; qRenderTab(); }); await p.waitForTimeout(200);
  const mo = await p.evaluate(() => ({ bars: document.querySelectorAll('[data-qmm]').length, rows: document.querySelectorAll('.qm-tbl tr:not(.qm-grp)').length - 1, tiles: document.querySelector('.qsc-tiles').innerText }));
  ok(mo.bars >= 3 && mo.rows >= 5 && /March 2026/.test(mo.tiles), 'By month: a bar per month and the March 2026 activities listed: ' + JSON.stringify(mo));
  await p.click('[data-qmview="board"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelectorAll('.qm-c').length >= 1 && !!document.querySelector('.qm-wk')), 'month board: floors x trades and the weeks of the month');
  ok(await p.evaluate(() => document.querySelectorAll('.qm-tabs [data-qmloc]').length >= 1 && !!document.querySelector('.qm-strip') && document.querySelectorAll('.qm-k').length === 4 && !!document.querySelector('.qm-chead .qm-ctl') && document.querySelectorAll('section.card .qm-wk').length === 1), 'month board layout B: plot tabs, trades x floors strip, Show buttons as legend, chart card with its own controls');
  await p.evaluate(() => { const el = document.querySelector('[data-qmnw]'); el.value = '420'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.cfg.qm.nameW === 420 && parseFloat(document.querySelector('.qm-drag').style.left) === 420 && /\d{2} \w{3} – \d{2} \w{3}/.test(document.querySelector('.qm-wk').textContent)), 'month board: the name column width is adjustable and saved; start – finish dates on the chart');
  await p.evaluate(() => { const el = document.querySelector('[data-qmdates]'); el.checked = false; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.cfg.qm.dates === false && !/Start – finish/.test(document.querySelector('.qm-wk').textContent)), 'the dates can be switched off');
  const bud = await p.evaluate(() => { const B = qmBudget(); return { res: S.qk.q.res.map(r => r.name + ':' + r.measure + ':' + r.cost), any: B.any, box: !!document.querySelector('[data-qmbud]'), share: /Share of budget/.test(document.querySelector('.qm-wk').textContent) }; });
  ok(bud.any && bud.box && bud.share, 'month board: budget on the bars and share of budget when the file has a budget (' + JSON.stringify(bud) + ')');
  const [md] = await Promise.all([p.waitForEvent('download'), p.click('[data-qmx="xlsx"]')]); ok(/_Activities_Mar_2026_v\d+\.\d+\.xlsx$/.test(md.suggestedFilename()), 'the month exports to Excel: ' + md.suggestedFilename());
  // v9.75 Quick review > Out of sequence
  await p.evaluate(() => { go('quick'); }); await p.waitForTimeout(150); await p.click('[data-qtab="oos"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.qk.tab === 'oos' && /Out of sequence/.test(document.querySelector('#q-body').innerText)), 'out of sequence: the tab opens');
  { const st = await p.evaluate(() => { const M = S.M, ts = M.tasks.filter(t => !t.isMile && t.pre.some(l => l.type === 'FS' && l.from.status !== 'TK_Complete' && !l.from.isMile)); const t = ts[0]; if (!t) return null; t.status = 'TK_Active'; t.as = M.dataDate - 3; S.qk.oos = null; qRenderTab(); return oosRun().links.length; });
    ok(st > 0 && (await p.$$('[data-oossel]')).length > 0 && (await p.$$('[data-oosv]')).length === 3, 'out of sequence: a progressed successor of an open FS predecessor is listed, with the three views');
    for (const v of ['cards', 'map', 'reasons']) { await p.click(`[data-oosv="${v}"]`); await p.waitForTimeout(100); }
    ok(await p.evaluate(() => S.cfg.oos.view === 'reasons' && !!document.querySelector('[data-ooscopy]')), 'out of sequence: views switch and comments for the contractor are offered');
    await p.click('[data-oossel]'); await p.waitForTimeout(100); ok(!!(await p.$('.oos-det svg')), 'out of sequence: a row opens its two-bar timeline'); }
  await p.evaluate(() => { S.qk.tab = 'over'; S.qk.oos = null; });
  // v9.68 Quick review > Productivity & manpower (layouts A + B)
  await p.evaluate(() => { go('quick'); }); await p.waitForTimeout(200); await p.click('[data-qtab="prod"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.qk.tab === 'prod' && /No activity carries a quantity/.test(document.querySelector('#q-body').innerText)), 'productivity: a file without quantities says so (a BOQ cost resource is not a quantity)');
  await p.evaluate(() => { const M = S.M; M.T.UMEASURE = { r: [{ unit_id: 'u', unit_abbrev: 'M2' }] }; M.T.RSRC.r.push({ rsrc_id: '9', unit_id: 'u' }); M.T.RSRC.r.push({ rsrc_id: '8' }); M.rsrc['9'] = { id: '9', name: 'Area qty', type: 'RT_Mat' }; M.rsrc['8'] = { id: '8', name: 'Paint qty', type: 'RT_Mat' };
    const u2 = t => { const k = (E.pbMatch(t.name) || [])[0], K = k && PB.keys.find(x => x[0] === k); return K && K[4] === 'm2'; }, ts = M.tasks.filter(t => !t.isMile && t.asg.some(a => (M.rsrc[a.rsrc] || {}).type === 'RT_Labor') && u2(t)); ts.slice(0, -1).forEach(t => t.asg.push({ task: t, rsrc: '9', qty: 400 })); ts.slice(-1).forEach(t => t.asg.push({ task: t, rsrc: '8', qty: 300 })); S.qk.pb = null; qRenderTab(); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const R = pbqRun(); return R.kpi.matched >= 2 && R.months.length > 0 && !!document.querySelector('#q-body svg') && document.querySelectorAll('.pbq-k').length >= 10; }), 'productivity: histogram, trade table and activity check are drawn');
  ok(await p.evaluate(() => pbqRun().units.some(u => u.src === 'Paint qty' && u.needs && u.guess === 'm2') && !!document.querySelector('[data-pbqu="Paint qty"]')), 'productivity: a quantity without a unit is guessed and listed to confirm');
  await p.click('[data-pbqall]'); await p.waitForTimeout(200); ok(await p.evaluate(() => S.cfg.pbq.units['Paint qty'] === 'm2' && !pbqRun().units.find(u => u.src === 'Paint qty').needs), 'productivity: confirm all guessed units – saved for the project');
  await p.click('[data-pbqf="all"]'); await p.waitForTimeout(150); await p.click('[data-pbqsel]'); await p.waitForTimeout(150); ok(await p.evaluate(() => !!document.querySelector('.pbq-det [data-pbqkey]')), 'productivity: a row opens its details with the bank activity choice');
  const code = await p.evaluate(() => S.qk.pbSel); await p.selectOption('[data-pbqkey]', 'none'); await p.waitForTimeout(200);
  ok(await p.evaluate(c => S.cfg.pbq.keyOv[c] === 'none' && pbqRun().rows.find(r => r.code === c).st === 'nomatch', code), 'productivity: you can leave an activity out of the bank check');
  await p.fill('[data-pbqn="fast"]', '1.2'); await p.dispatchEvent('[data-pbqn="fast"]', 'change'); await p.waitForTimeout(150); ok(await p.evaluate(() => S.cfg.pbq.fast === 1.2), 'productivity: thresholds are saved settings');
  await p.evaluate(() => { S.qk.tab = 'over'; qRenderTab(); });
  // v9.66 Relationship bank section
  await p.evaluate(() => { S.cfg.bank = {}; S.cfg.bankUser = []; S.cfg.bankEdit = {}; go('bank'); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => BANK.rel.length > 300 && document.querySelectorAll('.bk-t tbody tr[data-bksel]').length > 300 && !!document.querySelector('[data-go="bank"].on')), 'bank: own menu entry and the library lists the relations');
  await p.click('.bk-t tr[data-bksel]'); await p.waitForTimeout(100); ok(await p.evaluate(() => /Fast-track/.test(document.querySelector('.ql-side').innerText)), 'bank: a relation opens its details');
  await p.fill('[data-bkestd]', 'FS +2'); await p.click('[data-bksave]'); await p.waitForTimeout(100); ok(await p.evaluate(() => S.cfg.bankEdit.R001 && S.cfg.bankEdit.R001.std === 'FS +2' && bkAll()[0].std === 'FS +2'), 'bank: the standard can be edited and is saved in the settings');
  await p.click('[data-bkadd]'); await p.fill('[data-bknp]', 'Lift shaft handover'); await p.fill('[data-bkns]', 'Lift installation'); await p.click('[data-bknsave]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => S.cfg.bankUser.length === 1 && S.bk.sel === 'U001' && bkAll().some(o => o.srcType === 'Company')), 'bank: a company relation can be added');
  for (const v of ['lanes', 'matrix', 'prac', 'prod', 'lead']) { await p.click('[data-bkview="' + v + '"]'); await p.waitForTimeout(100); }
  ok(await p.evaluate(() => S.cfg.bank.view === 'lead' && document.querySelectorAll('.bk-t tbody tr').length === BANK.lead.length), 'bank: all six views open');
  { const c0 = await p.evaluate(() => BANK.lead[0]); await p.fill(`[data-bklt="${c0[0]}"][data-f="mfg"]`, '90'); await p.dispatchEvent(`[data-bklt="${c0[0]}"][data-f="mfg"]`, 'change'); await p.waitForTimeout(150);
    ok(await p.evaluate(c => S.cfg.bankLead[c[0]].mfg === 90 && document.querySelector('.bk-t tbody tr').innerText.includes(String(c[3] + c[4] + c[5] + 90)) && /all durations are in days/.test(document.body.innerText), c0), 'lead times: a duration can be edited (days), the total adds up and it is saved');
    await p.click(`[data-bkltreset="${c0[0]}"]`); await p.waitForTimeout(100); ok(await p.evaluate(c => !(S.cfg.bankLead || {})[c[0]], c0), 'lead times: back to the book value'); }
  await p.click('[data-bkview="lanes"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.querySelectorAll('.bk-node').length > 20), 'bank: package lanes draw the activities');
  await p.click('[data-bkview="matrix"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.querySelectorAll('.ql-cell[data-bksel]').length > 5 && !!document.querySelector('[data-bkmxt]')), 'bank: the matrix has cells and a trade picker');
  const [bx] = await Promise.all([p.waitForEvent('download'), p.click('[data-bkx]')]); ok(/^Relationship_Bank_data_v\d+_tool_v\d+\.\d+\.xlsx$/.test(bx.suggestedFilename()), 'bank: Excel export ' + bx.suggestedFilename());
  // v9.67 productivity bank inside the Relationship bank
  await p.evaluate(() => { S.cfg.bankProd = {}; S.bk.pk = null; }); await p.click('[data-bkview="prod"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => PB.keys.length >= 61 && PB.rates.length > 3000 && document.querySelectorAll('[data-pbsel]').length === PB.keys.length && S.cfg.bankProd.hpd === 8), 'prod bank: all key activities listed, 8 h per day by default');
  await p.click('[data-pbsel="CW02"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => /Contributing rates \(\d+\)/.test(document.querySelector('.ql-side').innerText) && /Azmeel/.test(document.querySelector('.ql-side').innerText)), 'prod bank: an activity opens its sources and contributing rates');
  await p.fill('[data-pbomh]', '1.5'); await p.fill('[data-pbocrew]', '6'); await p.click('[data-pbosave]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => S.cfg.bankProd.ov.CW02.mh === 1.5 && pbKeys().find(o => o.key === 'CW02').rec === 1.5 && pbKeys().find(o => o.key === 'CW02').srcRec !== 1.5), 'prod bank: a company rate is saved in the settings and replaces the recommendation');
  await p.fill('[data-pbhpd]', '10'); await p.dispatchEvent('[data-pbhpd]', 'change'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => S.cfg.bankProd.hpd === 10 && /6\.67/.test(document.querySelector('[data-pbsel="CW02"]').innerText)), 'prod bank: hours per day is a saved setting and drives output per day');
  await p.selectOption('[data-pbconf]', 'High'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.querySelectorAll('[data-pbsel]').length === PB.keys.filter(k => k[7] === 'High').length), 'prod bank: confidence filter');
  await p.click('[data-pbv="all"]'); await p.waitForTimeout(100); await p.fill('[data-pbq]', 'plaster'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => { const n = document.querySelectorAll('.bk-t tbody tr').length; return n > 10 && n < 400; }), 'prod bank: all source rates can be searched');
  await p.click('[data-pbgo]'); await p.waitForTimeout(100); ok(await p.evaluate(() => S.cfg.bank.pv === 'key' && !!S.bk.pk), 'prod bank: a rate links to its key activity');
  await p.click('[data-pboreset="CW02"]').catch(() => {}); await p.click('[data-pbsel="CW02"]').catch(() => {});
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('quick ui: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
