/* v9.81: Quick review › Cash flow – filter bar (plot / building + contractor / package), SAR / %, budget by contractor, export */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('quick cash: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(300);
  await p.evaluate(() => { S.cfg.qkCashRes = ''; S.cfg.qkPlotSrc = 'none'; S.cfg.qkGrpSrc = 'wbs:1'; S.cfg.qkCashUnit = 'sar'; go('quick'); });
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(project(o), 'latin1') });
  await p.setInputFiles('#q-xer', f('hotel.xer', { name: 'HOTEL', dd: '2026-02-20', res: true, p6cal: true })); await p.waitForFunction(() => S.qk && S.qk.q && S.qk.rules, null, { timeout: 60000 });
  await p.click('[data-qtab="cash"]'); await p.waitForTimeout(300);
  ok(!!(await p.$('.qflt')), 'filter bar shown on the Cash flow tab');
  const info = await p.evaluate(() => ({ none: S.qk.q.cash.none, grps: qFlt().grps, total: S.qk.q.cash.total }));
  ok(!info.none && info.total > 0, 'fixture has a budget (SAR ' + Math.round(info.total) + ')');
  ok(info.grps.length >= 2, 'contractor / package list from WBS level 1: ' + info.grps.join(', '));
  const rowsSum = await p.evaluate(() => qCashV(true).rows.reduce((s, r) => s + r.total, 0));
  ok(Math.abs(rowsSum - info.total) < 1, 'budget by contractor adds up to the total');
  ok(!!(await p.$('[data-qcg]')), 'budget by contractor table shown');
  // filter by the first group: chart total = that row; % adds up to 100
  await p.selectOption('.qflt [data-qflt="grp"]', info.grps[0]); await p.waitForTimeout(300);
  const X = await p.evaluate(() => { const X = S.qk.cashX, r = qCashV(true).rows.find(r => r.name === qFlt().grp); return { tot: X.total, row: r ? r.total : -1, pct: X.months.reduce((s, m) => s + m.pct, 0), lab: qFltLabel() }; });
  ok(Math.abs(X.tot - X.row) < 1 && Math.abs(X.pct - 100) < 1e-6, 'filtered cash flow = its contractor row, monthly % add up to 100 (' + X.lab + ')');
  ok(await p.evaluate(() => /qflt-pill/.test(document.querySelector('.qflt').innerHTML) && !!document.querySelector('[data-qflt-clr],[data-qfltclr]')), 'filter label and Clear filter shown');
  // SAR / % switch (saved)
  await p.click('[data-qcu="pct"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => S.cfg.qkCashUnit === 'pct' && /monthly % of the total/.test(document.querySelector('#qc-chart').innerHTML)), '% of budget view (saved setting)');
  // v9.82: budgeted / remaining / actual + remaining, in SAR / units / %
  const prog = await p.evaluate(() => qcHasProg());
  if (prog) {
    await p.click('[data-qcu="sar"]'); await p.click('[data-qcb="rem"]'); await p.waitForTimeout(300);
    const R = await p.evaluate(() => { const X = S.qk.cashX; return { b: X.basis, rem: X.remTot, act: X.actTot, bud: X.budTot, first: qcMonths(X)[0].ym, dd: E.ym(X.dd), title: document.querySelector('#qc-chart h2').innerText }; });
    ok(R.b === 'rem' && R.rem > 0 && /^Remaining cost by month/.test(R.title) && R.first === R.dd, 'Remaining view starts at the data date (' + R.first + ')');
    ok(R.act + R.rem > 0, 'actual and remaining found');
    await p.click('[data-qcb="ar"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => { const h = document.querySelector('#qc-chart').innerHTML; return /Actual to date/.test(h) && /Data date/.test(h) && /Baseline cumulative %/.test(h); }), 'Actual + remaining: stacked bars, baseline outline and data date');
    await p.click('[data-qcu="units"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => S.qk.cashX.units === true && /units/.test(document.querySelector('#qc-chart h2').innerText) && S.cfg.qkCashBasis === 'ar' && S.cfg.qkCashUnit === 'units'), 'Units view (saved settings)');
    await p.click('[data-qcu="pct"]'); await p.click('[data-qcb="bud"]'); await p.waitForTimeout(250);
  } else ok(await p.evaluate(() => document.querySelector('[data-qcb="rem"]').disabled), 'baseline: Remaining greyed out');
  // manpower follows the same filter
  await p.click('[data-qtab="man"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector('.qflt [data-qflt="grp"]').value === qFlt().grp && document.querySelector('#qmv-res').innerText.includes(qFlt().grp)), 'manpower tab uses the same filter');
  await p.click('[data-qtab="cash"]'); await p.waitForTimeout(250);
  // export: Excel + CSV + PNG both
  await p.click('[data-qcx]'); await p.waitForTimeout(200); ok(!!(await p.$('.qc-menu')), 'export menu opens');
  await p.check('.qc-menu input[value="both"]'); await p.check('.qc-menu [data-qco="csv"]');
  const got = []; p.on('download', d => got.push(d)); await p.click('[data-qcgo]'); await p.waitForTimeout(4000);
  const names = got.map(d => d.suggestedFilename()); ok(names.some(x => /\.png$/.test(x)) && names.some(x => /\.xlsx$/.test(x)) && names.some(x => /\.csv$/.test(x)), 'exports: ' + names.join(', '));
  ok(names.every(x => x.includes('v' + '9.') && x.includes('_cash_flow_')), 'file names carry the filter and the version');
  const xl = got.find(d => /\.xlsx$/.test(d.suggestedFilename())), fp = path.join(os.tmpdir(), 'qcash.xlsx'); await xl.saveAs(fp);
  const XL = require('exceljs'), wb = new XL.Workbook(); await wb.xlsx.readFile(fp);
  ok(['Monthly', 'By contractor (SAR)', 'By contractor (%)', 'Summary'].every(s => wb.getWorksheet(s)), 'Excel sheets: Monthly, By contractor (SAR / %), Summary');
  const m = wb.getWorksheet('Monthly'); let s = 0; for (let r = 5; r < m.rowCount; r++) s += +m.getRow(r).getCell(2).value || 0;
  ok(Math.abs(s - X.tot) <= m.rowCount, 'Excel monthly SAR adds up to the filtered total');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('quick cash: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
