/* v9.83: shared project workspace – Project files page, automatic roles, files read once, pages use the project's files, new-update dialog, persistence */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('workspace: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + String(e.stack).split('\n').slice(1, 4).join(' ')));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html');
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(project(o), 'latin1') });
  const spy = () => p.evaluate(() => { if (window.__pc == null) { window.__pc = 0; const o = E.parseXER; E.parseXER = function () { window.__pc++; return o.apply(this, arguments); }; } });
  const ans = async k => { await p.waitForSelector('.ws-dlg [data-wsa="' + k + '"]', { timeout: 30000 }); await p.click('.ws-dlg [data-wsa="' + k + '"]'); };
  await p.goto(url); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready); await spy();
  await p.evaluate(() => go('ws'));
  ok(await p.isVisible('#steps [data-go="ws"]'), 'menu: Project files under Start');
  ok((await p.textContent('#main')).includes('No project yet'), 'empty state shown');
  // 1. drop a baseline (no progress) and an update
  await p.setInputFiles('#ws-files', [f('HOTEL-BL.xer', { name: 'HOTEL', dd: '2026-02-01', p6cal: true }), f('HOTEL-UPD-01MAR.xer', { name: 'HOTEL', dd: '2026-03-01', shift: 6, p6cal: true })]);
  await ans('new'); await ans('cur');
  await p.waitForFunction(() => wsP() && wsP().files.length === 2);
  let R = await p.evaluate(() => { const r = wsR(); return { base: r.base && r.base.name, cur: r.cur && r.cur.name, prev: r.prev && r.prev.name, name: wsP().name }; });
  ok(R.base === 'HOTEL-BL.xer' && R.cur === 'HOTEL-UPD-01MAR.xer' && !R.prev, 'roles: no-progress file = Baseline, update = Current');
  ok(R.name === 'HOTEL project', 'project named from the top WBS node (' + R.name + ')');
  ok(await p.isVisible('#wsbar .ws-pill') && (await p.textContent('#wsbar')).includes('HOTEL-BL'), 'project bar shows Baseline and Current');
  const pc0 = await p.evaluate(() => window.__pc); ok(pc0 === 2, 'each dropped file read once (' + pc0 + ')');
  // 2. every page takes its files from the project, without reading them again
  await p.evaluate(() => go('quick')); await p.waitForFunction(() => S.M && S.orig.xer && S.orig.xer.name === 'HOTEL-UPD-01MAR.xer' && !WS.busy, null, { timeout: 30000 });
  ok((await p.textContent('#wsbar .ws-line')).includes('Using'), 'Quick review: uses the Current update (bar says Using …)');
  await p.evaluate(() => go('compare')); await p.waitForFunction(() => S.cmp.A && S.cmp.B && !WS.busy, null, { timeout: 30000 });
  ok(await p.evaluate(() => S.cmp.A.name === 'HOTEL-BL.xer' && S.cmp.B.name === 'HOTEL-UPD-01MAR.xer'), 'Schedule comparison: Baseline → Current when there is no Previous');
  await p.evaluate(() => go('delay')); await p.waitForFunction(() => S.dl.base && S.dl.ups.length === 1 && !WS.busy, null, { timeout: 30000 });
  ok(await p.evaluate(() => S.dl.base.name === 'HOTEL-BL.xer'), 'Delay analysis: Baseline + updates');
  await p.evaluate(() => go('recovery')); await p.waitForFunction(() => S.rp && S.rp.A && S.rp.B && !WS.busy, null, { timeout: 30000 });
  ok(await p.evaluate(() => S.rp.A.name === 'HOTEL-BL.xer' && S.rp.B.name === 'HOTEL-UPD-01MAR.xer'), 'Recovery planner: Baseline → Current');
  ok(await p.evaluate(() => window.__pc) === pc0, 'no page read the files again (still ' + pc0 + ' reads)');
  ok(await p.evaluate(() => S.cmp.A.M !== S.dl.base.M), 'Delay analysis and Schedule comparison each build their own model from the one reading');
  // 3. a newer update dropped anywhere: the project moves forward and the open page follows
  await p.evaluate(() => go('quick')); await p.waitForTimeout(300);
  const drop = async (name, o) => p.evaluate(([nm, txt]) => { const dt = new DataTransfer(); dt.items.add(new File([txt], nm)); document.getElementById('main').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); }, [name, project(o)]);
  await drop('HOTEL-UPD-01APR.xer', { name: 'HOTEL', dd: '2026-04-01', shift: 10, p6cal: true });
  await p.waitForSelector('.ws-dlg'); const dtxt = await p.textContent('.ws-dlg');
  ok(dtxt.includes('becomes Previous') && dtxt.includes('becomes Current') && dtxt.includes('same project'), 'new-update dialog: same project, roles shift shown');
  await ans('cur'); await p.waitForFunction(() => S.orig.xer && S.orig.xer.name === 'HOTEL-UPD-01APR.xer' && !WS.busy, null, { timeout: 30000 });
  R = await p.evaluate(() => { const r = wsR(); return { cur: r.cur.name, prev: r.prev.name, base: r.base.name }; });
  ok(R.cur === 'HOTEL-UPD-01APR.xer' && R.prev === 'HOTEL-UPD-01MAR.xer' && R.base === 'HOTEL-BL.xer', 'roles moved: 01 Mar → Previous, 01 Apr → Current');
  ok(true, 'Quick review switched to the new Current update by itself');
  await p.evaluate(() => go('compare')); await p.waitForFunction(() => S.cmp.A && S.cmp.B && S.cmp.B.name === 'HOTEL-UPD-01APR.xer' && !WS.busy, null, { timeout: 30000 });
  ok(await p.evaluate(() => S.cmp.A.name === 'HOTEL-UPD-01MAR.xer'), 'Schedule comparison refreshed: Previous → Current');
  // 4. "Keep as an extra file only"
  await drop('HOTEL-UPD-15APR.xer', { name: 'HOTEL', dd: '2026-04-15', shift: 11, p6cal: true }); await ans('extra');
  await p.waitForFunction(() => wsP().files.length === 4);
  ok(await p.evaluate(() => wsR().cur.name === 'HOTEL-UPD-01APR.xer' && wsR().role[wsP().files.find(f => f.name === 'HOTEL-UPD-15APR.xer').sha] === 'extra'), 'extra file kept but not used');
  // 5. a different project: new project, switch
  await drop('MALL-BL.xer', { name: 'MALL', dd: '2026-02-01', p6cal: true, prefix: 'M' });
  await p.waitForSelector('.ws-dlg'); ok((await p.textContent('.ws-dlg')).includes('Start a new project'), 'other project recognised (activity IDs do not match)');
  await ans('new'); await p.waitForFunction(() => WS.list.length === 2 && wsP().name === 'MALL project');
  ok(true, 'second project created and made current');
  // 6. manual role and settings
  await p.evaluate(() => { wsSetCur(WS.list.find(x => x.name === 'HOTEL project').id); go('ws'); });
  await p.selectOption('[data-wsrole="' + await p.evaluate(() => wsP().files.find(f => f.name === 'HOTEL-UPD-01MAR.xer').sha) + '"]', 'cur');
  ok(await p.evaluate(() => wsR().cur.name === 'HOTEL-UPD-01MAR.xer'), 'role set by hand: 01 Mar as Current');
  await p.selectOption('[data-wsrole="' + await p.evaluate(() => wsP().files.find(f => f.name === 'HOTEL-UPD-01MAR.xer').sha) + '"]', 'auto');
  await p.fill('[data-wsc="min"]', '70'); await p.dispatchEvent('[data-wsc="min"]', 'change');
  ok(await p.evaluate(() => WSC.get().min === 70), 'setting saved (match %)');
  // 7. use other files on a page, and back
  await p.evaluate(() => go('quick')); await p.waitForFunction(() => S.orig.xer && S.orig.xer.name === 'HOTEL-UPD-01APR.xer' && !WS.busy, null, { timeout: 30000 });
  await p.click('#wsbar [data-wsoff]');
  await p.setInputFiles('#q-xer', f('HOTEL-UPD-01MAY.xer', { name: 'HOTEL', dd: '2026-05-01', shift: 12, p6cal: true })); await p.waitForFunction(() => S.orig.xer.name === 'HOTEL-UPD-01MAY.xer');
  await p.waitForFunction(() => wsP().files.some(f => f.name === 'HOTEL-UPD-01MAY.xer'));
  ok(true, 'a file loaded on a page is added to its project quietly');
  ok(await p.evaluate(() => wsR().cur.name === 'HOTEL-UPD-01MAY.xer'), 'it is the newest, so it becomes Current');
  // 8. kept in the browser: reload, the project and its files are still there, and pages load them
  await p.reload(); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready); await spy();
  ok(await p.evaluate(() => WS.list.length === 2 && wsP() && wsP().name === 'HOTEL project' && wsP().files.length === 5), 'after reload: both projects and all files kept');
  await p.evaluate(() => go('delay')); await p.waitForFunction(() => S.dl.base && S.dl.ups.length >= 3 && !WS.busy, null, { timeout: 30000 });
  ok(await p.evaluate(() => S.dl.ups.map(u => u.name).join(',') === 'HOTEL-UPD-01MAR.xer,HOTEL-UPD-01APR.xer,HOTEL-UPD-01MAY.xer'), 'Delay analysis after reload: Baseline + 3 updates, extra file left out');
  ok(await p.isVisible('#wsbar') && (await p.textContent('#wsbar')).includes('HOTEL project'), 'bar shown after reload');
  // 9. remove a file
  await p.evaluate(() => go('ws')); p.once('dialog', d => d.accept());
  await p.click('[data-wsdel="' + await p.evaluate(() => wsP().files.find(f => f.name === 'HOTEL-UPD-15APR.xer').sha) + '"]');
  await p.waitForFunction(() => wsP().files.length === 4); ok(true, 'file removed from the project');
  // 10. narrow screen: bar wraps, page does not scroll sideways
  await p.setViewportSize({ width: 400, height: 800 }); await p.evaluate(() => go('quick')); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'phone width: no sideways scroll with the bar');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('workspace: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
