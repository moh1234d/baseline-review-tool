/* ===== ENGINE PART 18 (v9.68): productivity and manpower check against the productivity bank.
   For each activity with a quantity (material resource with a unit, or a numeric activity UDF) the tool finds the bank key activity
   from the activity name, then compares the man-hours the bank needs with the labour loaded (or, without labour, the duration with the
   bank crew). It also spreads the bank man-hours over the activity dates into a monthly manpower histogram by package. ===== */
E.PB_GLOBAL_X = /submi|approv|shop ?draw|procure|purchas|\border\b|deliver|fabricat|design|inspect|\btest|commission|snag|mock ?-?up|sample|survey|clean|handover|hand over|permit|award|mobili|lead time|t ?& ?c\b|punch|remaining work|defect|as-?built|warning tape|accessor/i;
// [key, include, exclude] in order of preference; tested on the activity name, then on the quantity source name
E.PB_MATCH = [
  ['HV05', /insulat/i, /wall|roof|thermal board|duct|with insulation|incl\.? ?insulation|including insulation/i],
  ['EW01', /excavat/i, /trench|by hand|manual|rock|pipe/i], ['EW02', /back ?-?fill/i, /pipe|trench/i],
  ['CW01', /blinding|\bp\.?c\.?c\b|plain concrete|lean concrete/i, null],
  ['CW02', /(form ?work|shutter).*(footing|found|raft|pile cap|grade beam|tie ?beam|neck)|(footing|found|raft|pile cap|grade beam|tie ?beam|neck).*(form ?work|shutter)/i, null],
  ['CW03', /(form ?work|shutter).*col|col.*(form ?work|shutter)/i, null], ['CW04', /(form ?work|shutter).*(wall|vertical)|(wall|vertical).*(form ?work|shutter)/i, null],
  ['CW05', /(form ?work|shutter).*(slab|beam|soffit|deck)|(slab|beam|soffit|deck).*(form ?work|shutter)/i, /on grade|\bsog\b/i], ['CW06', /form ?work|shuttering/i, null],
  ['CW07', /(rebar|re-bar|reinforc|steel fix).*(footing|found|raft|pile cap|grade beam|tie ?beam|neck)|(footing|found|raft|pile cap|grade beam|tie ?beam|neck).*(rebar|re-bar|reinforc|steel fix)/i, null],
  ['CW08', /(rebar|re-bar|reinforc|steel fix).*(col|wall|core)|(col|wall|core).*(rebar|re-bar|reinforc|steel fix)/i, null],
  ['CW09', /(rebar|re-bar|reinforc|steel fix).*(slab|beam|deck)|(slab|beam|deck).*(rebar|re-bar|reinforc|steel fix)/i, /on grade|\bsog\b/i], ['CW10', /rebar|re-bar|reinforc|steel fix/i, /concrete block|masonry/i],
  ['CW14', /(pour|cast|concret|placing).*(on grade|\bsog\b|ground slab|ground floor slab)|(on grade|\bsog\b|ground slab).*(pour|cast|concret)/i, null],
  ['CW11', /(pour|cast|placing|(?<!reinforced )concret).*(footing|found|raft|pile cap|grade beam|tie ?beam|neck)|(footing|found|raft|pile cap|grade beam|tie ?beam|neck).*(pour|cast|placing|(?<!reinforced )concret)/i, null],
  ['CW12', /(pour|cast|placing|(?<!reinforced )concret).*(col|wall|core|shear|vertical)|(col|wall|core|shear|vertical).*(pour|cast|placing|(?<!reinforced )concret)/i, /block|masonry/i],
  ['CW13', /(pour|cast|placing|(?<!reinforced )concret).*(slab|beam|deck|stair)|(slab|beam|deck|stair).*(pour|cast|placing|(?<!reinforced )concret)/i, null],
  ['ST02', /metal deck|steel deck/i, /concret/i], ['ST01', /structural steel|steel structure|steel erection|erection of (structural )?steel|steel (stair|frame|column|beam)/i, /support|ceiling|paint|fire ?proof/i], ['ST03', /fire ?proofing|intumescent/i, null], ['RC05', /slab on grade|\bsog\b|ground slab/i, null], ['RC01', /footing|raft|pile cap|grade beam|tie ?beam|foundation/i, /excavat|back ?fill|waterproof|bitum|insulat|blinding/i],
  ['RC02', /\bcol(umn)?s?\b/i, /block|plaster|paint|clad/i], ['RC03', /\b(rc|retaining|shear|core) walls?\b/i, null], ['RC04', /\bslabs?\b|\bbeams?\b|\bdeck\b/i, /block|plaster|paint|screed|til|waterproof|ceiling/i],
  ['MS01', /(block|masonry).*\b(100|10 ?cm)(?!\d)|\b(100|10 ?cm) ?mm?.*block/i, null], ['MS02', /(block|masonry).*\b(150|15 ?cm)(?!\d)|\b(150|15 ?cm) ?mm?.*block/i, null],
  ['MS03', /(block|masonry).*\b(200|20 ?cm)(?!\d)|\b(200|20 ?cm) ?mm?.*block/i, null], ['MS04', /block ?work|blockwork|masonry|masonary|\bcmu\b|\bblocks?\b/i, /out|concrete block test/i],
  ['PL02', /(extern|outer|outside|facade).*(plaster|render)|\brender/i, null], ['PL01', /plaster/i, /gypsum board|plaster ?board|guides? only|corner bead/i],
  ['FL06', /skirting/i, null], ['FL08', /rubber floor|vinyl|pvc floor|resilient|linoleum/i, null], ['DR05', /partition|metal stud|dry ?wall|gypsum board (wall|partition)/i, /toilet|cubicle|glass|door/i], ['FL07', /e-?poxy/i, /door|wall|ceiling|grc|powder/i], ['FL01', /screed/i, null], ['FL05', /water ?proof|membrane|bitum/i, null],
  ['FL03', /wall til|til(e|es|ing)? .*wall|(ceramic|porcelain).*wall/i, null], ['FL04', /marble|granite|\bstone\b/i, /clad|facade|skirting|threshold/i], ['FL02', /til(e|es|ing)\b|porcelain|ceramic floor/i, /roof|ceiling/i],
  ['PT02', /(extern|facade|outside).*paint|paint.*(extern|facade)/i, null], ['PT03', /primer|stucco|putty|skim/i, null], ['PT01', /paint|emulsion/i, /road|marking|steel|metal|epoxy/i],
  ['CL02', /acoustic|ceiling til|mineral fib|grid.*til|til.*ceiling/i, null], ['CL01', /ceiling/i, /paint|rose|light|access panel|diffuser|grille|services/i],
  ['DR04', /ironmonger/i, null], ['DR02', /door frame|frame.*door|\bframes?\b.*door/i, null], ['DR03', /kitchen cabinet|wardrobe|vanit|joinery unit|cabinets?/i, null], ['DR01', /\bdoors?\b/i, /garage|rolling|shutter|access/i],
  ['WN02', /glazing|\bglass\b/i, /window|curtain/i], ['WN01', /window|curtain wall|alumin/i, null], ['MT01', /hand ?-?rails?|balustrad|ballustrad|railing/i, null], ['EX01', /\bkerbs?\b|\bcurbs?\b|kerb ?stone/i, null], ['EX02', /interlock|\bpavers?\b|block paving/i, null],
  ['FF04', /extinguisher|hose reel|fire (hose )?cabinet|fire blanket/i, null], ['FF03', /sprinkler head|heads?\b.*sprinkler|sprinklers?\b(?!.*pip)/i, /pipe|main|branch/i],
  ['FF02', /(fire\b|sprinkler|chilled|chw|black steel|hydrant|fire ?fight).*\b(65|80|100|125|150) ?mm|\b(65|80|100|125|150) ?mm.*(fire|sprinkler|chilled|chw|black steel)|(riser|main).*(fire|chilled|chw|sprinkler)/i, null],
  ['FF01', /(fire ?fight|fire\b|sprinkler|chilled|chw|black steel|hydrant|\bff\b).*(pip|main|branch|lateral|riser)|(pip|main|branch|lateral|riser).*(fire ?fight|sprinkler|chilled|chw|\bff\b)/i, null],
  ['PB05', /water heater|geyser/i, /connection of pipes/i], ['PB06', /floor drain|floor trap|gull(y|ies)/i, /cover/i], ['PB08', /\bpumps?\b|booster set/i, /concrete|test/i], ['PB04', /(underground|external|sewer|manhole|site).*(pipe|drain)|sewer/i, null], ['PB03', /sanitary ?(ware|fixture|fitting)|\bwc\b|w\.c\b|wash ?basin|\bbasins?\b|urinal|water closet|\bsinks?\b|plumbing fixture|faucets?|\btaps?\b|mixers?\b/i, /light|electric|manhole|line/i],
  ['PB07', /\bvalves?\b/i, /damper|pipe|bms|sensor/i], ['PB02', /(drain|soil|waste|upvc|vent|storm).*(pip|line)|(pip|line).*(drain|soil|waste|upvc)/i, null], ['PB01', /water supply|\bppr\b|cpvc|copper|water pipe|domestic water|hot water|cold water|\bhws\b|\bcws\b|plumbing pip/i, null],
  ['EL12', /data cabl|\bcat ?6|\butp\b|fib(re|er) (optic )?cabl|elv cabl|low current cabl|telephone cabl|structured cabl|wiring for (cctv|video|access|fire alarm|bms|telephone|data|intercom|security|elv|matv|satv)/i, null], ['EL13', /fire alarm (device|detector)|smoke detector|heat detector|\bdetectors?\b|call point|sounder|speaker|cctv|camera|elv device|bms (device|sensor)|intercom|access point|telecom device|(fire alarm|elv|bms|security|intrusion alarm|lighting control)( system)? devices?/i, /panel|rack|cabl|wiring|conduit|back ?-?box|containment/i], ['EL14', /access control/i, /panel|cabl|wiring|conduit|back ?-?box|containment/i], ['EL08', /bus ?duct|bus ?bar|busway/i, /earthing/i], ['EL09', /data outlet|telephone outlet|data point|tel(ephone)? point/i, null], ['EL10', /earth(ing)? (rod|pit|system)|ground(ing)? rod|\bearthing\b/i, null], ['EL01', /conduit/i, null], ['EL02', /cable tray|trunking|\btrays?\b|cable ladder/i, null], ['EL07', /lv cable|power cable|armou?r|feeder|\bswa\b|xlpe/i, null],
  ['EL03', /wiring|cabling|wire pull|pull(ing)? (of )?wire|cable pull|\bwires?\b/i, /device|switch|socket/i],
  ['EL04', /light fitt|light fix|lighting fix|luminaire|lightings?\b/i, /control|test/i], ['EL05', /switch|socket|wiring device|outlet|face ?-?plates?/i, /board|gear|panel|data|telephone/i], ['EL15', /terminat|glanding|cable dressing/i, /conduit|telecom|telephone|matv/i],
  ['EL06', /\bdbs?\b|distribution board|panel ?board|\bsmdb\b|\bmdb\b/i, null],
  ['HV06', /air handling|\bf?ahus?\b/i, null], ['HV07', /damper|\bvcd'?s?\b|\bfd'?s\b/i, null], ['HV08', /split (unit|type|a\.?c|system)|package unit|\bdx unit|a\/c unit|a\/c split/i, null], ['HV10', /chillers?\b/i, /water pipe|chilled water|banquet|holding|purifier|tenant/i], ['HV03', /fan coil|\bfcus?\b/i, null], ['HV09', /exhaust fan|extract fan|ventilation fan|\bfans?\b/i, /coil/i], ['HV02', /diffuser|grille|register|air outle?ts?|air outles/i, null], ['HV01', /duct(work|ing|s)?\b/i, /accessor|insulat|electrical|cable|smoke detector/i]
];
E.pbUnit = function (raw) {
  if (raw == null) return null; let s = String(raw).trim().toLowerCase().replace(/²/g, '2').replace(/³/g, '3').replace(/\(.*?\)/g, '').replace(/[\s.]/g, '');
  if (!s) return null;
  if (/^(m2|sqm|sm|sqmt|msq|m\^2|sqmtr|squaremeter|squaremetre)$/.test(s)) return 'm2';
  if (/^(m3|cum|cm|cumt|m\^3|cubicmeter|cubicmetre)$/.test(s)) return 'm3';
  if (/^(m|lm|rm|ml|mtr|meter|metre|linm|mr|lmt|rmt)$/.test(s)) return 'm';
  if (/^(t|ton|tons|tonne|tonnes|mt|tn)$/.test(s)) return 't';
  if (/^(kg|kgs|kilogram)$/.test(s)) return 'kg';
  if (/^(no|nos|nr|nrs|ea|each|pcs|pc|set|sets|unit|units|item|items|number)$/.test(s)) return 'no';
  return null;
};
E.pbMatch = function (text, unit) {
  if (!text) return null; const hits = [];
  for (const [k, inc, exc] of E.PB_MATCH) if (inc.test(text) && !(exc && exc.test(text))) hits.push(k);
  return hits;
};
const PB_NOQTY = /^(ls|l\.s|lump ?sum|lot|lots|%|pct|sar|aed|usd|\$|day|days|d|hr|hrs|hour|hours|h|week|month|wk|mo)$/i;
const PB_COSTLIKE = /cost|boq|budget|price|value|weight|progress|variance|\bsar\b|\baed\b|amount|revenue/i;
E.prodCheck = function (M, cfg, PB, opt) {
  opt = opt || {}; const hpd = opt.hpd || 8, fast = opt.fast || 1.5, slow = opt.slow || 0.67, progId = opt.progId, T = M.T || {};
  const keys = {}; PB.keys.forEach(k => { const ov = (opt.ov || {})[k[0]] || {}; keys[k[0]] = { key: k[0], pkg: k[1], trade: k[2], act: k[3], unit: k[4], rec: ov.mh > 0 ? ov.mh : k[5], crew: ov.crew > 0 ? ov.crew : k[6], conf: k[7], company: !!(ov.mh > 0) }; });
  const um = {}; ((T.UMEASURE || {}).r || []).forEach(u => { um[u.unit_id] = u.unit_abbrev || u.unit_name; });
  const ru = {}; ((T.RSRC || {}).r || []).forEach(r => { ru[r.rsrc_id] = um[r.unit_id] || null; });
  // activity UDFs: numeric ones can carry quantities, text ones a unit
  const ut = {}; ((T.UDFTYPE || {}).r || []).filter(u => u.table_name === 'TASK').forEach(u => { ut[u.udf_type_id] = { id: u.udf_type_id, label: u.udf_type_label, type: u.logical_data_type, n: 0, vals: new Map() }; });
  ((T.UDFVALUE || {}).r || []).forEach(v => { const u = ut[v.udf_type_id]; if (!u) return; const num = /FLOAT|INT|COST/.test(u.type || ''), val = num ? parseFloat(v.udf_number) : (v.udf_text || ''); if (num ? val > 0 : String(val).trim()) { u.vals.set(v.fk_id, val); u.n++; } });
  const udfs = Object.values(ut).filter(u => /FLOAT|INT/.test(u.type || '') && u.n >= 5 && !/cost|%|percent|rate|price|amount|variance|days?\b|claimed|weight/i.test(u.label));
  const udfTxt = Object.values(ut).filter(u => /TEXT/.test(u.type || '') && u.n >= 5);
  const src = opt.src && opt.src !== 'auto' ? ut[opt.src] : null, srcUnit = src && opt.unitUdf ? ut[opt.unitUdf] : null;
  const units = {}, rows = [], N0 = [];
  const real = M.tasks.filter(t => !t.isMile && t.type !== 'TT_LOE' && t.type !== 'TT_WBS');
  for (const t of real) {
    if (E.PB_GLOBAL_X.test(t.name)) continue;
    const cands = [];
    if (src) { const v = src.vals.get(t.id); if (v > 0) { const nm = 'UDF: ' + src.label, rawU = srcUnit ? srcUnit.vals.get(t.id) : null, conf = (opt.units || {})[nm + (rawU ? ' · ' + rawU : '')]; cands.push({ src: nm + (rawU ? ' · ' + rawU : ''), qty: v, raw: rawU || '', unit: conf || E.pbUnit(rawU), confirmed: !!conf }); } }
    else for (const a of t.asg) { const r = M.rsrc[a.rsrc] || {}; if (r.type !== 'RT_Mat' || !(a.qty > 0) || a.rsrc === progId || PB_COSTLIKE.test(r.name || '') || PB_NOQTY.test(String(ru[a.rsrc] || '').trim())) continue; const conf = (opt.units || {})[r.name]; cands.push({ src: r.name, qty: a.qty, raw: ru[a.rsrc] || '', unit: conf || E.pbUnit(ru[a.rsrc]), confirmed: !!conf }); }
    const live = cands.filter(c => c.unit !== 'skip'); if (!live.length) continue;
    // bank key: your choice for this activity, else the activity name, else the quantity source name
    const kov = (opt.keyOv || {})[t.code]; let hits = kov && kov !== 'none' ? [kov] : kov === 'none' ? [] : (E.pbMatch(t.name) || []);
    let only = null; if (!hits.length && !kov) live.forEach(c => { if (!hits.length) { hits = E.pbMatch(c.src) || []; if (hits.length) only = c; } });
    if (only) live.splice(0, live.length, only); // the key came from this quantity's own name: use only this quantity
    if (hits.some(k => /^CW(0[2-9]|1[0-4])$/.test(k))) hits = hits.filter(k => !/^RC/.test(k));
    live.forEach(c => { if (!c.unit && !c.confirmed) { const k = hits.find(k => keys[k]); if (k) { c.unit = keys[k].unit; c.guessed = true; } } });
    const fit = (k, c) => c.unit === keys[k].unit || (c.unit === 'kg' && keys[k].unit === 't') || (c.unit === 't' && keys[k].unit === 'kg');
    // one part per quantity: each quantity takes the first matching key with its unit (e.g. "Formwork & Steel Reinforcement" = m2 + t)
    const parts = [], used = new Set();
    // all quantities of one unit go to the same key (a BOQ split by diameter, door type or fitting type adds up)
    const taken = new Set();
    for (const k of hits) { if (used.has(k)) continue; const cs = live.filter(c => !taken.has(c) && fit(k, c)); if (!cs.length) continue; used.add(k); const K = keys[k];
      let q = 0; cs.forEach(c => { taken.add(c); q += c.unit === 'kg' && K.unit === 't' ? c.qty / 1000 : c.unit === 't' && K.unit === 'kg' ? c.qty * 1000 : c.qty; });
      parts.push({ key: k, K, qty: q, n: cs.length, src: cs.length > 1 ? cs[0].src + ' + ' + (cs.length - 1) + ' more' : cs[0].src, raw: cs[0].raw, confirmed: cs.every(c => c.confirmed), guessed: cs.some(c => c.guessed), mh: K.rec > 0 ? q * K.rec : 0 }); }
    const lab = t.asg.filter(a => (M.rsrc[a.rsrc] || {}).type === 'RT_Labor' && a.qty > 0 && a.rsrc !== progId).reduce((s, a) => s + a.qty, 0);
    const row = { t, code: t.code, name: t.name, hits, lab, cands: live, parts };
    live.forEach(c => { const u = units[c.src] || (units[c.src] = { src: c.src, raw: c.raw, unit: c.guessed ? null : c.unit, confirmed: c.confirmed, n: 0, guess: null }); u.n++; if (!u.guess && hits[0]) u.guess = keys[hits[0]] ? keys[hits[0]].unit : null; if (c.guessed) u.guessed = true; if (!c.confirmed && (c.guessed || (hits.length && (!parts.length || parts[0].key !== hits[0])))) u.needs = true; });
    if (!hits.length) { row.st = 'nomatch'; row.qty = live[0].qty; row.unit = live[0].unit; row.src = live[0].src; rows.push(row); continue; }
    if (!parts.length || parts[0].key !== hits[0]) { const c = live[0]; row.parts = []; row.st = 'unit'; row.key = hits[0]; row.K = keys[hits[0]]; row.qty = c.qty; row.unit = c.unit; row.src = c.src; row.raw = c.raw; rows.push(row); continue; }
    const P0 = parts[0], K = P0.K, rank = c => /^High/.test(c) ? 4 : /^Medium/.test(c) ? 3 : /^Low/.test(c) ? 2 : 1;
    Object.assign(row, { key: P0.key, K, qty: P0.qty, unit: K.unit, src: P0.src, raw: P0.raw, confirmed: P0.confirmed, guessed: parts.some(p => p.guessed), conf: parts.reduce((m, p) => rank(p.K.conf) < rank(m) ? p.K.conf : m, K.conf), company: parts.every(p => p.K.company) });
    if (!parts.some(p => p.mh > 0)) { row.st = 'nodata'; rows.push(row); continue; }
    row.bankMH = parts.reduce((s, p) => s + p.mh, 0);
    const crew = Math.max(...parts.map(p => p.K.crew || 0));
    const cal = M.cal[t.clndr], dur = t.durWd;
    if (lab > 0) { row.basis = 'labour'; row.ratio = row.bankMH / lab; row.implied = parts.length === 1 ? lab / row.qty : null; }
    else if (dur > 0 && crew > 0) { row.basis = 'duration'; row.crew = crew; row.bankDur = row.bankMH / (crew * hpd); row.ratio = row.bankDur / dur; row.implied = crew * hpd * dur / row.qty; }
    else row.basis = 'none';
    const sure = /^(High|Medium)/.test(row.conf) || row.company || opt.flagLow, out = opt.outlier || 10;
    row.st = row.ratio == null ? 'nolab' : (row.ratio > out || row.ratio < 1 / out) ? 'check' : !sure ? 'low' : row.ratio > fast ? 'fast' : row.ratio < slow ? 'slow' : 'ok';
    // spread over the working days of the activity (planned dates, else early dates)
    const s0 = t.ts != null ? t.ts : t.es, e0 = t.te != null ? t.te : t.ef;
    if (s0 != null && e0 != null) { const s = Math.min(s0, e0), e = Math.max(s0, e0), days = []; if (cal) for (let d = s; d <= e; d++) if (E.isWorking(cal, d)) days.push(d); if (!days.length) for (let d = s; d <= e; d++) days.push(d); row.days = days; row.hr = (cal && cal.dayHr) || 8; }
    rows.push(row);
  }
  // monthly histogram: bank men by package, and labour loaded on the same activities
  const day = new Map(), pkgs = [];
  rows.filter(r => r.days && r.bankMH && r.st !== 'check').forEach(r => { const n = r.days.length, p = r.K.pkg; if (!pkgs.includes(p)) pkgs.push(p);
    r.days.forEach(d => { let o = day.get(d); if (!o) { o = { bank: 0, lab: 0, p: {} }; day.set(d, o); } o.bank += r.bankMH / n / hpd; o.p[p] = (o.p[p] || 0) + r.bankMH / n / hpd; if (r.lab) o.lab += r.lab / n / r.hr; }); });
  const ds = [...day.keys()].sort((a, b) => a - b), months = [], mk = new Map();
  ds.forEach(d => { const k = E.ym(d), o = day.get(d); let m = mk.get(k); if (!m) { m = { ym: k, n: 0, bank: 0, lab: 0, p: {}, pkBank: 0, pkLab: 0 }; mk.set(k, m); months.push(m); } m.n++; m.bank += o.bank; m.lab += o.lab; for (const p in o.p) m.p[p] = (m.p[p] || 0) + o.p[p]; m.pkBank = Math.max(m.pkBank, o.bank); m.pkLab = Math.max(m.pkLab, o.lab); });
  months.forEach(m => { m.bank /= m.n; m.lab /= m.n; for (const p in m.p) m.p[p] /= m.n; });
  // by trade
  const tr = {}; rows.filter(r => r.bankMH && r.st !== 'check').forEach(r => { const k = r.K.trade; const o = tr[k] || (tr[k] = { trade: k, pkg: r.K.pkg, qty: {}, bankMH: 0, labMH: 0, labBankMH: 0, n: 0, conf: {}, fast: 0, slow: 0 }); o.n++; o.qty[r.unit] = (o.qty[r.unit] || 0) + r.qty; o.bankMH += r.bankMH; if (r.lab) { o.labMH += r.lab; o.labBankMH += r.bankMH; } o.conf[r.conf] = (o.conf[r.conf] || 0) + 1; if (r.st === 'fast') o.fast++; if (r.st === 'slow') o.slow++; });
  const trades = Object.values(tr).sort((a, b) => b.bankMH - a.bankMH);
  const cnt = s => rows.filter(r => r.st === s).length;
  let pkB = null, pkL = null; months.forEach(m => { if (!pkB || m.bank > pkB.bank) pkB = m; if (!pkL || m.lab > pkL.lab) pkL = m; });
  return { rows, units: Object.values(units).sort((a, b) => b.n - a.n), udfs: udfs.map(u => ({ id: u.id, label: u.label, n: u.n })), udfTxt: udfTxt.map(u => ({ id: u.id, label: u.label, n: u.n })), months, pkgs, trades, hpd,
    kpi: { withQty: rows.length, matched: rows.filter(r => r.key && r.st !== 'unit').length, fast: cnt('fast'), slow: cnt('slow'), ok: cnt('ok'), low: cnt('low'), unit: cnt('unit'), nomatch: cnt('nomatch'), nolab: cnt('nolab'), check: cnt('check'),
      unitsToConfirm: Object.values(units).filter(u => u.needs).length,
      bankMH: rows.reduce((s, r) => s + (r.st !== 'check' && r.bankMH || 0), 0), labMH: rows.reduce((s, r) => s + (r.st !== 'check' && r.bankMH ? r.lab : 0), 0), pkBank: pkB, pkLab: pkL } };
};

