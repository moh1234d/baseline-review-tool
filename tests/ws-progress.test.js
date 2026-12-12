/* v9.83: Project files – weighted progress as P6 earns it (weightage units × % complete by each activity's own % complete type) */
const fs = require('fs'), path = require('path'), assert = require('assert'), dir = path.join(__dirname, '..', 'src') + path.sep;
const files = fs.readFileSync(path.join(__dirname, '..', 'build.py'), 'utf8').match(/'engine\d+'|'xerfields'/g).map(x => x.slice(1, -1));
const E = new Function('window', 'document', 'localStorage', files.map(f => fs.readFileSync(dir + f + '.js', 'utf8')).join('\n') + '\nreturn E;')({}, {}, {});
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const mk = (rs, acts) => { const M = { rsrc: {}, tasks: [], asg: [], T: { TASK: { r: [] } } }; rs.forEach(([id, name]) => M.rsrc[id] = { id, name, short: '' });
  acts.forEach(([id, status, ty, phys, durWd, remWd, asg]) => { const t = { id, code: 'A' + id, type: 'TT_Task', status, durWd, remWd, asg: [] }; M.tasks.push(t); M.T.TASK.r.push({ task_id: id, complete_pct_type: ty, phys_complete_pct: String(phys) });
    (asg || []).forEach(([rsrc, qty, cost, actQty, remQty]) => { const a = { task: t, rsrc, qty, cost, actQty: actQty || 0, remQty: remQty == null ? null : remQty }; t.asg.push(a); M.asg.push(a); }); });
  return M; };
// weights 40 / 20 / 30 / 10 / 100 = 200; earned 40 (complete) + 10 (phys 50 %) + 9 (units 9 of 30) + 6 (duration 6 of 10 days) + 0 (not started, phys ignored) = 65 → 32.5 %
const M = mk([['1', 'HOTEL WEIGHTAGE'], ['2', 'HOTEL COST - BOQ']], [
  [1, 'TK_Complete', 'CP_Drtn', 0, 10, 0, [['1', 40, 0], ['2', 0, 999]]],
  [2, 'TK_Active', 'CP_Phys', 50, 10, 9, [['1', 20, 0]]],
  [3, 'TK_Active', 'CP_Units', 0, 10, 9, [['1', 30, 0, 9, 21]]],
  [4, 'TK_Active', 'CP_Drtn', 0, 10, 4, [['1', 10, 0]]],
  [5, 'TK_NotStart', 'CP_Phys', 30, 10, 10, [['1', 100, 0]]]]);
let r = E.wsProgress(M); ok(r.basis === 'weight' && r.rsrc === 'HOTEL WEIGHTAGE', 'weight basis: the weightage resource is found (' + r.basis + ' ' + r.rsrc + ')');
ok(r.pct === 32.5, 'weighted progress = Σ weight × % complete ÷ Σ weight (32.5 %, got ' + r.pct + ')');
// no weightage resource: budgeted cost weights (activity 1 cost 300 complete, activity 2 cost 100 at 50 %) → 350 / 400 = 87.5 %
const C = mk([['2', 'BOQ']], [[1, 'TK_Complete', 'CP_Drtn', 0, 10, 0, [['2', 0, 300]]], [2, 'TK_Active', 'CP_Phys', 50, 10, 5, [['2', 0, 100]]]]);
r = E.wsProgress(C); ok(r.basis === 'cost' && r.pct === 87.5, 'no weightage resource: weighted by budgeted cost (87.5 %, got ' + r.basis + ' ' + r.pct + ')');
// neither: duration
const D = mk([], [[1, 'TK_Complete', 'CP_Drtn', 0, 30, 0], [2, 'TK_Active', 'CP_Drtn', 0, 10, 10]]);
r = E.wsProgress(D); ok(r.basis === 'duration' && r.pct === 75, 'no resources: by duration (75 %, got ' + r.pct + ')');
// a baseline: nothing started → 0 %
const B = mk([['1', 'Progress']], [[1, 'TK_NotStart', 'CP_Phys', 0, 10, 10, [['1', 5, 0]]], [2, 'TK_NotStart', 'CP_Units', 0, 10, 10, [['1', 5, 0]]]]);
ok(E.wsProgress(B).pct === 0, 'baseline: 0 %');
console.log('project files progress: ' + n + ' checks passed');
