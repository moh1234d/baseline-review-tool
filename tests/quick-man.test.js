/* v9.80: Quick review › Manpower – resources by year and plot / building, histogram for one resource (layout B) */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('quick manpower: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(300); await p.evaluate(() => { S.cfg.qkCashRes = ''; S.cfg.qkPlotSrc = 'auto'; go('quick'); });
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(project(o), 'latin1') });
  await p.setInputFiles('#q-xer', f('hotel.xer', { name: 'HOTEL', dd: '2026-02-20', res: true, p6cal: true })); await p.waitForFunction(() => S.qk && S.qk.q && S.qk.rules, null, { timeout: 60000 });
  await p.click('[data-qtab="man"]'); await p.waitForTimeout(300);
  ok(!!(await p.$('#qmv-res table')) && !!(await p.$('#qmv-hist svg')), 'resources table and histogram shown');
  const same = await p.evaluate(() => { const V = qmvData(); return S.qk.q.man.months.every(m => { const v = V.months.find(x => x.ym === m.ym); return Math.abs((v ? v.lab : 0) - m.lab) < 1e-6; }); });
  ok(same, 'all plots, all labour = the overall histogram');
  const yrs = await p.$$eval('#qmv-res [data-qmvy]', a => a.map(x => x.dataset.qmvy)); ok(yrs[0] === 'all' && yrs.length >= 2, 'year chips: ' + yrs.join(', '));
  const tot = await p.evaluate(() => qmvData().rows.reduce((s, r) => s + r.hours, 0));
  let byYear = 0; for (const y of yrs.slice(1)) { await p.click(`#qmv-res [data-qmvy="${y}"]`); await p.waitForTimeout(120); byYear += await p.evaluate(() => qmvData().rows.reduce((s, r) => s + r.hours, 0)); }
  ok(Math.abs(byYear - tot) < 1e-3 * Math.max(1, tot), 'hours by year add up to the total (' + Math.round(byYear) + ' = ' + Math.round(tot) + ')');
  await p.click('#qmv-res [data-qmvy="all"]'); await p.waitForTimeout(120);
  await p.click('#qmv-res tbody tr:first-child'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!S.qk.mv.res && /stroke-dasharray="6 4"/.test(document.querySelector('#qmv-hist').innerHTML) && !!document.querySelector('#qmv-res tr.qmv-on')), 'clicking a resource shows it with the all-labour line on the right scale');
  ok(await p.evaluate(() => qmvData().months.every(m => m.sel <= m.all + 1e-9)), 'one resource never exceeds all labour');
  // plot / building from WBS level 1 (saved setting)
  await p.click('[data-qfltset]'); await p.waitForTimeout(150); await p.selectOption('[data-qfltsrc="qkPlotSrc"]', 'wbs:1'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => S.cfg.qkPlotSrc === 'wbs:1' && /WBS level 1/.test(document.querySelector('.qflt').innerText)), 'plot / building source saved and shown');
  const plots = await p.$$eval('.qflt [data-qflt="plot"] option', a => a.map(x => x.value));
  if (plots.length > 1) { const all = await p.evaluate(() => qmvData().rows.reduce((s, r) => s + r.hours, 0)); let sum = 0;
    for (const v of plots.slice(1)) { await p.selectOption('.qflt [data-qflt="plot"]', v); await p.waitForTimeout(120); sum += await p.evaluate(() => qmvData().rows.reduce((s, r) => s + r.hours, 0)); }
    ok(Math.abs(sum - all) < 1e-3 * Math.max(1, all), 'hours by plot add up to all plots (' + plots.length + ' options)'); } else ok(true, 'single WBS root – no plot list');
  await p.evaluate(() => go('setup')); await p.waitForTimeout(150); ok(!!(await p.$('select[data-p="qkPlotSrc"]')), 'Setup has the plot / building source');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('quick manpower: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