/* ---- v9.70: the Baseline builder uses the productivity bank when your own library has no rate (option C) ---- */
E.PB_DATA = null; // set by the app (app44 PB) – kept out of the engine so tests can pass their own
E.bbBankMatch = function (B, it) {
  const P = E.PB_DATA || (typeof PB !== 'undefined' ? PB : null), set = B.set || {}; if (!P || set.useBank === false || !(it.qty > 0)) return null;
  const u0 = String(it.unit || '').toLowerCase().replace(/[³]/g, '3').replace(/[²]/g, '2').replace(/[^a-z0-9]/g, ''), u = E.pbUnit(u0) || ({ tons: 't', ton: 't' })[u0] || null; if (!u) return null;
  const hits = E.pbMatch(String(it.desc || '') + ' ' + String(it.sect || '')) || []; const ov = (B.bankOv || set.bankOv || {});
  for (const k of hits) {
    const r = P.keys.find(x => x[0] === k); if (!r) continue; const o = ov[k] || {}, unit = r[4];
    const f = u === unit ? 1 : u === 'kg' && unit === 't' ? 1 / 1000 : u === 't' && unit === 'kg' ? 1000 : 0; if (!f) continue;
    const mh = (o.mh > 0 ? o.mh : r[5]); if (!(mh > 0)) continue; const company = o.mh > 0, conf = r[7];
    if (set.bankLow === false && !company && !/^(High|Medium)/.test(conf)) continue;
    const crew = o.crew > 0 ? o.crew : (r[6] > 0 ? r[6] : (+set.bankCrew || 4)), hpd = +set.bankHpd || +B.bankHpd || 8, mhu = mh * f;
    return { key: k + ' ' + r[3], unit: it.unit, rate: crew * hpd / mhu, crews: 0, maxCrews: 0, lo: 0, hi: 0, conf: company ? 'Your company rate' : conf, cond: '', note: (Math.round(mhu * 1000) / 1000) + ' MH/' + it.unit + ' × crew of ' + (Math.round(crew * 10) / 10) + ' men × ' + hpd + ' h' + (r[6] > 0 || o.crew > 0 ? '' : ' (crew size from Project settings – the bank gives none)'),
      source: 'Productivity bank v' + P.v + (company ? ' – your company rate' : ''), bank: { key: k, mhu, crew, company, conf } };
  }
  return null;
};
