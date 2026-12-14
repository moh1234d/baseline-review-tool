/* v9.88: Back / Next navigation bars on the full review pages and the look-ahead steps */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(0); }
const path = require('path'), assert = require('assert'), { project } = require('./fixtures');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, st = () => p.evaluate(() => S.step);
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready);
  await p.evaluate(() => go('setup')); ok(await p.locator('#main > .nav-bar').count() === 2, 'full review: bars at top and bottom');
  ok(await p.locator('#main > .nav-bar.nav-top .nav-back').count() === 0, 'first step: no Back');
  await p.click('#main > .nav-bar.nav-top .nav-next'); ok(await st() === 'files', 'Next → Load files');
  await p.click('#main > .nav-bar.nav-bottom .nav-next'); ok(await st() === 'confirm', 'bottom Next → Confirmations');
  await p.click('#main > .nav-bar.nav-top .nav-back'); ok(await st() === 'files', 'Back → Load files');
  await p.click('#main > .nav-bar.nav-top .nav-dot >> nth=4'); ok(await st() === 'report', 'dot → Report'); ok(await p.locator('#main > .nav-bar.nav-top .nav-next').count() === 0, 'last step: no Next');
  await p.evaluate(() => go('quick')); ok(await p.locator('#main > .nav-bar').count() === 0, 'pages without steps: no bar');
  await p.evaluate(() => go('la')); ok(await p.evaluate(() => document.querySelector('#main > .nav-bar.nav-top .nav-next').disabled), 'look-ahead: Next disabled until an update is loaded');
  await p.evaluate(() => { S.la.step = 1; viewLa(); }); await p.setInputFiles('#la-xer', { name: 'U.xer', mimeType: 'application/octet-stream', buffer: Buffer.from(project({ name: 'HOTEL', dd: '2026-02-01', p6cal: true }), 'latin1') });
  await p.waitForFunction(() => S.la.L); ok((await p.textContent('#main > .nav-bar.nav-top .nav-mid')).includes('step 2 of 4'), 'look-ahead: step 2 of 4 after loading');
  await p.click('[data-latab="front"]'); ok(await p.locator('#main > .nav-bar').count() === 2, 'bars come back after the page redraws');
  await p.click('#main > .nav-bar.nav-top .nav-next'); ok(await p.evaluate(() => S.la.step) === 3, 'look-ahead Next → Compare & mitigate');
  await p.setViewportSize({ width: 400, height: 800 }); await p.evaluate(() => go('files')); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone width: no sideways scroll');
  ok(!errs.length, 'no page errors: ' + errs.join(' | ')); await b.close(); console.log('navigation: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
