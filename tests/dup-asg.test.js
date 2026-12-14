/* v9.90: check R8 – a resource assigned twice to the same activity adds its budget again; "count once" removes the extra copies */
const fs = require('fs'), path = require('path'), assert = require('assert'), { project } = require('./fixtures');
const dir = path.join(__dirname, '..', 'src') + path.sep, files = fs.readFileSync(path.join(__dirname, '..', 'build.py'), 'utf8').match(/'engine\d+'|'xerfields'/g).map(x => x.slice(1, -1));
const E = new Function('window', 'document', 'localStorage', files.map(f => fs.readFileSync(dir + f + '.js', 'utf8')).join('\n') + '\nreturn E;')({}, {}, {});
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const xer = project({ name: 'HOTEL', dd: '2026-02-01', res: true, p6cal: true });
const clean = E.buildModel(E.parseXER(xer)), base = clean.asg.reduce((s, a) => s + (+a.cost || 0), 0);
ok(E.dupAsg(clean).n === 0 && E.run(clean, E.defaultCfg()).results.find(r => r.id === 'R8').status === 'pass', 'clean file: R8 passes');
// copy two assignments (same activity, same resource) – one identical, one with a different budget
const T = E.parseXER(xer), rows = T.TASKRSRC.r, withCost = rows.filter(r => +r.target_cost > 0), a = withCost[0], b = withCost[1];
rows.push(Object.assign({}, a, { taskrsrc_id: '990001' })); rows.push(Object.assign({}, b, { taskrsrc_id: '990002', target_cost: String(+b.target_cost / 2) }));
const M = E.buildModel(T), D = E.dupAsg(M), extra = +a.target_cost + +b.target_cost / 2, tot = () => M.asg.reduce((s, x) => s + (+x.cost || 0), 0);
ok(D.n === 2 && Math.abs(D.extraCost - extra) < 0.01, 'two double assignments found, extra budget ' + D.extraCost.toFixed(2));
ok(D.pairs.filter(p => !p.same).length === 1, 'one with copies that differ');
ok(Math.abs(tot() - base - extra) < 0.01, 'as in the file (and P6): the extra copies are counted');
const R8 = E.run(M, E.defaultCfg()).results.find(r => r.id === 'R8');
ok(R8.status === 'fail' && R8.count === 2 && /assigned 2 times/.test(R8.items[0].field) && /Delete the extra assignment/.test(R8.items[0].fix), 'R8 fails, lists both with the fix');
ok(/without the extra copies/.test(R8.evidence.join(' ')), 'evidence gives the budget with and without the copies');
E.dedupAsg(M); ok(Math.abs(tot() - base) < 0.01, 'count once: budget back to the clean total');
ok(E.dupAsg(M).removed && E.dupAsg(M).n === 2, 'still reported after removal');
ok(/removed for this review/.test(E.run(M, E.defaultCfg()).results.find(r => r.id === 'R8').summary), 'R8 says the copies were removed');
console.log('double assignments: ' + n + ' checks passed');
