/* v9.84: look-ahead planner – procurement / mobilisation / open-front flags with known answers, freeze + compare, and the page flow (Project files → build → freeze → compare → Word / Excel) */
const fs = require('fs'), path = require('path'), assert = require('assert'), { mk } = require('./fixtures');
const dir = path.join(__dirname, '..', 'src') + path.sep, files = fs.readFileSync(path.join(__dirname, '..', 'build.py'), 'utf8').match(/'engine\d+'|'xerfields'/g).map(x => x.slice(1, -1));
const E = new Function('window', 'document', 'localStorage', files.map(f => fs.readFileSync(dir + f + '.js', 'utf8')).join('\n') + '\nreturn E;')({}, {}, {});
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = (code, name, wbs, status, es, ef, dur, tf) => ({ code, name, wbs, status, es, ef, dur, tf: tf == null ? 10 : tf });
const upd1 = { dd: '2026-03-01', name: 'HOTEL', tasks: [
  T('P1', 'Delivery of Ceramic Tiles', 'Procurement', 'TK_Active', '2026-02-15', '2026-03-20', 34), T('I1', 'Install Floor Tiles L1', 'Finishing', 'TK_NotStart', '2026-03-25', '2026-04-10', 17, 0),
  T('P2', 'Delivery of Gypsum Board', 'Procurement', 'TK_Active', '2026-02-01', '2026-03-05', 33), T('I2', 'Install Gypsum Partitions L1', 'Finishing', 'TK_NotStart', '2026-04-20', '2026-05-05', 16),
  T('PO3', 'Purchase Order - Chillers', 'Procurement', 'TK_NotStart', '2026-03-02', '2026-03-09', 8), T('P3', 'Delivery of Chillers', 'Procurement', 'TK_NotStart', '2026-03-10', '2026-04-30', 52), T('I3', 'Install Chillers', 'MEP', 'TK_NotStart', '2026-05-20', '2026-05-30', 11),
  T('B1', 'Concrete slab L2', 'Structure', 'TK_Active', '2026-02-20', '2026-03-02', 11), T('A1', 'Blockwork L2', 'Finishing', 'TK_NotStart', '2026-03-03', '2026-03-14', 12),
  T('B0', 'Concrete slab L1', 'Structure', 'TK_Complete', '2026-02-01', '2026-02-15', 15), T('A2', 'Plaster L1', 'Finishing', 'TK_NotStart', '2026-03-05', '2026-03-12', 8),
  T('D1', 'Shop drawing approval - doors', 'Finishing', 'TK_NotStart', '2026-03-04', '2026-03-10', 7),
  T('F1', 'Facade brackets L1', 'Facade', 'TK_NotStart', '2026-03-08', '2026-03-20', 13),
  T('S1', 'ROOF FLOOR PLAN - WATER SUPPLY LAYOUT SD Submittal', 'Procurement', 'TK_Active', '2026-02-20', '2026-03-10', 18), T('S2', 'ROOF FLOOR PLAN - WATER SUPPLY LAYOUT SD Approval', 'Procurement', 'TK_NotStart', '2026-03-11', '2026-03-25', 15), T('Z', 'Completion', 'Finishing', 'TK_NotStart', '2026-05-31', '2026-05-31', 0)],
  links: [['P1', 'I1', 'FS', 4], ['P2', 'I2', 'FS', 0], ['PO3', 'P3', 'FS', 0], ['P3', 'I3', 'FS', 0], ['B1', 'A1', 'FS', 0], ['B0', 'A2', 'FS', 0], ['I1', 'Z', 'FS', 0], ['I2', 'Z', 'FS', 0], ['I3', 'Z', 'FS', 0], ['A1', 'Z', 'FS', 0], ['A2', 'Z', 'FS', 0], ['F1', 'Z', 'FS', 0], ['S1', 'S2', 'FS', 0], ['S2', 'I1', 'FS', 0]] };
