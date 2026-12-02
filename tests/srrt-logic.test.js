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

/* v9.54 (module v3.4): guide step 4 (restart at the data date) and step 6 (whole-day remaining) in the planned = actual step */
function align(tasks, links, set) {
  const xer = mk({ dd: '2026-03-02', p6cal: true, tasks, links }), msgs = [];
  E.rr.handle({ cmd: 'load', buffer: new TextEncoder().encode(xer).buffer, fileName: 't.xer' }, m => msgs.push(m));
  const M = E.rr.getState().M0, end = M.byCode.get('F');
  const S = Object.assign(E.rr.alignDefaults(), E.rr.dDefaults(), { alA: false, alB: false, alC: false }, set || {});
  const A = E.rr.alignRun({ M, end, targets: [] }, S, null);
  return { M, A, gap: c => { const k = M.byCode.get(c), cl = M.cals[M.calCur[k]]; return (cl.cum(M.ES[k]) - cl.cum(M.dd)) / (cl.dayHrs * 60); } };
}
const A1 = { code: 'A', status: 'TK_Active', es: '2026-02-02', ef: '2026-03-31', dur: 58 };
{ // FS from work in progress (retained logic): B waits for A's finish -> SS+0
  const B = { code: 'B', status: 'TK_Active', es: '2026-02-16', ef: '2026-03-06', dur: 18 };
  const r = align([S, A1, B, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['A', 'F', 'FS', 0]]);
  ok(r.A.rStat && r.A.rStat.found >= 1 && r.A.rStat.fixed >= 1, 'step 4: in-progress activity held by FS from work in progress is found and fixed (' + JSON.stringify(r.A.rStat) + ')');
  ok(r.gap('B') < 0.01, 'step 4: B restarts at the data date (gap ' + r.gap('B') + ' d)');
  ok(r.A.rRows.some(x => x[0] === 'B' && x[3] === 'A' && /^FS/.test(x[4]) && /^SS\+0/.test(x[5])), 'step 4: the change is listed (FS -> SS+0)');
}
{ // FF from unfinished work holds the finish -> not changed, listed for relink or option D
  const B = { code: 'B', status: 'TK_Active', es: '2026-02-16', ef: '2026-03-06', dur: 18 };
  const r = align([S, A1, B, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FF', 0], ['S', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['A', 'F', 'FS', 0]]);
  ok(r.gap('B') > 1 && r.A.rStat.still >= 1 && r.A.rRows.some(x => x[0] === 'B' && /holds the finish/.test(x[7]) && /option D/.test(x[7])), 'step 4: a finish-driven gap is listed with the recommendation');
  const r2 = align([S, A1, B, F], [['S', 'A', 'FS', 0], ['A', 'B', 'FF', 0], ['S', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['A', 'F', 'FS', 0]], { dOn: true, dApply: 'gap' });
  ok(r2.A.dCodes.includes('B'), 'step 4 hint: option D "still restart after the data date" picks it up for the split');
}
{ // step 6: remaining in whole days
  const B = { code: 'B', status: 'TK_Active', es: '2026-02-23', ef: '2026-03-04', dur: 10, rem: 2.5 };
  const r = align([S, A1, B, F], [['S', 'A', 'FS', 0], ['S', 'B', 'FS', 0], ['B', 'F', 'FS', 0], ['A', 'F', 'FS', 0]]);
  const k = r.M.byCode.get('B'), d = r.M.cals[r.M.calCur[k]].dayHrs * 60;
  ok(Number.isInteger(Math.round(r.M.rem[k] / d * 1000) / 1000) && r.A.rounded.some(x => x[0] === 'B'), 'step 6: remaining rounded to whole days (' + r.M.rem[k] / d + ')');
}
{ // guide step 5: cost loading of added scope (resource ID, units, budget)
  const xer = mk({ dd: '2026-03-02', p6cal: true, res: true, tasks: [S, A1, F], links: [['S', 'A', 'FS', 0], ['A', 'F', 'FS', 0]] }), xr = E.rr.parseXER(new TextEncoder().encode(xer).buffer), M = new E.rr.Model(xr), log = [];
  const out = E.rr.applyScope(xr, M, { added: [
    { code: 'N1', name: 'Added 1', wbs: '', dur: 10, preds: [{ code: 'A', type: 'FS', lag: 0 }], succs: [{ code: 'F', type: 'FS', lag: 0 }], cost: 0, rsrc: 'WGT', units: 50 },
    { code: 'N2', name: 'Added 2', wbs: '', dur: 10, preds: [{ code: 'A', type: 'FS', lag: 0 }], succs: [{ code: 'F', type: 'FS', lag: 0 }], cost: 9000, rsrc: 'MP', units: 200 },
    { code: 'N3', name: 'Added 3', wbs: '', dur: 5, preds: [{ code: 'A', type: 'FS', lag: 0 }], succs: [{ code: 'F', type: 'FS', lag: 0 }], cost: 1200, rsrc: 'NOPE', units: 0 }], removed: [] }, log);
  const X = (out.xr || out), T = X.tables, TS = T.TASKRSRC, si = TS.idx, tid = c => T.TASK.rows.find(r => r[T.TASK.idx.task_code] === c)[T.TASK.idx.task_id], asg = c => TS.rows.filter(r => r[si.task_id] === tid(c));
  const a1 = asg('N1')[0], a2 = asg('N2')[0], a3 = asg('N3')[0];
  ok(a1 && a1[si.rsrc_id] === '1' && +a1[si.target_qty] === 50 && +a1[si.target_cost] === 50, 'step 5: resource + units -> budget = units x price (' + (a1 && [a1[si.rsrc_id], a1[si.target_qty], a1[si.target_cost]]) + ')');
  ok(a2 && a2[si.rsrc_id] === '3' && +a2[si.target_qty] === 200 && +a2[si.target_cost] === 9000 && +a2[si.cost_per_qty] === 45, 'step 5: resource + units + budget -> price = budget / units');
  ok(a3 && +a3[si.target_cost] === 1200 && log.some(l => l[1] === 'N3' && /not found/.test(l[3])), 'step 5: unknown resource -> budget kept on a similar assignment, flagged in the log');
}
console.log('srrt logic: ' + n + ' checks passed (out-of-sequence, restart at the data date, whole days, cost loading)');
