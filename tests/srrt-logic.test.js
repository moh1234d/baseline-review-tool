/* v9.53 (module v3.3): out-of-sequence clean-up rules of Schedule recovery and revision, checked on the engine (E.rr) directly.
   Case 1 (both in progress): FS -> SS+0 and FF+0.  Case 2 (predecessor not started, successor in progress): FF+0 only.
   Case 3 (predecessor in progress, successor complete): SS only.  Case 4 (predecessor not started, successor complete): the link is deleted
   and every open end it leaves goes to the logic review, first, with a recommended link - nothing is tied automatically. */
const fs = require('fs'), assert = require('assert'), path = require('path');
const E = {}; new Function('E', 'self', fs.readFileSync(path.join(__dirname, '..', 'src', 'engine17.js'), 'utf8'))(E, {});
const { mk } = require('./fixtures.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
function prep(tasks, links) {
  const xer = mk({ dd: '2026-03-02', p6cal: true, tasks, links }), msgs = [];
  E.rr.handle({ cmd: 'load', buffer: new TextEncoder().encode(xer).buffer, fileName: 't.xer' }, m => msgs.push(m));
  E.rr.handle({ cmd: 'prepare', opts: {} }, m => msgs.push(m));
  const e = msgs.find(m => m.type === 'error'); if (e) throw new Error(e.message);
  return msgs.find(m => m.type === 'prepared').prep;
}
const S = { code: 'S', name: 'Project start', type: 'TT_Mile', status: 'TK_Complete', es: '2026-01-05', ef: '2026-01-05', dur: 0 };
const F = { code: 'F', name: 'Project finish', type: 'TT_FinMile', status: 'TK_NotStart', es: '2026-04-30', ef: '2026-04-30', dur: 0 };
const fx = P => P.fixes.map(f => f.pred + '>' + f.succ + ' ' + f.nw);
{ // case 1
  const P = prep([S, { code: 'A', status: 'TK_Active', es: '2026-02-02', ef: '2026-03-20', dur: 35 }, { code: 'B', status: 'TK_Active', es: '2026-02-16', ef: '2026-03-27', dur: 30 }, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FS', 0], ['B', 'F', 'FS', 0]]);
  ok(fx(P).includes('A>B SS+0 and FF+0'), 'case 1: both in progress -> SS+0 and FF+0 (' + fx(P) + ')');
}
{ // case 2
  const P = prep([S, { code: 'A', status: 'TK_NotStart', es: '2026-03-02', ef: '2026-03-13', dur: 10 }, { code: 'B', status: 'TK_Active', es: '2026-02-16', ef: '2026-03-27', dur: 30 }, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['S', 'B', 'FS', 0]]);
  ok(fx(P).some(x => /^A>B FF\+0/.test(x)), 'case 2: predecessor not started, successor in progress -> FF+0 only (' + fx(P) + ')');
}
{ // case 3
  const P = prep([S, { code: 'A', status: 'TK_Active', es: '2026-01-12', ef: '2026-03-20', dur: 50 }, { code: 'B', status: 'TK_Complete', es: '2026-01-19', ef: '2026-01-30', dur: 10 }, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['A', 'F', 'FS', 0]]);
  ok(fx(P).some(x => /^A>B SS\+\d/.test(x) && !/FF/.test(x)), 'case 3: predecessor in progress, successor complete -> SS only (' + fx(P) + ')');
}
{ // case 4: A is the only predecessor of B and B the only successor of A
  const P = prep([S, { code: 'A', name: 'Block work', status: 'TK_NotStart', es: '2026-03-02', ef: '2026-03-13', dur: 10 }, { code: 'B', name: 'Plaster', status: 'TK_Complete', es: '2026-01-12', ef: '2026-01-23', dur: 10 }, { code: 'C', status: 'TK_NotStart', es: '2026-03-16', ef: '2026-03-27', dur: 10 }, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FS', 0], ['S', 'C', 'FS', 0], ['C', 'F', 'FS', 0], ['B', 'F', 'FS', 0]]);
  ok(fx(P).includes('A>B deleted'), 'case 4: the invalid link is deleted');
  ok(P.goneLinks === 1 && P.goneOpen === 2, 'case 4: two open ends left (A no successor, B no predecessor): ' + P.goneLinks + '/' + P.goneOpen);
  ok(/^Invalid link deleted/.test(P.reviewRows[0][1]) && /^Invalid link deleted/.test(P.reviewRows[1][1]), 'case 4: the open ends are listed first in the logic review');
  const rA = P.reviewRows.find(r => r[2] === 'A'), rB = P.reviewRows.find(r => r[2] === 'B');
  ok(rA && rA[5] === 'A' && rA[6] && /deleted: A -> B FS/.test(rA[9]), 'case 4: A gets a recommended successor and the reason');
  ok(rB && rB[5] === 'S' && rB[6] === 'B', 'case 4: B gets a recommended predecessor (project start)');
  ok(!P.fixes.some(f => f.succ === 'B' && f.group === 'Open end'), 'case 4: the completed activity is not tied automatically - the user decides');
}
console.log('srrt logic: ' + n + ' out-of-sequence checks passed');
