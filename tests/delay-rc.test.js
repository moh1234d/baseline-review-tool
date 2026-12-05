/* v9.74: Delay analysis – root causes (ranked origins, suggested cause type, owner from Setup, chain card, Excel sheet) */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('delay root causes: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(300); await p.evaluate(() => go('delay'));
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(project(o), 'latin1') });
  await p.setInputFiles('#d-base', f('base.xer', { name: 'HOTEL', dd: '2026-02-01' })); await p.waitForFunction(() => S.dl.base);
  await p.setInputFiles('#d-ups', f('upd.xer', { name: 'HOTEL', dd: '2026-03-01', shift: 6 })); await p.waitForFunction(() => S.dl.res, null, { timeout: 60000 }); await p.waitForTimeout(300);
  const R = await p.evaluate(() => { const R = dlRootCauses(S.dl.res); return { n: R.list.length, slip: R.slip, add: R.add, rec: R.rec, other: R.other, first: R.list[0] && { code: R.list[0].code, days: R.list[0].days, rc: dlRcOf(R.list[0].code, R.list[0].e) } }; });
  ok(R.n > 0 && R.first.days > 0, 'root causes: origins found and ranked (' + R.n + ')');
  ok(Math.round(R.add + R.rec + R.other) === Math.round(R.slip), 'root causes: added + recovered + other = finish movement');
  ok(!!(await p.$('#dl-rc')) && (await p.$$('[data-rcopen]')).length === Math.min(15, R.n), 'root causes: table shown in the results');
  ok(R.first.rc.owner !== undefined && (R.first.rc.type === '' || !!R.first.rc.ct), 'root causes: a cause type is suggested (or "Not classified") with an owner');
  await p.click('[data-rcopen]'); await p.waitForTimeout(150); ok(!!(await p.$('.rc-c .rc-ch')) && !!(await p.$('[data-rcev]')), 'root causes: a row opens the chain card with the evidence field');
  const code = R.first.code; await p.selectOption(`[data-rctype="${code}"]`, 'auth'); await p.waitForTimeout(150);
  ok(await p.evaluate(c => dlRcOf(c, dlRootCauses(S.dl.res).list.find(o => o.code === c).e).owner === 'Neutral', code), 'root causes: choosing a cause type takes its default owner (Authorities → Neutral)');
  await p.selectOption(`[data-rcown="${code}"]`, 'Employer'); await p.waitForTimeout(150);
  ok(await p.evaluate(c => S.dl.rc[c].owner === 'Employer' && (dlSplit(dlEventRows(S.dl.res)).byP.Employer || 0) > 0, code), 'root causes: your owner is saved and feeds "By responsible party"');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-dx]')]); const fp = path.join(require('os').tmpdir(), 'dlrc.xlsx'); await dl.saveAs(fp);
  const X = require('exceljs'); const wb = new X.Workbook(); await wb.xlsx.readFile(fp); const ws = wb.getWorksheet('Root causes');
  ok(ws && ws.getRow(5).getCell(2).value === code && /Employer/.test(ws.getRow(5).getCell(7).value), 'root causes: Excel sheet with your classification');
  // Setup: cause types and owners
  await p.evaluate(() => go('setup')); await p.waitForTimeout(150); ok(!!(await p.$('#st-dlct')) && (await p.$$('[data-dlct][data-k="owner"]')).length === 9, 'Setup: 9 cause types with a default owner each');
  await p.selectOption('[data-dlct="4"][data-k="owner"]', 'Neutral'); await p.waitForTimeout(100); ok(await p.evaluate(() => S.cfg.dlCauses[4].owner === 'Neutral'), 'Setup: default owner can be changed and is saved');
  await p.click('[data-dlctadd]'); await p.waitForTimeout(100); ok(await p.evaluate(() => S.cfg.dlCauses.length === 10), 'Setup: a cause type can be added');
  await p.click('[data-dlctreset]'); await p.waitForTimeout(100); ok(await p.evaluate(() => !S.cfg.dlCauses && dlCT().length === 9), 'Setup: back to defaults');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('delay root causes: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
