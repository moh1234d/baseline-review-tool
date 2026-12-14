/* v9.89: loops – shortest closed path, fewest links to break, suggested logic per activity, and the diagram / step-through in Quick review */
const fs = require('fs'), path = require('path'), assert = require('assert'), { mk } = require('./fixtures');
const dir = path.join(__dirname, '..', 'src') + path.sep, files = fs.readFileSync(path.join(__dirname, '..', 'build.py'), 'utf8').match(/'engine\d+'|'xerfields'/g).map(x => x.slice(1, -1));
const E = new Function('window', 'document', 'localStorage', files.map(f => fs.readFileSync(dir + f + '.js', 'utf8')).join('\n') + '\nreturn E;')({}, {}, {});
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = (code, name, wbs, es, ef, dur) => ({ code, name, wbs, status: 'TK_NotStart', es, ef, dur, tf: 5 }), d = k => new Date(Date.UTC(2026, 2, 1) + k * 864e5).toISOString().slice(0, 10);
const tasks = [], links = []; let day = 0;
for (let i = 1; i <= 20; i++) { const m = 'SW' + (100 + i), c = m + 'C', p = m + 'P'; tasks.push(T(m, 'Deliver MH-' + i, 'Sewer', d(day), d(day + 2), 3), T(c, 'Deliver MH-' + i + ' Cover', 'Sewer', d(day + 3), d(day + 4), 2), T(p, 'Deliver pipe ' + i + '-' + (i + 1), 'Sewer', d(day + 5), d(day + 7), 3));
  links.push([m, c, 'FS', 0], [c, p, 'FS', 0]); if (i < 20) links.push([p, 'SW' + (101 + i), 'FS', 0]); day += 8; }
links.push(['SW120P', 'SW101', 'FS', 0]);
tasks.push(T('B1', 'Block work L1', 'Build', d(0), d(5), 6), T('B2', 'Plaster L1', 'Build', d(6), d(10), 5), T('B3', 'Paint L1', 'Build', d(11), d(15), 5), T('X1', 'Not in a loop', 'Build', d(16), d(18), 3));
links.push(['B1', 'B2', 'FS', 0], ['B2', 'B3', 'FS', 0], ['B3', 'B1', 'SS', 2], ['B3', 'X1', 'FS', 0]);
const xer = mk({ dd: '2026-03-01', name: 'SEWER', tasks, links }), M = E.buildModel(E.parseXER(xer)), c = E.quickRules(M, E.defaultCfg()).find(r => r.id === 'L6');
ok(c && c.loops && c.loops.length === 2, 'two loops found');
const big = c.loops.find(l => l.n === 60), small = c.loops.find(l => l.n === 3);
ok(big && big.cycle.length === 60 && small.cycle.length === 3, 'shortest closed paths: 60 and 3 links');
ok(big.breaks.length === 1 && big.breaks[0].f === 'SW120P' && big.breaks[0].t === 'SW101' && big.breaks[0].back, 'sewer loop: one link to remove – last pipe → first manhole, going back in time');
ok(small.breaks.length === 1 && small.breaks[0].f === 'B3' && small.breaks[0].t === 'B1' && small.breaks[0].ty === 'SS' && small.breaks[0].lag === 2, 'small loop: remove Paint → Block work (SS +2)');
ok(big.cycle[big.cycle.length - 1].f === 'SW120P', 'the link to remove is drawn last (it closes the drawing)');
ok(!c.items.some(i => i.id === 'X1'), 'an activity outside the loops is not listed');
const fx = c.items.find(i => i.id === 'SW120P'); ok(fx && /Remove the FS link to SW101/.test(fx.fix), 'suggested correct logic on the activity: ' + (fx && fx.fix));
ok(/fixed when/.test(c.items.find(i => i.id === 'SW105').fix), 'other activities in the loop: fixed when the marked links are removed');
// removing the suggested links leaves no loop
const cut = new Set(c.loops.flatMap(l => l.breaks.map(b => b.f + '>' + b.t)));
const M2 = E.buildModel(E.parseXER(mk({ dd: '2026-03-01', name: 'SEWER', tasks, links: links.filter(l => !cut.has(l[0] + '>' + l[1])) })));
ok(!(E.quickRules(M2, E.defaultCfg()).find(r => r.id === 'L6').loops || []).length, 'after removing the suggested links: no loop left');
console.log('loops logic: ' + n + ' checks passed');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(0); }
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); let m = 0; const ok2 = (c, t) => { assert.ok(c, t); m++; };
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForFunction(() => typeof WS !== 'undefined' && WS.ready);
  await p.evaluate(() => go('quick')); await p.setInputFiles('#q-xer', { name: 'SEWER.xer', mimeType: 'application/octet-stream', buffer: Buffer.from(xer, 'latin1') }); await p.waitForFunction(() => S.qk && S.qk.q && !WS.busy, null, { timeout: 60000 });
  await p.evaluate(() => { S.qk.tab = 'rel'; qRenderTab(); }); await p.waitForTimeout(1200); await p.evaluate(() => { S.qk.tab = 'rel'; qRenderTab(); });
  await p.waitForSelector('[data-loopkey="q"] .loop-svg'); ok2(true, 'loop diagram drawn under L6');
  await p.selectOption('[data-loopsel="q"]', String(1)); ok2((await p.textContent('.loop-trace')).includes('Link 1 of'), 'loop chosen, step-through at link 1');
  await p.click('[data-looptr="q"][data-d="-1"]'); ok2((await p.textContent('.loop-trace')).includes('remove this link'), '◀ from link 1 wraps to the closing link, marked ✂ remove');
  await p.click('[data-loopgo="q"]'); ok2(await p.evaluate(() => S.loopUi.q.step === S.qk.rules.find(r => r.id === 'L6').loops[S.loopUi.q.i].cycle.length - 1), '"Show" jumps to the link to remove');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(200); ok2(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone width: the diagram scrolls inside its box');
  ok2(!errs.length, 'no page errors: ' + errs.join(' | ')); await b.close(); console.log('loops ui: ' + m + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
