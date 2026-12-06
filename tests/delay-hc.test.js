/* v9.76: Delay analysis – hidden changes (links deleted / durations cut undone and recalculated; bridge, timeline, cards, Setup, Excel) */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('delay hidden changes: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(300); await p.evaluate(() => go('delay'));
  const f = (name, o) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(project(o), 'latin1') });
  await p.setInputFiles('#d-base', f('base.xer', { name: 'HOTEL', dd: '2026-02-01', p6cal: true })); await p.waitForFunction(() => S.dl.base);
  await p.setInputFiles('#d-ups', f('upd.xer', { name: 'HOTEL', dd: '2026-03-01', shift: 6, p6cal: true })); await p.waitForFunction(() => S.dl.res, null, { timeout: 60000 }); await p.waitForTimeout(300);
  ok(!!(await p.$('#dl-hc [data-hcrun]')), 'hidden changes: section with the "Value hidden changes" button');
  // in the update, delete a link that drives the finish and cut a not-started duration (both pull the finish earlier on paper)
  const cut = await p.evaluate(() => { const M = S.dl.ups[0].M, f0 = E.recalc(M).finish;
    for (const t of M.tasks) { if (t.status === 'TK_Complete') continue; for (const l of t.pre.slice()) { if (l.from.code === t.code) continue;
      t.pre.splice(t.pre.indexOf(l), 1); l.from.succ.splice(l.from.succ.indexOf(l), 1); if (E.recalc(M).finish < f0 - 1) return { link: l.from.code + '>' + t.code, d: Math.round(f0 - E.recalc(M).finish) };
      t.pre.push(l); l.from.succ.push(l); } } return null; });
  ok(cut && cut.d > 0, 'test setup: a driving link deleted in the update (' + (cut && cut.link) + ', ' + (cut && cut.d) + ' d)');
  await p.click('#dl-hc [data-hcrun]'); await p.waitForFunction(() => S.dl.hc && !S.dl.hcBusy, null, { timeout: 60000 }); await p.waitForTimeout(150);
  const H = await p.evaluate(() => { const w = S.dl.hc.wins[0]; return { all: w.all, logic: (c => ({ n: c.n, days: c.days, top: c.top.map(x => ({ days: x.days })) }))(w.cats.find(c => c.k === 'logic')), n: w.n, without: w.without, finL: w.finL, overlap: w.overlap, sum: w.sum }; });
  ok(H.logic.n >= 1 && H.logic.days >= 1, 'hidden changes: the deleted link is found and valued (' + H.logic.days + ' d)');
  ok(H.all >= H.logic.days && H.all <= H.sum && H.overlap === H.sum - H.all, 'hidden changes: all together ≥ any one kind, overlap = sum − all');
  ok(Math.round(H.without - H.finL) === H.all, 'hidden changes: finish without the changes = reported finish + days recovered');
  ok(H.logic.top.length >= 1 && H.logic.top[0].days >= 1, 'hidden changes: single change valued one by one');
  ok(!!(await p.$('#dl-hc svg')) && (await p.$$('#dl-hc svg')).length === 2 && (await p.$$('#dl-hc .vt')).length >= 5, 'hidden changes: timeline (C), cards, KPIs and bridge (A) shown');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-dx]')]); const fp = path.join(require('os').tmpdir(), 'dlhc.xlsx'); await dl.saveAs(fp);
  const X = require('exceljs'); const wb = new X.Workbook(); await wb.xlsx.readFile(fp); const ws = wb.getWorksheet('Hidden changes');
  ok(ws && ws.getRow(5).getCell(3).value === 'All together' && ws.getRow(5).getCell(8).value === H.all, 'hidden changes: Excel sheet');
  // Setup
  await p.evaluate(() => go('setup')); await p.waitForTimeout(150); ok(!!(await p.$('#st-dlhc')), 'Setup: hidden changes card');
  await p.fill('[data-dlhc="nearTf"]', '5'); await p.dispatchEvent('[data-dlhc="nearTf"]', 'change'); await p.check('[data-dlhc="auto"]');
  ok(await p.evaluate(() => S.cfg.dlHc.nearTf === 5 && S.cfg.dlHc.auto === true), 'Setup: float limit and "run automatically" saved');
  await p.evaluate(() => { go('delay'); runDl(); }); await p.waitForFunction(() => S.dl.hc && !S.dl.hcBusy && S.dl.hc.key === hcKey(), null, { timeout: 60000 });
  ok(true, 'hidden changes: run automatically after the delay analysis when chosen');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('delay hidden changes: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
