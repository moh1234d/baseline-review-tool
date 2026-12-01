/* v9.48 (UI), native from v9.51: Schedule recovery and revision inside the tool – its styles do not touch the rest of the page, runs a recovery and exports
   the XER, admin-only by default, and a user sees it only when the admin gives it (without AI). */
import assert from 'assert'; import { createRequire } from 'module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('srrt ui: skipped (playwright not installed)'); process.exit(0); }
const { project } = require('./fixtures.js');
const XER = { name: 'FX_update.xer', mimeType: 'application/octet-stream', buffer: Buffer.from(project({ name: 'FX', dd: '2026-03-01', p6cal: true }), 'latin1') };
const { srv, url } = await serve(); const b = await chromium.launch(); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, x, m) => { assert.deepStrictEqual(a, x, m); n++; };
try {
  const errs = [], mk = async () => { const c = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
  const signIn = async (p, u, pw) => { await p.goto(url); await p.fill('#u', u); await p.fill('#p', pw); await p.click('#b'); };
  const nav = p => p.evaluate(() => [...document.querySelectorAll('#steps [data-go]')].map(x => x.dataset.go));
  const sr = (p, id) => p.evaluateHandle(i => SRRT.root.getElementById(i), id);
  /* admin */
  const a = await mk(); await signIn(a, 'admin', 'test-admin-pass'); await a.waitForSelector('#steps [data-go="srrt"]'); ok(true, 'admin sees the section in the menu');
  const before = await a.evaluate(() => ({ font: getComputedStyle(document.body).fontFamily, bg: getComputedStyle(document.body).backgroundColor, h1: (() => { const h = document.createElement('h2'); h.className = 'x'; document.body.appendChild(h); const s = getComputedStyle(h).color; h.remove(); return s; })() }));
  await a.click('[data-go="srrt"]'); await a.waitForFunction(() => SRRT.api && SRRT.root.getElementById('verTag').textContent);
  ok(await a.evaluate(() => /^v\d+\.\d+$/.test(SRRT.root.getElementById('verTag').textContent) && /Baseline Review Tool v/.test(SRRT.root.getElementById('verFoot').textContent)), 'module version shown, with the tool version');
  eq(await a.evaluate(() => ['TOOL_VERSION', 'LS_SET', 'info', 'changes', 'W', 'send', 'loadFile', 'onMsg', 'readSettings'].filter(k => k in window)), [], 'no module name leaks into the page');
  const after = await a.evaluate(() => ({ font: getComputedStyle(document.body).fontFamily, bg: getComputedStyle(document.body).backgroundColor, h1: (() => { const h = document.createElement('h2'); h.className = 'x'; document.body.appendChild(h); const s = getComputedStyle(h).color; h.remove(); return s; })() }));
  eq(after, before, 'the module styles do not change the rest of the tool');
  /* v9.51: a native section – no sealed-off box; every element ID is the section's own (rr-…) and none clashes with the page */
  ok(await a.evaluate(() => { const h = document.getElementById('srrt-host'); if (!h || h.shadowRoot || !document.getElementById('srrt-css')) return false; const ids = [...h.querySelectorAll('[id]')].map(x => x.id); return ids.length > 100 && ids.every(i => i === 'srrt' || i.startsWith('rr-')) && ids.every(i => document.querySelectorAll('#' + CSS.escape(i)).length === 1); }), 'native section: own element IDs (rr-), no clashes, styles in the page');
  ok(await a.evaluate(() => !SRRT.root.getElementById('aiBox').classList.contains('hidden')), 'admin sees the AI box');
  /* v9.50: settings are project settings; no limits on the levers by default */
  ok(await a.evaluate(() => { const r = SRRT.root, c = r.querySelector('[data-s="noCaps"]'); return c && c.checked && r.querySelector('[data-s="maxDurPct"]').disabled && r.querySelector('[data-s="maxCrews"]').disabled && S.cfg.rr && S.cfg.rr.noCaps === true; }), 'no limits on the levers by default; the limit fields are not used');
  await a.evaluate(() => { const el = SRRT.root.querySelector('[data-s="crewSize"]'); el.value = '9'; el.dispatchEvent(new Event('change')); });
  ok(await a.evaluate(() => S.cfg.rr && +S.cfg.rr.crewSize === 9 && toProfile().cfg.rr.crewSize == 9), 'a changed setting is saved with the project');
  await a.evaluate(() => { S.cfg.rr = { noCaps: false, crewSize: 7 }; go('home'); go('srrt'); });
  ok(await a.evaluate(() => { const r = SRRT.root; return !r.querySelector('[data-s="noCaps"]').checked && r.querySelector('[data-s="crewSize"]').value === '7' && !r.querySelector('[data-s="maxDurPct"]').disabled; }), 'opening another project brings its own recovery settings');
  await a.evaluate(() => { S.cfg.rr = { noCaps: true }; go('home'); go('srrt'); });
  await (await sr(a, 'file')).asElement().setInputFiles(XER);
  await a.waitForFunction(() => !SRRT.root.getElementById('cardInfo').classList.contains('hidden'), null, { timeout: 60000 }); ok(true, 'the XER loads and is analysed');
  await a.evaluate(() => { const d = SRRT.root.querySelector('#rr-tgtRows .tgtDate'); d.value = '2026-04-10'; d.dispatchEvent(new Event('change')); SRRT.root.getElementById('runBtn').click(); });
  await a.waitForFunction(() => !SRRT.root.getElementById('cardRes').classList.contains('hidden'), null, { timeout: 120000 }); ok(true, 'a recovery run finishes');
  /* v2.8 overview (Design C): result first, each step on its own */
  ok(await a.evaluate(() => { const r = SRRT.root; return !!r.querySelector('#rr-dash .dbig') && r.querySelectorAll('#rr-dash .dk').length === 5 && r.querySelectorAll('#rr-dash .dsg').length === 6 && r.getElementById('cardRes').classList.contains('stage-off'); }), 'overview after the run: result, five figures, six steps; the step cards are folded away');
  ok(await a.evaluate(() => { const t = SRRT.root.querySelector('#rr-dash .dbig').innerText; return /days/.test(t) && /Target (met|not met)/i.test(t); }), 'the result card shows the days and whether the target is met');
  await a.evaluate(() => SRRT.root.querySelector('#rr-dash [data-dv="5"]').click());
  ok(await a.evaluate(() => { const r = SRRT.root, vis = id => !r.getElementById(id).classList.contains('stage-off'); return vis('cardRes') && !vis('cardSetup') && !vis('cardInfo') && !!r.querySelector('.dnav .dp.on'); }), 'opening step 5 shows only the review of the changes, with the step bar');
  await a.evaluate(() => SRRT.root.querySelector('.dnav [data-dv="0"]').click()); ok(await a.evaluate(() => !!SRRT.root.querySelector('#rr-dash .dsteps') && SRRT.root.getElementById('cardRes').classList.contains('stage-off')), '“Overview” goes back');
  await a.click('[data-go="home"]'); await a.click('[data-go="srrt"]'); ok(await a.evaluate(() => !SRRT.root.getElementById('cardRes').classList.contains('hidden')), 'leaving and coming back keeps the run');
  await a.evaluate(() => SRRT.root.getElementById('expBtn').click()); await a.waitForFunction(() => !SRRT.root.getElementById('dlX').classList.contains('hidden'), null, { timeout: 60000 });
  const [dx] = await Promise.all([a.waitForEvent('download'), a.evaluate(() => SRRT.root.getElementById('dlX').click())]); ok(/\.xer$/i.test(dx.suggestedFilename()), 'the new XER downloads (' + dx.suggestedFilename() + ')');
  { const [dw] = await Promise.all([a.waitForEvent('download', { timeout: 60000 }), a.evaluate(() => SRRT.root.getElementById('wordBtn').click())]); const buf = require('fs').readFileSync(await dw.path());
    ok(/\.docx$/i.test(dw.suggestedFilename()) && buf.length > 5000 && buf[0] === 0x50 && buf[1] === 0x4b, 'the Word recovery report downloads (' + dw.suggestedFilename() + ')'); }
  /* v9.51: levers switched on in the Recovery planner become pinned changes; the user's own lines stay; the planner block is replaced, not added twice */
  eq(await a.evaluate(() => { const D = trSt('rp'), keep = { lev: D.lev, levOn: D.levOn, rp: S.rp };
    const lk = (f, t, ty, lag) => ({ from: { code: f }, to: { code: t }, type: ty, lagWd: lag });
    D.lev = { levers: [{ ch: { links: new Map([[lk('P1', 'S1', 'FS', 0), [{ type: 'SS', lagWd: 2.5 }]], [lk('P2', 'S2', 'FS', 0), [{ type: 'SS', lagWd: 1 }, { type: 'FF', lagWd: 3 }]]]), rem: new Map() } }, { ch: { links: new Map(), rem: new Map([['t1', 4], ['t9', 2]]) } }, { ch: { links: new Map(), rem: new Map([['t1', 9]]) } }] };
    D.levOn = new Set([0, 1]); S.rp = { tr: D, B: { M: { tasks: [{ id: 't1', code: 'A1' }] } } };
    const p = srrtPlannerPins(), t1 = srrtMergePins('# mine\nX1, 3', p.lines), t2 = srrtMergePins(t1, ['A1, 5']), t3 = srrtMergePins(t2, []);
    D.lev = keep.lev; D.levOn = keep.levOn; S.rp = keep.rp;
    const t4 = srrtMergePins('mine1\n' + SRRT_PIN_A + '\nA, 1\nB > C, SS, 8h\nmine2 typed after', ['Z, 2']);
    return [p.n, p.lines, t2.split('\n').filter(x => /^A1|^P1/.test(x)), t3, t4.split('\n').filter(x => /mine|^A, 1|^B >|^Z/.test(x))]; }),
    [3, ['P1 > S1, SS, 20h', 'P2 > S2, SS, 8h', 'A1, 4', '# P2 > S2: also FF+3 (a new link: add it in P6)'], ['A1, 5'], '# mine\nX1, 3', ['mine1', 'mine2 typed after', 'Z, 2']], 'Recovery planner levers become pinned changes (lags in hours); own lines kept, even when the end marker was deleted; block replaced');
  /* admin gives a user Quick review only, and another user the new section without export */
  await a.click('[data-go="admin"]'); await a.waitForSelector('[data-admnew]');
await a.click('[data-admnew]'); ok(!(await a.isChecked('[data-admsec="srrt"]')), 'a new user does not get the section unless ticked');
  await a.fill('#adm-name', 'ali.q'); await a.fill('#adm-pw', 'ali-pass-123'); await a.check('[data-admsec="quick"]'); await a.check('[data-admsec="recovery"]'); await a.click('[data-admsave]'); await a.waitForFunction(() => !document.querySelector('.adm-ed'));
  await a.click('[data-admnew]'); await a.fill('#adm-name', 'nora.k'); await a.fill('#adm-pw', 'nora-pass-123'); await a.check('[data-admsec="srrt"]'); await a.check('[data-admsec="recovery"]'); await a.uncheck('[data-admfn="export"]'); await a.click('[data-admsave]'); await a.waitForFunction(() => !document.querySelector('.adm-ed'));
  const u = await mk(); await signIn(u, 'ali.q', 'ali-pass-123'); await u.waitForSelector('#steps [data-go="quick"]');
  ok(!(await nav(u)).includes('srrt'), 'a user without the section does not see it'); await u.evaluate(() => go('srrt')); eq(await u.evaluate(() => S.step), 'home', 'and cannot open it');
  ok(await u.evaluate(() => !document.querySelector('.hm-card.t7')), 'its home card is hidden too');
  await u.evaluate(() => go('recovery')); await u.setInputFiles('#rp-B', XER); await u.waitForFunction(() => S.rp && S.rp.B); await u.evaluate(() => viewRecovery());
  ok(!(await u.$('[data-srrtgo]')), 'no “Build the recovery schedule” button for that user');
  const v = await mk(); await signIn(v, 'nora.k', 'nora-pass-123'); await v.waitForSelector('#steps [data-go="srrt"]');
  await v.evaluate(() => go('recovery')); await v.setInputFiles('#rp-B', XER); await v.waitForFunction(() => S.rp && S.rp.B); await v.evaluate(() => viewRecovery());
  await v.click('[data-srrtgo]'); await v.waitForFunction(() => S.step === 'srrt' && !SRRT.root.getElementById('cardInfo').classList.contains('hidden'), null, { timeout: 60000 }); ok(true, 'the Recovery planner button opens the section with the update already loaded');
  ok(await v.evaluate(() => SRRT.root.getElementById('aiBox').classList.contains('hidden') && SRRT.root.getElementById('aiNarr').classList.contains('hidden')), 'a user does not see the AI box or AI buttons');
  ok(await v.evaluate(() => { let printed = false; const o = window.print; window.print = () => { printed = true; }; SRRT_BRT.print(); window.print = o; return !printed && !document.body.classList.contains('srrt-printing'); }), 'print / save PDF is blocked without the export right');
  ok(await v.evaluate(() => { let made = false; const o = document.createElement; document.createElement = function (t) { if (t === 'a') made = true; return o.call(document, t); }; SRRT.root.getElementById('expSet').click(); document.createElement = o; return !made; }), 'export is blocked inside the section when the user has no export right');
  await v.evaluate(() => brtLogFlush()); await v.waitForTimeout(400);
  await a.click('[data-admrefresh]'); await a.waitForFunction(() => ADM.log.some(r => r.u === 'nora.k' && r.a === 'srrt use loaded XER') && ADM.log.some(r => r.u === 'nora.k' && /open section/.test(r.a) && r.d === 'srrt'), null, { timeout: 10000 }); ok(true, 'the activity log records the section and the file used');
  /* v9.49: phone */
  { const c = await b.newContext({ ...require('playwright').devices['iPhone 13'] }), m = await c.newPage(); m.on('pageerror', e => errs.push(e.message)); m.on('dialog', d => d.accept());
    await signIn(m, 'admin', 'test-admin-pass'); await m.waitForFunction(() => typeof go === 'function' && AUTH.mode === 'online'); await m.evaluate(() => go('srrt')); await m.waitForFunction(() => SRRT.api);
    await (await m.evaluateHandle(() => SRRT.root.getElementById('file'))).asElement().setInputFiles(XER); await m.waitForFunction(() => !SRRT.root.getElementById('cardInfo').classList.contains('hidden'), null, { timeout: 60000 });
    await m.evaluate(() => { const d = SRRT.root.querySelector('#rr-tgtRows .tgtDate'); d.value = '2026-04-10'; SRRT.root.querySelector('#rr-dash [data-drun]').click(); }); await m.waitForFunction(() => !SRRT.root.getElementById('cardRes').classList.contains('hidden'), null, { timeout: 120000 });
    ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone: the overview does not scroll sideways');
    ok(await m.evaluate(() => { const svg = SRRT.root.querySelector('#rr-dash .dtl svg'); return svg && +svg.getAttribute('viewBox').split(' ')[2] < 520; }), 'phone: the timeline is drawn at phone width');
    await m.evaluate(() => SRRT.api.view(5)); ok(await m.evaluate(() => { const t = SRRT.root.getElementById('chTbl'), r = t.rows[1]; return getComputedStyle(t.rows[0]).display === 'none' && r && getComputedStyle(r).display === 'grid' && r.cells[2].getAttribute('data-l') === 'Cat' && document.documentElement.scrollWidth <= innerWidth + 1; }), 'phone: each change is a card with labels, no sideways scroll');
    await c.close(); }
  eq(errs, [], 'page errors: ' + errs.join(' | '));
  console.log('srrt ui: ' + n + ' checks passed');
} finally { await b.close(); srv.close(); }
