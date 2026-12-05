/* v9.72: Google Drive – no duplicate uploads (fingerprint check, one job at a time, legacy copies matched by name + size, duplicate finder). Drive is mocked. */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('drive dedupe: skipped (playwright not installed)'); process.exit(0); }
const path = require('path'), assert = require('assert'), crypto = require('crypto');
const DIST = path.join(__dirname, '..', 'dist', 'index.html');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  // in-memory Drive
  const F = {}; let id = 1; const uploads = []; const FOLDER = 'application/vnd.google-apps.folder';
  const add = o => { const f = Object.assign({ id: 'f' + (id++), trashed: false, parents: [], createdTime: new Date(Date.now() + id * 1000).toISOString(), appProperties: {} }, o); F[f.id] = f; return f; };
  const match = (f, q) => { if (f.trashed && /trashed=false/.test(q)) return false; let m;
    if ((m = q.match(/name='((?:[^'\\]|\\.)*)'/)) && f.name !== m[1].replace(/\\'/g, "'")) return false;
    if (/mimeType='application\/vnd.google-apps.folder'/.test(q) && f.mimeType !== FOLDER) return false;
    if (/mimeType!='application\/vnd.google-apps.folder'/.test(q) && f.mimeType === FOLDER) return false;
    const par = [...q.matchAll(/'([^']+)' in parents/g)].map(x => x[1]); if (par.length && !par.some(x => (x === 'root' ? f.parents.length === 0 || f.parents[0] === 'root' : f.parents.includes(x)))) return false;
    if ((m = q.match(/value='([0-9a-f]+)'/)) && f.appProperties.brtSha !== m[1]) return false; return true; };
  const pub = f => ({ id: f.id, name: f.name, size: String(f.size || 0), md5Checksum: f.md5, parents: f.parents, createdTime: f.createdTime, appProperties: f.appProperties, trashed: f.trashed, mimeType: f.mimeType });
  await p.route('https://www.googleapis.com/**', async route => {
    const r = route.request(), u = new URL(r.url()), m = r.method();
    const json = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/drive/v3/files' && m === 'GET') { const q = u.searchParams.get('q') || ''; return json({ files: Object.values(F).filter(f => match(f, q)).map(pub) }); }
    if (u.pathname === '/drive/v3/files' && m === 'POST') { const o = JSON.parse(r.postData()); return json(pub(add({ name: o.name, mimeType: o.mimeType, parents: o.parents || ['root'] }))); }
    let k; if ((k = u.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/))) { const f = F[k[1]]; if (!f) return route.fulfill({ status: 404, body: '{}' }); if (m === 'PATCH') { const o = JSON.parse(r.postData()); if (o.trashed) f.trashed = true; if (o.appProperties) Object.assign(f.appProperties, o.appProperties); } return json(pub(f)); }
    if ((k = u.pathname.match(/^\/upload\/drive\/v3\/files\/?([^/]*)$/))) { const raw = r.postDataBuffer(), txt = raw.toString('latin1'), meta = JSON.parse(txt.split('\r\n\r\n')[1].split('\r\n--brt')[0]), body = raw.subarray(txt.indexOf('\r\n\r\n', txt.indexOf('Content-Type', txt.indexOf('--brt', 10))) + 4, raw.length - '\r\n--brt--'.length);
      const md5 = crypto.createHash('md5').update(body).digest('hex'); let f;
      if (k[1]) { f = F[k[1]]; f.size = body.length; f.md5 = md5; if (meta.appProperties) Object.assign(f.appProperties, meta.appProperties); }
      else f = add({ name: meta.name, parents: meta.parents, size: body.length, md5, appProperties: meta.appProperties || {} });
      uploads.push(f.name); return json({ id: f.id }); }
    return route.fulfill({ status: 404, body: '{}' });
  });
  await p.goto('file://' + DIST); await p.waitForTimeout(400);
  await p.evaluate(() => { SV.set({ drive: true, driveFiles: true, driveOutputs: true }); DR.tok = 'x'; DR.exp = Date.now() + 3600e3; S.cfg.projectName = 'CLUSTER D2'; localStorage.removeItem('brt.drhash'); });
  const mk = (name, txt) => p.evaluate(([n, t]) => { S.orig = S.orig || {}; S.orig.xer = new File([t], n, { lastModified: 1000 }); }, [name, txt]);
  const xer = 'ERMHDR\t' + 'x'.repeat(5000);
  await mk('CLUSTER D2 Baseline.xer', xer);
  await p.evaluate(() => Promise.all([drSave(false), drSave(false), drSave(true)]));
  const src = () => uploads.filter(x => /\.xer$/.test(x)).length;
  ok(src() === 1, 'three saves at once upload the XER once (one job at a time)');
  ok(Object.values(F).some(f => f.name === 'Source files') && Object.values(F).filter(f => f.name === 'CLUSTER D2 Baseline.xer').every(f => F[f.parents[0]].name === 'Source files'), 'source files go to <project> / Source files (no date folder)');
  await p.evaluate(() => { DR.reset(); DR.fst = {}; }); await mk('CLUSTER D2 Baseline.xer', xer); await p.evaluate(() => drSave(false));
  ok(src() === 1, 'after a reload the same file is found in Drive and not uploaded again');
  await p.evaluate(() => { DR.reset(); localStorage.removeItem('brt.drhash'); }); await mk('Copy of the baseline.xer', xer); await p.evaluate(() => drSave(false));
  ok(src() === 1, 'a renamed copy with the same content is found by its fingerprint');
  await p.evaluate(() => DR.reset()); await mk('CLUSTER D2 Baseline.xer', xer + 'changed'); await p.evaluate(() => drSave(false));
  ok(src() === 2 && Object.values(F).filter(f => f.name === 'CLUSTER D2 Baseline.xer' && !f.trashed).length === 1, 'same name, new content: saved as a new version of the same Drive file');
  // a copy made before v9.72 (no fingerprint): matched by name + size, then tagged
  const sf = Object.values(F).find(f => f.name === 'Source files'); add({ name: 'Old update.xer', parents: [sf.id], size: 4000, md5: 'aaa', appProperties: {} });
  await p.evaluate(() => DR.reset()); await mk('Old update.xer', 'y'.repeat(4000)); await p.evaluate(() => drSave(false));
  ok(uploads.filter(x => x === 'Old update.xer').length === 0 && Object.values(F).find(f => f.name === 'Old update.xer').appProperties.brtSha, 'an old copy without a fingerprint is matched by name and size, and tagged');
  // reports: the same report is not copied twice
  await p.evaluate(() => drOutput(new Blob(['report']), 'Report_v1.xlsx')); await p.evaluate(() => drOutput(new Blob(['report']), 'Report_v1.xlsx'));
  ok(uploads.filter(x => x === 'Report_v1.xlsx').length === 1, 'the same report is copied to Drive once');
  // duplicate finder over copies made before v9.72
  const root = Object.values(F).find(f => f.name === 'Baseline Review Tool'), pj = Object.values(F).find(f => f.name === 'CLUSTER D2'); const d1 = add({ name: '2026-11-17', mimeType: FOLDER, parents: [pj.id] }), d2 = add({ name: '2026-11-19', mimeType: FOLDER, parents: [pj.id] });
  add({ name: 'Dup.xer', parents: [d1.id], size: 10, md5: 'dd' }); add({ name: 'Dup.xer', parents: [d2.id], size: 10, md5: 'dd' }); add({ name: 'Dup.xer', parents: [d2.id], size: 10, md5: 'dd' });
  await p.evaluate(() => drDupScan());
  ok(await p.evaluate(() => DR.dups.length === 1 && DR.dups[0].length === 3 && DR.dupSel.size === 2), 'duplicate finder: one file found 3 times, the 2 newer copies ticked');
  await p.evaluate(() => { go('setup'); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => /keep/.test(document.body.innerText) && !!document.querySelector('[data-sv-act="dup-ask"]')), 'duplicate list shown in Setup with a move-to-trash button');
  await p.click('[data-sv-act="dup-ask"]'); await p.waitForTimeout(100); ok(!!(await p.$('[data-sv-act="dup-yes"]')), 'moving to trash asks first, on the page');
  await p.click('[data-sv-act="dup-yes"]'); await p.waitForTimeout(400);
  ok(Object.values(F).filter(f => f.name === 'Dup.xer' && f.trashed).length === 2 && Object.values(F).filter(f => f.name === 'Dup.xer' && !f.trashed).length === 1, 'the 2 extra copies are in the Drive trash, the oldest kept');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log('drive dedupe: ' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
