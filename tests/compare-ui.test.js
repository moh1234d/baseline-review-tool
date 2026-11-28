/* v9.45 (UI): Schedule comparison workspace — index, findings, subjects, reports; WBS not flagged when only the project node is renamed. */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('compare ui: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'); const { project } = require('./fixtures');
const DIST = path.join(__dirname, '..', 'dist', 'index.html'), f = (name, txt) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(txt, 'latin1') });
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  await p.goto('file://' + DIST); await p.waitForTimeout(400); await p.evaluate(() => go('compare'));
  ok(await p.$('#c-A') && await p.$('#c-B'), 'both file inputs are offered before loading');
  await p.setInputFiles('#c-A', f('prev.xer', project({ name: 'UPD-OCT', dd: '2026-02-01' }))); await p.waitForFunction(() => S.cmp.A);
  await p.setInputFiles('#c-B', f('curr.xer', project({ name: 'UPD-NOV', dd: '2026-03-01', shift: 3, tf: -5 }))); await p.waitForFunction(() => S.cmp.res && !S.cmp.busy, null, { timeout: 60000 }); await p.waitForTimeout(800);
  ok(await p.$('.cmp-ixs') && (await p.$$('.cmp-ix')).length >= 10, 'index of subjects is shown');
  ok(await p.evaluate(() => { const w = S.cmp.res.sections.find(s => s.key === 'wbs'); return w.blocks[0].rows.length === 0 && w.blocks[1].rows.length === 0; }), 'renamed project node is not reported as WBS added / removed');
  const F = await p.evaluate(() => cmpFindings(S.cmp.res)); ok(F.length && F[0].subject === 'Project finish' && F[0].lvl === 'r', 'a late finish is the first finding, marked Action');
  ok(await p.evaluate(() => [...document.querySelectorAll('.cmp-ix .cmp-dot')].every(d => d.getBoundingClientRect().width < 14)), 'traffic lights are dots');
  for (const k of await p.evaluate(() => S.cmp.res.sections.map(s => s.key))) { await p.click(`[data-cview="${k}"]`); await p.waitForTimeout(80); ok(await p.evaluate(k => S.cmp.view === k && !!document.querySelector('.cmp-main .card'), k), 'subject opens: ' + k); }
  await p.click('[data-cview="sum"]'); ok(await p.evaluate(() => document.querySelectorAll('.cmp-t').length === 12), 'twelve health boxes');
  await p.click('.cmp-x summary'); let [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('[data-cx="full-doc"]')]); ok(/_Comparison_Report_v[\d.]+\.docx$/.test(d.suggestedFilename()), 'Word report downloads');
  await p.click('.cmp-x summary'); [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('[data-cx="xlsx"]')]); ok(/_Comparison_Report_v[\d.]+\.xlsx$/.test(d.suggestedFilename()), 'Excel report downloads');
  assert.deepStrictEqual(errs, [], 'page errors: ' + errs.join(' | ')); n++; await b.close(); console.log('compare ui: ' + n + ' checks passed'); })().catch(e => { console.error(e.message || e); process.exit(1); });