const M = E.buildModel(E.parseXER(mk(upd1)));
const wbsOf = t => (M.wbs[t.wbs] || {}).name || '';
const L = E.laBuild(M, { lead: [{ code: 'L1', name: 'Chillers', apr: 21, rem: 120 }] }, { grpOf: wbsOf });
const P = c => L.proc.find(p => p.code === c);
ok(P('P1') && P('P1').flag === 'r' && /days between delivery and installation/.test(P('P1').why), 'tiles: delivery 5 days before installation → red (' + (P('P1') || {}).why + ')');
ok(P('P2') && P('P2').flag === 'g' && P('P2').cat === 'Bulk / local', 'gypsum: bulk material, 46 days ahead → on track');
ok(P('P3') && P('P3').flag === 'r' && /order-by date passed/.test(P('P3').why) && !P('P3').ordered, 'chillers: not ordered, 120 + 21 days bank lead time → order-by passed → red (' + (P('P3') || {}).why + ')');
ok(P('P3').cat === 'Long lead' && P('P3').buf === 60, 'chillers: long-lead category, 60 days on site before installation');
ok(!L.proc.some(p => p.code === 'S1' || p.code === 'S2'), 'shop drawing (SD) submittal and approval are engineering, not material – not listed');
ok(!L.proc.some(p => p.code === 'PO3'), 'purchase order step is part of the chain, not a separate material');
const Fr = c => L.fronts.find(f => f.code === c);
ok(Fr('A1') && Fr('A1').flag === 'y' && /Tight/.test(Fr('A1').why), 'blockwork: slab finishes the day before → tight front → yellow');
ok(Fr('A2') && Fr('A2').flag === 'g', 'plaster: predecessor done → front open');
ok(!Fr('D1'), 'shop drawing approval is not site work → not in open fronts');
const mob = L.mob.find(m => m.grp === 'Facade');
ok(mob && mob.flag === 'r' && mob.days === 7, 'facade contractor not on site, starts in 7 days (< 14) → red mobilisation');
ok(!L.mob.some(m => m.grp === 'Structure'), 'a contractor already on site is not listed');
// settings change the answer
const L2 = E.laBuild(M, { redBuf: 3, lead: [] }, { grpOf: wbsOf }); ok(L2.proc.find(p => p.code === 'P1').flag === 'y', 'red limit set to 3 days → the tiles become yellow (rule of 30 days still missed)');
// freeze and compare with a later update
const F = E.laFreeze(M, L, { grpOf: wbsOf }); ok(F.acts.length >= 5 && F.scope > 0 && F.weeks === 4, 'frozen: ' + F.acts.length + ' committed activities, 4-week window');
const upd2 = JSON.parse(JSON.stringify(upd1)); upd2.dd = '2026-03-15'; const set = (c, o) => Object.assign(upd2.tasks.find(t => t.code === c), o);
set('B1', { status: 'TK_Complete', ef: '2026-03-04' }); set('A1', { status: 'TK_Active', es: '2026-03-06', ef: '2026-03-24', rem: 9 }); set('A2', { status: 'TK_Complete', ef: '2026-03-12' }); set('F1', { es: '2026-03-18', ef: '2026-03-30' });
set('Z', { es: '2026-06-06', ef: '2026-06-06' });
const M2 = E.buildModel(E.parseXER(mk(upd2))), C = E.laCompare(F, [M2]);
ok(C && C.dd2 === M2.dataDate, 'compared with the 15 Mar update');
ok(C.plan[0].pct === 0 && Math.abs(C.plan[C.plan.length - 1].pct - 100) < 0.01, 'plan curve runs 0 → 100 % of the look-ahead work');
ok(C.a2 > 0 && C.a2 < C.p2, 'actual (' + C.a2.toFixed(1) + ' %) behind plan (' + C.p2.toFixed(1) + ' %)');
const d1 = C.delayed.find(d => d.c === 'A1'), df = C.delayed.find(d => d.c === 'F1');
ok(d1 && d1.slip === 10, 'blockwork finish moved 14 → 24 Mar: +10 days');
ok(df && df.slip === 10 && df.reason === 'Late start', 'facade brackets did not start on time: reason suggested "Late start"');
ok(C.committed >= 3 && C.ppc != null, 'PPC ' + C.ppc + ' % (' + C.done + ' of ' + C.committed + ')');
ok(C.finishMove === 6, 'forecast finish moved +6 days');
// baseline vs update for the same weeks
const bl = JSON.parse(JSON.stringify(upd1)); bl.dd = '2026-02-01'; bl.tasks.forEach(t => { t.status = 'TK_NotStart'; });
const setB = (c, o) => Object.assign(bl.tasks.find(t => t.code === c), o); setB('A1', { es: '2026-02-20', ef: '2026-02-27' }); setB('F1', { es: '2026-03-02', ef: '2026-03-10' }); setB('A2', { es: '2026-04-05', ef: '2026-04-12' });
bl.tasks = bl.tasks.filter(t => t.code !== 'D1'); bl.links = bl.links.filter(l => !l.includes('D1'));
const MB = E.buildModel(E.parseXER(mk(bl))), BV = E.laBaseline(MB, M, {}, {}), cat = c => (BV.rows.find(r => r.c === c) || {}).cat;
ok(cat('A1') === 'over', 'blockwork: baseline finished it 27 Feb, still open on 1 Mar → overdue against the baseline');
ok(cat('F1') === 'late' && BV.rows.find(r => r.c === 'F1').fv === 10, 'facade brackets: in the window but finishing 10 days after the baseline');
ok(cat('I1') === 'on', 'floor tiles: same dates → on baseline');
ok(cat('A2') === 'in', 'plaster: baseline had it later, the update brings it into the window');
ok(cat('D1') === 'new', 'shop drawing approval: not in the baseline → new');
ok(BV.weeks === 4 && BV.end === M.dataDate + 28, 'window = the update data date + 4 weeks (manpower window)');
console.log('look-ahead logic: ' + n + ' checks passed');
// ---------- page flow ----------
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(0); }
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  let m = 0; const ok2 = (c, t) => { assert.ok(c, t); m++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready);
  const ans = async k => { await p.waitForSelector('.ws-dlg [data-wsa="' + k + '"]', { timeout: 30000 }); await p.click('.ws-dlg [data-wsa="' + k + '"]'); };
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(mk(o), 'latin1') });
  await p.evaluate(() => go('ws')); await p.setInputFiles('#ws-files', f('HOTEL-UPD-01MAR.xer', upd1)); await ans('new'); await p.waitForFunction(() => wsP() && wsP().files.length === 1);
  ok2(await p.isVisible('#steps [data-go="la"]') && await p.isVisible('#steps [data-go="lar"]'), 'menu: Plan ahead › Look-ahead planner and Management flags report');
  await p.evaluate(() => go('la')); await p.waitForFunction(() => S.la.L && !WS.busy, null, { timeout: 30000 });
  ok2(await p.evaluate(() => S.la.name === 'HOTEL-UPD-01MAR.xer'), 'look-ahead built from the Current update in Project files');
  ok2((await p.textContent('.la-tbl')).includes('Ceramic Tiles'), 'procurement tab lists the tiles');
  await p.click('[data-latab="front"]'); ok2((await p.textContent('#main')).includes('Blockwork L2'), 'open fronts tab');
  await p.click('[data-latab="man"]'); ok2((await p.textContent('#main')).includes('Mobilisation needed'), 'manpower & mobilisation tab');
  await p.click('[data-lafreeze]'); await p.waitForFunction(() => laSnaps().length === 1); ok2(true, 'look-ahead frozen and kept with the project');
  await p.evaluate(() => go('ws')); await p.setInputFiles('#ws-files', f('HOTEL-UPD-15MAR.xer', upd2)); await ans('cur'); await p.waitForFunction(() => wsP().files.length === 2);
  await p.evaluate(() => go('la')); await p.waitForFunction(() => S.la.name === 'HOTEL-UPD-15MAR.xer' && !WS.busy, null, { timeout: 30000 });
  await p.click('[data-lastep="3"]'); await p.waitForFunction(() => S.la.cmp && S.la.cmp.C, null, { timeout: 30000 });
  ok2((await p.textContent('#main')).includes('PPC'), 'compare tab: PPC, plan vs actual, delayed activities');
  await p.selectOption('select[data-lanote="A1"]', 'Manpower'); await p.fill('input[data-lanote="A1"][data-f="o"]', 'Al Saad'); await p.dispatchEvent('input[data-lanote="A1"][data-f="o"]', 'change');
  ok2(await p.evaluate(() => laSnaps()[0].notes.A1.r === 'Manpower' && laSnaps()[0].notes.A1.o === 'Al Saad'), 'reason and owner saved with the frozen look-ahead');
  await p.reload(); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready); ok2(await p.evaluate(() => laSnaps().length === 1 && laSnaps()[0].notes.A1.o === 'Al Saad'), 'kept after reload');
  await p.evaluate(() => go('lar')); await p.waitForFunction(() => S.la.L && !WS.busy, null, { timeout: 30000 }); await p.evaluate(() => { S.la.step = 3; viewLa(); }); await p.waitForFunction(() => S.la.cmp && S.la.cmp.C, null, { timeout: 30000 });
  await p.evaluate(() => { S.la.step = 4; viewLa(); }); ok2((await p.textContent('.la-rep')).includes('Overall:'), 'report page: overall status and decisions');
  let [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-larep="docx"]')]); ok2(/Lookahead_Flags_.*\.docx$/.test(dl.suggestedFilename()), 'Word report: ' + dl.suggestedFilename());
  [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-larep="xlsx"]')]); ok2(/^Lookahead_.*\.xlsx$/.test(dl.suggestedFilename()), 'Excel: ' + dl.suggestedFilename());
  await p.evaluate(() => { S.la.step = 2; S.la.showSet = true; viewLa(); }); await p.fill('[data-lac="redBuf"]', '3'); await p.dispatchEvent('[data-lac="redBuf"]', 'change');
  ok2(await p.evaluate(() => LAC.get().redBuf === 3), 'setting saved');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(300); ok2(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'phone width: no sideways scroll');
  ok2(!errs.length, 'no page errors: ' + errs.join(' | ')); await b.close(); console.log('look-ahead ui: ' + m + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
