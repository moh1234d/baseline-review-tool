/* ===== ENGINE PART 17 (v9.51): schedule recovery and revision (module v3.1) =====
   P6-exact engine of the section "Schedule recovery and revision": XER read / write (windows-1252), hour-calendar CPM with
   progress override / retained logic, longest path with parallel driving branches, min-cut crashing, path protection, pruning,
   logic clean-up, planned = actual, XER + change-log output. Lives in E.rr; the section runs it in a Web Worker built from the
   tool's engine source (ENGINE_SRC), or on the main thread when workers are not available. */
E.rr = (function () {
/*    P6 Recovery Engine  (history: standalone Schedule Recovery and Revision Tool v1.0–v2.6)
   - XER read/write (windows-1252), P6-style CPM (hour calendars, progress
     override / retained logic, lag on predecessor calendar), longest path with
     parallel driving branches, min-cut crashing, path protection, pruning,
     XER + change-log output.
   ========================================================================== */
'use strict';
var ENGINE_VERSION = '3.1';

/* ----------------------------- encoding ---------------------------------- */
var DEC = new TextDecoder('windows-1252');
var ENC_MAP = (function () {
  var m = new Map(), b = new Uint8Array(256);
  for (var i = 0; i < 256; i++) b[i] = i;
  var s = DEC.decode(b);
  for (var j = 0; j < 256; j++) m.set(s.charCodeAt(j), j);
  return m;
})();
function encode1252(str) {
  var out = new Uint8Array(str.length);
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i), b = ENC_MAP.get(c);
    out[i] = b === undefined ? 63 : b;
  }
  return out;
}

/* ------------------------------- time ------------------------------------ */
var EPOCH = Date.UTC(2000, 0, 1);
function t2m(s) {
  if (!s) return null;
  var y = +s.substr(0, 4), mo = +s.substr(5, 2) - 1, d = +s.substr(8, 2), h = +s.substr(11, 2) || 0, mi = +s.substr(14, 2) || 0;
  return (Date.UTC(y, mo, d, h, mi) - EPOCH) / 60000;
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function m2t(m) {
  if (m === null || m === undefined) return '';
  var dt = new Date(EPOCH + m * 60000);
  return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate()) + ' ' + pad(dt.getUTCHours()) + ':' + pad(dt.getUTCMinutes());
}
function dayIndex(m) { return Math.floor(m / 1440); }

/* ------------------------------- XER ------------------------------------- */
function parseXER(buf) {
  var text = DEC.decode(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
  var lines = text.indexOf('\r\n') >= 0 ? text.split('\r\n') : text.split('\n'); // keep bare LF inside fields
  var order = [], tables = {}, cur = null;
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i];
    var c0 = ln.charCodeAt(0);
    if (c0 === 37 /*%*/) {
      var t = ln.charAt(1);
      if (t === 'R') { var r = ln.substring(3).split('\t'); while (r.length < cur.fields.length) r.push(''); cur.rows.push(r); continue; }
      if (t === 'T') { cur = { name: ln.substring(3).trim(), fields: [], idx: {}, rows: [] }; tables[cur.name] = cur; order.push({ table: cur }); continue; }
      if (t === 'F') { cur.fields = ln.substring(3).split('\t'); cur.fields.forEach(function (f, k) { cur.idx[f] = k; }); continue; }
    }
    order.push({ line: ln });
  }
  // drop a trailing empty line artefact
  if (order.length && order[order.length - 1].line === '') order.pop();
  return { order: order, tables: tables };
}
function writeXER(xr) {
  var parts = [];
  xr.order.forEach(function (o) {
    if (o.line !== undefined) { parts.push(o.line); return; }
    var T = o.table;
    parts.push('%T\t' + T.name);
    parts.push('%F\t' + T.fields.join('\t'));
    for (var i = 0; i < T.rows.length; i++) parts.push('%R\t' + T.rows[i].join('\t'));
  });
  return encode1252(parts.join('\r\n') + '\r\n');
}
function col(T, f) { return T.idx[f]; }

/* ----------------------------- calendars --------------------------------- */
function hm(s) { var p = s.split(':'); return (+p[0]) * 60 + (+p[1]); }
function bisectRight(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (a[mid] <= x) lo = mid + 1; else hi = mid; } return lo; }
function bisectLeft(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; } return lo; }

function Calendar(id, name, data, dayHrs, fromDay, toDay) {
  this.id = id; this.name = name; this.dayHrs = dayHrs || 8;
  var wk = {}, exc = {};
  var dowPart = (data.split('DaysOfWeek()')[1] || '').split('VIEW(')[0].split('Exceptions()')[0]; // v2.0: calendars without a VIEW block leaked exceptions into the last weekday
  var parts = dowPart.split(/\(0\|\|([1-7])\(\)\(/);
  for (var i = 1; i < parts.length; i += 2) {
    var ivs = [], re = /s\|(\d\d:\d\d)\|f\|(\d\d:\d\d)/g, m;
    while ((m = re.exec(parts[i + 1]))) ivs.push([hm(m[1]), hm(m[2])]);
    wk[+parts[i]] = ivs;
  }
  if (data.indexOf('Exceptions()') >= 0) {
    var ex = data.split('Exceptions()')[1];
    var ep = ex.split(/\(0\|\|\d+\(d\|(\d+)\)\(/);
    for (var j = 1; j < ep.length; j += 2) {
      var ivs2 = [], re2 = /s\|(\d\d:\d\d)\|f\|(\d\d:\d\d)/g, m2;
      while ((m2 = re2.exec(ep[j + 1]))) ivs2.push([hm(m2[1]), hm(m2[2])]);
      // serial -> day index since 2000-01-01 ; excel serial 36526 = 2000-01-01
      exc[(+ep[j]) - 36526] = ivs2;
    }
  }
  this.exceptions = exc; this.week = wk; this.data = data;
  var S = [], E = [], C = [], c = 0;
  for (var d = fromDay; d <= toDay; d++) {
    var dow = new Date(EPOCH + d * 86400000).getUTCDay() + 1; // 1 = Sunday (P6)
    var list = exc.hasOwnProperty(d) ? exc[d] : (wk[dow] || []);
    list = list.slice().sort(function (a, b) { return a[0] - b[0]; });
    for (var k = 0; k < list.length; k++) {
      var a = list[k][0], b = list[k][1] === 0 ? 1440 : list[k][1];
      if (b > a) { S.push(d * 1440 + a); E.push(d * 1440 + b); C.push(c); c += b - a; }
    }
  }
  this.S = Float64Array.from(S); this.E = Float64Array.from(E); this.C = Float64Array.from(C);
  this.firstDay = fromDay; this.lastDay = toDay;
}
/* rebuild the Exceptions block of a P6 clndr_data string (keeps the original layout/separator) */
function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
function calendarDataWithExceptions(data, exc) {
  var sep = data.indexOf('\x7f\x7f') >= 0 ? '\x7f\x7f' : (data.indexOf('\r\n') >= 0 ? '\r\n' : '');
  var days = Object.keys(exc).map(Number).sort(function (a, b) { return a - b; });
  var body = days.map(function (d, i) {
    var ivs = exc[d];
    if (!ivs.length) return sep + '    (0||' + i + '(d|' + (d + 36526) + ')())';
    return sep + '    (0||' + i + '(d|' + (d + 36526) + ')(' + ivs.map(function (iv, m) { return sep + '      (0||' + m + '(s|' + hhmm(iv[0]) + '|f|' + hhmm(iv[1] === 1440 ? 0 : iv[1]) + ')())'; }).join('') + '))';
  }).join('');
  var block = '(0||Exceptions()(' + body + '))';
  var at = data.indexOf('(0||Exceptions()');
  if (at >= 0) return data.substring(0, at) + block + '))';
  var end = data.lastIndexOf('))');
  return data.substring(0, end) + sep + '  ' + block + '))';
}

Calendar.prototype.cum = function (t) {
  var i = bisectRight(this.S, t) - 1;
  if (i < 0) return 0;
  return this.C[i] + Math.min(t, this.E[i]) - this.S[i];
};
Calendar.prototype.atStart = function (w) {
  var i = bisectRight(this.C, w) - 1;
  if (i < 0) return this.S[0];
  var off = w - this.C[i];
  if (off >= this.E[i] - this.S[i]) { i++; off = 0; }
  if (i >= this.S.length) return this.E[this.E.length - 1];
  return this.S[i] + off;
};
Calendar.prototype.atEnd = function (w) {
  var i = bisectLeft(this.C, w) - 1;
  if (i < 0) return this.S[0];
  return this.S[i] + (w - this.C[i]);
};
Calendar.prototype.snapStart = function (t) { return this.atStart(this.cum(t)); };
Calendar.prototype.workDaysBetween = function (a, b) { return (this.cum(b) - this.cum(a)) / 60 / this.dayHrs; };

/* ------------------------------- model ----------------------------------- */
var FS = 0, SS = 1, FF = 2, SF = 3;
var TYPE_CODE = { PR_FS: 0, PR_SS: 1, PR_FF: 2, PR_SF: 3 }, TYPE_NAME = ['PR_FS', 'PR_SS', 'PR_FF', 'PR_SF'];
var NS = 0, ACT = 1, CMP = 2;

function Model(xr) {
  var T = xr.tables;
  this.xr = xr;
  if (!T.TASK || !T.TASKPRED || !T.CALENDAR || !T.PROJECT) throw new Error('XER is missing TASK / TASKPRED / CALENDAR / PROJECT tables');
  var P = T.PROJECT, prow = P.rows[0];
  if (P.rows.length > 1) this.multiProject = P.rows.length;
  this.projShort = prow[col(P, 'proj_short_name')];
  this.projId = prow[col(P, 'proj_id')];
  var dd = t2m(prow[col(P, 'last_recalc_date')]) || t2m(prow[col(P, 'next_data_date')]);
  if (dd === null) throw new Error('Project data date (last_recalc_date) not found');
  this.dd = dd;
  this.mustFinish = t2m(prow[col(P, 'plan_end_date')]);
  // scheduling options
  var so = T.SCHEDOPTIONS && T.SCHEDOPTIONS.rows[0];
  var sget = function (f) { return so && T.SCHEDOPTIONS.idx[f] !== undefined ? so[T.SCHEDOPTIONS.idx[f]] : ''; };
  this.retainedLogic = sget('sched_retained_logic') === 'Y';
  this.lagFromActual = sget('sched_lag_early_start_flag') !== 'Y';
  this.useExpected = sget('sched_use_expect_end_flag') === 'Y';
  this.lagCalMode = sget('sched_calendar_on_relationship_lag') || 'rcal_Predecessor';
  this.useProjEndForFloat = sget('sched_use_project_end_date_for_float') === 'Y';

  // tasks
  var TT = T.TASK, ti = TT.idx;
  var n = TT.rows.length;
  this.n = n;
  this.taskId = new Array(n); this.code = new Array(n); this.name = new Array(n); this.wbs = new Array(n);
  this.cal = new Array(n); this.status = new Int8Array(n); this.type = new Array(n);
  this.rem0 = new Float64Array(n); this.actStart = new Array(n); this.actEnd = new Array(n);
  this.cstrType = new Array(n); this.cstrDate = new Array(n); this.expectEnd = new Array(n);
  this.idxOf = new Map(); this.byCode = new Map();
  var minDay = dayIndex(dd) - 365 * 3, maxDay = dayIndex(dd) + 365 * 12;
  for (var i = 0; i < n; i++) {
    var r = TT.rows[i];
    this.taskId[i] = r[ti.task_id]; this.code[i] = r[ti.task_code]; this.name[i] = r[ti.task_name]; this.wbs[i] = r[ti.wbs_id];
    this.cal[i] = r[ti.clndr_id];
    var st = r[ti.status_code]; this.status[i] = st === 'TK_Complete' ? CMP : (st === 'TK_Active' ? ACT : NS);
    this.type[i] = r[ti.task_type];
    this.rem0[i] = Math.round(parseFloat(r[ti.remain_drtn_hr_cnt] || '0') * 60);
    this.actStart[i] = t2m(r[ti.act_start_date]); this.actEnd[i] = t2m(r[ti.act_end_date]);
    this.cstrType[i] = r[ti.cstr_type]; this.cstrDate[i] = t2m(r[ti.cstr_date]);
    this.expectEnd[i] = ti.expect_end_date !== undefined ? t2m(r[ti.expect_end_date]) : null;
    this.idxOf.set(this.taskId[i], i); this.byCode.set(this.code[i], i);
    if (this.actStart[i] !== null) minDay = Math.min(minDay, dayIndex(this.actStart[i]) - 30);
  }
  // calendars
  var CT = T.CALENDAR, ci = CT.idx;
  this.cals = {};
  this.calList = [];
  for (var c = 0; c < CT.rows.length; c++) {
    var cr = CT.rows[c];
    var cal = new Calendar(cr[ci.clndr_id], cr[ci.clndr_name], cr[ci.clndr_data] || '', parseFloat(cr[ci.day_hr_cnt]) || 8, minDay, maxDay);
    this.cals[cal.id] = cal;
    var exDays = Object.keys(cal.exceptions).map(Number).filter(function (d) { return cal.exceptions[d].length === 0; });
    this.calList.push({ id: cal.id, name: cal.name, dayHrs: cal.dayHrs, used: 0, lastHoliday: exDays.length ? m2t(Math.max.apply(null, exDays) * 1440).substr(0, 10) : '' });
  }
  var defCal = CT.rows.find(function (r) { return r[ci.default_flag] === 'Y'; });
  this.defaultCal = defCal ? defCal[ci.clndr_id] : CT.rows[0][ci.clndr_id];
  var self = this;
  this.warnings = [];
  if (!this.cals[this.defaultCal] || !this.cals[this.defaultCal].S.length) {
    var anyCal = this.calList.find(function (c) { return self.cals[c.id].S.length; });
    if (!anyCal) throw new Error('No calendar in the XER has working time.');
    this.defaultCal = anyCal.id;
  }
  var emptyUsed = {};
  for (var i2 = 0; i2 < n; i2++) {
    if (!this.cals[this.cal[i2]]) this.cal[i2] = this.defaultCal;
    else if (!this.cals[this.cal[i2]].S.length) { emptyUsed[this.cals[this.cal[i2]].name] = (emptyUsed[this.cals[this.cal[i2]].name] || 0) + 1; this.cal[i2] = this.defaultCal; }
  }
  Object.keys(emptyUsed).forEach(function (nm) { self.warnings.push('Calendar "' + nm + '" has no working time; its ' + emptyUsed[nm] + ' activities were scheduled on the default calendar "' + self.cals[self.defaultCal].name + '".'); });
  this.calList.forEach(function (cl) { cl.used = 0; });
  for (var i3 = 0; i3 < n; i3++) { var cl = self.calList.find(function (x) { return x.id === self.cal[i3]; }); if (cl) cl.used++; }

  // relationships
  var PT = T.TASKPRED, pi = PT.idx;
  var m = PT.rows.length;
  this.rPred = new Int32Array(m); this.rSucc = new Int32Array(m); this.rType0 = new Int8Array(m); this.rLag0 = new Float64Array(m);
  this.rId = new Array(m); this.rValid = new Uint8Array(m); this.rRow = new Int32Array(m);
  this.preds = []; this.succs = [];
  for (var k = 0; k < n; k++) { this.preds.push([]); this.succs.push([]); }
  this.relById = new Map();
  this.externalLinks = 0;
  for (var j = 0; j < m; j++) {
    var rr = PT.rows[j];
    var p = this.idxOf.get(rr[pi.pred_task_id]), s = this.idxOf.get(rr[pi.task_id]);
    this.rId[j] = rr[pi.task_pred_id]; this.rRow[j] = j;
    if (p === undefined || s === undefined) { this.externalLinks++; continue; }
    this.rPred[j] = p; this.rSucc[j] = s;
    this.rType0[j] = TYPE_CODE[rr[pi.pred_type]] !== undefined ? TYPE_CODE[rr[pi.pred_type]] : 0;
    this.rLag0[j] = Math.round(parseFloat(rr[pi.lag_hr_cnt] || '0') * 60);
    if (this.status[p] === CMP && this.status[s] === CMP) continue; // irrelevant to forward pass (also removes loops among completed work)
    this.rValid[j] = 1;
    this.preds[s].push(j); this.succs[p].push(j);
    this.relById.set(this.rId[j], j);
  }
  this.m = m;
  // working copies (modifiable)
  this.actStart0 = this.actStart.slice();
  this.pct0 = new Float64Array(n); var pcI = ti.phys_complete_pct; this.pctType = new Array(n);
  for (var q = 0; q < n; q++) { this.pct0[q] = pcI !== undefined ? parseFloat(TT.rows[q][pcI] || '0') || 0 : 0; this.pctType[q] = ti.complete_pct_type !== undefined ? TT.rows[q][ti.complete_pct_type] : ''; }
  this.rem = Float64Array.from(this.rem0);
  this.rType = Int8Array.from(this.rType0);
  this.rLag = Float64Array.from(this.rLag0);
  this.calCur = this.cal.slice();
  this.topo();
  this.ES = new Float64Array(n); this.EF = new Float64Array(n);
}

Model.prototype.reset = function () {
  this.rem.set(this.rem0); this.rType.set(this.rType0); this.rLag.set(this.rLag0); this.calCur = this.cal.slice(); this.actStart = this.actStart0.slice();
};

Model.prototype.topo = function () {
  var n = this.n, indeg = new Int32Array(n), q = new Int32Array(n), h = 0, t = 0, order = [];
  for (var i = 0; i < n; i++) { indeg[i] = this.preds[i].length; if (!indeg[i]) q[t++] = i; }
  while (h < t) {
    var k = q[h++]; order.push(k);
    var ss = this.succs[k];
    for (var j = 0; j < ss.length; j++) { var s = this.rSucc[ss[j]]; if (--indeg[s] === 0) q[t++] = s; }
  }
  if (order.length !== n) {
    var loopy = [];
    for (var i2 = 0; i2 < n && loopy.length < 25; i2++) if (indeg[i2] > 0) loopy.push(this.code[i2]);
    throw new Error('Logic loop(s) found among open activities, e.g. ' + loopy.join(', ') + '. Fix the loop in P6 and re-export.');
  }
  this.order = Int32Array.from(order);
  this.pos = new Int32Array(n); for (var p = 0; p < n; p++) this.pos[order[p]] = p;
  this.lastValid = false;
};

/* earliest topological position touched since the previous run (incremental CPM) */
Model.prototype.dirtyFrom = function () {
  if (!this.lastValid) return 0;
  var d = this.n, k, j;
  for (k = 0; k < this.n; k++) if (this.rem[k] !== this.lastRem[k] || this.calCur[k] !== this.lastCal[k] || this.actStart[k] !== this.lastAct[k]) { if (this.pos[k] < d) d = this.pos[k]; }
  for (j = 0; j < this.m; j++) if (this.rValid[j] && (this.rType[j] !== this.lastType[j] || this.rLag[j] !== this.lastLag[j])) { var ps = this.pos[this.rSucc[j]]; if (ps < d) d = ps; }
  return d;
};

Model.prototype.relBase = function (j) {
  var p = this.rPred[j], t = this.rType[j];
  if (t === FS || t === FF) return this.EF[p];
  if (this.status[p] !== NS && this.lagFromActual && this.actStart[p] !== null) return this.actStart[p];
  return this.ES[p];
};
Model.prototype.lagCal = function (j) {
  var mode = this.lagCalMode;
  if (mode === 'rcal_Successor') return this.cals[this.calCur[this.rSucc[j]]];
  if (mode === 'rcal_24Hour') return null;
  return this.cals[this.calCur[this.rPred[j]]];
};
Model.prototype.relX = function (j) {
  var base = this.relBase(j), lag = this.rLag[j];
  if (!lag) return base;
  var c = this.lagCal(j);
  if (!c) return base + lag;
  if (lag > 0) return c.atEnd(c.cum(base) + lag);
  return c.atStart(Math.max(0, c.cum(base) + lag));
};

Model.prototype.run = function (full) {
  var n = this.n, ES = this.ES, EF = this.EF, dd = this.dd, order = this.order;
  var from = full ? 0 : this.dirtyFrom();
  if (!this.lastValid) { this.lastRem = new Float64Array(n); this.lastType = new Int8Array(this.m); this.lastLag = new Float64Array(this.m); }
  this.lastRem.set(this.rem); this.lastType.set(this.rType); this.lastLag.set(this.rLag); this.lastCal = this.calCur.slice(); this.lastAct = this.actStart.slice(); this.lastValid = true;
  for (var oi = from; oi < n; oi++) {
    var k = order[oi];
    var cal = this.cals[this.calCur[k]], st = this.status[k], typ = this.type[k];
    if (st === CMP) { ES[k] = this.actStart[k] !== null ? this.actStart[k] : this.actEnd[k]; EF[k] = this.actEnd[k] !== null ? this.actEnd[k] : ES[k]; continue; }
    if (typ === 'TT_LOE' || typ === 'TT_WBS') { ES[k] = this.actStart[k] !== null ? this.actStart[k] : cal.snapStart(dd); EF[k] = ES[k]; continue; }
    var dur = this.rem[k];
    var esLb = cal.snapStart(dd), efLb = null;
    var pr = this.preds[k];
    for (var a = 0; a < pr.length; a++) {
      var j = pr[a], t = this.rType[j];
      if (st === ACT && (t === FS || t === SS)) {
        if (!this.retainedLogic || t === SS) continue;
        if (this.status[this.rPred[j]] === CMP) continue;
      }
      var x = this.relX(j);
      if (t === FS || t === SS) { if (x > esLb) esLb = x; }
      else { if (efLb === null || x > efLb) efLb = x; }
    }
    var ct = this.cstrType[k], cd = this.cstrDate[k];
    if (ct && cd !== null) {
      if (ct === 'CS_MSO' || ct === 'CS_MANDSTART') esLb = Math.max(cd, ct === 'CS_MSO' ? cal.snapStart(dd) : cd);
      else if (ct === 'CS_MSOA') esLb = Math.max(esLb, cd);
      else if (ct === 'CS_MEOA' || ct === 'CS_MEO' || ct === 'CS_MANDFIN') efLb = efLb === null ? cd : Math.max(efLb, cd);
    }
    if (this.useExpected && this.expectEnd[k] !== null && st !== CMP && isTask(typ)) {
      var s0 = cal.snapStart(esLb); var we = cal.cum(this.expectEnd[k]) - cal.cum(s0); if (we > 0) dur = we;
    }
    if (typ === 'TT_FinMile') {
      var w = cal.cum(esLb);
      if (efLb !== null) w = Math.max(w, cal.cum(efLb));
      ES[k] = EF[k] = cal.atEnd(w);
      continue;
    }
    var s = cal.snapStart(esLb), ws = cal.cum(s);
    if (efLb !== null) { var wf = cal.cum(efLb); if (wf - dur > ws) { ws = wf - dur; s = cal.atStart(ws); } }
    ES[k] = s;
    EF[k] = dur > 0 ? cal.atEnd(ws + dur) : s;
    if (typ === 'TT_Mile') EF[k] = s;
  }
};

function isTask(t) { return t === 'TT_Task' || t === 'TT_Rsrc'; }

/* relationship free float in successor-calendar minutes; null = not applicable */
Model.prototype.relFF = function (j) {
  var p = this.rPred[j], s = this.rSucc[j];
  if (this.status[p] === CMP || this.status[s] === CMP) return null;
  var t = this.rType[j];
  if (this.status[s] === ACT && (t === FS || t === SS)) return null;
  if (this.type[p] === 'TT_LOE' || this.type[s] === 'TT_LOE') return null;
  var x = this.relX(j), sc = this.cals[this.calCur[s]];
  if (t === FS || t === SS) return sc.cum(this.ES[s]) - sc.cum(x);
  return sc.cum(this.EF[s]) - sc.cum(x);
};

Model.prototype.defaultEnd = function () {
  var best = -1;
  for (var k = 0; k < this.n; k++) {
    if (this.status[k] === CMP || this.type[k] === 'TT_LOE' || this.type[k] === 'TT_WBS') continue;
    if (best < 0 || this.EF[k] > this.EF[best] || (this.EF[k] === this.EF[best] && this.type[k] === 'TT_FinMile' && this.type[best] !== 'TT_FinMile')) best = k;
  }
  return best;
};

/* longest path: every activity reachable backwards from `end` through driving links (all parallel branches) */
Model.prototype.longestPath = function (end) {
  var lp = new Uint8Array(this.n), stack = [end], drel = [];
  lp[end] = 1;
  while (stack.length) {
    var k = stack.pop(), pr = this.preds[k];
    for (var a = 0; a < pr.length; a++) {
      var j = pr[a], f = this.relFF(j);
      if (f !== null && f <= 0) {
        drel.push(j);
        var p = this.rPred[j];
        if (!lp[p]) { lp[p] = 1; stack.push(p); }
      }
    }
  }
  return { set: lp, drel: drel };
};

Model.prototype.backward = function (projFinish) {
  var n = this.n, LS = new Float64Array(n).fill(NaN), LF = new Float64Array(n).fill(NaN);
  for (var oi = n - 1; oi >= 0; oi--) {
    var k = this.order[oi];
    if (this.status[k] === CMP || this.type[k] === 'TT_LOE' || this.type[k] === 'TT_WBS') continue;
    var cal = this.cals[this.calCur[k]];
    var dur = (this.type[k] === 'TT_Mile' || this.type[k] === 'TT_FinMile') ? 0 : this.rem[k];
    var lfw = cal.cum(projFinish), sc = this.succs[k];
    for (var a = 0; a < sc.length; a++) {
      var j = sc[a], s = this.rSucc[j];
      if (isNaN(LF[s])) continue;
      var t = this.rType[j];
      if (this.status[s] === ACT && (t === FS || t === SS)) continue;
      var base = (t === FS || t === SS) ? LS[s] : LF[s];
      var w = cal.cum(base) - this.rLag[j];
      if (t === FS) lfw = Math.min(lfw, w);
      else if (t === SF) lfw = Math.min(lfw, w + dur);
      else if (t === SS) lfw = Math.min(lfw, w + dur);
      else lfw = Math.min(lfw, w);
    }
    var ct = this.cstrType[k], cd = this.cstrDate[k];   // v2.5: constraints set late dates too (as P6)
    if (ct && cd !== null) { var cw = cal.cum(cd);
      if (ct === 'CS_MEOB' || ct === 'CS_MEO') lfw = Math.min(lfw, cw);
      else if (ct === 'CS_MANDFIN') lfw = cw;
      else if (ct === 'CS_MSOB' || ct === 'CS_MSO') lfw = Math.min(lfw, cw + dur);
      else if (ct === 'CS_MANDSTART') lfw = cw + dur; }
    LF[k] = cal.atEnd(lfw);
    LS[k] = dur > 0 ? cal.atStart(lfw - dur) : (this.type[k] === 'TT_FinMile' ? LF[k] : cal.atStart(lfw));
  }
  this.LS = LS; this.LF = LF;
  var TF = new Float64Array(n).fill(NaN);
  for (var k2 = 0; k2 < n; k2++) if (!isNaN(LF[k2])) { var c2 = this.cals[this.calCur[k2]]; TF[k2] = c2.cum(LF[k2]) - c2.cum(this.EF[k2]); }
  this.TF = TF;
};

/* ---------------------- public holidays on calendars ---------------------- */
function parseHolidays(text) {
  var out = [];
  String(text || '').split(/\n/).forEach(function (ln) {
    var m = /^\s*(\d{4}-\d{2}-\d{2})\s*[,;\t]\s*(\d{4}-\d{2}-\d{2})?\s*[,;\t]?\s*(.*)$/.exec(ln);
    if (!m) return;
    var a = dayIndex(t2m(m[1] + ' 00:00')), b = m[2] ? dayIndex(t2m(m[2] + ' 00:00')) : a;
    if (b < a) { var t = a; a = b; b = t; }
    out.push({ from: a, to: b, name: (m[3] || 'Holiday').trim() || 'Holiday', text: m[1] + (m[2] && m[2] !== m[1] ? ' to ' + m[2] : '') });
  });
  return out;
}
Calendar.prototype.isWorkDay = function (d) {
  var list = this.exceptions.hasOwnProperty(d) ? this.exceptions[d] : (this.week[new Date(EPOCH + d * 86400000).getUTCDay() + 1] || []);
  return list.some(function (iv) { return (iv[1] === 0 ? 1440 : iv[1]) > iv[0]; });
};
/* holidays from the list that are still working days in a calendar, inside a window */
Model.prototype.missingHolidays = function (calId, hol, fromDay, toDay) {
  var c = this.cals[calId], miss = [];
  hol.forEach(function (h) {
    var days = [];
    for (var d = Math.max(h.from, fromDay); d <= Math.min(h.to, toDay); d++) if (c.isWorkDay(d)) days.push(d);
    if (days.length) miss.push({ name: h.name, text: h.text, days: days });
  });
  return miss;
};
Model.prototype.applyHolidays = function (hol, calIds, fromDay, toDay) {
  var self = this, report = [];
  this.calEdits = this.calEdits || {};
  calIds.forEach(function (id) {
    var c = self.cals[id]; if (!c) return;
    var miss = self.missingHolidays(id, hol, fromDay, toDay); if (!miss.length) return;
    var exc = {}; Object.keys(c.exceptions).forEach(function (k) { exc[k] = c.exceptions[k]; });
    var added = 0;
    miss.forEach(function (m) { m.days.forEach(function (d) { exc[d] = []; added++; }); });
    var data = calendarDataWithExceptions(c.data, exc);
    var nc = new Calendar(c.id, c.name, data, c.dayHrs, c.firstDay, c.lastDay);
    if (!nc.S.length) return;
    self.cals[id] = nc; self.calEdits[id] = data;
    report.push({ calendar: c.name, days: added, holidays: miss.map(function (m) { return m.name + ' (' + m.days.map(function (d) { return m2t(d * 1440).substr(0, 10); }).join(', ') + ')'; }) });
  });
  if (report.length) { this.lastValid = false; this.holidayReport = (this.holidayReport || []).concat(report); }
  return report;
};

/* ------------------------- schedule health check -------------------------- */
/* v2.5: total float compared with the float P6 wrote in the file */
Model.prototype.validateFloat = function () {
  var TT = this.xr.tables.TASK, ti = TT.idx, end = this.defaultEnd(), n = 0, ok = 0;
  if (ti.total_float_hr_cnt === undefined || end < 0) return { checked: 0, matches: 0 };
  this.backward(this.useProjEndForFloat && this.mustFinish ? this.mustFinish : this.EF[end]);
  for (var k = 0; k < this.n; k++) {
    if (this.status[k] === CMP || this.type[k] === 'TT_LOE' || this.type[k] === 'TT_WBS') continue;
    var v = TT.rows[k][ti.total_float_hr_cnt]; if (v === '' || v === undefined || isNaN(this.TF[k])) continue;
    n++; if (Math.abs(this.TF[k] / 60 - parseFloat(v)) < 0.05) ok++;
  }
  return { checked: n, matches: ok };
};
/* v2.5: illogical lags - FS with a positive lag, SS lag longer than the predecessor, FF lag longer than the successor.
   floor = the lag (in lag-calendar minutes) that is still logical: 0 for FS, the predecessor / successor duration for SS / FF */
Model.prototype.totalDurMin = function (k) {
  var c = this.cals[this.calCur[k]];
  if (this.status[k] === CMP) return this.actStart[k] !== null && this.actEnd[k] !== null ? Math.max(0, c.cum(this.actEnd[k]) - c.cum(this.actStart[k])) : 0;
  if (this.status[k] === ACT && this.actStart[k] !== null) return Math.max(0, c.cum(this.dd) - c.cum(this.actStart[k])) + this.rem0[k];
  return this.rem0[k];
};
Model.prototype.illogicalLags = function (keepRe) {
  var out = [];
  for (var j = 0; j < this.m; j++) {
    var lag = this.rLag0[j], t = this.rType0[j]; if (!(lag > 0) || t === SF) continue;
    var p = this.rPred[j], s = this.rSucc[j]; if (this.status[s] === CMP) continue;
    if (this.type[p] === 'TT_LOE' || this.type[s] === 'TT_LOE' || this.type[p] === 'TT_WBS' || this.type[s] === 'TT_WBS') continue;
    var lc = this.lagCal(j) || this.cals[this.calCur[p]], floor = -1, other = -1;
    if (t === FS) floor = 0;
    else if (t === SS) { other = p; var pc = this.cals[this.calCur[p]]; floor = Math.round(this.totalDurMin(p) / (pc.dayHrs * 60) * lc.dayHrs * 60); if (lag <= floor + 0.5) floor = -1; }
    else if (t === FF) { other = s; var sc = this.cals[this.calCur[s]]; floor = Math.round(this.totalDurMin(s) / (sc.dayHrs * 60) * lc.dayHrs * 60); if (lag <= floor + 0.5) floor = -1; }
    if (floor < 0) continue;
    var kept = !!(keepRe && (keepRe.test(this.name[p]) || keepRe.test(this.name[s])));
    out.push({ j: j, type: t, lag: lag, floor: floor, excess: lag - floor, dayMin: lc.dayHrs * 60, other: other, kept: kept });
  }
  return out;
};
Model.prototype.healthCheck = function (end, hol) {
  var M = this, n = this.n, out = [];
  this.run(true);
  var open = 0, noPred = [], noSucc = [], hard = [], longDur = [], oos = [], badAct = [], expected = [], neg = 0, longLag = 0, sf = 0, fsCnt = 0, relCnt = 0, lpSet = this.longestPath(end).set;
  for (var k = 0; k < n; k++) {
    if (this.status[k] === CMP || this.type[k] === 'TT_LOE' || this.type[k] === 'TT_WBS') continue;
    open++;
    if (!this.preds[k].length) noPred.push(k);
    if (!this.succs[k].length && k !== end) noSucc.push(k);
    var ct = this.cstrType[k];
    if (ct === 'CS_MSO' || ct === 'CS_MEO' || ct === 'CS_MANDSTART' || ct === 'CS_MANDFIN') hard.push(k);
    var c = this.cals[this.calCur[k]];
    if (isTask(this.type[k]) && this.rem[k] / 60 / c.dayHrs > 44) longDur.push(k);
    if (this.useExpected && this.expectEnd[k] !== null) expected.push(k);
    if ((this.actStart[k] !== null && this.actStart[k] > this.dd) || (this.actEnd[k] !== null && this.actEnd[k] > this.dd)) badAct.push(k);
    if (this.status[k] === ACT && this.preds[k].some(function (j) { return M.rType[j] === FS && M.status[M.rPred[j]] === NS; })) oos.push(k);
  }
  for (var j = 0; j < this.m; j++) {
    if (!this.rValid[j] || this.status[this.rSucc[j]] === CMP) continue;
    relCnt++;
    if (this.rLag[j] < 0) neg++;
    var lc = this.cals[this.calCur[this.rPred[j]]];
    if (this.rLag[j] / 60 / lc.dayHrs > 22) longLag++;
    if (this.rType[j] === SF) sf++;
    if (this.rType[j] === FS) fsCnt++;
  }
  var codes = function (arr) { return arr.slice(0, 12).map(function (k) { return M.code[k]; }); };
  var pct = function (a) { return open ? Math.round(1000 * a / open) / 10 : 0; };
  var lpHit = function (arr) { return arr.filter(function (k) { return lpSet[k]; }).length; };
  out.push({ id: 'logic-open', title: 'Open ends (missing predecessor)', value: noPred.length, status: pct(noPred.length) > 5 ? 'fail' : noPred.length ? 'warn' : 'ok', detail: pct(noPred.length) + '% of open activities (DCMA limit 5%)', examples: codes(noPred) });
  out.push({ id: 'logic-open2', title: 'Open ends (missing successor)', value: noSucc.length, status: pct(noSucc.length) > 5 ? 'fail' : noSucc.length ? 'warn' : 'ok', detail: pct(noSucc.length) + '% of open activities; they cannot drive the finish', examples: codes(noSucc) });
  out.push({ id: 'cstr-hard', title: 'Hard constraints (mandatory / must-start-on / must-finish-on)', value: hard.length, status: hard.length ? 'warn' : 'ok', detail: lpHit(hard) + ' on the longest path; they can block recovery', examples: codes(hard) });
  out.push({ id: 'lag-neg', title: 'Negative lags (leads)', value: neg, status: neg ? 'warn' : 'ok', detail: 'DCMA: 0 expected', examples: [] });
  var il = this.illogicalLags(null), ilT = [0, 0, 0], ilLP = [0, 0, 0], ilD = [0, 0, 0], ilEx = [[], [], []], ti3 = { 0: 0, 1: 1, 2: 2 };
  il.forEach(function (x) { var i = x.type === FS ? 0 : x.type === SS ? 1 : 2, p = M.rPred[x.j], s = M.rSucc[x.j]; ilT[i]++; ilD[i] += x.excess / x.dayMin; if (lpSet[p] && lpSet[s]) ilLP[i]++; if (ilEx[i].length < 8) ilEx[i].push(M.code[p] + ' -> ' + M.code[s] + ' ' + ['FS', 'SS', 'FF'][i] + '+' + fmtNum(Math.round(x.lag / x.dayMin * 10) / 10)); });
  out.push({ id: 'lag-fs', title: 'Illogical lag: finish-to-start with a positive lag', value: ilT[0], status: ilLP[0] ? 'warn' : ilT[0] ? 'info' : 'ok', detail: ilLP[0] + ' on the longest path; ' + fmtNum(Math.round(ilD[0])) + ' working days of hidden waiting in total. Squeezed first in recovery', examples: ilEx[0] });
  out.push({ id: 'lag-ss', title: 'Illogical lag: start-to-start lag longer than the predecessor', value: ilT[1], status: ilLP[1] ? 'warn' : ilT[1] ? 'info' : 'ok', detail: ilLP[1] + ' on the longest path; the successor in fact waits for the predecessor to finish. Excess squeezed first in recovery', examples: ilEx[1] });
  out.push({ id: 'lag-ff', title: 'Illogical lag: finish-to-finish lag longer than the successor', value: ilT[2], status: ilLP[2] ? 'warn' : ilT[2] ? 'info' : 'ok', detail: ilLP[2] + ' on the longest path; the successor cannot even start until the predecessor finishes. Excess squeezed first in recovery', examples: ilEx[2] });
  out.push({ id: 'lag-long', title: 'Lags longer than 22 working days', value: longLag, status: relCnt && longLag / relCnt > 0.05 ? 'warn' : 'ok', detail: 'Long lags hide work; recovery can only shorten them by the lag limit', examples: [] });
  out.push({ id: 'rel-sf', title: 'Start-to-finish links', value: sf, status: sf ? 'warn' : 'ok', detail: 'Rarely valid in construction', examples: [] });
  out.push({ id: 'rel-fs', title: 'Finish-to-start share', value: relCnt ? Math.round(1000 * fsCnt / relCnt) / 10 + '%' : '-', status: relCnt && fsCnt / relCnt < 0.9 ? 'info' : 'ok', detail: 'DCMA guide 90%; heavy SS/FF networks create many parallel driving paths', examples: [] });
  out.push({ id: 'dur-long', title: 'Remaining durations over 44 working days', value: longDur.length, status: pct(longDur.length) > 5 ? 'warn' : 'ok', detail: pct(longDur.length) + '% of open activities; ' + lpHit(longDur) + ' on the longest path', examples: codes(longDur) });
  out.push({ id: 'oos', title: 'Out-of-sequence progress', value: oos.length, status: oos.length ? 'warn' : 'ok', detail: 'In-progress activities whose FS predecessor has not started', examples: codes(oos) });
  out.push({ id: 'dates-invalid', title: 'Actual dates after the data date', value: badAct.length, status: badAct.length ? 'fail' : 'ok', detail: 'Invalid progress; correct in P6', examples: codes(badAct) });
  out.push({ id: 'expected', title: 'Expected-finish dates in use', value: expected.length, status: expected.length ? 'info' : 'ok', detail: 'These activities are not crashed (their duration follows the expected date)', examples: codes(expected) });
  out.push({ id: 'ext', title: 'Links to activities outside this XER', value: this.externalLinks, status: this.externalLinks ? 'warn' : 'ok', detail: 'Ignored by the tool', examples: [] });
  var self = this, fromDay = dayIndex(this.dd), toDay = dayIndex(this.EF[end]) + 365;
  this.calList.forEach(function (cl) {
    if (!cl.used) return;
    var miss = hol && hol.length ? self.missingHolidays(cl.id, hol, fromDay, toDay) : [];
    var nd = miss.reduce(function (a, m) { return a + m.days.length; }, 0);
    out.push({ id: 'hol-' + cl.id, calId: cl.id, title: 'Holidays missing in calendar "' + cl.name + '"', value: nd, status: nd ? 'warn' : 'ok', detail: nd ? miss.map(function (m) { return m.name + ' ' + m.text; }).join('; ') : 'All listed holidays between the data date and finish + 1 year are non-working', examples: [] });
  });
  return out;
};

/* -------- P6 result check against stored dates (engine validation) ------- */
Model.prototype.validate = function () {
  var TT = this.xr.tables.TASK, ti = TT.idx, bad = 0, checked = 0, ex = [], rounding = 0;
  for (var k = 0; k < this.n; k++) {
    if (this.status[k] === CMP || this.type[k] === 'TT_LOE' || this.type[k] === 'TT_WBS') continue;
    var r = TT.rows[k], es = t2m(r[ti.early_start_date]), ef = t2m(r[ti.early_end_date]);
    if (es === null || ef === null) continue;
    checked++;
    var c = this.cals[this.calCur[k]];
    var df = Math.max(Math.abs(c.cum(es) - c.cum(this.ES[k])), Math.abs(c.cum(ef) - c.cum(this.EF[k])));
    if (df > 1) { bad++; if (ex.length < 8) ex.push(this.code[k]); } else if (df > 0) rounding++; // v2.0: 1-minute differences come from fractional durations
  }
  return { checked: checked, mismatches: bad, rounding: rounding, examples: ex };
};

/* ============================ RECOVERY ==================================== */
var INF = 1e18;

function defaultSettings() {
  return {
    // v3.0: no limits on the levers by default – the run keeps going until the target date is met (only physical floors remain: an activity keeps at least
    // its minimum duration, a lag cannot go below zero, actual dates never change, and activities on the exclusion list are not crashed)
    noCaps: true,
    maxDurPct: 30, minDurDays: 1, allowInProgress: true,
    ipA: true, ipAMaxDays: 10, ipB: false, ipBMaxPts: 10, ipC: false, ipCMaxShiftDays: 0, ipOrder: 'A,B,C',
    exactTie: true, tieStepHours: 1,
    costMode: 'weights', rateDur: 0, rateLag: 0, rateOverlap: 0, rateCal: 0, rateOverrides: '', currency: 'SAR',
    pinned: '',
    holidays: '2026-02-22, 2026-02-22, Founding Day\n2026-03-19, 2026-03-22, Eid al-Fitr (approx.)\n2026-05-26, 2026-05-29, Eid al-Adha (approx.)\n2026-09-23, 2026-09-23, National Day\n2027-02-22, 2027-02-22, Founding Day\n2027-03-09, 2027-03-12, Eid al-Fitr (approx.)\n2027-05-16, 2027-05-19, Eid al-Adha (approx.)\n2027-09-23, 2027-09-23, National Day\n2028-02-22, 2028-02-22, Founding Day\n2028-02-26, 2028-02-29, Eid al-Fitr (approx.)\n2028-05-04, 2028-05-07, Eid al-Adha (approx.)\n2028-09-23, 2028-09-23, National Day',
    maxLagPct: 50,
    allowOverlap: true, maxOverlapPct: 30, minOverlapPredDays: 3, overlapAuthority: true, authOverlapPct: 70, allowFF: true,
    positionWeight: 3, protOverlap: true, protOverlapPct: 50,
    allowCalendar: false, accelCalId: '',
    protDurPct: 30, protLagPct: 50,
    excludeKeywords: 'approval, approve, permit, authority, ECZA, SEC, civil defence, civil defense, ministry, MOT, HACCP, NWC, inspection procedure, submission, signing, utility provider, municipality, balady',
    excludeCodes: '',
    costDur: 1, costLag: 1.5, costOverlap: 3, costCalendar: 2,
    prune: true, relax: true, maxIter: 400,
    versionTag: 'V1', idSuffix: '-RCV',
    // v2.5 illogical lags (FS+lag, SS lag > predecessor, FF lag > successor) are squeezed first
    illogFirst: true, illogAll: false, costIllogical: 0.05, lagKeep: 'curing, cure',
    // v2.0 site measures: how a duration cut is delivered
    crewEff: '85,70', maxCrews: 2, crewSize: 8, allowShift: true, shiftEff: 75, noShiftKeywords: 'concrete pour, crane lift', otMaxPct: 15, measurePref: 'crew',
    // v2.0 logic clean-up before recovery
    oosMode: 'ssff', asBuilt: true, tieStart: true, logicMode: 'file', autoReval: true,
    // v2.1 planned = actual (guide step 7)
    alOn: true, alOrder: 'A,B,C', alTol: 0.5, alA: true, alAMaxDays: 30, alAReqFloat: true, alAShorten: true, alB: false, alBMaxGap: 15, alC: false, alCCap: true, alCMaxShift: 20, alCGuard: true, alBigShift: 10, alUseBuffer: false, alCompleted: true, alR: true, alRound: true,
    // v2.2 option D - split at the data date
    dOn: false, dApply: 'fallback', dList: '', dMinGap: 0, dMinElapsed: 0, dMinRem: 0, dKeepId: 'p1', dIdSuffix: '-P2', dIdSuffix1: '-P1', dName1: ' - Part 1', dName2: ' - Part 2', dStart: 'dd', dLinks: 'auto', dRes: 'pct'
  };
}

function Recovery(model, settings, aiRules) {
  var D = defaultSettings(), S2 = Object.assign({}, D);
  Object.keys(settings || {}).forEach(function (k) {
    var v = settings[k];
    if (typeof D[k] === 'number') { v = parseFloat(v); if (isFinite(v)) S2[k] = v; }
    else if (typeof D[k] === 'boolean') S2[k] = !!v;
    else if (v !== undefined && v !== null) S2[k] = v;
  });
  settings = S2;
  if (settings.noCaps) {   // v3.0: the limits are ignored; the crews needed are worked out per activity, without a maximum
    ['maxDurPct', 'maxLagPct', 'maxOverlapPct', 'authOverlapPct', 'protDurPct', 'protLagPct', 'protOverlapPct'].forEach(function (k) { settings[k] = 100; });
    settings.ipAMaxDays = 0; settings.ipBMaxPts = 100; settings.minOverlapPredDays = 0; settings.maxIter = Math.max(+settings.maxIter || 0, 5000);
  }
  if (settings.allowInProgress === false) settings.ipA = false;
  this.M = model; this.S = settings; this.ai = aiRules || {};
  this.ipOrder = String(settings.ipOrder || 'A,B,C').toUpperCase().split(/[^ABC]+/).filter(Boolean);
  this.rateOv = new Map();
  var self0 = this;
  String(settings.rateOverrides || '').split(/\n/).forEach(function (ln) { var m = /^\s*([^,;\t]+)\s*[,;\t]\s*([\d.]+)/.exec(ln); if (m) self0.rateOv.set(m[1].trim(), parseFloat(m[2])); });
  this.blocked = new Set(); this.pinned = new Set(); this.warnings = [];
  var kw = (settings.excludeKeywords || '').split(/[,;\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
  this.kwRe = kw.length ? new RegExp('(' + kw.map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).map(function (s) { return s.length <= 4 ? '\\b' + s + '\\b' : s; }).join('|') + ')', 'i') : null;
  this.exCodes = new Set((settings.excludeCodes || '').split(/[\s,;]+/).filter(Boolean));
  var lk = String(settings.lagKeep || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  this.illog = new Float64Array(model.m).fill(-1); this.illogInfo = new Map();
  if (settings.illogFirst !== false) { var self0 = this; model.illogicalLags(lk.length ? new RegExp('(' + lk.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'i') : null).forEach(function (x) { self0.illogInfo.set(x.j, x); if (!x.kept) self0.illog[x.j] = x.floor; }); }
  var nsk = String(settings.noShiftKeywords || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  this.noShiftRe = nsk.length ? new RegExp('(' + nsk.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'i') : null;
  this.penalty = new Map();
}

Recovery.prototype.excluded = function (k) {
  var M = this.M;
  if (M.useExpected && M.expectEnd[k] !== null) return 'expected finish set (duration follows the expected finish date)';
  if (this.exCodes.has(M.code[k])) return 'excluded by user';
  var a = this.ai[M.code[k]];
  if (a && a.crashable === false) return 'AI: ' + (a.category || 'not crashable');
  if (this.kwRe && this.kwRe.test(M.name[k])) return 'authority / third-party keyword';
  return null;
};
/* ===== SECTION: site measures (crews / shifts) =====
   options that can deliver a duration cut, in the planner's order of preference; factor = output compared with one crew */
Recovery.prototype.measures = function (k, need) {
  var S = this.S, M = this.M, cs = Math.max(1, Math.round(S.crewSize) || 8), out = [];
  var eff = String(S.crewEff || '85').split(/[,; ]+/).map(function (x) { return parseFloat(x) / 100; }).filter(function (x) { return x > 0; }); if (!eff.length) eff = [0.85];
  var maxC = Math.max(0, Math.round(S.maxCrews) || 0);
  if (S.noCaps) { /* as many crews as the cut needs (each extra crew at the last efficiency in the list) */ var ff = 1, nc = 0, sf0 = S.allowShift ? 1 + (S.shiftEff || 75) / 100 : 1; while (nc < 400 && ff * sf0 < (need || 0) - 1e-9) { ff += eff[Math.min(nc, eff.length - 1)]; nc++; } maxC = Math.max(maxC, nc + 1); }
  var sh = S.allowShift && !(this.noShiftRe && this.noShiftRe.test(M.name[k])), sf = 1 + (S.shiftEff || 75) / 100, f = 1;
  if (S.otMaxPct > 0) out.push({ key: 'ot', factor: 1 / (1 - Math.min(60, S.otMaxPct) / 100), workers: 0, crews: 0, shift: false, text: 'Extended working hours (overtime) with the present crew', res: 'Overtime, present crew' });
  var crew = [];
  for (var c = 1; c <= maxC; c++) { f += eff[Math.min(c - 1, eff.length - 1)]; crew.push({ key: 'crew' + c, factor: f, workers: c * cs, crews: c, shift: false, text: 'Add ' + c + ' crew' + (c > 1 ? 's' : '') + ' (about ' + c * cs + ' workers)', res: '+' + c + ' crew' + (c > 1 ? 's' : '') + ', about +' + c * cs + ' workers' }); }
  var shift = sh ? [{ key: 'shift', factor: sf, workers: cs, crews: 0, shift: true, text: 'Work a 2nd (night) shift with its own crew (about ' + cs + ' workers), supervision and lighting', res: 'Night shift, about ' + cs + ' workers' }] : [];
  var combo = sh ? crew.map(function (x) { return { key: x.key + '+shift', factor: x.factor * sf, workers: x.workers * 2 + cs, crews: x.crews, shift: true, text: x.text + ' and work a 2nd (night) shift', res: x.res + ' on each of two shifts' }; }) : [];
  var first = S.measurePref === 'shift' ? shift.concat(crew.slice(0, 1)) : crew.slice(0, 1).concat(shift);
  return out.concat(first, crew.slice(1), combo);
};
Recovery.prototype.measureFor = function (k, oldMin, newMin) {
  var need = newMin > 0 ? oldMin / newMin : Infinity, L = this.measures(k, need);
  for (var i = 0; i < L.length; i++) if (L[i].factor >= need - 1e-6) return L[i];
  return null;
};
Recovery.prototype.crewMaxPct = function (k) {
  if (this.S.noCaps) return 100;   // v3.0: crews are not limited
  var L = this.measures(k), f = 1; L.forEach(function (m) { if (m.factor > f) f = m.factor; });
  return (1 - 1 / f) * 100;
};
Recovery.prototype.durCap = function (k, pct) {
  var M = this.M, a = this.ai[M.code[k]];
  if (a && typeof a.max_reduction_pct === 'number') pct = Math.min(pct, a.max_reduction_pct);
  pct = Math.min(pct, Math.floor(this.crewMaxPct(k))); // v2.0: never propose a cut the crews / shifts cannot deliver
  var cal = M.cals[M.calCur[k]], day = cal.dayHrs * 60;
  var floor = Math.max(this.S.minDurDays * day, Math.ceil(M.rem0[k] * (1 - pct / 100) / day) * day);
  return Math.max(0, M.rem0[k] - floor); // minutes that may be removed in total
};

/* total minutes an activity may lose: not-started = % cap; in-progress = methods A (days) + B (% points) */
Recovery.prototype.durCapTotal = function (k, pct) {
  var M = this.M, S = this.S, base = this.durCap(k, pct);
  if (M.status[k] !== ACT) return base;
  var day = M.cals[M.calCur[k]].dayHrs * 60, cap = 0;
  if (S.ipA) cap += S.ipAMaxDays > 0 ? Math.min(base, S.ipAMaxDays * day) : base;
  if (S.ipB) { var p0 = M.pct0[k]; if (p0 < 100) cap += Math.min(base, M.rem0[k] * Math.min(S.ipBMaxPts, 100 - p0) / (100 - p0)); }
  return Math.min(cap, Math.max(0, M.rem0[k] - Math.max(S.minDurDays * day, 0)));
};
/* split an in-progress reduction between methods A and B following the priority order */
Recovery.prototype.ipSplit = function (k) {
  var M = this.M, S = this.S, red = M.rem0[k] - M.rem[k], day = M.cals[M.calCur[k]].dayHrs * 60, base = this.durCap(k, S.maxDurPct);
  var capA = S.ipA ? (S.ipAMaxDays > 0 ? Math.min(base, S.ipAMaxDays * day) : base) : 0;
  var p0 = M.pct0[k], capB = S.ipB && p0 < 100 ? Math.min(base, M.rem0[k] * Math.min(S.ipBMaxPts, 100 - p0) / (100 - p0)) : 0;
  var a = 0, b = 0;
  this.ipOrder.forEach(function (mth) { if (mth === 'A') { a = Math.min(capA, red - b); } if (mth === 'B') { b = Math.min(capB, red - a); } });
  a = Math.max(0, a); b = Math.max(0, red - a);
  var pNew = b > 0 ? Math.min(100, p0 + (100 - p0) * b / M.rem0[k]) : p0;
  return { a: a, b: b, pNew: Math.round(pNew * 10) / 10 };
};
Recovery.prototype.rate = function (kind, k) {
  var S = this.S, M = this.M;
  if (kind === 'dur' && k !== undefined && this.rateOv.has(M.code[k])) return this.rateOv.get(M.code[k]);
  return kind === 'dur' ? S.rateDur : kind === 'lag' ? S.rateLag : kind === 'cal' ? S.rateCal : S.rateOverlap;
};
Recovery.prototype.posFactor = function (k) {
  var span = Math.max(1, this.fin0 - this.M.dd), d = (this.fin0 - this.baseEF[k]) / span;
  return 1 + (this.S.positionWeight || 0) * Math.max(0, Math.min(1, d));
};
/* snapshot / restore of the editable state */
Recovery.prototype.snap = function () { var M = this.M; return { rem: Float64Array.from(M.rem), t: Int8Array.from(M.rType), l: Float64Array.from(M.rLag), c: M.calCur.slice(), a: M.actStart.slice() }; };
Recovery.prototype.restore = function (s) { var M = this.M; M.rem.set(s.rem); M.rType.set(s.t); M.rLag.set(s.l); M.calCur = s.c.slice(); M.actStart = s.a.slice(); };

Recovery.prototype.evaluate = function () {
  var M = this.M; M.run();
  var lp = M.longestPath(this.end);
  return { finish: M.EF[this.end], lp: lp };
};
Recovery.prototype.diffLP = function (lp) {
  var add = [], rem = [], a = lp.set, b = this.lp0;
  for (var k = 0; k < this.M.n; k++) { if (a[k] && !b[k]) add.push(k); else if (!a[k] && b[k]) rem.push(k); }
  return { added: add, removed: rem };
};

/* Build the split-node network of the current longest path and find the cheapest cut */
Recovery.prototype.minCut = function (lp) {
  var M = this.M, S = this.S, self = this;
  var nodes = [], idx = new Map();
  for (var k = 0; k < M.n; k++) if (lp.set[k]) { idx.set(k, nodes.length); nodes.push(k); }
  var N = nodes.length * 2 + 2, SRC = N - 2, SNK = N - 1;
  var edges = []; // {u,v,cap,lever}
  var g = []; for (var i = 0; i < N; i++) g.push([]);
  function addEdge(u, v, cap, lever) {
    var e = { u: u, v: v, cap: cap, flow: 0, lever: lever }, r = { u: v, v: u, cap: 0, flow: 0, rev: e };
    e.rev = r; g[u].push(e); g[v].push(r); edges.push(e);
  }
  var inS = new Uint8Array(nodes.length), inF = new Uint8Array(nodes.length), outS = new Uint8Array(nodes.length), outF = new Uint8Array(nodes.length), hasIn = new Uint8Array(nodes.length);
  lp.drel.forEach(function (j) {
    var p = idx.get(M.rPred[j]), s = idx.get(M.rSucc[j]); if (p === undefined || s === undefined) return;
    var t = M.rType[j]; hasIn[s] = 1;
    if (t === FS || t === SS) inS[s] = 1; else inF[s] = 1;
    if (t === FS || t === FF) outF[p] = 1; else outS[p] = 1;
  });
  var endI = idx.get(this.end);
  outF[endI] = 1;
  nodes.forEach(function (k, i) {
    var sN = 2 * i, fN = 2 * i + 1;
    var calk = M.cals[M.calCur[k]];
    if (!hasIn[i] || M.status[k] === ACT || M.ES[k] === calk.snapStart(M.dd) || (M.cstrType[k] && M.cstrDate[k] !== null && M.ES[k] === M.cstrDate[k])) addEdge(SRC, sN, INF, null);
    var isMile = !isTask(M.type[k]) || M.rem[k] === 0;
    // duration edge
    var cap = INF, lever = null;
    if (!isMile && !(inF[i] && outS[i]) && (M.status[k] === NS || (M.status[k] === ACT && (S.ipA || S.ipB))) && !self.excluded(k) && !self.blocked.has('d' + k) && !self.pinned.has('d' + k)) {
      var day = M.cals[M.calCur[k]].dayHrs * 60, used = M.rem0[k] - M.rem[k], capm = self.durCapTotal(k, S.maxDurPct);
      if (capm - used >= day - 1e-6) {
        var unit = S.costMode === 'money' ? Math.max(1, self.rate('dur', k)) : S.costDur;
        cap = unit * (1 + 3 * (used + day) / capm) * self.posFactor(k) * (self.penalty.get('d' + k) || 1);
        lever = { kind: 'dur', k: k };
      }
      // calendar acceleration lever (applied whole)
      if (S.allowCalendar && S.accelCalId && M.calCur[k] !== S.accelCalId && M.cals[S.accelCalId] && !self.blocked.has('c' + k)) {
        var cc = (S.costMode === 'money' ? Math.max(1, S.rateCal) * M.rem[k] / 60 / M.cals[M.calCur[k]].dayHrs : S.costCalendar) * (self.penalty.get('c' + k) || 1);
        if (cc < cap) { cap = cc; lever = { kind: 'cal', k: k }; }
      }
    }
    addEdge(sN, fN, cap, lever);
    if (inF[i] && outS[i]) addEdge(fN, sN, INF, null);
    if (isMile) addEdge(fN, sN, INF, null);
  });
  addEdge(2 * endI + 1, SNK, INF, null);
  lp.drel.forEach(function (j) {
    var pI = idx.get(M.rPred[j]), sI = idx.get(M.rSucc[j]); if (pI === undefined || sI === undefined) return;
    var t = M.rType[j], p = M.rPred[j], s = M.rSucc[j];
    var u = (t === FS || t === FF) ? 2 * pI + 1 : 2 * pI, v = (t === FS || t === SS) ? 2 * sI : 2 * sI + 1;
    var cap = INF, lever = null, pen = (self.penalty.get('r' + j) || 1) * self.posFactor(s);
    var money = S.costMode === 'money';
    // method C: move the actual start of an in-progress predecessor earlier (SS/SF lag counted from actual start)
    if (S.ipC && (t === SS || t === SF) && M.status[p] === ACT && M.lagFromActual && M.actStart[p] !== null && !self.blocked.has('a' + p) && !self.pinned.has('a' + p)) {
      var pc0 = M.cals[M.calCur[p]], shifted = (pc0.cum(M.actStart0[p]) - pc0.cum(M.actStart[p])) / 60 / pc0.dayHrs;
      if (!(S.ipCMaxShiftDays > 0) || shifted + 1 <= S.ipCMaxShiftDays + 1e-6) { var cA = (money ? 1 : 1.5 * S.costLag) * pen * (self.penalty.get('a' + p) || 1); if (cA < cap) { cap = cA; lever = { kind: 'as', k: p }; } }
    }
    if (self.blocked.has('r' + j) || self.pinned.has('r' + j)) { addEdge(u, v, cap, lever); return; }
    var day = (M.lagCal(j) || M.cals[M.calCur[p]]).dayHrs * 60;
    var lag = M.rLag[j], olag = M.rLag0[j];
    var exP = self.excluded(p), exS = self.excluded(s), auth = !!(exP || exS);
    if (auth && !S.overlapAuthority) { addEdge(u, v, INF, null); return; }
    var lagFloor = Math.floor((olag * (1 - S.maxLagPct / 100)) / day) * day, ilf = self.illog[j];
    if (ilf >= 0 && lag > ilf + 0.5 && M.rType[j] === M.rType0[j]) {   // illogical part of a lag: first priority, may go to the logical floor
      var cI = (money ? 1 : S.costIllogical || 0.05) * pen; if (cI < cap) { cap = cI; lever = { kind: 'lag', j: j }; }
    } else if (lag > 0 && M.rType[j] === M.rType0[j] && lag - day >= lagFloor - 1e-6) {
      var cL = (money ? Math.max(1, S.rateLag) : S.costLag) * (1 + 2 * (olag - lag + day) / olag) * pen * (auth ? 2 : 1); if (cL < cap) { cap = cL; lever = { kind: 'lag', j: j }; }
    }
    var ovPct = auth ? S.authOverlapPct : S.maxOverlapPct;
    if (S.allowOverlap && t === FS && M.rType0[j] === FS && M.status[s] === NS && isTask(M.type[p]) && M.status[p] !== CMP && lag === 0 &&
        M.rem[p] >= S.minOverlapPredDays * day && Math.ceil(M.rem[p] * (1 - ovPct / 100) / day) * day < M.rem[p]) {
      if (isTask(M.type[s]) || M.type[s] === 'TT_Mile') {
        var c2 = (money ? Math.max(1, S.rateOverlap) : S.costOverlap) * pen * (auth ? 2 : 1);
        if (c2 < cap) { cap = c2; lever = { kind: 'ovl', j: j, pct: ovPct }; }
      } else if (M.type[s] === 'TT_FinMile' && S.allowFF) {
        // a finish milestone fed FS can instead be tied to the predecessor's finish less an overlap: keep FS, nothing to do
      }
    }
    // FS from a finish milestone into a task: allow successor to run in parallel and finish N days after (FS -> FF + lag)
    if (S.allowFF && t === FS && M.rType0[j] === FS && M.status[s] === NS && isTask(M.type[s]) && (M.type[p] === 'TT_FinMile' || M.type[p] === 'TT_Mile') && lag === 0 &&
        M.rem[s] >= S.minOverlapPredDays * day) {
      var c3 = (money ? Math.max(1, S.rateOverlap) : S.costOverlap) * 1.5 * pen * (auth ? 2 : 1);
      if (c3 < cap) { cap = c3; lever = { kind: 'ff', j: j, pct: ovPct }; }
    }
    addEdge(u, v, cap, lever);
  });
  // Dinic max-flow
  var level = new Int32Array(N), it = new Int32Array(N), flow = 0;
  function bfs() {
    level.fill(-1); level[SRC] = 0; var q = [SRC];
    for (var h = 0; h < q.length; h++) { var u = q[h]; for (var a = 0; a < g[u].length; a++) { var e = g[u][a]; if (level[e.v] < 0 && e.cap - e.flow > 1e-9) { level[e.v] = level[u] + 1; q.push(e.v); } } }
    return level[SNK] >= 0;
  }
  function dfs(u, f) {
    if (u === SNK) return f;
    for (; it[u] < g[u].length; it[u]++) {
      var e = g[u][it[u]];
      if (level[e.v] === level[u] + 1 && e.cap - e.flow > 1e-9) {
        var d = dfs(e.v, Math.min(f, e.cap - e.flow));
        if (d > 0) { e.flow += d; e.rev.flow -= d; return d; }
      }
    }
    return 0;
  }
  while (bfs()) { it.fill(0); var f; while ((f = dfs(SRC, INF * 10)) > 0) { flow += f; if (flow >= INF) return null; } }
  if (flow >= INF) return null;
  // reachable set
  var seen = new Uint8Array(N), q2 = [SRC]; seen[SRC] = 1;
  for (var h2 = 0; h2 < q2.length; h2++) { var u2 = q2[h2]; g[u2].forEach(function (e) { if (!seen[e.v] && e.cap - e.flow > 1e-9) { seen[e.v] = 1; q2.push(e.v); } }); }
  var cut = edges.filter(function (e) { return seen[e.u] && !seen[e.v]; });
  if (cut.some(function (e) { return !e.lever; })) return null;
  return { levers: cut.map(function (e) { return e.lever; }), cost: flow };
};

Recovery.prototype.applyLever = function (L) {
  var M = this.M;
  if (L.kind === 'dur') {
    var day = M.cals[M.calCur[L.k]].dayHrs * 60, capm = this.durCapTotal(L.k, this.S.maxDurPct), used = M.rem0[L.k] - M.rem[L.k];
    var d = Math.min(day, capm - used); if (d <= 0) return false;
    M.rem[L.k] -= d; return true;
  }
  if (L.kind === 'lag') {
    var j = L.j, dayl = (M.lagCal(j) || M.cals[M.calCur[M.rPred[j]]]).dayHrs * 60;
    var floor = Math.floor((M.rLag0[j] * (1 - this.S.maxLagPct / 100)) / dayl) * dayl, ilf = this.illog[j];
    if (ilf >= 0 && M.rLag[j] > ilf + 0.5) { M.rLag[j] = ilf; (this.illogTouched = this.illogTouched || new Set()).add(j); return true; }   // illogical part removed in full
    if (M.rLag[j] - dayl < floor - 1e-6) return false;
    M.rLag[j] = Math.max(floor, M.rLag[j] - dayl); return true;
  }
  if (L.kind === 'ovl') {
    var j2 = L.j, p = M.rPred[j2], dayp = M.cals[M.calCur[p]].dayHrs * 60;
    var pct = L.pct || this.S.maxOverlapPct;
    M.rType[j2] = SS;
    M.rLag[j2] = Math.max(dayp, Math.ceil(M.rem[p] * (1 - pct / 100) / dayp) * dayp);
    return true;
  }
  if (L.kind === 'ff') {
    var j3 = L.j, s3 = M.rSucc[j3], days = M.cals[M.calCur[s3]].dayHrs * 60, pl = (M.lagCal(j3) || M.cals[M.calCur[M.rPred[j3]]]).dayHrs * 60;
    M.rType[j3] = FF;
    M.rLag[j3] = Math.max(pl, Math.ceil(M.rem[s3] * (1 - (L.pct || this.S.maxOverlapPct) / 100) / days) * pl);
    return true;
  }
  if (L.kind === 'cal') { M.calCur[L.k] = this.S.accelCalId; return true; }
  if (L.kind === 'as') { var pc = M.cals[M.calCur[L.k]]; M.actStart[L.k] = pc.atStart(Math.max(0, pc.cum(M.actStart[L.k]) - pc.dayHrs * 60)); return true; }
  return false;
};
function leverKey(L) { return L.kind === 'dur' ? 'd' + L.k : L.kind === 'cal' ? 'c' + L.k : L.kind === 'as' ? 'a' + L.k : 'r' + L.j; }

/* -------- protection: stop near-critical paths from overtaking the LP ------ */
Recovery.prototype.drivingPreds = function (k) {
  var M = this.M, out = [];
  M.preds[k].forEach(function (j) { var f = M.relFF(j); if (f !== null && f <= 0) out.push(j); });
  return out;
};
Recovery.prototype.relieve = function (j, done, depth, step) {
  var M = this.M, S = this.S;
  if (depth > 8) return 0;
  var a = M.rPred[j];
  if (done.has(a) || this.lp0[a] || M.status[a] === CMP) return 0;
  var dayl = (M.lagCal(j) || M.cals[M.calCur[a]]).dayHrs * 60;
  var lag = M.rLag[j], olag = M.rLag0[j], lagFloor = Math.floor(olag * (1 - S.protLagPct / 100) / dayl) * dayl;
  var relFree = !this.blocked.has('r' + j) && !this.pinned.has('r' + j);
  var ilf = this.illog[j];
  if (relFree && M.rType[j] === M.rType0[j] && ilf >= 0 && lag > ilf + 0.5) {   // path protection also removes an illogical lag first, in full
    M.rLag[j] = ilf; (this.illogTouched = this.illogTouched || new Set()).add(j); this.touched.add('r' + j); done.add(a); return 1;
  }
  if (relFree && M.rType[j] === M.rType0[j] && lag >= dayl && lag > lagFloor) {
    M.rLag[j] = Math.max(lagFloor, lag - step * dayl); this.touched.add('r' + j); done.add(a); return 1;
  }
  var dp = this.drivingPreds(a), t = M.rType[j];
  var startDriven = M.status[a] === ACT || dp.length === 0 || dp.some(function (x) { return M.rType[x] === FS || M.rType[x] === SS; });
  if ((t === FS || t === FF) && startDriven && isTask(M.type[a]) && !this.excluded(a) && !this.blocked.has('d' + a) && !this.pinned.has('d' + a) && (M.status[a] === NS || S.ipA || S.ipB)) {
    var day = M.cals[M.calCur[a]].dayHrs * 60, capm = this.durCapTotal(a, S.protDurPct), used = M.rem0[a] - M.rem[a];
    if (capm - used >= day - 1e-6) { M.rem[a] -= Math.min(capm - used, step * day); this.touched.add('d' + a); done.add(a); return 1; }
  }
  var n = 0, self = this;
  dp.forEach(function (x) { n += self.relieve(x, done, depth + 1, step); });
  if (!n && relFree && S.protOverlap && t === FS && M.rType0[j] === FS && lag === 0 && isTask(M.type[a]) && M.status[M.rSucc[j]] === NS && isTask(M.type[M.rSucc[j]]) && M.rem[a] > 0) {
    var dd2 = M.cals[M.calCur[a]].dayHrs * 60, newLag = Math.floor(M.rem[a] * (1 - S.protOverlapPct / 100) / dd2) * dd2;
    if (newLag < M.rem[a]) { M.rType[j] = SS; M.rLag[j] = newLag; this.touched.add('r' + j); n = 1; }
  }
  done.add(a);
  if (!n) this.stuck.add(M.code[a]);
  return n;
};
Recovery.prototype.protect = function (maxIter, allTargets) {
  var M = this.M, self = this; this.stuck = new Set();
  var tg = allTargets && this.targets && this.targets.length ? this.targets : [{ end: this.end, lp0: this.lp0, drel0: this.drel0 }];
  var cur = { lp0: this.lp0, drel0: this.drel0 };
  var addedOf = function (t) { var lp = M.longestPath(t.end), a = []; for (var k = 0; k < M.n; k++) if (lp.set[k] && !t.lp0[k]) a.push(k); return a; };
  for (var it = 0; it < maxIter; it++) {
    M.run();
    var anyAdded = false, acted = 0, done = new Set();
    tg.forEach(function (t) {
      var added = addedOf(t); if (!added.length) return;
      anyAdded = true;
      self.lp0 = t.lp0; self.drel0 = t.drel0;   // guard and drivers of the path being protected
      var addedSet = new Set(added);
      added.forEach(function (a) {
        M.succs[a].forEach(function (j) {
          var s = M.rSucc[j];
          if (!t.lp0[s] || addedSet.has(s)) return;
          var f = M.relFF(j); if (f === null || f > 0) return;
          var need = 0;   // how far the new path is ahead of the original drivers of s
          M.preds[s].forEach(function (r0) { if (t.drel0.has(r0)) { var g = M.relFF(r0); if (g !== null && g > need) need = g; } });
          var day = M.cals[M.calCur[s]].dayHrs * 60;
          var step = Math.max(1, Math.ceil(need / day) + (need > 0 ? 1 : 0));
          var got = self.relieve(j, done, 0, step);
          if (!got && (M.rType[j] === FS || M.rType[j] === SS)) got = self.shiftGroupStart(s, step, done);
          acted += got;
        });
      });
    });
    self.lp0 = cur.lp0; self.drel0 = cur.drel0;
    if (!anyAdded) return { ok: true };
    if (!acted) return { ok: false, stuck: Array.from(this.stuck).slice(0, 6) };
  }
  M.run();
  return { ok: !tg.some(function (t) { return addedOf(t).length; }) };
};

/* An original-LP activity whose start is derived from its finish (FF-driven) and which starts an SS chain:
   shorten the whole SS group evenly - starts move later, finishes do not change. */
Recovery.prototype.shiftGroupStart = function (s, step, done) {
  var M = this.M, self = this, key = 'g' + s;
  if (done.has(key)) return 0; done.add(key);
  var group = new Set([s]), stack = [s];
  while (stack.length) {
    var k = stack.pop();
    M.preds[k].concat(M.succs[k]).forEach(function (j) {
      if (M.rType[j] !== SS || !self.drel0.has(j)) return;
      [M.rPred[j], M.rSucc[j]].forEach(function (x) { if (self.lp0[x] && !group.has(x) && isTask(M.type[x])) { group.add(x); stack.push(x); } });
    });
  }
  // the group must be finish-driven somewhere (otherwise shortening would move finishes)
  var finishDriven = false;
  group.forEach(function (k) { M.preds[k].forEach(function (j) { if ((M.rType[j] === FF || M.rType[j] === SF) && self.drel0.has(j)) finishDriven = true; }); });
  if (!finishDriven) return 0;
  var ok = true, plan = [];
  group.forEach(function (k) {
    if (!isTask(M.type[k]) || M.status[k] !== NS || self.excluded(k) || self.blocked.has('d' + k) || self.pinned.has('d' + k)) { ok = false; return; }
    var day = M.cals[M.calCur[k]].dayHrs * 60, capm = self.durCap(k, self.S.protDurPct), used = M.rem0[k] - M.rem[k];
    if (capm - used < step * day) ok = false; else plan.push([k, step * day]);
  });
  if (!ok) return 0;
  plan.forEach(function (p) { M.rem[p[0]] -= p[1]; self.touched.add('d' + p[0]); });
  return 1;
};

/* ---- user-pinned changes ("CODE, 12" = remaining days; "PRED > SUCC, SS, 3" = link type + lag days, "…, SS, 24h" = lag hours) ---- */
Recovery.prototype.applyPinned = function () {
  var M = this.M, self = this;
  String(this.S.pinned || '').split(/\n/).forEach(function (ln) {
    ln = ln.trim(); if (!ln || ln.charAt(0) === '#') return;
    var m = /^(.+?)\s*>\s*(.+?)\s*[,;\t]\s*(FS|SS|FF|SF)\s*[,;\t]\s*(-?[\d.]+)\s*(h|hrs?|hours?)?\s*$/i.exec(ln);   // v3.1: lag in days, or in hours with "h"
    if (m) {
      var pk = M.byCode.get(m[1].trim()), sk = M.byCode.get(m[2].trim());
      if (pk === undefined || sk === undefined) { self.warnings.push('Pinned link "' + ln + '": activity not found.'); return; }
      var js = M.preds[sk].filter(function (j) { return M.rPred[j] === pk; });
      if (!js.length) { self.warnings.push('Pinned link "' + ln + '": no existing relationship between these activities (new links are not created).'); return; }
      var j = js[0], day = (M.lagCal(j) || M.cals[M.calCur[pk]]).dayHrs * 60;
      M.rType[j] = TYPE_CODE['PR_' + m[3].toUpperCase()]; M.rLag[j] = Math.round(parseFloat(m[4]) * (m[5] ? 60 : day)); self.pinned.add('r' + j); return;
    }
    var d = /^(.+?)\s*[,;=\t]\s*([\d.]+)\s*$/.exec(ln);
    if (d) {
      var k = M.byCode.get(d[1].trim());
      if (k === undefined) { self.warnings.push('Pinned duration "' + ln + '": activity not found.'); return; }
      if (M.status[k] === CMP) { self.warnings.push('Pinned duration "' + ln + '": activity is complete.'); return; }
      M.rem[k] = Math.round(parseFloat(d[2]) * M.cals[M.calCur[k]].dayHrs * 60); self.pinned.add('d' + k); return;
    }
    self.warnings.push('Pinned line not understood: "' + ln + '"');
  });
};
/* ---- previous week's decisions: rejected changes become blocked levers ---- */
function changeKey(c) { return c.changeType + '|' + (c.predId ? c.predId + '>' : '') + c.actId; }
Recovery.prototype.applyPrev = function (prev) {
  var M = this.M, self = this, n = 0;
  Object.keys(prev || {}).forEach(function (key) {
    if (prev[key].approved !== false) return;
    var parts = key.split('|'), type = parts[0], ids = parts[1] || '', pr = ids.split('>');
    if (pr.length === 2) {
      var pk = M.byCode.get(pr[0]), sk = M.byCode.get(pr[1]); if (pk === undefined || sk === undefined) return;
      M.preds[sk].forEach(function (j) { if (M.rPred[j] === pk) { self.blocked.add('r' + j); n++; } });
    } else {
      var k = M.byCode.get(ids); if (k === undefined) return;
      self.blocked.add((/Calendar/.test(type) ? 'c' : /Actual start/.test(type) ? 'a' : 'd') + k); n++;
    }
  });
  return n;
};

/* v3.0: with no lever limits, say what still holds the longest path */
Recovery.prototype.whyStuck = function (lp) {
  var M = this.M, S = this.S, c = { done: 0, mile: 0, min: 0, ex: 0, ip: 0, pin: 0 }, ex = [];
  for (var k = 0; k < M.n; k++) {
    if (!lp.set[k]) continue;
    if (M.status[k] === CMP) c.done++;
    else if (!isTask(M.type[k]) || M.rem[k] === 0) c.mile++;
    else if (this.excluded(k)) { c.ex++; if (ex.length < 5) ex.push(M.code[k]); }
    else if (this.blocked.has('d' + k) || this.pinned.has('d' + k)) c.pin++;
    else if (M.status[k] === ACT && !(S.ipA || S.ipB)) c.ip++;
    else c.min++;
  }
  var p = [];
  if (c.ex) p.push(c.ex + ' must not be crashed (authority / third-party / approval list, or excluded IDs' + (ex.length ? ': ' + ex.join(', ') + (c.ex > ex.length ? '…' : '') : '') + ')');
  if (c.min) p.push(c.min + ' already at their minimum duration (' + S.minDurDays + ' working day' + (S.minDurDays === 1 ? '' : 's') + ') with no link left to overlap');
  if (c.ip) p.push(c.ip + ' in progress (in-progress methods A / B are off)');
  if (c.pin) p.push(c.pin + ' rejected last week or pinned');
  if (c.done) p.push(c.done + ' completed');
  return p.length ? 'The activities left on the path: ' + p.join('; ') + '. To go further, shorten the exclusion list, change the logic, or revise the target.' : '';
};
Recovery.prototype.setTarget = function (t) { this.end = t.end; this.lp0 = t.lp0; this.drel0 = t.drel0; this.fin0 = t.fin0; this.targetDay = t.targetDay; };

/* compression loop for the current target */
Recovery.prototype.compress = function (t, maintain, progress) {
  var M = this.M, S = this.S, self = this;
  this.setTarget(t);
  var fails = 0, iter = 0, noGain = 0, finish = this.evaluate().finish, status = 'ok', msg = '', note = '';
  progress({ phase: 'start', finish: m2t(finish), target: M.code[t.end] });
  if (dayIndex(finish) <= t.targetDay) msg = 'Already meets the target.';
  while (dayIndex(finish) > t.targetDay && iter < S.maxIter) {
    iter++;
    var ev = this.evaluate(), lpNow = ev.lp;
    if (maintain) {
      var set = new Uint8Array(M.n); for (var k = 0; k < M.n; k++) set[k] = ev.lp.set[k] && self.lp0[k];
      lpNow = { set: set, drel: ev.lp.drel.filter(function (j) { return set[M.rPred[j]] && set[M.rSucc[j]]; }) };
    }
    var cut = this.minCut(lpNow);
    if (!cut) { status = 'limit'; msg = S.noCaps ? 'No further compression possible on the longest path. ' + this.whyStuck(lpNow) : 'No further compression possible on the longest path within the current lever limits / exclusions.'; break; }
    var before = this.snap(), stepLevers = [];
    cut.levers.forEach(function (L) { if (self.applyLever(L)) stepLevers.push(Object.assign({}, L)); });
    if (!stepLevers.length) { status = 'limit'; msg = 'Lever capacity exhausted.'; break; }
    var ok = true;
    if (maintain) { var pr = this.protect(60); if (!pr.ok) { ok = false; note = 'a near-critical path could not be held off the longest path (' + (pr.stuck || []).join(', ') + ')'; } }
    var ev2 = this.evaluate();
    if (ok && ev2.finish >= finish) { noGain++; if (noGain > 6) { ok = false; note = 'no gain'; } }
    if (!ok) {
      this.restore(before); noGain = 0;
      stepLevers.forEach(function (L) { var key = leverKey(L); self.penalty.set(key, (self.penalty.get(key) || 1) * 8); });
      fails++;
      progress({ phase: 'iter', iter: iter, finish: m2t(finish), note: 'step rejected (' + note + '); trying another combination' });
      if (fails > 80) { status = 'limit'; msg = 'Stopped: ' + note + '. ' + (S.noCaps ? 'Allow more lever types, review the exclusions and the activities that must not be crashed, or use mode "ignore".' : 'Relax the lever limits, allow more lever types, review exclusions, or use mode "ignore".'); break; }
      continue;
    }
    if (ev2.finish < finish) noGain = 0;
    finish = Math.min(finish, ev2.finish);
    progress({ phase: 'iter', iter: iter, finish: m2t(ev2.finish), levers: stepLevers.length });
  }
  if (status === 'ok' && dayIndex(finish) > t.targetDay && iter >= S.maxIter) { status = 'limit'; msg = 'Stopped at the step limit (' + S.maxIter + ' steps) before reaching the target - more recovery may be possible: raise "Max iterations" (Advanced) and run again.'; }
  t.iter = iter; t.status = status; t.msg = msg;
  return iter;
};

Recovery.prototype.run = function (opts, progress) {
  var M = this.M, S = this.S, self = this;
  progress = progress || function () {};
  M.reset(); M.run();
  var tlist = opts.targets && opts.targets.length ? opts.targets : [{ endIdx: opts.endIdx, targetDate: opts.targetDate, days: opts.days }];
  var maintain = opts.mode === 'maintain'; this.mode = opts.mode;
  this.baseEF = Float64Array.from(M.EF); this.baseES = Float64Array.from(M.ES); this.baseEF2 = Float64Array.from(M.EF);
  this.lpAll = new Uint8Array(M.n);
  this.targets = tlist.map(function (o) {
    var end = o.endIdx !== undefined && o.endIdx !== null ? o.endIdx : M.defaultEnd();
    var lp = M.longestPath(end), fin0 = M.EF[end];
    for (var k = 0; k < M.n; k++) if (lp.set[k]) self.lpAll[k] = 1;
    return { end: end, lp0: lp.set, drel0: new Set(lp.drel), fin0: fin0, targetDay: o.targetDate ? dayIndex(t2m(o.targetDate + ' 00:00')) : dayIndex(fin0) - o.days };
  });
  // latest milestone first: earlier milestones on its path are recovered as a by-product, then topped up
  this.targets.sort(function (a, b) { return b.fin0 - a.fin0; });
  if (opts.prev) { var nb = this.applyPrev(opts.prev); if (nb) progress({ phase: 'note', text: nb + ' levers rejected last time are blocked' }); }
  this.applyPinned();
  if (S.illogAll && S.illogFirst !== false) { var nIl = 0; for (var jj = 0; jj < M.m; jj++) if (this.illog[jj] >= 0 && M.rLag[jj] > this.illog[jj] + 0.5 && !this.blocked.has('r' + jj) && !this.pinned.has('r' + jj)) { M.rLag[jj] = this.illog[jj]; nIl++; } if (nIl) progress({ phase: 'note', text: nIl + ' illogical lags reduced to their logical value before recovery' }); this.illogPre = true; }
  M.run();
  this.touched = new Set();
  var iterTot = 0;
  this.targets.forEach(function (t) { iterTot += self.compress(t, maintain, progress); });
  if (maintain && this.targets.length > 1) {   // final pass: no new driving path into any target
    var pAll = this.protect(80, true);
    if (!pAll.ok) this.warnings.push('Some new driving paths into earlier milestones could not be held off (' + (pAll.stuck || []).join(', ') + ').');
  }
  // ---------- clean-up over all targets ----------
  M.run();
  this.targets.forEach(function (t) { t.limitDay = Math.max(t.targetDay, dayIndex(M.EF[t.end])); });
  var evalAll = function () {
    M.run(); var add = 0, rem = 0, okFin = true;
    self.targets.forEach(function (t) {
      if (dayIndex(M.EF[t.end]) > t.limitDay) okFin = false;
      if (maintain) { var lp = M.longestPath(t.end), a = 0, r = 0; for (var k = 0; k < M.n; k++) { if (lp.set[k] && !t.lp0[k]) a++; else if (!lp.set[k] && t.lp0[k]) r++; } add += a; rem += r; }
    });
    return { okFin: okFin, added: add, removed: rem };
  };
  var okFn = function (maxRemoved) { var e = evalAll(); return e.okFin && (!maintain || (e.added === 0 && e.removed <= maxRemoved)); };
  var removedNow = function () { return maintain ? evalAll().removed : 0; };
  var objsFree = function () { return self.changedObjects().filter(function (o) { return !self.pinned.has(self.objKey(o)); }); };
  if (iterTot > 0 && maintain) {
    progress({ phase: 'retie' });
    for (var pass = 0; pass < 25; pass++) {
      var r0 = removedNow(); if (!r0) break;
      var improved = false, objs0 = objsFree();
      for (var q0 = 0; q0 < objs0.length; q0++) {
        var b0 = this.snap();
        if (this.relaxObj(objs0[q0])) { if (okFn(r0 - 1)) { improved = true; r0 = removedNow(); if (!r0) break; } else this.restore(b0); }
      }
      if (!improved) break;
    }
    // exact tie: give back part of a day (in hours) so branches that ran ahead rejoin the longest path
    // only worth trying when the ahead branches are less than one working day ahead
    var aheadMin = function () {
      M.run(); var mn = Infinity;
      self.targets.forEach(function (t) {
        var lp = M.longestPath(t.end);
        for (var k = 0; k < M.n; k++) if (t.lp0[k] && !lp.set[k]) M.succs[k].forEach(function (j) { if (t.drel0.has(j)) { var f = M.relFF(j); if (f !== null && f > 0) mn = Math.min(mn, f / M.cals[M.calCur[M.rSucc[j]]].dayHrs / 60); } });
      });
      return mn;
    };
    if (S.exactTie && removedNow() && aheadMin() < 1) {
      progress({ phase: 'exactTie' });
      for (var pass2 = 0; pass2 < 6; pass2++) {
        var r1 = removedNow(); if (!r1) break;
        var imp2 = false, objs1 = objsFree();
        for (var q1 = 0; q1 < objs1.length && r1; q1++) {
          var o1 = objs1[q1], dh = (o1.kind === 'rel' ? (M.lagCal(o1.j) || M.cals[M.calCur[M.rPred[o1.j]]]) : M.cals[M.calCur[o1.k]]).dayHrs;
          for (var h = Math.max(0.25, S.tieStepHours || 1); h < dh; h += Math.max(0.25, S.tieStepHours || 1)) {
            var b1 = this.snap();
            if (!this.relaxObj(o1, Math.round(h * 60))) break;
            if (okFn(r1 - 1)) { imp2 = true; r1 = removedNow(); break; }
            this.restore(b1);
          }
        }
        if (!imp2) break;
      }
    }
  }
  var keepRemoved = removedNow();
  if (S.prune && iterTot > 0) {
    var objs = objsFree();
    progress({ phase: 'prune', total: objs.length });
    for (var i = objs.length - 1; i >= 0; i--) {
      var b = this.snap(); this.revertObj(objs[i]);
      if (!okFn(keepRemoved)) this.restore(b); else keepRemoved = removedNow();
      if (i % 10 === 0) progress({ phase: 'prune', done: objs.length - i, total: objs.length });
    }
  }
  if (S.relax && iterTot > 0) {
    var changed = true, guard = 0;
    while (changed && guard++ < 4) {
      changed = false;
      var objs2 = objsFree();
      progress({ phase: 'relax', pass: guard, total: objs2.length });
      for (var q = 0; q < objs2.length; q++) {
        for (var inner = 0; inner < 60; inner++) {
          var b2 = this.snap();
          if (!this.relaxObj(objs2[q])) break;
          if (okFn(keepRemoved)) { changed = true; keepRemoved = removedNow(); } else { this.restore(b2); break; }
        }
      }
    }
  }
  // ---------- results ----------
  M.run();
  var allMet = true, tres = this.targets.map(function (t) {
    var lp = M.longestPath(t.end), a = 0, r = 0, c = 0;
    for (var k = 0; k < M.n; k++) { if (lp.set[k]) c++; if (lp.set[k] && !t.lp0[k]) a++; else if (!lp.set[k] && t.lp0[k]) r++; }
    var met = dayIndex(M.EF[t.end]) <= t.targetDay; if (!met) allMet = false;
    return { code: M.code[t.end], name: M.name[t.end], finishBefore: m2t(t.fin0), finishAfter: m2t(M.EF[t.end]), target: m2t(t.targetDay * 1440).substr(0, 10),
      status: met ? 'met' : (t.status === 'ok' ? 'limit' : t.status), message: t.msg, lpBefore: count(t.lp0), lpAfter: c, lpAdded: a, lpRemoved: r };
  });
  var pi0 = 0; this.targets.forEach(function (t, i) { if (t.fin0 > self.targets[pi0].fin0) pi0 = i; });
  var prim = this.targets[pi0], pr = tres[pi0];
  this.setTarget(prim);
  var msg = tres.filter(function (x) { return x.message && x.status !== 'met'; }).map(function (x) { return (tres.length > 1 ? x.code + ': ' : '') + x.message; }).join(' ');
  var remTot = tres.reduce(function (a, x) { return a + x.lpRemoved; }, 0), addTot = tres.reduce(function (a, x) { return a + x.lpAdded; }, 0);
  if (allMet && maintain && remTot) msg = 'Target met with no new driving path. ' + remTot + ' original longest-path activities now finish ahead of the path (they gained float because a shared driver was crashed for another branch; re-tying them would need added delay) - see Longest Path Check.';
  if (tres.length > 1 && maintain && remTot) msg += ' With several milestones, compressing an earlier milestone further than the completion needs puts its branch ahead of the completion\'s longest path.';
  if (allMet && maintain && !remTot && !addTot) msg = 'Target met and the original longest path is fully maintained.';
  return {
    status: allMet ? 'met' : 'limit', message: msg, warnings: this.warnings,
    finishBefore: pr.finishBefore, finishAfter: pr.finishAfter, target: pr.target,
    lpBefore: pr.lpBefore, lpAfter: pr.lpAfter, lpAdded: addTot, lpRemoved: remTot, iterations: iterTot, targets: tres
  };
};
function count(a) { var c = 0; for (var i = 0; i < a.length; i++) if (a[i]) c++; return c; }

Recovery.prototype.changedObjects = function () {
  var M = this.M, out = [];
  for (var k = 0; k < M.n; k++) { if (M.rem[k] !== M.rem0[k]) out.push({ kind: 'dur', k: k }); if (M.calCur[k] !== M.cal[k]) out.push({ kind: 'cal', k: k }); if (M.actStart[k] !== M.actStart0[k]) out.push({ kind: 'as', k: k }); }
  for (var j = 0; j < M.m; j++) if (M.rValid[j] && (M.rType[j] !== M.rType0[j] || M.rLag[j] !== M.rLag0[j])) out.push({ kind: 'rel', j: j });
  return out;
};
Recovery.prototype.objKey = function (o) { return o.kind === 'rel' ? 'r' + o.j : (o.kind === 'dur' ? 'd' : o.kind === 'cal' ? 'c' : 'a') + o.k; };
Recovery.prototype.revertObj = function (o) {
  var M = this.M;
  if (this.pinned.has(this.objKey(o))) return;
  if (o.kind === 'as') M.actStart[o.k] = M.actStart0[o.k];
  else if (o.kind === 'dur') M.rem[o.k] = M.rem0[o.k];
  else if (o.kind === 'cal') M.calCur[o.k] = M.cal[o.k];
  else { M.rType[o.j] = M.rType0[o.j]; M.rLag[o.j] = this.illog[o.j] >= 0 && this.illogTouched && this.illogTouched.has(o.j) ? this.illog[o.j] : M.rLag0[o.j]; }   // a removed illogical lag stays removed
};
Recovery.prototype.relaxObj = function (o, minutes) {
  var M = this.M;
  if (this.pinned.has(this.objKey(o))) return false;
  if (o.kind === 'as') { var pc = M.cals[M.calCur[o.k]]; if (M.actStart[o.k] >= M.actStart0[o.k]) return false; var w = pc.cum(M.actStart[o.k]) + (minutes || pc.dayHrs * 60); M.actStart[o.k] = Math.min(M.actStart0[o.k], pc.atStart(w)); return true; }
  if (minutes) {
    if (o.kind === 'dur') { if (M.rem[o.k] >= M.rem0[o.k]) return false; M.rem[o.k] = Math.min(M.rem0[o.k], M.rem[o.k] + minutes); return true; }
    if (o.kind === 'rel') { var jj = o.j, lim = this.illog[jj] >= 0 ? this.illog[jj] : M.rLag0[jj]; if (M.rType[jj] === M.rType0[jj]) { if (M.rLag[jj] >= lim) return false; M.rLag[jj] = Math.min(lim, M.rLag[jj] + minutes); return true; } M.rLag[jj] += minutes; return true; }
    return false;
  }
  if (o.kind === 'dur') { var day = M.cals[M.calCur[o.k]].dayHrs * 60; if (M.rem[o.k] >= M.rem0[o.k]) return false; M.rem[o.k] = Math.min(M.rem0[o.k], M.rem[o.k] + day); return true; }
  if (o.kind === 'rel') {
    var j = o.j, dl = (M.lagCal(j) || M.cals[M.calCur[M.rPred[j]]]).dayHrs * 60;
    var lim2 = this.illog[j] >= 0 ? this.illog[j] : M.rLag0[j];
    if (M.rType[j] === M.rType0[j]) { if (M.rLag[j] >= lim2) return false; M.rLag[j] = Math.min(lim2, M.rLag[j] + dl); return true; }
    if (M.rType[j] === SS && M.rType0[j] === FS) { var p = M.rPred[j]; if (M.rLag[j] + dl >= M.rem[p]) return false; M.rLag[j] += dl; return true; }
    if (M.rType[j] === FF && M.rType0[j] === FS) { var s2 = M.rSucc[j]; if (M.rLag[j] + dl >= M.rem[s2]) return false; M.rLag[j] += dl; return true; }
  }
  return false;
};

/* ======================= change list / results ============================ */
function wbsPathFn(xr) {
  var W = xr.tables.PROJWBS; if (!W) return function () { return ''; };
  var wi = W.idx, map = new Map();
  W.rows.forEach(function (r) { map.set(r[wi.wbs_id], r); });
  return function (wid, depth) {
    var names = [], guard = 0;
    while (map.has(wid) && guard++ < 12) { var r = map.get(wid); if (r[wi.proj_node_flag] === 'Y') break; names.push(r[wi.wbs_name]); wid = r[wi.parent_wbs_id]; }
    return names.slice(0, depth || 2).reverse().join(' / ');
  };
}
function fmtNum(x) { return Math.round(x * 100) / 100; }

function buildChanges(rec, base) {
  var M = rec.M, S = rec.S, out = [], wbsPath = wbsPathFn(M.xr), ref = 0, lp0 = rec.lpAll || rec.lp0;
  var objs = rec.changedObjects();
  objs.forEach(function (o) {
    ref++;
    var r = { ref: 'RCV-' + ('00' + ref).slice(-3), approved: true, kind: o.kind };
    if (o.kind === 'as') {
      var ka = o.k, pca = M.cals[M.calCur[ka]];
      r.k = ka; r.onLP = !!lp0[ka]; r.actId = M.code[ka]; r.actName = M.name[ka]; r.status = 'In progress'; r.predId = ''; r.predName = ''; r.wbs = wbsPath(M.wbs[ka]); r.calendar = pca.name;
      r.changeType = 'Actual start (method C)'; r.oldVal = m2t(M.actStart0[ka]); r.newVal = m2t(M.actStart[ka]);
      r.delta = fmtNum(-(pca.cum(M.actStart0[ka]) - pca.cum(M.actStart[ka])) / 60 / pca.dayHrs); r.pct = ''; r.lever = 'In-progress C (actual start)';
      r.bS = m2t(base.ES[ka]); r.bF = m2t(base.EF[ka]); r.aS = m2t(M.ES[ka]); r.aF = m2t(M.EF[ka]);
    } else if (o.kind === 'dur' || o.kind === 'cal') {
      var k = o.k, cal = M.cals[M.calCur[k]], cal0 = M.cals[M.cal[k]], dh = cal0.dayHrs * 60;
      r.k = k; r.onLP = !!lp0[k]; r.actId = M.code[k]; r.actName = M.name[k]; r.status = ['Not started', 'In progress', 'Complete'][M.status[k]];
      r.predId = ''; r.predName = ''; r.wbs = wbsPath(M.wbs[k]); r.calendar = cal.name;
      if (o.kind === 'dur') {
        r.changeType = 'Remaining duration';
        r.oldVal = fmtNum(M.rem0[k] / dh) + ' d'; r.newVal = fmtNum(M.rem[k] / dh) + ' d';
        r.delta = fmtNum((M.rem[k] - M.rem0[k]) / dh); r.pct = M.rem0[k] ? (M.rem[k] - M.rem0[k]) / M.rem0[k] : 0;
        r.lever = r.onLP ? 'Crash duration' : 'Crash duration (path protection)';
        if (M.status[k] === ACT) {
          var sp = rec.ipSplit(k); r.ip = sp;
          r.lever = 'In-progress ' + (sp.a > 0 && sp.b > 0 ? 'A+B' : sp.b > 0 ? 'B (progress %)' : 'A (remaining duration)') + (r.onLP ? '' : ' (path protection)');
          if (sp.b > 0) r.newVal += '  (% ' + fmtNum(M.pct0[k]) + ' -> ' + sp.pNew + ')';
        }
      } else {
        r.changeType = 'Calendar'; r.oldVal = cal0.name; r.newVal = cal.name; r.delta = ''; r.pct = '';
        r.lever = 'Accelerated calendar';
      }
      r.bS = m2t(base.ES[k]); r.bF = m2t(base.EF[k]); r.aS = m2t(M.ES[k]); r.aF = m2t(M.EF[k]);
    } else {
      var j = o.j, p = M.rPred[j], s = M.rSucc[j], lc = (M.lagCal(j) || M.cals[M.calCur[p]]), dl = lc.dayHrs * 60;
      r.j = j; r.onLP = !!(lp0[p] && lp0[s]); r.actId = M.code[s]; r.actName = M.name[s]; r.status = ['Not started', 'In progress', 'Complete'][M.status[s]];
      r.predId = M.code[p]; r.predName = M.name[p]; r.wbs = wbsPath(M.wbs[s]); r.calendar = lc.name + ' (lag calendar)';
      r.changeType = M.rType[j] !== M.rType0[j] ? 'Relationship type' : 'Relationship lag';
      r.oldVal = TYPE_NAME[M.rType0[j]].substr(3) + ' ' + (M.rLag0[j] >= 0 ? '+' : '') + fmtNum(M.rLag0[j] / dl) + ' d';
      r.newVal = TYPE_NAME[M.rType[j]].substr(3) + ' ' + (M.rLag[j] >= 0 ? '+' : '') + fmtNum(M.rLag[j] / dl) + ' d';
      r.delta = M.rType[j] === M.rType0[j] ? fmtNum((M.rLag[j] - M.rLag0[j]) / dl) : ''; r.pct = '';
      r.lever = M.rType[j] !== M.rType0[j] ? (r.onLP ? 'Fast-track (overlap)' : 'Fast-track (path protection)') : (r.onLP ? 'Lag reduction' : 'Lag reduction (path protection)');
      var ilx = rec.illogInfo.get(j); if (ilx && !ilx.kept && M.rType[j] === M.rType0[j]) { r.illogical = ilx; r.changeType = 'Illogical lag'; r.lever = 'Illogical lag removed' + (M.rLag[j] > ilx.floor + 0.5 ? ' (partly)' : ''); }
      r.bS = m2t(base.ES[s]); r.bF = m2t(base.EF[s]); r.aS = m2t(M.ES[s]); r.aF = m2t(M.EF[s]);
    }
    var okey = rec.objKey(o);
    if (rec.pinned.has(okey)) { r.category = 'P - Pinned by user'; r.lever = 'Pinned change'; }
    else if (rec.mode !== 'maintain' && !r.onLP) { r.category = 'C - Compression on a new / other critical path'; r.lever = r.lever.replace(' (path protection)', ''); }
    else r.category = r.onLP ? 'A - Longest-path recovery' : 'B - Path protection';
    var j2 = templateJustification(r, rec, o);
    r.why = j2[0]; r.risk = j2[1];
    if (r.illogical) { var IL = r.illogical, ty = ['FS', 'SS', 'FF'][IL.type === FS ? 0 : IL.type === SS ? 1 : 2]; r.why = ty === 'FS' ? 'Finish-to-start with a ' + fmtNum(IL.lag / IL.dayMin) + ' d lag: the wait is not a defined activity and delays everything after it (illogical lag - first priority).' : ty === 'SS' ? 'Start-to-start lag of ' + fmtNum(IL.lag / IL.dayMin) + ' d is longer than the predecessor itself (' + fmtNum(IL.floor / IL.dayMin) + ' d), so the successor in fact waits for it to finish (illogical lag - first priority).' : 'Finish-to-finish lag of ' + fmtNum(IL.lag / IL.dayMin) + ' d is longer than the successor itself (' + fmtNum(IL.floor / IL.dayMin) + ' d), so the successor cannot start until the predecessor finishes (illogical lag - first priority).'; r.risk = 'If the wait is real (curing, approval, delivery, testing) show it as an activity with its own duration instead of a lag.'; }
    var ra = requiredAction(r, rec, o); r.action = ra.action; r.resources = ra.resources; r.workers = ra.workers; r.resp = ra.resp;
    // cost estimate
    var cost = 0;
    if (o.kind === 'dur') cost = Math.max(0, -r.delta) * rec.rate('dur', o.k) - (r.ip ? r.ip.b / 60 / M.cals[M.calCur[o.k]].dayHrs * rec.rate('dur', o.k) : 0);
    else if (o.kind === 'cal') cost = rec.rate('cal') * M.rem[o.k] / 60 / M.cals[M.calCur[o.k]].dayHrs;
    else if (o.kind === 'rel') cost = r.changeType === 'Relationship type' ? rec.rate('ovl') : Math.max(0, -r.delta) * rec.rate('lag');
    r.cost = Math.round(cost);
    r.key = changeKey(r);
    out.push(r);
  });
  return out;
}
function templateJustification(r, rec, o) {
  var M = rec.M;
  if (r.category && r.category.charAt(0) === 'P') return ['Pinned by the planner before the run (' + r.oldVal + ' -> ' + r.newVal + ').', 'Planner to record the basis for this change.'];
  if (r.kind === 'as') return ['Method C: actual start corrected from ' + r.oldVal.substr(0, 10) + ' to ' + r.newVal.substr(0, 10) + ' so start-to-start successors follow the real start (original kept in UDF).', 'Must be supported by site records (daily reports / inspection requests).'];
  if (r.kind === 'dur' && r.ip && r.ip.b > 0) return ['In-progress activity: ' + (r.ip.a > 0 ? 'remaining duration crashed (method A) and ' : '') + 'progress re-assessed to ' + r.ip.pNew + '% (method B), reducing the remaining work.', 'Progress % must be confirmed by joint site measurement before issue.'];
  if (r.kind === 'cal') return ['Work the activity on the accelerated calendar "' + r.newVal + '" (additional working days).', 'Overtime / weekend work approvals and cost.'];
  if (r.kind === 'dur') {
    var pct = Math.round(-r.pct * 100);
    if (r.onLP || rec.mode !== 'maintain') return ['Crash remaining duration by ' + (-r.delta) + ' d (' + pct + '%): additional crews / extended working hours / second shift on a longest-path activity.', 'Contractor to confirm additional resources in a resource-loaded recovery programme.'];
    return ['Near-critical path: would otherwise overtake the longest path. Duration reduced ' + pct + '% with added manpower so that the original longest path keeps driving.', 'Monitor as near-critical.'];
  }
  if (r.changeType === 'Relationship type') {
    var auth = rec.excluded(rec.M.rPred[o.j]) || rec.excluded(rec.M.rSucc[o.j]);
    if (/^FF/.test(r.newVal)) return ['Run the successor in parallel; it finishes ' + r.newVal.replace('FF ', '') + ' after the predecessor (FS changed to FF + lag).' + (auth ? ' Authority / third-party processing time is NOT shortened - only the sequencing is overlapped.' : ''), auth ? 'Needs authority / Employer acceptance of parallel processing.' : 'Check technical feasibility; rework risk.'];
    return ['Fast-track: successor starts before the predecessor is complete (FS changed to SS ' + r.newVal.replace('SS ', '') + ').' + (auth ? ' Authority / third-party processing time is NOT shortened - only the sequencing is overlapped.' : ''), auth ? 'Needs authority / Employer acceptance of parallel processing.' : 'Check technical feasibility of the overlap; rework risk.'];
  }
  if (r.onLP || rec.mode !== 'maintain') return ['Tighter interface: lag reduced from ' + r.oldVal + ' to ' + r.newVal + ' by overlapping handover / mobilisation.', 'Requires close coordination between the parties.'];
  return ['Near-critical interface lag reduced so this path cannot overtake the original longest path.', 'Monitor as near-critical.'];
}

/* v2.0: what has to happen on site (or by others) for each change to hold */
function requiredAction(r, rec, o) {
  var M = rec.M, nm = "'" + r.actName + "'", out = { action: '', resources: '-', workers: 0, resp: 'Contractor' };
  if (r.illogical && o.kind === 'rel') {
    var IL = r.illogical, jx = o.j, pn = "'" + M.name[M.rPred[jx]] + "'", qn = "'" + M.name[M.rSucc[jx]] + "'", nl = fmtNum(M.rLag[jx] / IL.dayMin), ol = fmtNum(IL.lag / IL.dayMin);
    out.resp = 'Planner + Contractor';
    out.action = IL.type === FS ? 'Start ' + qn + ' ' + (nl === '0' ? 'directly' : nl + ' d') + ' after ' + pn + ' finishes instead of ' + ol + ' d. If the wait is real, add it as an activity (e.g. curing, approval) with its own duration'
      : IL.type === SS ? 'Start ' + qn + ' ' + nl + ' d after ' + pn + ' starts instead of ' + ol + ' d (the old lag was longer than ' + pn + ' itself)'
      : 'Finish ' + qn + ' ' + nl + ' d after ' + pn + ' finishes instead of ' + ol + ' d (the old lag was longer than ' + qn + ' itself)';
    return out;
  }
  if (r.category && r.category.charAt(0) === 'P' && o.kind !== 'dur') { out.action = 'As decided by the planner: ' + r.oldVal + ' -> ' + r.newVal; out.resp = 'Planner'; return out; }
  if (o.kind === 'as') { out.action = 'Correct the actual start of ' + nm + ' in the progress records, supported by daily reports / inspection requests'; out.resp = 'Contractor (records) / Engineer (verification)'; return out; }
  if (o.kind === 'cal') { out.action = 'Work ' + nm + ' on the calendar "' + r.newVal + '" (additional working days)'; out.resources = 'Present crew on extra days'; return out; }
  if (o.kind === 'dur') {
    var k = o.k, red = M.rem0[k] - M.rem[k], sp = r.ip || { a: red, b: 0 }, parts = [];
    if (sp.b > 0) { parts.push('Joint site measurement to confirm progress of ' + sp.pNew + '% (method B)'); out.resp = 'Contractor + Engineer (joint measurement)'; }
    var cut = M.status[k] === ACT ? sp.a : red;
    if (cut > 0) {
      var ms = rec.measureFor(k, M.rem0[k] - (red - cut), M.rem0[k] - red), dh = M.cals[M.cal[k]].dayHrs * 60;
      if (ms) { parts.unshift(ms.text + ' on ' + nm + ' for its ' + fmtNum(M.rem[k] / dh) + ' remaining working days'); out.resources = ms.res; out.workers = ms.workers; }
      else { parts.unshift('Reduction is beyond what extra crews / shifts deliver in Settings: agree a different method for ' + nm + ' (prefabrication, more work fronts) or reject this change'); out.resources = 'To be agreed'; }
    }
    out.action = parts.join('; '); return out;
  }
  var j = o.j, p = M.rPred[j], q = M.rSucc[j], pn = "'" + M.name[p] + "'", qn = "'" + M.name[q] + "'", dl = (M.lagCal(j) || M.cals[M.calCur[p]]).dayHrs * 60, ol = fmtNum(M.rLag0[j] / dl), nl = fmtNum(M.rLag[j] / dl);
  var auth = rec.excluded(p) || rec.excluded(q); if (auth) out.resp = 'Contractor + Authority / Employer';
  if (r.changeType === 'Relationship type') {
    if (M.rType[j] === FF) out.action = 'Run ' + qn + ' in parallel with ' + pn + ' and finish it ' + nl + ' d after; ' + (auth ? 'agree parallel processing with the authority / Employer' : 'needs a separate work front or team');
    else { var pd = M.rem0[p] / (M.cals[M.cal[p]].dayHrs * 60), done = pd > 0 ? Math.round(100 * (M.rLag[j] / dl) / pd) : 0; out.action = 'Start ' + qn + ' ' + nl + ' d after ' + pn + ' starts (when it is about ' + Math.max(0, Math.min(100, done)) + '% done); ' + (auth ? 'agree parallel processing with the authority / Employer' : 'needs a separate work front / area-by-area handover between the two crews'); out.resources = auth ? '-' : 'Second work front'; }
  } else if (M.rLag0[j] / dl >= 20) out.action = 'Long wait of ' + ol + ' d after ' + pn + ' (likely a lead time or waiting period): expedite it (manufacturing, delivery or approval) so that ' + qn + ' can ' + (M.rType[j] === FF ? 'finish' : 'start') + ' after ' + nl + ' d';
  else out.action = (M.rType[j] === FS ? 'Start ' + qn + ' ' + nl + ' d after ' + pn + ' finishes' : M.rType[j] === SS ? 'Start ' + qn + ' ' + nl + ' d after ' + pn + ' starts' : 'Finish ' + qn + ' ' + nl + ' d after ' + pn + ' finishes') + ' instead of ' + ol + ' d; confirm on site why the wait exists (curing, testing, access, crew release) and shorten it';
  return out;
}

/* apply only approved changes (for review / re-validation) */
function applySelection(rec, finalState, changes) {
  var M = rec.M; M.reset();
  changes.forEach(function (c) {
    if (!c.approved) return;
    if (c.kind === 'as') M.actStart[c.k] = finalState.a[c.k];
    else if (c.kind === 'dur') M.rem[c.k] = finalState.rem[c.k];
    else if (c.kind === 'cal') M.calCur[c.k] = finalState.c[c.k];
    else { M.rType[c.j] = finalState.t[c.j]; M.rLag[c.j] = finalState.l[c.j]; }
  });
}

/* v2.0: a fast-tracked link (FS -> SS) must not leave the predecessor's finish driving nothing.
   Where the successor already finishes after the predecessor, an FF+0 tie is added (no date moves). */
function finishTies(rec, changes) {
  var M = rec.M, ties = [];
  changes.forEach(function (c) {
    if (c.newVal0 !== undefined) { c.newVal = c.newVal0; c.action = c.action0; }
    c.tie = false;
    if (!c.approved || c.kind !== 'rel') return; var j = c.j;
    if (M.rType0[j] !== FS || M.rType[j] !== SS) return;
    var p = M.rPred[j], s = M.rSucc[j];
    if (M.succs[p].some(function (x) { return x !== j && (M.rType[x] === FS || M.rType[x] === FF); }) || ties.some(function (t) { return t.p === p; })) return;
    c.newVal0 = c.newVal; c.action0 = c.action;
    if (M.EF[s] >= M.EF[p]) { ties.push({ p: p, s: s }); c.tie = true; c.newVal += ' and FF +0 d'; c.action += '; it may not finish before the predecessor (FF+0 tie added)'; }
    else c.action += "; NOTE: the predecessor's finish now drives nothing - add a finish successor in P6";
  });
  return ties;
}

/* ============================ XER OUTPUT ================================== */
function numStr(h) { var x = Math.round(h * 10000) / 10000; return Number.isInteger(x) ? String(x) : String(x); }
function buildXER(rec, changes, opts) {
  var M = rec.M, xr = M.xr, T = xr.tables;
  // deep copy only the tables we modify
  function cloneTable(t) { return { name: t.name, fields: t.fields.slice(), idx: Object.assign({}, t.idx), rows: t.rows.map(function (r) { return r.slice(); }) }; }
  var mod = {};
  ['TASK', 'TASKPRED', 'TASKRSRC', 'PROJECT', 'PROJWBS', 'UDFTYPE', 'UDFVALUE', 'CALENDAR'].forEach(function (n) { if (T[n]) mod[n] = cloneTable(T[n]); });
  // calendars edited by the holiday fixer
  if (M.calEdits && mod.CALENDAR) { var CI = mod.CALENDAR.idx; mod.CALENDAR.rows.forEach(function (r) { if (M.calEdits[r[CI.clndr_id]]) r[CI.clndr_data] = M.calEdits[r[CI.clndr_id]]; }); }
  M.run();
  var end = rec.end, lp = M.longestPath(end), fin = M.EF[end];
  M.backward(M.useProjEndForFloat && M.mustFinish ? M.mustFinish : fin);
  var TT = mod.TASK, ti = TT.idx, chg = new Set(), alAct = new Set();
  for (var k = 0; k < M.n; k++) {
    var r = TT.rows[k];
    if (M.rem[k] !== M.rem0[k]) {
      var h = numStr(M.rem[k] / 60);
      r[ti.remain_drtn_hr_cnt] = h; if (M.status[k] === NS) r[ti.target_drtn_hr_cnt] = h; chg.add(k);
    }
    if (M.calCur[k] !== M.cal[k]) { r[ti.clndr_id] = M.calCur[k]; chg.add(k); }
    if (M.actStart[k] !== M.actStart0[k]) r[ti.act_start_date] = m2t(M.actStart[k]);
    var AL = opts.align || null;
    if (AL && AL.touched[k]) { if (!isNaN(AL.pct[k]) && ti.phys_complete_pct !== undefined) r[ti.phys_complete_pct] = numStr(AL.pct[k]); }
    else if (M.status[k] === ACT && M.rem[k] !== M.rem0[k] && ti.phys_complete_pct !== undefined) { var spl = rec.ipSplit(k); if (spl.b > 0) r[ti.phys_complete_pct] = String(spl.pNew); }
    if (AL && M.status[k] === CMP && opts.alignCompleted && isTask(M.type[k]) && M.actStart[k] !== null && M.actEnd[k] !== null) { // completed: planned = actual
      var cc = M.cals[M.cal[k]], ad = cc.cum(M.actEnd[k]) - cc.cum(M.actStart[k]);
      if (ad > 0) r[ti.target_drtn_hr_cnt] = numStr(ad / 60); r[ti.target_start_date] = r[ti.act_start_date]; r[ti.target_end_date] = r[ti.act_end_date];
    }
    if (M.status[k] === CMP || M.type[k] === 'TT_LOE' || M.type[k] === 'TT_WBS') continue;
    var es = m2t(M.ES[k]), ef = m2t(M.EF[k]);
    r[ti.early_start_date] = es; r[ti.early_end_date] = ef; r[ti.restart_date] = es; r[ti.reend_date] = ef;
    if (!isNaN(M.LF[k])) {
      r[ti.late_start_date] = m2t(M.LS[k]); r[ti.late_end_date] = m2t(M.LF[k]);
      if (ti.rem_late_start_date !== undefined) { r[ti.rem_late_start_date] = m2t(M.LS[k]); r[ti.rem_late_end_date] = m2t(M.LF[k]); }
      r[ti.total_float_hr_cnt] = numStr(M.TF[k] / 60);
    }
    if (M.status[k] === NS) { r[ti.target_start_date] = es; r[ti.target_end_date] = ef; }
    else if (AL && opts.alignInProgress && M.status[k] === ACT && isTask(M.type[k]) && M.actStart[k] !== null && M.pctType[k] !== 'CP_Units') { // in progress: original = elapsed + remaining, planned start = actual start
      r[ti.target_drtn_hr_cnt] = numStr((AL.elapsed[k] + M.rem[k]) / 60); r[ti.target_start_date] = m2t(M.actStart[k]); r[ti.target_end_date] = ef; alAct.add(k);
    }
    if (ti.driving_path_flag !== undefined) r[ti.driving_path_flag] = lp.set[k] ? 'Y' : 'N';
  }
  // assignments: P6 rebuilds assignment durations from these dates on import, so keep them consistent
  if (mod.TASKRSRC) {
    var TR = mod.TASKRSRC, ri = TR.idx;
    TR.rows.forEach(function (r) {
      var k = M.idxOf.get(r[ri.task_id]); if (k === undefined) return;
      if (M.status[k] === CMP || M.type[k] === 'TT_LOE' || M.type[k] === 'TT_WBS') return;
      var es = m2t(M.ES[k]), ef = m2t(M.EF[k]);
      if (chg.has(k)) {
        var hrs = M.rem[k] / 60;
        if (hrs > 0) {
          var rq = parseFloat(r[ri.remain_qty] || '0'); if (rq) r[ri.remain_qty_per_hr] = (rq / hrs).toFixed(4);
          if (M.status[k] === NS) { var tq = parseFloat(r[ri.target_qty] || '0'); if (tq) r[ri.target_qty_per_hr] = (tq / hrs).toFixed(4); }
        }
      }
      r[ri.restart_date] = es; r[ri.reend_date] = ef;
      if (M.actStart[k] !== M.actStart0[k] && ri.act_start_date !== undefined) r[ri.act_start_date] = m2t(M.actStart[k]);
      if (!isNaN(M.LF[k]) && ri.rem_late_start_date !== undefined) { r[ri.rem_late_start_date] = m2t(M.LS[k]); r[ri.rem_late_end_date] = m2t(M.LF[k]); }
      if (M.status[k] === NS) { r[ri.target_start_date] = es; r[ri.target_end_date] = ef; }
      else if (alAct.has(k)) { r[ri.target_start_date] = m2t(M.actStart[k]); r[ri.target_end_date] = ef; }
    });
  }
  // relationships
  var TP = mod.TASKPRED, pi = TP.idx;
  for (var j = 0; j < M.m; j++) {
    if (!M.rValid[j]) continue;
    if (M.rType[j] !== M.rType0[j] || M.rLag[j] !== M.rLag0[j]) {
      var rr = TP.rows[M.rRow[j]]; rr[pi.pred_type] = TYPE_NAME[M.rType[j]]; rr[pi.lag_hr_cnt] = numStr(M.rLag[j] / 60);
    }
  }
  if (opts.ties && opts.ties.length) {
    var nid = TP.rows.reduce(function (a, r) { return Math.max(a, +r[pi.task_pred_id] || 0); }, 0);
    opts.ties.forEach(function (t) { var nr = TP.fields.map(function () { return ''; }); nr[pi.task_pred_id] = String(++nid); nr[pi.task_id] = M.taskId[t.s]; nr[pi.pred_task_id] = M.taskId[t.p]; nr[pi.proj_id] = M.projId; if (pi.pred_proj_id !== undefined) nr[pi.pred_proj_id] = M.projId; nr[pi.pred_type] = 'PR_FF'; nr[pi.lag_hr_cnt] = '0'; TP.rows.push(nr); });
  }
  // project id / name
  var P = mod.PROJECT, prow = P.rows[0], newId = M.projShort + opts.idSuffix;
  prow[P.idx.proj_short_name] = newId;
  if (P.idx.scd_end_date !== undefined) prow[P.idx.scd_end_date] = m2t(fin);
  if (opts.revisedFinish && P.idx.plan_end_date !== undefined) { var dc = M.cals[M.defaultCal]; prow[P.idx.plan_end_date] = m2t(dc.atEnd(dc.cum(dayIndex(t2m(opts.revisedFinish + ' 00:00')) * 1440 + 1439))); } // revised contract finish (end of that working day)
  if (mod.PROJWBS) {
    var W = mod.PROJWBS, wi = W.idx;
    W.rows.forEach(function (r) { if (r[wi.proj_node_flag] === 'Y' && r[wi.proj_id] === M.projId) { r[wi.wbs_short_name] = newId; r[wi.wbs_name] = r[wi.wbs_name] + ' - ' + (opts.label || 'RECOVERY') + ' ' + opts.versionTag; } });
  }
  // UDF with change refs
  if (mod.UDFTYPE && mod.UDFVALUE && changes.length) {
    var UT = mod.UDFTYPE, ui = UT.idx;
    var newUdf = String(UT.rows.reduce(function (a, r) { return Math.max(a, +r[ui.udf_type_id] || 0); }, 0) + 1);
    var row = UT.fields.map(function () { return ''; });
    row[ui.udf_type_id] = newUdf; row[ui.table_name] = 'TASK'; row[ui.udf_type_name] = 'user_field_' + newUdf;
    row[ui.udf_type_label] = 'Recovery ' + opts.versionTag + ' Change Ref'; row[ui.logical_data_type] = 'FT_TEXT';
    if (ui.super_flag !== undefined) row[ui.super_flag] = 'N';
    UT.rows.push(row);
    var UV = mod.UDFVALUE, vi = UV.idx, refs = new Map();
    changes.forEach(function (c) { if (!c.approved) return; var k2 = c.kind === 'rel' ? M.rSucc[c.j] : c.k; if (!refs.has(k2)) refs.set(k2, []); refs.get(k2).push(c.ref); });
    var asCh = changes.filter(function (c) { return c.approved && c.kind === 'as'; });
    if (opts.align) opts.align.shifted.forEach(function (x) { if (!asCh.some(function (c) { return c.k === x.k; })) asCh.push({ k: x.k }); });
    if (asCh.length) {
      var udf2 = String(+newUdf + 1), row2 = UT.fields.map(function () { return ''; });
      row2[ui.udf_type_id] = udf2; row2[ui.table_name] = 'TASK'; row2[ui.udf_type_name] = 'user_field_' + udf2;
      row2[ui.udf_type_label] = 'Recovery ' + opts.versionTag + ' Original Actual Start'; row2[ui.logical_data_type] = 'FT_TEXT';
      if (ui.super_flag !== undefined) row2[ui.super_flag] = 'N';
      UT.rows.push(row2);
      asCh.forEach(function (c) { var v2 = UV.fields.map(function () { return ''; }); v2[vi.udf_type_id] = udf2; v2[vi.fk_id] = M.taskId[c.k]; v2[vi.proj_id] = M.projId; v2[vi.udf_text] = m2t(M.actStart0[c.k]); UV.rows.push(v2); });
    }
    refs.forEach(function (list, k3) {
      var v = UV.fields.map(function () { return ''; });
      v[vi.udf_type_id] = newUdf; v[vi.fk_id] = M.taskId[k3]; v[vi.proj_id] = M.projId;
      var txt = list.join('; '); v[vi.udf_text] = txt.length > 240 ? txt.substr(0, 236) + '...' : txt;
      UV.rows.push(v);
    });
  }
  var order = xr.order.map(function (o) { return o.table && mod[o.table.name] ? { table: mod[o.table.name] } : o; });
  return writeXER({ order: order, tables: T });
}

/* =========================== XLSX (minimal) =============================== */
var CRC_T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) { // files: [{name, data:Uint8Array}]
  var te = new TextEncoder(), parts = [], central = [], off = 0;
  function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  files.forEach(function (f) {
    var nm = te.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    var lh = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0));
    parts.push(new Uint8Array(lh), nm, f.data);
    var ch = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off));
    central.push(new Uint8Array(ch), nm);
    off += lh.length + nm.length + sz;
  });
  var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
  var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(off), u16(0)));
  var all = parts.concat(central, [end]), total = all.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(total), p = 0;
  all.forEach(function (b) { out.set(b, p); p += b.length; });
  return out;
}
/* v2.0: compressed workbook when the browser supports it (falls back to the stored zip) */
function zipDeflate(files) {
  if (typeof CompressionStream === 'undefined') return Promise.resolve(zipStore(files));
  var te = new TextEncoder();
  function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  return Promise.all(files.map(function (f) { var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(f.data); w.close(); return new Response(cs.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); })).then(function (comp) {
    var parts = [], central = [], off = 0;
    files.forEach(function (f, i) {
      var nm = te.encode(f.name), crc = crc32(f.data), sz = f.data.length, c = comp[i];
      var lh = [].concat(u32(0x04034b50), u16(20), u16(0), u16(8), u16(0), u16(0x21), u32(crc), u32(c.length), u32(sz), u16(nm.length), u16(0));
      parts.push(new Uint8Array(lh), nm, c);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(8), u16(0), u16(0x21), u32(crc), u32(c.length), u32(sz), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += lh.length + nm.length + c.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0), end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(off), u16(0)));
    var all = parts.concat(central, [end]), total = all.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(total), p = 0;
    all.forEach(function (b) { out.set(b, p); p += b.length; });
    return out;
  }).catch(function () { return zipStore(files); });
}
function xmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function excelDate(s) { if (!s) return null; var m = t2m(s); return 36526 + m / 1440; }
/* sheet spec: {name, cols:[{w}], rows:[[cell]], freeze:'A2', filter:true}; cell: string|number|{v,s,f,d(date str)} */
function buildXLSX(sheets, asFiles) {
  var te = new TextEncoder(), files = [];
  var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd-mmm-yy"/><numFmt numFmtId="165" formatCode="0%"/></numFmts>' +
    '<fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF1F3864"/><name val="Arial"/></font></fonts>' +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3864"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCE4D6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +                                                   // 0 normal
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>' + // 1 header
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' + // 2 cell wrap
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>' + // 3 date
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"/>' + // 4 bold
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" applyFont="1"/>' + // 5 title
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' + // 6 LP highlight
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>' + // 7 pct
    '<xf numFmtId="0" fontId="2" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>' + // 8 green bold
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  var wbSheets = '', rels = '', ct = '';
  sheets.forEach(function (sh, si) {
    var x = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'];
    if (sh.freeze) {
      var m = /([A-Z]+)(\d+)/.exec(sh.freeze), cIdx = 0; for (var q = 0; q < m[1].length; q++) cIdx = cIdx * 26 + (m[1].charCodeAt(q) - 64); cIdx--;
      var ry = +m[2] - 1;
      x.push('<sheetViews><sheetView workbookViewId="0"><pane ' + (cIdx ? 'xSplit="' + cIdx + '" ' : '') + (ry ? 'ySplit="' + ry + '" ' : '') + 'topLeftCell="' + sh.freeze + '" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>');
    } else x.push('<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>');
    if (sh.cols) { x.push('<cols>'); sh.cols.forEach(function (w, i) { x.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'); }); x.push('</cols>'); }
    x.push('<sheetData>');
    sh.rows.forEach(function (row, ri) {
      x.push('<row r="' + (ri + 1) + '">');
      row.forEach(function (cell, ci) {
        if (cell === null || cell === undefined || cell === '') return;
        var c = (typeof cell === 'object') ? cell : { v: cell };
        var ref = colName(ci) + (ri + 1), s = c.s !== undefined ? ' s="' + c.s + '"' : '';
        if (c.f) x.push('<c r="' + ref + '"' + s + '><f>' + xmlEsc(c.f) + '</f></c>');
        else if (c.d) { var dv = excelDate(c.d); if (dv === null) return; x.push('<c r="' + ref + '"' + (c.s !== undefined ? s : ' s="3"') + '><v>' + dv + '</v></c>'); }
        else if (typeof c.v === 'number' && isFinite(c.v)) x.push('<c r="' + ref + '"' + s + '><v>' + c.v + '</v></c>');
        else x.push('<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(c.v) + '</t></is></c>');
      });
      x.push('</row>');
    });
    x.push('</sheetData>');
    if (sh.filter && sh.rows.length > 1) x.push('<autoFilter ref="A1:' + colName(sh.rows[0].length - 1) + sh.rows.length + '"/>');
    if (sh.merges) { x.push('<mergeCells count="' + sh.merges.length + '">'); sh.merges.forEach(function (m) { x.push('<mergeCell ref="' + m + '"/>'); }); x.push('</mergeCells>'); }
    if (sh.validations && sh.validations.length) { x.push('<dataValidations count="' + sh.validations.length + '">'); sh.validations.forEach(function (v) { x.push('<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="' + v.ref + '"><formula1>"' + xmlEsc(v.list) + '"</formula1></dataValidation>'); }); x.push('</dataValidations>'); }
    x.push('</worksheet>');
    files.push({ name: 'xl/worksheets/sheet' + (si + 1) + '.xml', data: te.encode(x.join('')) });
    wbSheets += '<sheet name="' + xmlEsc(sh.name) + '" sheetId="' + (si + 1) + '" r:id="rId' + (si + 1) + '"/>';
    rels += '<Relationship Id="rId' + (si + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (si + 1) + '.xml"/>';
    ct += '<Override PartName="/xl/worksheets/sheet' + (si + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
  });
  var n = sheets.length;
  rels += '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
  // define auto-filter names
  var dn = '';
  sheets.forEach(function (sh, si) { if (sh.filter && sh.rows.length > 1) dn += '<definedName name="_xlnm._FilterDatabase" localSheetId="' + si + '" hidden="1">\'' + xmlEsc(sh.name).replace(/'/g, "''") + '\'!$A$1:$' + colName(sh.rows[0].length - 1) + '$' + sh.rows.length + '</definedName>'; });
  files.unshift({ name: '[Content_Types].xml', data: te.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ct + '</Types>') });
  files.push({ name: '_rels/.rels', data: te.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
  files.push({ name: 'xl/workbook.xml', data: te.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + wbSheets + '</sheets>' + (dn ? '<definedNames>' + dn + '</definedNames>' : '') + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>') });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: te.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>') });
  files.push({ name: 'xl/styles.xml', data: te.encode(styles) });
  return asFiles ? files : zipStore(files);
}

function buildLogXLSX(info, changes, lpRows, notes, toolVersion, asFiles) {
  var H = 1, P = info.prep || null;
  var sum = [[{ v: (info.label === 'REVISED' ? 'Revised' : 'Recovery') + ' Schedule - Change Log  (Version ' + info.versionTag + ')', s: 5 }], [{ v: 'Generated by Schedule Recovery and Revision Tool v' + toolVersion + ' on ' + info.generated, s: 4 }], []];
  var kv = [
    ['Source project ID', info.project], ['Recovery project ID (import as new project)', info.newProject], ['Version', info.versionTag],
    ['Data date (unchanged)', { d: info.dataDate }], ['Finish activity', info.endActivity],
    ['Finish before recovery', { d: info.finishBefore }], ['Target finish', { d: info.target + ' 00:00' }], ['Finish after recovery', { d: info.finishAfter }],
    ['Calendar days recovered', { f: 'INT(B9)-INT(B11)', s: 8 }], ['Target met?', { f: 'IF(INT(B11)<=INT(B10),"YES","NO")', s: 8 }],
    ['Recovery mode', info.mode], ['Longest-path activities before', info.lpBefore], ['Longest-path activities after', info.lpAfter],
    ['Parallel driving paths (before)', info.pathsBefore], ['Approved changes in this file', { f: "COUNTIF('Change Log'!B:B,\"Yes\")" }],
    ['  A - Longest-path recovery', { f: "COUNTIFS('Change Log'!B:B,\"Yes\",'Change Log'!D:D,\"A*\")" }],
    ['  B - Path protection', { f: "COUNTIFS('Change Log'!B:B,\"Yes\",'Change Log'!D:D,\"B*\")" }],
    ['P6 UDF holding change refs', 'Recovery ' + info.versionTag + ' Change Ref']
  ];
  kv.forEach(function (r) { sum.push([{ v: r[0], s: 2 }, typeof r[1] === 'object' ? Object.assign({ s: r[1].d ? 3 : (r[1].s || 2) }, r[1]) : { v: r[1], s: 2 }]); });
  if (info.targets && info.targets.length > 1) {
    sum.push([]); sum.push([{ v: 'Target milestones', s: 4 }]);
    sum.push([{ v: 'Milestone', s: 1 }, { v: 'Finish before / target / after', s: 1 }]);
    info.targets.forEach(function (t) { sum.push([{ v: t.code + ' - ' + t.name, s: 2 }, { v: t.before.substr(0, 10) + '  /  ' + t.target + '  /  ' + t.after.substr(0, 10), s: 2 }]); });
  }
  if (info.totalCost) { sum.push([]); sum.push([{ v: 'Estimated acceleration cost (approved changes, ' + (info.currency || '') + ')', s: 4 }, { f: "SUMIFS('Change Log'!AC:AC,'Change Log'!B:B,\"Yes\")", s: 8 }]); }
  sum.push([]); sum.push([{ v: 'Run type', s: 2 }, { v: info.label === 'REVISED' ? 'Revised schedule' + (info.revisedFinish ? ' - revised contract finish ' + info.revisedFinish : '') : 'Recovery schedule (contract finish unchanged)', s: 2 }]);
  sum.push([{ v: 'Extra workers at peak if all approved crew / shift measures overlap', s: 2 }, { f: "SUMIFS('Change Log'!V:V,'Change Log'!B:B,\"Yes\")", s: 2 }]);
  if (P) {
    sum.push([]); sum.push([{ v: 'Logic clean-up before recovery', s: 4 }]);
    [['Out-of-sequence relationships found', P.oosBefore], ['Links into work in progress relinked', P.relinked], ['History links rewritten to the actual sequence', P.asb.fixed], ['Reversed history links deleted', P.asb.deleted], ['Completed open starts tied from the project start', P.tied], ['Out of sequence remaining (see sheet)', P.oosAfterCount], ['Items waiting for your logic review', P.reviewCount],
      ['Finish in the file / before clean-up / after clean-up', P.finishFile.substr(0, 10) + '  /  ' + P.finishBefore.substr(0, 10) + '  /  ' + P.finishAfter.substr(0, 10)], ['Scope changes applied', P.scopeLog.length ? P.scopeLog.length + ' rows (see sheet)' : 'none']].forEach(function (r) { sum.push([{ v: r[0], s: 2 }, { v: r[1], s: 2 }]); });
  }
  if (info.align) {
    var AS = info.align, f2 = function (x) { return (Math.round(x * 100) / 100).toFixed(2) + '%'; };
    sum.push([]); sum.push([{ v: 'Planned = actual (guide step 7)', s: 4 }]);
    [['Restart at the data date (guide step 4)', !AS.rOn ? 'off' : !AS.rStat || !AS.rStat.found ? 'Every in-progress activity restarts at the data date' : AS.rStat.found + ' in-progress activities restarted after the data date: ' + AS.rStat.fixed + ' fixed by changing ' + AS.rStat.links + ' link(s)' + (AS.rStat.ties ? ' (' + AS.rStat.ties + ' FF+0 added)' : '') + '; ' + AS.rStat.still + ' still after the data date - see the sheet "Restart at data date"'],
     ['Remaining durations rounded to whole days (guide step 6)', !AS.roundOn ? 'off' : AS.rounded.length + ' in-progress activities' + (AS.roundedDown ? ' (' + AS.roundedDown + ' rounded down so the finish does not move)' : '')],
     ['In-progress activities by method (order ' + AS.order + ')', Object.keys(AS.cnt).map(function (k) { return k + ': ' + AS.cnt[k]; }).join(', ') || 'none'], ['Actual starts shifted by method C', AS.shifted.length + (AS.nBig ? ' (' + AS.nBig + ' large - review)' : '')],
      ['Completed activities', AS.completed ? 'Original duration and planned dates set to the actual ones' : 'Left as they are'], ['Programme planned % - before / after', f2(AS.prog0.pv) + ' / ' + f2(AS.prog1.pv)], ['Programme actual % - before / after', f2(AS.prog0.ev) + ' / ' + f2(AS.prog1.ev)],
      ['Planned minus actual (points) - before / after', (Math.abs(AS.prog0.pv - AS.prog0.ev) < 0.005 ? 0 : AS.prog0.pv - AS.prog0.ev).toFixed(2) + ' / ' + (Math.abs(AS.prog1.pv - AS.prog1.ev) < 0.005 ? 0 : AS.prog1.pv - AS.prog1.ev).toFixed(2) + (AS.prog1.weighted ? '' : '  (no budget in the file: activities weighted equally)')],
      ['Option D (split at the data date)', !AS.dOn ? 'off' : info.split ? info.split.n + ' activities split into Part 1 (completed) and Part 2 (not started)' + (info.split.skipped.length ? '; ' + info.split.skipped.length + ' not split (see sheet)' : '') + '; budget split by ' + ({ dur: 'duration', pct: "each activity's % complete type (earned value kept)", units: 'actual units' }[AS.dRes] || AS.dRes) + '; activities whose earned value changed: ' + info.split.evBad + '; links ' + (AS.dLinks === 'simple' ? 'all predecessors to Part 1, all successors to Part 2' : 'placed so that P6 dates do not change') + '; dates moved by the split: ' + info.split.moved : 'on - no activity qualified'],
      ['Finish before / after the alignment', AS.finishBefore + ' / ' + AS.finish]].forEach(function (r) { sum.push([{ v: r[0], s: 2 }, { v: r[1], s: 2 }]); });
  }
  if (info.validation) { sum.push([]); sum.push([{ v: 'Validation of the written XER', s: 4 }, { v: info.validation.every(function (r) { return r[2] === 'OK'; }) ? 'All checks OK' : info.validation.filter(function (r) { return r[2] !== 'OK'; }).length + ' check(s) need attention - see the Validation sheet', s: 2 }]); }
  if (info.holidayReport && info.holidayReport.length) { sum.push([]); sum.push([{ v: 'Holidays added to calendars', s: 4 }]); info.holidayReport.forEach(function (h) { sum.push([{ v: h.calendar + ' (' + h.days + ' days)', s: 2 }, { v: h.holidays.join('; '), s: 2 }]); }); }
  sum.push([]); sum.push([{ v: 'Settings used', s: 4 }]);
  Object.keys(info.settings).forEach(function (k) { sum.push([{ v: k, s: 2 }, { v: String(info.settings[k]), s: 2 }]); });
  if (info.narrative) { sum.push([]); sum.push([{ v: 'Recovery narrative', s: 4 }]); info.narrative.split(/\n+/).forEach(function (p) { sum.push([{ v: p, s: 2 }]); }); }
  var hdr = ['Ref', 'Approved', 'Longest path?', 'Category', 'Recovery lever', 'Change type', 'Activity ID (successor)', 'Activity name', 'Status', 'Predecessor ID', 'Predecessor name', 'WBS', 'Calendar', 'Original value', 'New value', 'Change (d)', 'Change (%)', 'Justification / recovery measure', 'Pre-condition / risk', 'Required action', 'Resources required', 'Extra workers', 'Responsible', 'Start before', 'Finish before', 'Start after', 'Finish after', 'Finish gain (cal. d)', 'Est. cost', 'vs last run', 'Change key'];
  var cl = [hdr.map(function (h) { return { v: h, s: H }; })];
  changes.forEach(function (c, i) {
    var r = i + 2, hl = c.onLP ? 6 : 2;
    cl.push([{ v: c.ref, s: hl }, { v: c.approved ? 'Yes' : 'No', s: hl }, { v: c.onLP ? 'Yes' : 'No', s: hl }, { v: c.category, s: 2 }, { v: c.lever, s: 2 }, { v: c.changeType, s: 2 },
      { v: c.actId, s: 2 }, { v: c.actName, s: 2 }, { v: c.status, s: 2 }, { v: c.predId, s: 2 }, { v: c.predName, s: 2 }, { v: c.wbs, s: 2 }, { v: c.calendar, s: 2 },
      { v: c.oldVal, s: 2 }, { v: c.newVal, s: 2 }, c.delta === '' ? { v: '', s: 2 } : { v: +c.delta, s: 2 }, c.pct === '' ? { v: '', s: 2 } : { v: +c.pct, s: 7 },
      { v: c.why, s: 2 }, { v: c.risk, s: 2 }, { v: c.action || '', s: 2 }, { v: c.resources || '', s: 2 }, { v: c.workers || 0, s: 2 }, { v: c.resp || '', s: 2 }, { d: c.bS }, { d: c.bF }, { d: c.aS }, { d: c.aF }, { f: 'IF(AND(Y' + r + '<>"",AA' + r + '<>""),INT(Y' + r + ')-INT(AA' + r + '),"")', s: 2 },
      { v: c.cost || 0, s: 2 }, { v: c.prevStatus || '', s: 2 }, { v: c.key || '', s: 2 }]);
  });
  var lph = ['Activity ID', 'Activity name', 'Status', 'Rem. dur. before (d)', 'Rem. dur. after (d)', 'Start before', 'Finish before', 'Start after', 'Finish after', 'Finish gain (cal. d)', 'On longest path after?', 'Change refs', 'Target milestone(s)'];
  var lw = [lph.map(function (h) { return { v: h, s: H }; })];
  lpRows.forEach(function (x, i) {
    var r = i + 2, hl = x.refs ? 6 : 2;
    lw.push([{ v: x.id, s: hl }, { v: x.name, s: hl }, { v: x.status, s: 2 }, { v: x.bDur, s: 2 }, { v: x.aDur, s: 2 }, { d: x.bS }, { d: x.bF }, { d: x.aS }, { d: x.aF }, { f: 'INT(G' + r + ')-INT(I' + r + ')', s: 2 }, { v: x.onAfter, s: 2 }, { v: x.refs, s: 2 }, { v: x.targets || '', s: 2 }]);
  });
  var hc = [['Check', 'Status', 'Value', 'Detail', 'Examples'].map(function (h) { return { v: h, s: H }; })];
  (info.health || []).forEach(function (c) { hc.push([{ v: c.title, s: 2 }, { v: String(c.status).toUpperCase(), s: c.status === 'fail' || c.status === 'warn' ? 6 : 2 }, { v: String(c.value), s: 2 }, { v: c.detail, s: 2 }, { v: (c.examples || []).join(', '), s: 2 }]); });
  var nt = [[{ v: 'Notes, assumptions and risks', s: 5 }], []];
  notes.forEach(function (n, i) { nt.push([{ v: i + 1, s: 2 }, { v: n, s: 2 }]); });
  var tbl = function (head, rows) { return [head.map(function (h) { return { v: h, s: H }; })].concat(rows.map(function (r) { return r.map(function (v) { return { v: v === undefined || v === null ? '' : v, s: r.bad ? 6 : 2 }; }); })); };
  var sheets = [
    { name: 'Summary', cols: [56, 70], rows: sum },
    { name: 'Change Log', cols: [10, 9, 9, 24, 28, 16, 24, 44, 11, 22, 34, 30, 22, 13, 13, 9, 9, 64, 40, 64, 26, 9, 22, 13, 13, 13, 13, 10, 12, 10, 40], rows: cl, freeze: 'H2', filter: true },
    { name: 'Longest Path Check', cols: [24, 60, 11, 11, 11, 13, 13, 13, 13, 10, 12, 30, 24], rows: lw, freeze: 'C2', filter: true }
  ];
  if (info.align) {
    var AG = info.align;
    sheets.push({ name: 'In-progress alignment', cols: [22, 40, 9, 10, 10, 9, 9, 9, 9, 9, 9, 8, 17, 17, 20, 50, 70], rows: tbl(ALIGN_HEAD, AG.rows), freeze: 'C2', filter: true });
    if (AG.rRows && AG.rRows.length) sheets.push({ name: 'Restart at data date', cols: [22, 40, 12, 22, 18, 26, 12, 90], rows: tbl(['Activity', 'Name', 'Gap before (d)', 'Predecessor', 'Link before', 'Link after', 'Gap after (d)', 'Result'], AG.rRows), freeze: 'C2', filter: true });
    if (AG.rounded && AG.rounded.length) sheets.push({ name: 'Remaining rounded', cols: [22, 44, 16, 16], rows: tbl(['Activity', 'Name', 'Remaining before (d)', 'Remaining after (d)'], AG.rounded), freeze: 'C2', filter: true });
    if (info.split) sheets.push({ name: 'Split activities (D)', cols: [22, 40, 24, 17, 17, 10, 24, 17, 17, 10, 12, 10, 14, 14, 60], rows: tbl(SPLIT_HEAD, splitRows(info.split)), freeze: 'C2', filter: true });
    sheets.push({ name: 'Original actual starts', cols: [22, 44, 18, 18, 14, 40], rows: tbl(['Activity', 'Name', 'Original actual start', 'New actual start', 'Shift (working days, + = later)', 'Flag'], AG.shifted.length ? AG.shifted.map(function (x) { return [x.code, x.name, x.from, x.to, x.mv, x.big ? 'Review - large shift of an as-built date' : '']; }) : [['none', '', '', '', '', '']]), freeze: 'A2' });
  }
  if (info.validation) sheets.push({ name: 'Validation', cols: [70, 9, 9, 110], rows: tbl(VALID_HEAD, info.validation.map(function (r) { var x = r.slice(); x.bad = r[2] !== 'OK'; return x; })), freeze: 'A2' });
  if (P) {
    sheets.push({ name: 'Logic clean-up', cols: [24, 40, 24, 40, 16, 34, 70, 34], rows: tbl(['Predecessor', 'Predecessor name', 'Successor', 'Successor name', 'Old relationship', 'New relationship', 'Reason', 'Group'], P.fixes.map(function (f) { return [f.pred, f.predName, f.succ, f.succName, f.old, f.nw, f.why, f.group]; })), freeze: 'A2', filter: true });
    if (P.reviewRows.length) sheets.push({ name: 'Logic review (pending)', cols: [7, 22, 24, 44, 12, 24, 24, 7, 7, 60, 30, 34], rows: tbl(REVIEW_HEAD.slice(0, 12), P.reviewRows), freeze: 'A2', filter: true });
    sheets.push({ name: 'Out-of-sequence remaining', cols: [22, 36, 12, 22, 36, 12, 10, 40, 40, 44, 60], rows: tbl(OOS_HEAD, P.oosAfter), freeze: 'A2', filter: true });
    var sc = []; (P.compare || []).forEach(function (x) { sc.push(['Previous XER: ' + x[0], x[1], x[2], x[3], x[4] || '']); }); P.scopeLog.forEach(function (x) { sc.push(['Excel list: ' + x[0], x[1], x[2], x[3], x[4]]); });
    if (sc.length) sheets.push({ name: 'Scope changes', cols: [26, 26, 44, 90, 40], rows: tbl(['Action', 'Activity', 'Name', 'Result', 'Reason'], sc), freeze: 'A2', filter: true });
  }
  sheets.push({ name: 'Health Check', cols: [52, 9, 10, 70, 50], rows: hc, freeze: 'A2', filter: true });
  sheets.push({ name: 'Notes & Risks', cols: [6, 120], rows: nt });
  return buildXLSX(sheets, asFiles);
}

/* ======================= analysis helpers for UI ========================== */
function countPaths(M, lp, end) {
  // number of distinct driving paths ending at `end` (capped)
  var memo = new Map();
  var dr = new Map(); lp.drel.forEach(function (j) { var s = M.rSucc[j]; if (!dr.has(s)) dr.set(s, []); dr.get(s).push(M.rPred[j]); });
  var order = M.order, cnt = new Float64Array(M.n);
  for (var i = 0; i < order.length; i++) {
    var k = order[i]; if (!lp.set[k]) continue;
    var ps = dr.get(k); if (!ps) { cnt[k] = 1; continue; }
    var c = 0; ps.forEach(function (p) { c += cnt[p]; }); cnt[k] = Math.min(c, 1e15);
  }
  var merges = 0; dr.forEach(function (v) { if (new Set(v).size > 1) merges++; });
  return { paths: cnt[end], merges: merges };
}

/* longest-path rows (all targets) with before/after dates - for the Gantt and the log */
function lpRowsFor(rec, changes) {
  var M = rec.M; M.run();
  var after = new Uint8Array(M.n), tgtOf = {};
  rec.targets.forEach(function (t) { var lp = M.longestPath(t.end); for (var k = 0; k < M.n; k++) { if (lp.set[k]) after[k] = 1; if (t.lp0[k] || lp.set[k]) (tgtOf[k] = tgtOf[k] || []).push(M.code[t.end]); } });
  var refs = new Map();
  (changes || []).forEach(function (c) { if (!c.approved) return; var k = c.kind === 'rel' ? M.rSucc[c.j] : c.k; if (!refs.has(k)) refs.set(k, []); refs.get(k).push(c.ref); });
  var rows = [];
  for (var k = 0; k < M.n; k++) if (rec.lpAll[k] || after[k]) rows.push(k);
  rows.sort(function (a, b) { return rec.baseES ? rec.baseES[a] - rec.baseES[b] : 0; });
  return rows.map(function (k) {
    var dh = M.cals[M.cal[k]].dayHrs * 60;
    return { id: M.code[k] + (rec.lpAll[k] ? '' : '  (NEW)'), name: M.name[k], status: ['Not started', 'In progress', 'Complete'][M.status[k]], bDur: fmtNum(M.rem0[k] / dh), aDur: fmtNum(M.rem[k] / dh),
      bS: m2t(rec.baseES[k]), bF: m2t(rec.baseEF2[k]), aS: m2t(M.ES[k]), aF: m2t(M.EF[k]), onAfter: after[k] ? 'Yes' : 'No', refs: (refs.get(k) || []).join('; '), targets: (tgtOf[k] || []).join(', '), mile: M.type[k] === 'TT_FinMile' || M.type[k] === 'TT_Mile' };
  });
}

/* v2.6: dates of the original (approved) baseline - read from the baseline XER as P6 wrote them.
   Milestones: early finish (start milestones: early start); falls back to the planned dates. */
function readBaseline(buf) {
  var xr = parseXER(buf), T = xr.tables, TT = T.TASK, P = T.PROJECT; if (!TT || !P) throw new Error('This does not look like a P6 XER (TASK or PROJECT table missing).');
  var ti = TT.idx, pi = P.idx, p = P.rows[0], ms = {}, n = 0, fin = '', g = function (r, f) { return ti[f] !== undefined ? r[ti[f]] || '' : ''; };
  TT.rows.forEach(function (r) {
    var ty = g(r, 'task_type'); if (ty === 'TT_LOE' || ty === 'TT_WBS') return;
    var st = g(r, 'status_code'), f = st === 'TK_Complete' ? g(r, 'act_end_date') : (g(r, 'early_end_date') || g(r, 'target_end_date')), s = st !== 'TK_NotStart' ? g(r, 'act_start_date') : (g(r, 'early_start_date') || g(r, 'target_start_date'));
    if (f && f > fin) fin = f;
    if (ty === 'TT_Mile' || ty === 'TT_FinMile') { ms[g(r, 'task_code')] = { name: g(r, 'task_name'), date: (ty === 'TT_Mile' ? s || f : f || s).substr(0, 16) }; n++; }
  });
  return { project: p[pi.proj_short_name] || '', dataDate: (p[pi.last_recalc_date] || '').substr(0, 16), mustFinish: (pi.plan_end_date !== undefined ? p[pi.plan_end_date] || '' : '').substr(0, 16), finish: fin.substr(0, 16), milestones: ms, count: n };
}

/* ===== SECTION: v2.0 preparation - scope changes, logic clean-up, logic review, validation =====
   Everything here works on the XER tables and produces a new XER + a fresh Model, so the scheduling
   engine and the optimiser always run on clean logic. Ported from the Schedule Revision and Recovery
   Tool v0.7 (as-built logic correction, open ends, logic review, scope changes, re-read validation). */
var ST_NAME = ['Not started', 'In progress', 'Completed'], TY = ['FS', 'SS', 'FF', 'SF'];
function cloneTable(t) { return { name: t.name, fields: t.fields.slice(), idx: Object.assign({}, t.idx), rows: t.rows.map(function (r) { return r.slice(); }) }; }
function cloneXR(xr, names) {
  var tables = Object.assign({}, xr.tables);
  names.forEach(function (n) { if (tables[n]) tables[n] = cloneTable(tables[n]); });
  return { order: xr.order.map(function (o) { return o.table ? { table: tables[o.table.name] } : o; }), tables: tables };
}
function prepDefaults() { return { oosMode: 'ssff', asBuilt: true, tieStart: true, logicMode: 'file' }; }
/* build a Model with the scheduling choices of this session (logic mode, SS-lag basis, holiday edits) */
function makeModel(xr, mo, from) {
  var M = new Model(xr);
  if (mo) {
    if (mo.lagFromActual !== undefined) M.lagFromActual = mo.lagFromActual;
    if (mo.logicMode === 'retained') M.retainedLogic = true; else if (mo.logicMode === 'override') M.retainedLogic = false;
  }
  if (from && from.calEdits) {
    M.calEdits = from.calEdits; M.holidayReport = from.holidayReport;
    Object.keys(from.calEdits).forEach(function (id) { if (from.cals[id]) M.cals[id] = from.cals[id]; });
  }
  M.lastValid = false; M.run(true);
  return M;
}

/* ---------- relationship graph (all relationships between scheduled activities, completed ones included) ---------- */
function Graph(M) {
  var T = M.xr.tables, PT = T.TASKPRED, pi = PT.idx, n = M.n;
  this.M = M; this.rels = []; this.other = 0;
  this.sched = new Uint8Array(n);
  for (var k = 0; k < n; k++) this.sched[k] = (M.type[k] === 'TT_LOE' || M.type[k] === 'TT_WBS') ? 0 : 1;
  for (var j = 0; j < PT.rows.length; j++) {
    var r = PT.rows[j], p = M.idxOf.get(r[pi.pred_task_id]), s = M.idxOf.get(r[pi.task_id]);
    if (p === undefined || s === undefined || !this.sched[p] || !this.sched[s]) { this.other++; continue; }
    var t = TYPE_CODE[r[pi.pred_type]]; if (t === undefined) t = 0;
    var lag = Math.round(parseFloat(r[pi.lag_hr_cnt] || '0') * 60);
    this.rels.push({ row: j, p: p, s: s, t: t, lag: lag, t0: t, lag0: lag, del: false });
  }
  var W = T.PROJWBS; this.parent = new Map();
  if (W) W.rows.forEach(function (w) { this.parent.set(w[W.idx.wbs_id], w[W.idx.parent_wbs_id]); }, this);
  this.reindex();
}
Graph.prototype.reindex = function () {
  var n = this.M.n; this.preds = new Array(n); this.succs = new Array(n);
  for (var k = 0; k < n; k++) { this.preds[k] = []; this.succs[k] = []; }
  this.rels = this.rels.filter(function (r) { return !r.del || r.row >= 0; });
  for (var i = 0; i < this.rels.length; i++) { var r = this.rels[i]; if (r.del) continue; this.preds[r.s].push(r); this.succs[r.p].push(r); }
};
Graph.prototype.add = function (p, s, t, lag) { var r = { row: -1, p: p, s: s, t: t, lag: lag, t0: -1, lag0: 0, del: false }; this.rels.push(r); this.preds[s].push(r); this.succs[p].push(r); return r; };
Graph.prototype.remove = function (r) { r.del = true; this.preds[r.s] = this.preds[r.s].filter(function (x) { return x !== r; }); this.succs[r.p] = this.succs[r.p].filter(function (x) { return x !== r; }); };
Graph.prototype.lagCal = function (r) { var M = this.M, m = M.lagCalMode; if (m === 'rcal_24Hour') return null; return M.cals[M.calCur[m === 'rcal_Successor' ? r.s : r.p]]; };
Graph.prototype.dayMin = function (r) { var c = this.lagCal(r) || this.M.cals[this.M.calCur[r.p]]; return c.dayHrs * 60; };
Graph.prototype.addLag = function (t, r) { var k = r.lag; if (!k) return t; var c = this.lagCal(r); if (!c) return t + k; return k > 0 ? c.atEnd(c.cum(t) + k) : c.atStart(Math.max(0, c.cum(t) + k)); };
Graph.prototype.wd = function (r, a, b) { var c = this.lagCal(r) || this.M.cals[this.M.calCur[r.p]]; return (c.cum(b) - c.cum(a)) / 60 / c.dayHrs; };
Graph.prototype.txt = function (t, lag, r) { var d = fmtNum(lag / this.dayMin(r)); return TY[t] + (lag ? (lag > 0 ? '+' : '') + d : ''); };
Graph.prototype.has = function (p, s, t, not) { return this.preds[s].some(function (x) { return x.p === p && x.t === t && x !== not; }); };
Graph.prototype.reaches = function (from, to) { // is `to` reachable from `from` through successors
  if (from === to) return true; var seen = new Set([from]), st = [from];
  while (st.length) { var k = st.pop(), S = this.succs[k]; for (var i = 0; i < S.length; i++) { var q = S[i].s; if (q === to) return true; if (!seen.has(q)) { seen.add(q); st.push(q); } } }
  return false;
};
/* every relationship whose successor has started although the logic was not followed on site */
Graph.prototype.oosScan = function () {
  var M = this.M, out = [];
  for (var i = 0; i < this.rels.length; i++) {
    var r = this.rels[i]; if (r.del) continue;
    var a = r.s, p = r.p, issue = null, ai = M.actStart[a], fi = M.actEnd[a], pai = M.actStart[p], pfi = M.actEnd[p];
    if (M.status[a] === NS || ai === null) continue;
    if (r.t === FS) { if (M.status[p] !== CMP) issue = pai === null ? 'successor started, predecessor not started' : 'successor started, predecessor not finished'; else if (pfi !== null && ai < this.addLag(pfi, r)) issue = 'successor started before predecessor finished (+lag)'; }
    else if (r.t === SS) { if (pai === null) issue = 'successor started, SS predecessor not started'; else if (ai < this.addLag(pai, r)) issue = 'successor started before predecessor start + SS lag'; }
    else if (r.t === FF && M.status[a] === CMP) { if (M.status[p] !== CMP) issue = 'successor finished, FF predecessor not finished'; else if (pfi !== null && fi !== null && fi < this.addLag(pfi, r)) issue = 'successor finished before predecessor finish + FF lag'; }
    else if (r.t === SF && M.status[a] === CMP && pai === null) issue = 'successor finished, SF predecessor not started';
    if (issue) out.push({ r: r, p: p, a: a, issue: issue, type0: this.txt(r.t, r.lag, r) });
  }
  return out;
};
Graph.prototype.fix = function (log, r, old, nw, why, group) { var M = this.M; log.push({ pred: M.code[r.p], succ: M.code[r.s], predName: M.name[r.p], succName: M.name[r.s], old: old, nw: nw, why: why, group: group }); };
/* links into work in progress: FS -> SS+0 with FF+0 (or FF+0 when the successor started first); SS lag reduced to what happened */
Graph.prototype.relinkInProgress = function (mode, log) {
  var M = this.M, G = this, n = 0;
  if (mode === 'keep') return 0;
  this.oosScan().forEach(function (o) {
    var r = o.r, p = o.p, a = o.a; if (M.status[a] !== ACT || r.del) return;
    var pai = M.actStart[p], ai = M.actStart[a], hasFF = G.has(p, a, FF, r), grp = 'Out of sequence - work in progress';
    if (r.t === FS) {
      if (mode === 'ss') { r.t = SS; r.lag = 0; G.fix(log, r, o.type0, 'SS+0', o.issue, grp); }
      else if (pai !== null && pai <= ai) { r.t = SS; r.lag = 0; if (!hasFF) G.add(p, a, FF, 0); G.fix(log, r, o.type0, 'SS+0 and FF+0', o.issue, grp); }
      else if (hasFF) { G.remove(r); G.fix(log, r, o.type0, 'removed (FF kept)', o.issue, grp); }
      else { r.t = FF; r.lag = 0; G.fix(log, r, o.type0, 'FF+0', o.issue + ' - the successor started first, so only the finish is linked', grp); }
      n++;
    } else if (r.t === SS) {
      if (pai !== null && pai <= ai) { var nl = Math.max(0, Math.floor(G.wd(r, pai, ai) * 10) / 10); r.lag = Math.round(nl * G.dayMin(r)); G.fix(log, r, o.type0, 'SS+' + fmtNum(nl), o.issue + ' - SS lag reduced to what happened', grp); }
      else if (hasFF) { G.remove(r); G.fix(log, r, o.type0, 'removed (FF kept)', o.issue, grp); }
      else { r.t = FF; r.lag = 0; G.fix(log, r, o.type0, 'FF+0', o.issue + ' - the successor started first, so only the finish is linked', grp); }
      n++;
    }
  });
  return n;
};
/* history: links into completed activities are rewritten to what happened, or deleted when the order was reversed */
Graph.prototype.asBuilt = function (log) {
  var M = this.M, G = this, out = { fixed: 0, deleted: 0, kept: [], gone: [] }, grp = 'Out of sequence - completed work (history)';
  this.oosScan().forEach(function (o) {
    var r = o.r, p = o.p, a = o.a; if (M.status[a] !== CMP || r.del) return;
    var ps = M.actStart[p], pf = M.status[p] === CMP ? M.actEnd[p] : null, as = M.actStart[a], af = M.actEnd[a]; if (as === null || af === null) return;
    var lagS = function (x) { return Math.max(0, Math.floor(G.wd(r, x, as) * 10) / 10); }, lagF = function (x) { return Math.max(0, Math.floor(G.wd(r, x, af) * 10) / 10); };
    var nw = null, extra = null;
    if (ps !== null && as >= ps && pf !== null && af >= pf) {
      if (r.t === FS && as >= pf) nw = [FS, lagS(pf)];
      else if (r.t === FF) nw = [FF, lagF(pf)];
      else { nw = [SS, lagS(ps)]; if (r.t === FS && !G.has(p, a, FF, r)) extra = lagF(pf); }
    } else if (ps !== null && as >= ps) nw = [SS, lagS(ps)];
    else if (ps !== null && pf !== null && as < ps && af >= pf) nw = [FF, lagF(pf)];
    if (nw) {
      var dm = G.dayMin(r); r.t = nw[0]; r.lag = Math.round(nw[1] * dm); var txt = TY[nw[0]] + '+' + fmtNum(nw[1]);
      if (extra !== null) { G.add(p, a, FF, Math.round(extra * dm)); txt += ' and FF+' + fmtNum(extra); }
      out.fixed++; G.fix(log, r, o.type0, txt, o.issue + ' - rewritten to the actual sequence', grp);
    } else {   // v3.3: no relationship type can describe it (e.g. predecessor not started, successor completed) - an update error or an invalid link: deleted;
               // an open end it leaves goes to the logic review with a recommendation, for the user to decide (no automatic tie)
      G.remove(r); out.deleted++; out.gone.push({ p: M.code[p], a: M.code[a], txt: M.code[p] + ' -> ' + M.code[a] + ' ' + o.type0 });
      G.fix(log, r, o.type0, 'deleted', o.issue + ' - no relationship type can describe it (check the progress or the relationship); an open end left by this goes to the logic review', grp);
    }
  });
  return out;
};
/* one relationship per predecessor / successor / type (smallest lag kept) */
Graph.prototype.dedupe = function (log) {
  var m = new Map(), G = this, n = 0;
  this.rels.forEach(function (r) {
    if (r.del) return; var k = r.p + '>' + r.s + ':' + r.t, x = m.get(k); if (!x) { m.set(k, r); return; }
    var keep = x.lag <= r.lag ? x : r, gone = keep === x ? r : x; m.set(k, keep); n++;
    G.fix(log, gone, G.txt(gone.t, gone.lag, gone), 'merged into ' + G.txt(keep.t, keep.lag, keep), 'duplicate relationship after the clean-up', 'Duplicate'); G.remove(gone);
  });
  return n;
};
Graph.prototype.projEnds = function () {
  var M = this.M, start = -1, finish = -1, re1 = /start|commence/i, re2 = /finish|completion/i;
  var t0 = function (k) { return M.actStart[k] !== null ? M.actStart[k] : (M.ES[k] || 0); };
  for (var k = 0; k < M.n; k++) {
    if (!this.sched[k]) continue; var ms = M.type[k] === 'TT_Mile' || M.type[k] === 'TT_FinMile';
    if (!this.preds[k].length && ms && (start < 0 || t0(k) < t0(start) || (re1.test(M.name[k]) && !re1.test(M.name[start])))) start = k;
    if (!this.succs[k].length && M.type[k] === 'TT_FinMile' && (finish < 0 || M.EF[k] > M.EF[finish] || (re2.test(M.name[k]) && !re2.test(M.name[finish])))) finish = k;
  }
  return { start: start, finish: finish };
};
/* open ends and dangling logic: completed open starts are tied from the project start; the rest goes to the logic review */
Graph.prototype.openEnds = function (cfg, log, kept, gone) {
  var M = this.M, G = this, pe = this.projEnds(), start = pe.start, finish = pe.finish, review = [], n = M.n, k, b, best;
  /* v3.3: open ends left by a deleted invalid link (no relationship type fits the actual dates) are listed first, for the user to decide */
  var goneP = new Map(), goneS = new Map(); (gone || []).forEach(function (g) { goneP.set(g.p, (goneP.get(g.p) ? goneP.get(g.p) + '; ' : '') + g.txt); goneS.set(g.a, (goneS.get(g.a) ? goneS.get(g.a) + '; ' : '') + g.txt); });
  var DEL = 'Invalid link deleted - ';
  var area = function (k) { var w = M.wbs[k]; return G.parent.has(w) ? G.parent.get(w) : w; };
  var same = function (x, y) { return M.wbs[x] === M.wbs[y] || area(x) === area(y); };
  var byArea = new Map(); for (k = 0; k < n; k++) if (G.sched[k]) { var ak = area(k); if (!byArea.has(ak)) byArea.set(ak, []); byArea.get(ak).push(k); }
  var cand = function (a) { return byArea.get(area(a)) || []; };
  var rec = function (p, q, t, why) { return { p: p, q: q, type: t, lag: 0, why: why }; };
  var nextNS = function (a) { var bst = -1; cand(a).forEach(function (b) { if (b === a || M.status[b] !== NS || !same(a, b) || M.ES[b] < M.EF[a] || b === finish) return; if (bst < 0 || M.ES[b] < M.ES[bst]) bst = b; }); if (bst >= 0 && G.reaches(bst, a)) bst = -1; return bst; };
  for (k = 0; k < n; k++) {
    if (!G.sched[k] || k === start || k === finish) continue;
    var noP = !G.preds[k].length, noS = !G.succs[k].length;
    var gS = goneS.get(M.code[k]), gP = goneP.get(M.code[k]), ty4 = -1;
    if (noP && M.status[k] === CMP && start >= 0 && (cfg.tieStart !== false || gS)) {
      var sf = M.actEnd[start] !== null ? M.actEnd[start] : M.EF[start], ss = M.actStart[start] !== null ? M.actStart[start] : M.ES[start], ai = M.actStart[k], fi = M.actEnd[k];
      var ty = ai !== null && ai >= sf ? FS : ai !== null && ai >= ss ? SS : fi !== null && fi >= sf ? FF : -1;
      if (ty >= 0 && !gS) { var nr = G.add(start, k, ty, 0); G.fix(log, nr, 'none', TY[ty] + '+0 (new)', 'completed activity without predecessor - tied from the project start', 'Open end'); continue; }
      ty4 = ty;
    }
    if (noP) {
      best = -1; cand(k).forEach(function (b) { if (b === k || !same(k, b) || M.EF[b] > M.ES[k]) return; if (best < 0 || M.EF[b] > M.EF[best]) best = b; });
      if (best >= 0 && G.reaches(k, best)) best = -1;
      if (gS && ty4 >= 0) review.push({ kind: DEL + 'no predecessor', a: k, first: 1, rec: rec(start, k, ty4, 'deleted: ' + gS + ' (the predecessor has not started but this activity is complete). This completed activity now has no predecessor; recommended: tie it from the project start with the type its actual dates allow'), alt: best >= 0 ? 'FS+0 from ' + M.code[best] + ' (same WBS area)' : '' });
      else if (gS) review.push({ kind: DEL + 'no predecessor', a: k, first: 1, rec: best >= 0 ? rec(best, k, FS, 'deleted: ' + gS + '. Recommended: the latest-finishing activity in the same WBS area before this activity starts') : (start >= 0 ? rec(start, k, FS, 'deleted: ' + gS + '. Recommended: tie from the project start') : null), alt: '' });
      else review.push({ kind: 'No predecessor', a: k, rec: best >= 0 ? rec(best, k, FS, 'latest-finishing activity in the same WBS area before this activity starts') : (start >= 0 ? rec(start, k, FS, 'no suitable activity in the same WBS area; tie from the project start') : null), alt: start >= 0 && best >= 0 ? 'FS+0 from ' + M.code[start] + ' (project start)' : '' });
    }
    if (noS) {
      best = nextNS(k);
      if (gP) review.push({ kind: DEL + 'no successor', a: k, first: 1, rec: best >= 0 ? rec(k, best, FS, 'deleted: ' + gP + ' (this activity has not started but its successor is complete). Recommended: the earliest-starting activity in the same WBS area after this activity finishes') : (finish >= 0 ? rec(k, finish, FS, 'deleted: ' + gP + '. No suitable activity in the same WBS area; recommended: tie to the project finish') : null), alt: finish >= 0 && best >= 0 ? 'FS+0 to ' + M.code[finish] + ' (project finish)' : '' });
      else review.push({ kind: 'No successor', a: k, rec: best >= 0 ? rec(k, best, FS, 'earliest-starting activity in the same WBS area after this activity finishes') : (finish >= 0 ? rec(k, finish, FS, 'no suitable activity in the same WBS area; tie to the project finish') : null), alt: finish >= 0 && best >= 0 ? 'FS+0 to ' + M.code[finish] + ' (project finish)' : '' });
    }
  }
  (kept || []).forEach(function (o) {
    if (o.r.del) return; var p = o.p; best = nextNS(p); var tgt = best >= 0 ? best : finish;
    review.push({ kind: 'Reversed link kept', a: p, old: o, rec: tgt >= 0 ? rec(p, tgt, FS, "'" + M.code[o.a] + "' finished before '" + M.code[p] + "', so the link " + o.type0 + " is out of sequence; it is the predecessor's only successor. Accepting replaces it with this link") : null, alt: finish >= 0 && best >= 0 ? 'FS+0 to ' + M.code[finish] + ' (project finish)' : '' });
  });
  for (k = 0; k < n; k++) {
    if (!G.sched[k] || M.status[k] === CMP || k === start || k === finish) continue;
    var P = G.preds[k], S = G.succs[k];
    if (M.status[k] === NS && M.type[k] !== 'TT_FinMile' && P.length && !P.some(function (r) { return r.t === FS || r.t === SS; })) {
      var fp = P.filter(function (r) { return r.t === FF; }).map(function (r) { return r.p; }).sort(function (x, y) { return M.EF[y] - M.EF[x]; })[0];
      if (fp !== undefined && !G.has(fp, k, SS)) review.push({ kind: 'Dangling start', a: k, rec: rec(fp, k, SS, 'the start has no FS/SS predecessor; add SS+0 from the same predecessor that drives its finish'), alt: 'FS+0 from ' + M.code[fp] });
    }
    if (M.type[k] !== 'TT_Mile' && S.length && !S.some(function (r) { return r.t === FS || r.t === FF; })) {
      var q = S.filter(function (r) { return r.t === SS; }).map(function (r) { return r.s; }).filter(function (x) { return M.status[x] !== CMP; }).sort(function (x, y) { return M.ES[x] - M.ES[y]; })[0];
      if (q !== undefined) { if (!G.has(k, q, FF)) review.push({ kind: 'Dangling finish', a: k, rec: rec(k, q, FF, 'the finish drives nothing; add FF+0 to the same successor its start drives'), alt: 'FS+0 to ' + M.code[q] }); }
      else { best = nextNS(k); var tg = best >= 0 ? best : finish; if (tg >= 0) review.push({ kind: 'Dangling finish', a: k, rec: rec(k, tg, FS, 'the finish drives nothing and its SS successors are already complete; link the finish to the next not-started activity in the same WBS area' + (best >= 0 ? '' : ' (none found: project finish)')), alt: finish >= 0 && best >= 0 ? 'FS+0 to ' + M.code[finish] + ' (project finish)' : '' }); }
    }
  }
  return review.filter(function (x) { return x.first; }).concat(review.filter(function (x) { return !x.first; }));   // v3.3: the deleted-link open ends first
};
var REVIEW_HEAD = ['Item #', 'Issue', 'Activity ID', 'Activity name', 'Status', 'Recommended predecessor', 'Recommended successor', 'Type', 'Lag (d)', 'Why', 'Alternative', 'Link removed if accepted', 'Decision (Accept / Reject / Edit)', 'Your predecessor (if Edit)', 'Your successor (if Edit)', 'Your type (if Edit)', 'Your lag d (if Edit)', 'Comment'];
function reviewRows(M, review) {
  return review.map(function (x, i) { var r = x.rec; return [i + 1, x.kind, M.code[x.a], M.name[x.a], ST_NAME[M.status[x.a]], r ? M.code[r.p] : '', r ? M.code[r.q] : '', r ? TY[r.type] : '', r ? r.lag : '', r ? r.why : 'no recommendation', x.alt || '', x.old ? M.code[x.old.p] + ' -> ' + M.code[x.old.a] + ' ' + TY[x.old.r.t] : '']; });
}
/* decisions from the reviewed workbook: [{item, issue, act, decision, pred, succ, type, lag, remove}] */
Graph.prototype.applyReview = function (decisions, log) {
  var M = this.M, G = this, res = { added: 0, rejected: 0, existing: 0, invalid: [] };
  (decisions || []).forEach(function (d) {
    var dec = String(d.decision || '').trim().toLowerCase(); if (!dec) return; if (dec.indexOf('rej') === 0) { res.rejected++; return; }
    var p = M.byCode.get(String(d.pred || '').trim()), q = M.byCode.get(String(d.succ || '').trim()), tn = String(d.type || 'FS').trim().toUpperCase(), ty = TY.indexOf(tn), lagD = parseFloat(d.lag) || 0, why = '';
    if (p === undefined || q === undefined || !G.sched[p] || !G.sched[q]) why = 'activity ID not found';
    else if (ty < 0) why = 'invalid type';
    else if (p === q) why = 'same activity';
    else if (G.has(p, q, ty)) { res.existing++; return; }
    else if (G.reaches(q, p)) why = 'would create a loop';
    else {
      var qa = M.actStart[q], pa = M.actStart[p], pf = M.actEnd[p], qf = M.actEnd[q];
      if (qa !== null && ((ty === FS && (M.status[p] !== CMP || qa < pf)) || (ty === SS && (pa === null || qa < pa)) || (ty === FF && M.status[q] === CMP && (M.status[p] !== CMP || qf < pf)))) why = 'would be out of sequence with the actual dates';
    }
    if (why) { res.invalid.push({ item: d.item, pred: d.pred, succ: d.succ, type: tn, why: why }); return; }
    var mm = /^(\S+)\s*->\s*(\S+)\s+(FS|SS|FF|SF)/.exec(String(d.remove || ''));
    if (mm) { var op = M.byCode.get(mm[1]), oq = M.byCode.get(mm[2]), ot = TY.indexOf(mm[3]); if (op !== undefined && oq !== undefined) G.preds[oq].slice().forEach(function (x) { if (x.p === op && x.t === ot) { G.fix(log, x, mm[3], 'deleted (logic review)', d.issue || 'logic review', 'Logic review'); G.remove(x); } }); }
    var nr = G.add(p, q, ty, 0); nr.lag = Math.round(lagD * G.dayMin(nr)); res.added++;
    G.fix(log, nr, 'none', tn + '+' + fmtNum(lagD) + ' (new, from your logic review)', d.issue || 'logic review', 'Logic review');
  });
  return res;
};
/* write the graph back into a copy of the XER */
Graph.prototype.toXER = function () {
  var M = this.M, xr = cloneXR(M.xr, ['TASKPRED']), PT = xr.tables.TASKPRED, pi = PT.idx, drop = new Set(), nid = 0, changed = 0;
  PT.rows.forEach(function (r) { nid = Math.max(nid, +r[pi.task_pred_id] || 0); });
  this.rels.forEach(function (r) {
    if (r.row >= 0) {
      if (r.del) { drop.add(r.row); changed++; return; }
      if (r.t !== r.t0 || r.lag !== r.lag0) { var row = PT.rows[r.row]; row[pi.pred_type] = TYPE_NAME[r.t]; row[pi.lag_hr_cnt] = numStr(r.lag / 60); changed++; }
    } else if (!r.del) {
      var nr = PT.fields.map(function () { return ''; });
      nr[pi.task_pred_id] = String(++nid); nr[pi.task_id] = M.taskId[r.s]; nr[pi.pred_task_id] = M.taskId[r.p]; nr[pi.proj_id] = M.projId; if (pi.pred_proj_id !== undefined) nr[pi.pred_proj_id] = M.projId;
      nr[pi.pred_type] = TYPE_NAME[r.t]; nr[pi.lag_hr_cnt] = numStr(r.lag / 60); PT.rows.push(nr); changed++;
    }
  });
  if (drop.size) PT.rows = PT.rows.filter(function (r, i) { return !drop.has(i); });
  return { xr: xr, changed: changed };
};

/* ---------- validation of a schedule (used on the cleaned model and on the written XER, re-read from its bytes) ---------- */
var VALID_HEAD = ['Check', 'Count', 'Result', 'Examples'];
function validateXR(xr, mo, expectFinish, endCode) {
  var out = [], add = function (chk, n, ex, ok) { out.push([chk, n, ok ? 'OK' : 'Check', ex || '']); };
  var T = xr.tables, PT = T.TASKPRED, pi = PT.idx, TT = T.TASK, all = new Set(), bad = 0, badT = 0, self = 0, dup = 0, exd = [], seen = new Set(), codeOf = new Map();
  TT.rows.forEach(function (r) { all.add(r[TT.idx.task_id]); codeOf.set(r[TT.idx.task_id], r[TT.idx.task_code]); });
  PT.rows.forEach(function (r) {
    var a = r[pi.task_id], p = r[pi.pred_task_id]; if (!all.has(a) || !all.has(p)) { bad++; return; }
    if (!/^PR_(FS|SS|FF|SF)$/.test(r[pi.pred_type])) badT++; if (a === p) self++;
    var k = p + '>' + a + ':' + r[pi.pred_type]; if (seen.has(k)) { dup++; if (exd.length < 5) exd.push(codeOf.get(p) + ' -> ' + codeOf.get(a) + ' ' + r[pi.pred_type].substr(3)); } seen.add(k);
  });
  add('Relationships pointing to a missing activity', bad, '', bad === 0); add('Invalid relationship types', badT, '', badT === 0); add('Self relationships', self, '', self === 0); add('Duplicate relationships', dup, exd.join('; '), dup === 0);
  var M;
  try { M = makeModel(xr, mo); } catch (e) { add('Logic loops', 1, e.message, false); return { rows: out, ok: false }; }
  add('Logic loops', 0, '', true);
  var G = new Graph(M), oo = G.oosScan(), oA = oo.filter(function (o) { return M.status[o.a] !== CMP; }), oC = oo.filter(function (o) { return M.status[o.a] === CMP; });
  var ex5 = function (L) { return L.slice(0, 5).map(function (o) { return M.code[o.p] + ' -> ' + M.code[o.a] + ' ' + o.type0; }).join('; '); };
  add('Out of sequence - successor in progress', oA.length, ex5(oA), oA.length === 0);
  add('Out of sequence - successor completed (history)', oC.length, ex5(oC), oC.length === 0);
  var pe = G.projEnds(), noP = [], noS = [], dS = 0, dF = 0;
  for (var k = 0; k < M.n; k++) {
    if (!G.sched[k]) continue;
    if (!G.preds[k].length && k !== pe.start) noP.push(M.code[k]); if (!G.succs[k].length && k !== pe.finish) noS.push(M.code[k]);
    if (M.status[k] === CMP) continue; var P = G.preds[k], S = G.succs[k];
    if (M.status[k] === NS && M.type[k] !== 'TT_FinMile' && P.length && !P.some(function (r) { return r.t === FS || r.t === SS; })) dS++;
    if (M.type[k] !== 'TT_Mile' && S.length && !S.some(function (r) { return r.t === FS || r.t === FF; })) dF++;
  }
  add('Open start (no predecessor) other than the project start' + (pe.start >= 0 ? ' (' + M.code[pe.start] + ')' : ''), noP.length, noP.slice(0, 8).join(', '), noP.length === 0);
  add('Open end (no successor) other than the project finish' + (pe.finish >= 0 ? ' (' + M.code[pe.finish] + ')' : ''), noS.length, noS.slice(0, 8).join(', '), noS.length === 0);
  add('Dangling start on not-started work (only FF/SF predecessors)', dS, '', dS === 0); add('Dangling finish on unfinished work (only SS/SF successors)', dF, '', dF === 0);
  if (endCode !== undefined) {
    var e = M.byCode.get(endCode), fin = e !== undefined ? m2t(M.EF[e]) : '';
    if (expectFinish) add('Finish after re-reading the written file equals the tool result', fin === expectFinish ? 0 : 1, 'file ' + fin + ' / tool ' + expectFinish, fin === expectFinish);
    else add('Forecast finish (' + endCode + ')', 0, fin, true);
  }
  return { rows: out, ok: out.every(function (r) { return r[2] === 'OK'; }), M: M, G: G };
}
/* what is still out of sequence, with the action needed */
var OOS_HEAD = ['Predecessor', 'Predecessor name', 'Predecessor status', 'Successor', 'Successor name', 'Successor status', 'Relationship', 'Issue', 'Effect on the forecast', 'Why the tool does not fix it', 'Action needed'];
function oosRemaining(G) {
  var M = G.M;
  return G.oosScan().map(function (o) {
    var r = o.r, p = o.p, a = o.a, effect, why, action;
    if (M.status[a] === CMP) { effect = 'None: the successor is complete, so the link no longer moves any date'; why = 'History: it records what happened on site; changing actual dates is not allowed'; action = "Check both activities' actual dates in P6. If they are right, leave the link (or change it to the type that matches what happened); if wrong, correct the actual dates"; }
    else if (r.t === SS && M.actStart[p] === null) { effect = "None: the started successor's remaining work is not held by an SS link"; why = 'The predecessor has no actual start; the tool does not invent actual dates'; action = 'Confirm on site whether the predecessor has started. If yes, enter its actual start in P6; if not, change the link (e.g. to FF) or delete it'; }
    else if (r.t === SS) { effect = 'None on the remaining work'; why = 'The SS lag was not respected on site; it is history'; action = 'Reduce the SS lag to what happened, or leave it'; }
    else if (r.t === FS) { effect = M.retainedLogic ? "Holds the successor's remaining work until the predecessor finishes (retained logic)" : 'None under progress override'; why = 'Relinking is switched off in Settings'; action = 'Switch on the relink option, or correct the logic in P6'; }
    else { effect = 'Check'; why = 'Not handled'; action = 'Review in P6'; }
    return [M.code[p], M.name[p], ST_NAME[M.status[p]], M.code[a], M.name[a], ST_NAME[M.status[a]], o.type0, o.issue, effect, why, action];
  });
}

/* ---------- scope changes (Excel list) ---------- */
function parseRelList(txt) {
  var out = [];
  String(txt || '').split(/[;,]/).forEach(function (part) { var p = part.trim(); if (!p) return; var m = /^([A-Za-z0-9\-_.\/]+)\s*(FS|SS|FF|SF)?\s*([+-]\s*\d+(?:\.\d+)?)?/i.exec(p); if (m) out.push({ code: m[1], type: (m[2] || 'FS').toUpperCase(), lag: parseFloat((m[3] || '+0').replace(/\s/g, '')) }); });
  return out;
}
function applyScope(xr0, M, scope, log) {
  var xr = cloneXR(xr0, ['TASK', 'TASKPRED', 'TASKRSRC']), T = xr.tables, TT = T.TASK, ti = TT.idx, PT = T.TASKPRED, pi = PT.idx, TS = T.TASKRSRC, si = TS ? TS.idx : null;
  var rowOf = new Map(); TT.rows.forEach(function (r) { rowOf.set(r[ti.task_code], r); });
  var nRel = 0, nTask = 0; PT.rows.forEach(function (r) { nRel = Math.max(nRel, +r[pi.task_pred_id] || 0); }); TT.rows.forEach(function (r) { nTask = Math.max(nTask, +r[ti.task_id] || 0); });
  var newRel = function (p, s, t, lagH) { var r = PT.fields.map(function () { return ''; }); r[pi.task_pred_id] = String(++nRel); r[pi.task_id] = s; r[pi.pred_task_id] = p; r[pi.proj_id] = M.projId; if (pi.pred_proj_id !== undefined) r[pi.pred_proj_id] = M.projId; r[pi.pred_type] = 'PR_' + t; r[pi.lag_hr_cnt] = numStr(lagH); PT.rows.push(r); };
  var removed = new Set();
  (scope.removed || []).forEach(function (rm) {
    var row = rowOf.get(rm.code);
    if (!row) { log.push(['Removed', rm.code, '', 'Not found in the schedule', rm.reason || '']); return; }
    if (row[ti.status_code] !== 'TK_NotStart') { log.push(['Removed', rm.code, row[ti.task_name], 'KEPT - ' + (row[ti.status_code] === 'TK_Complete' ? 'completed' : 'in progress') + ' work cannot be removed', rm.reason || '']); return; }
    var id = row[ti.task_id], ins = PT.rows.filter(function (r) { return r[pi.task_id] === id; }), outs = PT.rows.filter(function (r) { return r[pi.pred_task_id] === id; }), healed = 0;
    ins.forEach(function (a) { outs.forEach(function (b) {
      var p = a[pi.pred_task_id], s = b[pi.task_id]; if (p === s) return; if (PT.rows.some(function (r) { return r[pi.pred_task_id] === p && r[pi.task_id] === s; })) return;
      var ty = (a[pi.pred_type].charAt(3) === 'F' ? 'F' : 'S') + (b[pi.pred_type].charAt(4) === 'F' ? 'F' : 'S');   // keep the outer ends of the two links
      newRel(p, s, ty, Math.max(0, (parseFloat(a[pi.lag_hr_cnt]) || 0) + (parseFloat(b[pi.lag_hr_cnt]) || 0))); healed++;
    }); });
    PT.rows = PT.rows.filter(function (r) { return r[pi.task_id] !== id && r[pi.pred_task_id] !== id; });
    removed.add(id); rowOf.delete(rm.code);
    log.push(['Removed', rm.code, row[ti.task_name], 'Deleted; ' + healed + ' bridging relationship(s) added so the logic stays connected', rm.reason || '']);
  });
  if (removed.size) {
    TT.rows = TT.rows.filter(function (r) { return !removed.has(r[ti.task_id]); });
    var udfTask = new Set(); if (T.UDFTYPE) T.UDFTYPE.rows.forEach(function (r) { if (r[T.UDFTYPE.idx.table_name] === 'TASK') udfTask.add(r[T.UDFTYPE.idx.udf_type_id]); });
    Object.keys(T).forEach(function (nm) {
      if (nm === 'TASK' || nm === 'TASKPRED') return; var t = T[nm], c = t.idx.task_id, fk = nm === 'UDFVALUE' ? t.idx.fk_id : undefined; if (c === undefined && fk === undefined) return;
      var badRow = function (r) { return (c !== undefined && removed.has(r[c])) || (fk !== undefined && udfTask.has(r[t.idx.udf_type_id]) && removed.has(r[fk])); };
      if (!t.rows.some(badRow)) return;
      var nt = { name: t.name, fields: t.fields, idx: t.idx, rows: t.rows.filter(function (r) { return !badRow(r); }) }; T[nm] = nt; xr.order.forEach(function (o) { if (o.table === t) o.table = nt; });
    });
    TS = T.TASKRSRC;
  }
  // template for new activities: a not-started task on the most used calendar
  var calUse = new Map(), dom = M.defaultCal, mx = -1; M.cal.forEach(function (c) { calUse.set(c, (calUse.get(c) || 0) + 1); }); calUse.forEach(function (v, k) { if (v > mx) { mx = v; dom = k; } });
  var tpl = TT.rows.find(function (r) { return r[ti.status_code] === 'TK_NotStart' && isTask(r[ti.task_type]) && r[ti.clndr_id] === dom; });
  var W = T.PROJWBS, wbsMap = new Map(); if (W) W.rows.forEach(function (r) { wbsMap.set(r[W.idx.wbs_short_name], r[W.idx.wbs_id]); wbsMap.set(r[W.idx.wbs_id], r[W.idx.wbs_id]); });
  var clear = ['act_start_date', 'act_end_date', 'restart_date', 'reend_date', 'early_start_date', 'early_end_date', 'late_start_date', 'late_end_date', 'target_start_date', 'target_end_date', 'expect_end_date', 'cstr_date', 'cstr_type', 'cstr_date2', 'cstr_type2', 'suspend_date', 'resume_date', 'float_path', 'float_path_order', 'external_early_start_date', 'external_late_end_date', 'rem_late_start_date', 'rem_late_end_date', 'total_float_hr_cnt', 'free_float_hr_cnt', 'guid', 'tmpl_guid', 'create_date', 'update_date'];
  var trId = 0; if (TS) TS.rows.forEach(function (r) { trId = Math.max(trId, +r[si.taskrsrc_id] || 0); });
  var added = [];
  (scope.added || []).forEach(function (ad) {
    if (rowOf.has(ad.code)) { log.push(['Added', ad.code, ad.name, 'Skipped - activity ID already exists', '']); return; }
    if (!(+ad.dur >= 0)) { log.push(['Added', ad.code, ad.name, 'Skipped - duration missing or invalid', '']); return; }
    var r = tpl ? tpl.slice() : TT.fields.map(function () { return ''; }), id = String(++nTask), cid = tpl ? tpl[ti.clndr_id] : dom, cal = M.cals[cid] || M.cals[M.defaultCal], hrs = numStr(ad.dur * cal.dayHrs);
    clear.forEach(function (f) { if (ti[f] !== undefined) r[ti[f]] = ''; });
    var wb = wbsMap.get(String(ad.wbs || '').trim());
    var vals = { task_id: id, proj_id: M.projId, wbs_id: wb || (tpl ? tpl[ti.wbs_id] : ''), clndr_id: cid, phys_complete_pct: '0', complete_pct_type: 'CP_Phys', task_type: +ad.dur === 0 ? 'TT_FinMile' : 'TT_Task', duration_type: 'DT_FixedDUR2', status_code: 'TK_NotStart', task_code: ad.code, task_name: ad.name, driving_path_flag: 'N',
      target_drtn_hr_cnt: hrs, remain_drtn_hr_cnt: hrs, target_work_qty: '0', remain_work_qty: '0', act_work_qty: '0', target_equip_qty: '0', remain_equip_qty: '0', act_equip_qty: '0', act_this_per_work_qty: '0', act_this_per_equip_qty: '0' };
    Object.keys(vals).forEach(function (f) { if (ti[f] !== undefined) r[ti[f]] = vals[f]; });
    TT.rows.push(r); rowOf.set(ad.code, r); var note = '';
    if (TS && (+ad.cost > 0 || +ad.units > 0 || ad.rsrc)) {   // v3.4 guide step 5: cost loading of added scope (resource, units and / or budget)
      var RS = T.RSRC, rid = null, rsName = String(ad.rsrc || '').trim();
      if (rsName && RS) { var rsr = RS.rows.find(function (x) { return String(x[RS.idx.rsrc_short_name] || '').trim() === rsName || String(x[RS.idx.rsrc_name] || '').trim() === rsName; }); if (rsr) rid = rsr[RS.idx.rsrc_id]; }
      var tplR = (rid && TS.rows.find(function (x) { return x[si.rsrc_id] === rid; })) || (tpl && TS.rows.find(function (x) { return x[si.task_id] === tpl[ti.task_id]; })), tr = tplR ? tplR.slice() : TS.fields.map(function () { return ''; });
      ['act_reg_cost', 'act_ot_cost', 'act_reg_qty', 'act_ot_qty', 'act_start_date', 'act_end_date', 'restart_date', 'reend_date', 'target_start_date', 'target_end_date', 'rem_late_start_date', 'rem_late_end_date', 'guid', 'act_this_per_cost', 'act_this_per_qty'].forEach(function (f) { if (si[f] !== undefined) tr[si[f]] = ''; });
      var cpq = tplR && si.cost_per_qty !== undefined ? parseFloat(tplR[si.cost_per_qty]) || 0 : 0, qty = +ad.units > 0 ? +ad.units : parseFloat(hrs) || 0, cost = +ad.cost > 0 ? +ad.cost : (+ad.units > 0 && cpq > 0 ? +ad.units * cpq : 0);
      var tv = { taskrsrc_id: String(++trId), task_id: id, proj_id: M.projId, target_cost: numStr(cost), remain_cost: numStr(cost), target_qty: numStr(qty), remain_qty: numStr(qty), cost_qty_link_flag: +ad.units > 0 && !(+ad.cost > 0) ? 'Y' : 'N' };
      if (+ad.units > 0 && +ad.cost > 0) tv.cost_per_qty = numStr(+ad.cost / +ad.units);
      var hN = parseFloat(hrs) || 0; if (hN > 0) { tv.target_qty_per_hr = numStr(qty / hN); tv.remain_qty_per_hr = numStr(qty / hN); }
      if (rid) tv.rsrc_id = rid; else if (!tplR && TS.rows[0]) tv.rsrc_id = TS.rows[0][si.rsrc_id];
      Object.keys(tv).forEach(function (f) { if (si[f] !== undefined) tr[si[f]] = tv[f]; }); TS.rows.push(tr);
      ad.costUsed = cost;
      note = (rsName && !rid ? " (resource '" + rsName + "' not found in the file: " : ' (') + (rid ? "on resource '" + rsName + "'" : tplR ? "on a copy of the template activity's resource assignment" : 'on the first resource in the file') + (+ad.units > 0 ? ', ' + fmtNum(+ad.units) + ' units' : '') + (cost ? ', budget ' + Math.round(cost).toLocaleString('en-US') : '') + ' - check it in P6)';
    }
    added.push({ ad: ad, id: id, cal: cal, noWbs: !wb, note: note });
  });
  added.forEach(function (x) {
    var ad = x.ad, nl = 0;
    [[ad.preds, 'p'], [ad.succs, 's']].forEach(function (pr) { (pr[0] || []).forEach(function (l) {
      var o = rowOf.get(l.code); if (!o) { log.push(['Added', ad.code, ad.name, 'Relationship to ' + l.code + ' skipped - activity not found', '']); return; }
      var oid = o[ti.task_id], pc = pr[1] === 'p' ? (M.cals[o[ti.clndr_id]] || x.cal) : x.cal;
      if (pr[1] === 'p') newRel(oid, x.id, l.type, l.lag * pc.dayHrs); else newRel(x.id, oid, l.type, l.lag * pc.dayHrs); nl++;
    }); });
    log.push(['Added', ad.code, ad.name, fmtNum(+ad.dur) + ' d on ' + x.cal.name + (x.note ? ', cost loaded' + x.note : '') + ', ' + nl + ' relationship(s) created' + (x.noWbs ? "; WBS '" + (ad.wbs || '') + "' not found - placed under the template activity's WBS" : '') + (nl === 0 ? '; WARNING: no logic' : ''), '']);
  });
  return xr;
}
/* differences between the loaded XER and a previous one (scope option A) */
function compareModels(cur, prev) {
  var out = [], C = cur.byCode, P = prev.byCode, dOf = function (M, k) { var c = M.cals[M.cal[k]]; return M.rem0[k] / 60 / c.dayHrs; };
  C.forEach(function (k, c) { if (!P.has(c)) out.push(['Added', c, cur.name[k], fmtNum(dOf(cur, k)) + ' d', '']); });
  P.forEach(function (k, c) { if (!C.has(c)) out.push(['Removed', c, prev.name[k], fmtNum(dOf(prev, k)) + ' d', '']); });
  C.forEach(function (k, c) { var b = P.get(c); if (b === undefined) return; if (cur.status[k] === NS && prev.status[b] === NS && Math.abs(dOf(cur, k) - dOf(prev, b)) > 1e-9) out.push(['Duration changed', c, cur.name[k], fmtNum(dOf(prev, b)) + ' d -> ' + fmtNum(dOf(cur, k)) + ' d', '']); });
  var keys = function (M) { var s = new Set(), PT = M.xr.tables.TASKPRED, pi = PT.idx; PT.rows.forEach(function (r) { var p = M.idxOf.get(r[pi.pred_task_id]), q = M.idxOf.get(r[pi.task_id]); if (p === undefined || q === undefined) return; s.add(M.code[p] + '\u0001' + M.code[q] + '\u0001' + r[pi.pred_type].substr(3) + '\u0001' + fmtNum((parseFloat(r[pi.lag_hr_cnt]) || 0) / M.cals[M.cal[p]].dayHrs)); }); return s; };
  var A = keys(cur), B = keys(prev);
  A.forEach(function (k) { if (B.has(k)) return; var x = k.split('\u0001'); if (P.has(x[0]) && P.has(x[1])) out.push(['Logic added', x[0] + ' -> ' + x[1], '', x[2] + ' lag ' + x[3], '']); });
  B.forEach(function (k) { if (A.has(k)) return; var x = k.split('\u0001'); if (C.has(x[0]) && C.has(x[1])) out.push(['Logic removed', x[0] + ' -> ' + x[1], '', x[2] + ' lag ' + x[3], '']); });
  return out;
}

/* ---------- the preparation run ---------- */
function prepare(xr0, M0, opts, mo, post) {
  var cfg = Object.assign(prepDefaults(), opts.cfg || {}), P = { cfg: cfg, fixes: [], scopeLog: [], compare: null, warnings: [] }, say = function (t) { if (post) post({ type: 'progress', text: t }); };
  mo = Object.assign({}, mo, { logicMode: cfg.logicMode });
  P.finishFile = m2t(M0.EF[M0.defaultEnd()]);
  var xr = xr0, M = M0;
  if (opts.prevBuffer) { say('Comparing with the previous XER...'); P.compare = compareModels(M0, new Model(parseXER(opts.prevBuffer))); }
  if (opts.scope && ((opts.scope.added || []).length || (opts.scope.removed || []).length)) {
    say('Applying scope changes...'); xr = applyScope(xr0, M0, opts.scope, P.scopeLog);
    try { M = makeModel(xr, mo, M0); } catch (e) { throw new Error('The scope changes create a problem: ' + e.message + ' Check the predecessors and successors in the Excel list.'); }
    P.scoped = true;
  } else if (cfg.logicMode !== 'file' || M0.calEdits) M = makeModel(xr0, mo, M0);
  var e0 = M.defaultEnd(); P.finishBefore = m2t(M.EF[e0]); P.endBefore = M.code[e0];
  say('Checking out-of-sequence logic...');
  var G = new Graph(M); P.oosBefore = G.oosScan().length;
  P.relinked = G.relinkInProgress(cfg.oosMode, P.fixes);
  P.asb = cfg.asBuilt === false ? { fixed: 0, deleted: 0, kept: [], gone: [] } : G.asBuilt(P.fixes);
  P.merged = G.dedupe(P.fixes);
  var keptKeys = P.asb.kept.map(function (o) { return [M.code[o.p], M.code[o.a], o.r.t]; });
  var w = G.toXER();
  if (w.changed) { xr = w.xr; M = makeModel(xr, mo, M0); G = new Graph(M); }
  say('Checking open ends...');
  var kept = keptKeys.map(function (x) { var p = M.byCode.get(x[0]), a = M.byCode.get(x[1]), r = G.preds[a].find(function (q) { return q.p === p && q.t === x[2]; }); return r ? { r: r, p: p, a: a, type0: G.txt(r.t, r.lag, r), issue: 'reversed order' } : null; }).filter(Boolean);
  var review = G.openEnds(cfg, P.fixes, kept, P.asb.gone);
  if (opts.review && opts.review.length) {
    P.reviewApplied = G.applyReview(opts.review, P.fixes);
    var badItems = new Set(P.reviewApplied.invalid.map(function (x) { return String(x.item); })), done = new Set(opts.review.filter(function (d) { return d.decision && !badItems.has(String(d.item)); }).map(function (d) { return d.act + '|' + d.issue; }));
    review = G.openEnds(cfg, P.fixes, kept.filter(function (o) { return !o.r.del; }), P.asb.gone).filter(function (x) { return !done.has(M.code[x.a] + '|' + x.kind); });
  }
  w = G.toXER(); if (w.changed) { xr = w.xr; M = makeModel(xr, mo, M0); }
  P.tied = P.fixes.filter(function (f) { return f.group === 'Open end'; }).length;
  P.reviewRows = reviewRows(G.M, review); P.reviewCount = review.length; P.goneOpen = review.filter(function (x) { return x.first; }).length; P.goneLinks = P.asb.gone.length;
  say('Validating the cleaned logic...');
  var e1 = M.defaultEnd(); P.finishAfter = m2t(M.EF[e1]);
  var v = validateXR(xr, mo, null, M.code[e1]); P.validation = v.rows; P.oosAfter = oosRemaining(v.G); P.oosAfterCount = P.oosAfter.length;
  return { xr: xr, M: M, P: P, mo: mo };
}

/* ---------- workbooks: logic review and scope template ---------- */
function buildReviewXLSX(P, toolVersion) {
  var hd = REVIEW_HEAD.map(function (h) { return { v: h, s: 1 }; }), rows = [hd];
  P.reviewRows.forEach(function (r) { rows.push(r.map(function (v) { return { v: v, s: 2 }; }).concat([{ v: '', s: 6 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }])); });
  var how = [[{ v: 'How to decide  (Schedule Recovery and Revision Tool v' + toolVersion + ')', s: 5 }], [],
    ['For each row choose Accept (add the recommended link), Reject (no change) or Edit (fill your own predecessor, successor, type and lag). Save the file, load it back in step 2 and run the clean-up again.'],
    ['No predecessor / No successor: the activity is an open end. The recommendation links it to the nearest activity in the same WBS area, or to the project start / finish.'],
    ['Invalid link deleted - no predecessor / no successor (listed first): no relationship type fits the actual dates (for example the predecessor has not started but the successor is complete), which points to an update error or an invalid link. The link was deleted; the activity it leaves without a predecessor or successor is not tied automatically - choose the link here (the recommendation is filled in; check the progress too).'],
    ['Dangling start: a not-started activity whose start is only tied by FF links. Recommended: SS+0 from the same predecessor.'],
    ['Dangling finish: an unfinished activity whose finish drives nothing (only SS successors). Recommended: FF+0 to the same successor.'],
    ['Every link you accept is checked again (missing activity, duplicate, loop, actual dates) and listed in the log.']];
  return buildXLSX([{ name: 'Logic review', cols: [7, 22, 24, 44, 12, 24, 24, 7, 7, 60, 30, 34, 18, 22, 22, 10, 10, 30], rows: rows, freeze: 'E2', filter: true, validations: [{ ref: 'M2:M' + Math.max(2, rows.length), list: 'Accept,Reject,Edit' }, { ref: 'P2:P' + Math.max(2, rows.length), list: 'FS,SS,FF,SF' }] }, { name: 'How to decide', cols: [160], rows: how }]);
}
function buildScopeTemplateXLSX() {
  var H = function (a) { return a.map(function (h) { return { v: h, s: 1 }; }); };
  return buildXLSX([
    { name: 'Added', cols: [22, 50, 22, 22, 36, 36, 16, 22, 16], rows: [H(['Activity ID', 'Name', 'WBS (short name)', 'Duration (working days)', 'Predecessors', 'Successors', 'Budget (cost)', 'Resource ID (optional)', 'Budgeted units (optional)']), ['NEW-010', 'Example added activity (replace or delete this row)', 'STR', 20, 'A1000 FS+0; A1010 SS+5', 'A2000 FS+0', 250000, 'LAB-MASON', 1600]], freeze: 'A2' },
    { name: 'Removed', cols: [22, 70], rows: [H(['Activity ID', 'Reason']), ['A3000', 'Example removed activity (replace or delete this row)']], freeze: 'A2' },
    { name: 'Instructions', cols: [150], rows: [['Added: one row per new activity. Predecessors and successors are activity IDs with an optional type and lag in days, separated by semicolons, for example: A1000 FS+0; A1010 SS+5.'], ['Removed: not-started activities are deleted and the logic around them is reconnected. Completed and in-progress activities cannot be removed and are kept.'], ['Duration is in working days. Budget is in the project currency. WBS is the short name of an existing WBS element.'], ['Cost loading (guide step 5), all optional: Resource ID is the resource ID (or name) as in P6; Budgeted units are its units for this activity. With units and no budget, the budget is units x the price of that resource in the file. With a budget and no resource, the budget goes on a copy of a similar activity\'s assignment. Check the assignments in P6 after import.']] }]);
}

/* ---------- minimal XLSX reader (no library): returns { sheetName: [[cell,...],...] } ---------- */
function inflateRaw(u8) {
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('This browser cannot read compressed Excel files. Use a current Chrome, Edge, Safari or Firefox.'));
  var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(u8); w.close();
  return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
}
function unzip(buf) {
  var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), e = u.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return Promise.reject(new Error('Not an .xlsx file.'));
  var n = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true), td = new TextDecoder('utf-8'), jobs = [], files = {};
  for (var i = 0; i < n; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    var method = dv.getUint16(off + 10, true), csz = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lo = dv.getUint32(off + 42, true);
    var name = td.decode(u.subarray(off + 46, off + 46 + nl)), ds0 = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u.subarray(ds0, ds0 + csz);
    (function (name, method, data) { if (/\.(xml|rels)$/.test(name)) jobs.push((method === 0 ? Promise.resolve(data) : inflateRaw(data)).then(function (d) { files[name] = td.decode(d); })); })(name, method, data);
    off += 46 + nl + el + cl;
  }
  return Promise.all(jobs).then(function () { return files; });
}
function xmlUn(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); }).replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&amp;/g, '&'); }
function readXLSX(buf) {
  return unzip(buf).then(function (F) {
    var tOf = function (x) { var s = '', re = /<t[^>]*>([\s\S]*?)<\/t>/g, m; x = x.replace(/<rPh[\s\S]*?<\/rPh>/g, ''); while ((m = re.exec(x))) s += m[1]; return xmlUn(s); };
    var sst = [], ss = F['xl/sharedStrings.xml'];
    if (ss) { var re = /<si>([\s\S]*?)<\/si>|<si\/>/g, m; while ((m = re.exec(ss))) sst.push(m[1] ? tOf(m[1]) : ''); }
    var rel = {}, rx = F['xl/_rels/workbook.xml.rels'] || '', rr = /<Relationship\b[^>]*>/g, m2;
    while ((m2 = rr.exec(rx))) { var id = /Id="([^"]+)"/.exec(m2[0]), tg = /Target="([^"]+)"/.exec(m2[0]); if (id && tg) rel[id[1]] = tg[1].replace(/^\/?(xl\/)?/, 'xl/'); }
    var out = {}, wb = F['xl/workbook.xml'] || '', sr = /<sheet\b[^>]*>/g, m3;
    while ((m3 = sr.exec(wb))) {
      var nm = /name="([^"]*)"/.exec(m3[0]), rid = /r:id="([^"]+)"/.exec(m3[0]); if (!nm || !rid) continue;
      var x = F[rel[rid[1]]]; if (!x) continue;
      var rows = [], rre = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, rm;
      while ((rm = rre.exec(x))) {
        var rn = /\br="(\d+)"/.exec(rm[0]), ri = rn ? +rn[1] - 1 : rows.length, row = [], cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm;
        while ((cm = cre.exec(rm[1] || ''))) {
          var ref = /\br="([A-Z]+)\d+"/.exec(cm[1]), ci = row.length; if (ref) { ci = 0; for (var q = 0; q < ref[1].length; q++) ci = ci * 26 + ref[1].charCodeAt(q) - 64; ci--; }
          var ty = /\bt="([^"]+)"/.exec(cm[1]), body = cm[2] || '', vm = /<v>([\s\S]*?)<\/v>/.exec(body), val = '';
          if (ty && ty[1] === 's') val = vm ? sst[+vm[1]] : ''; else if (ty && ty[1] === 'inlineStr') val = tOf(body); else if (ty && (ty[1] === 'str' || ty[1] === 'e')) val = vm ? xmlUn(vm[1]) : ''; else if (vm) { var num = parseFloat(vm[1]); val = isNaN(num) ? xmlUn(vm[1]) : num; }
          while (row.length < ci) row.push(''); row[ci] = val === undefined ? '' : val;
        }
        while (rows.length < ri) rows.push([]); rows[ri] = row;
      }
      out[xmlUn(nm[1])] = rows;
    }
    return out;
  });
}
function scopeFromSheets(sh) {
  var a = sh.Added, r = sh.Removed, out = { added: [], removed: [] }, g = function (row, i) { return row[i] === undefined || row[i] === null ? '' : row[i]; };
  if (!a && !r) throw new Error('The workbook needs a sheet named "Added" and/or "Removed".');
  (a || []).slice(1).forEach(function (row) { var c = String(g(row, 0)).trim(); if (!c) return; out.added.push({ code: c, name: String(g(row, 1)), wbs: String(g(row, 2)).trim(), dur: parseFloat(g(row, 3)) || 0, preds: parseRelList(g(row, 4)), succs: parseRelList(g(row, 5)), cost: parseFloat(g(row, 6)) || 0, rsrc: String(g(row, 7)).trim(), units: parseFloat(g(row, 8)) || 0 }); });
  (r || []).slice(1).forEach(function (row) { var c = String(g(row, 0)).trim(); if (c) out.removed.push({ code: c, reason: String(g(row, 1)) }); });
  return out;
}
function reviewFromSheets(sh) {
  var ws = sh['Logic review']; if (!ws) throw new Error('The workbook needs the sheet "Logic review".');
  var hr = ws.findIndex(function (r) { return r && String(r[0] || '').indexOf('Item') === 0; }); if (hr < 0) throw new Error('Header row not found in the "Logic review" sheet.');
  var out = [], g = function (row, i) { return row[i] === undefined || row[i] === null ? '' : row[i]; };
  ws.slice(hr + 1).forEach(function (row) { if (!row) return; var dec = String(g(row, 12)).trim(); if (!dec) return; var ed = /^edit/i.test(dec);
    out.push({ item: g(row, 0), issue: String(g(row, 1)), act: String(g(row, 2)), decision: dec, pred: String(ed ? g(row, 13) : g(row, 5)), succ: String(ed ? g(row, 14) : g(row, 6)), type: String(ed ? (g(row, 15) || 'FS') : g(row, 7)), lag: ed ? g(row, 16) : g(row, 8), remove: String(g(row, 11)) }); });
  return out;
}

/* ===== SECTION: v2.1 planned = actual (guide step 7) - in-progress alignment A / B / C and completed activities =====
   Ported from the Schedule Revision and Recovery Tool v0.7. Runs at export on top of the approved recovery changes.
   A = change remaining duration, B = set physical % to the planned %, C = shift the actual start (original kept in a UDF).
   No change may delay the finish (or any extra target) unless the buffer to the must-finish date is allowed. */
/* % complete (0..1) as P6 reports it for the activity's own % complete type, from the values in the file */
function p6Pct(M, k) {
  var TT = M.xr.tables.TASK, ti = TT.idx, r = TT.rows[k], ty = M.pctType[k], f = function (x) { return parseFloat(r[ti[x]] || '0') || 0; }, cl = function (x) { return Math.max(0, Math.min(1, x)); };
  if (ty === 'CP_Drtn') { var od = f('target_drtn_hr_cnt') * 60; return od > 0 ? cl((od - M.rem0[k]) / od) : 0; }
  if (ty === 'CP_Units') { var aw = f('act_work_qty'), rw = f('remain_work_qty'); if (aw + rw > 0) return cl(aw / (aw + rw)); var ae = f('act_equip_qty'), re = f('remain_equip_qty'); if (ae + re > 0) return cl(ae / (ae + re)); }
  return cl(M.pct0[k] / 100);
}
var PCT_TYPE = { CP_Phys: 'Physical', CP_Drtn: 'Duration', CP_Units: 'Units' };
function rhe(x) { var f = Math.floor(x), d = x - f; if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1; return Math.round(x); }
function alignDefaults() { return { alOn: true, alOrder: 'A,B,C', alTol: 0.5, alA: true, alAMaxDays: 30, alAReqFloat: true, alAShorten: true, alB: false, alBMaxGap: 15, alC: false, alCCap: true, alCMaxShift: 20, alCGuard: true, alBigShift: 10, alUseBuffer: false, alCompleted: true, alR: true, alRound: true }; }
function alignRun(rec, S, post) {
  var M = rec.M, n = M.n, dd = M.dd, ends = [rec.end]; (rec.targets || []).forEach(function (t) { if (ends.indexOf(t.end) < 0) ends.push(t.end); });
  var order = String(S.alOrder || 'A,B,C').toUpperCase().split(/[^ABC]+/).filter(Boolean), abc = S.alOn !== false, on = { A: abc && !!S.alA, B: abc && !!S.alB, C: abc && !!S.alC };
  var A = { recs: [], cnt: {}, pct: new Float64Array(n).fill(NaN), touched: new Uint8Array(n), shifted: [], snapRem: M.rem.slice(), snapAS: M.actStart.slice(), snapType: M.rType.slice(), snapLag: M.rLag.slice(), rRows: [], rTies: [], rStat: null, gapMin: new Float64Array(n), rounded: [], dSet: new Uint8Array(n), dCodes: [], dShare: new Float64Array(n), dEv: new Float64Array(n) };
  M.run(); var fin0 = M.EF[rec.end];
  var limit = S.alUseBuffer && M.mustFinish ? Math.max(M.mustFinish, fin0) : fin0; M.backward(limit);
  var snap = function () { return ends.map(function (e) { return M.EF[e]; }); };
  var delayed = function (sn) { for (var i = 0; i < ends.length; i++) { var cap = (i === 0 && S.alUseBuffer && M.mustFinish) ? Math.max(sn[i], M.mustFinish) : sn[i]; if (M.EF[ends[i]] > cap) return true; } return false; };
  var cal = function (k) { return M.cals[M.calCur[k]]; }, dm = function (k) { return cal(k).dayHrs * 60; };
  var ED = function (k) { var c = cal(k); return Math.max(0, (c.cum(dd) - c.cum(M.actStart[k])) / dm(k)); };
  var addLag = function (t, j) { var k = M.rLag[j]; if (!k) return t; var c = M.lagCal(j); if (!c) return t + k; return k > 0 ? c.atEnd(c.cum(t) + k) : c.atStart(Math.max(0, c.cum(t) + k)); };
  var batch = false, risky = false;
  var check = function (undo) { if (batch) { risky = true; return true; } var sn = snap(); M.run(); if (delayed(sn)) { undo(); M.run(); return false; } return true; };
  var mA = function (k, ed, rd, p) {
    if (A.snapRem[k] !== M.rem0[k]) return [false, 'remaining set by a recovery measure'];
    if (!(p > 0 && p < 1)) return [false, '0% or 100% - cannot compute'];
    var R = rhe(ed * (1 - p) / p); if (R < 1) return [false, 'target remaining below 1 d'];
    var dl = Math.round((R - rd) * 100) / 100, tf = M.TF[k] / dm(k);
    if (Math.abs(dl) < 0.01) return [false, 'no change possible'];
    if (Math.abs(dl) > S.alAMaxDays) return [false, 'change ' + (dl > 0 ? '+' : '') + fmtNum(dl) + ' d exceeds limit ' + S.alAMaxDays + ' d'];
    if (dl < 0 && !S.alAShorten) return [false, 'shortening switched off'];
    if (dl > 0 && S.alAReqFloat) { if (!(tf > 0)) return [false, 'no float (critical)']; if (dl >= tf) return [false, 'increase ' + fmtNum(dl) + ' d would use all the float of ' + fmtNum(Math.round(tf * 10) / 10) + ' d']; }
    var old = M.rem[k]; M.rem[k] = Math.round(R * dm(k));
    if (dl > 0 && !check(function () { M.rem[k] = old; })) return [false, 'would delay the forecast finish'];
    return [true, 'remaining ' + fmtNum(rd) + ' -> ' + R + ' d (' + (dl > 0 ? '+' : '') + fmtNum(dl) + ' d)'];
  };
  var mB = function (k, ed, rd, p, pl, gap) {
    if (gap <= 0) return [false, 'activity ahead of plan - % is never lowered']; if (gap > S.alBMaxGap) return [false, 'gap ' + gap.toFixed(1) + ' pts exceeds limit ' + S.alBMaxGap + ' pts'];
    var np = Math.round(pl * 10000) / 100; A.pct[k] = np; return [true, 'physical % ' + fmtNum(p * 100) + ' -> ' + fmtNum(np)];
  };
  var mC = function (k, ed, rd, p) {
    if (M.actStart[k] !== M.actStart0[k]) return [false, 'actual start set by a recovery measure'];
    if (!(p > 0 && p < 1) || rd <= 0) return [false, '0% / 100% / no remaining - formula not defined'];
    var EDn = rhe(rd * p / (1 - p)); if (EDn < 1) return [false, 'new elapsed below 1 d'];
    var c = cal(k), ai = c.atStart(Math.max(0, c.cum(dd) - EDn * dm(k))), mv = Math.round((ed - EDn) * 10) / 10, old = M.actStart[k], i, j, q;
    if (Math.abs(mv) < 0.05) return [false, 'no shift needed'];
    if (S.alCCap && Math.abs(mv) > S.alCMaxShift) return [false, 'shift ' + (mv > 0 ? '+' : '') + fmtNum(mv) + ' d exceeds limit ' + S.alCMaxShift + ' d'];
    if (S.alCGuard) {
      if (ai < old) { var earliest = -Infinity, P = M.preds[k];
        for (i = 0; i < P.length; i++) { j = P[i]; q = M.rPred[j];
          if (M.rType[j] === FS) { if (M.status[q] !== CMP || M.actEnd[q] === null) return [false, 'earlier start blocked: predecessor ' + M.code[q] + ' not finished']; earliest = Math.max(earliest, addLag(M.actEnd[q], j)); }
          else if (M.rType[j] === SS && M.actStart[q] !== null) earliest = Math.max(earliest, addLag(M.actStart[q], j)); }
        if (ai < earliest) return [false, 'earlier start blocked by predecessor logic (' + m2t(earliest) + ')'];
      } else { var Sx = M.succs[k];
        for (i = 0; i < Sx.length; i++) { j = Sx[i]; q = M.rSucc[j]; if (M.actStart[q] === null) continue;
          if (M.rType[j] === SS && M.actStart[q] < addLag(ai, j)) return [false, 'later start would put started successor ' + M.code[q] + ' (SS) out of sequence'];
          if (M.rType[j] === FS && M.actStart[q] <= ai) return [false, 'later start would be after started successor ' + M.code[q] + ' (FS)']; } }
    }
    M.actStart[k] = ai;
    if (mv > 0 && M.succs[k].some(function (j2) { return (M.rType[j2] === SS || M.rType[j2] === SF) && M.status[M.rSucc[j2]] === NS; }) && !check(function () { M.actStart[k] = old; })) return [false, 'later start would delay the forecast finish through SS successors'];
    return [true, 'actual start ' + m2t(old) + ' -> ' + m2t(ai) + ' (' + (mv > 0 ? '+' : '') + fmtNum(mv) + ' working d)'];
  };
  var METH = { A: mA, B: mB, C: mC };
  /* option D: which in-progress activities are split at the data date */
  var dOn = !!S.dOn, dMode = S.dApply || 'fallback', dList = new Set(String(S.dList || '').split(/[\s,;]+/).filter(Boolean));
  var dElig = function (k) {
    if (!dOn || M.actStart[k] === null) return false; var c = cal(k), el = c.cum(dd) - c.cum(M.actStart[k]);
    if (el < Math.max(1, (S.dMinElapsed || 0) * dm(k)) || M.rem[k] < Math.max(1, (S.dMinRem || 0) * dm(k))) return false;
    if (dMode === 'list') return dList.has(M.code[k]);
    if (dMode === 'gap') return A.gapMin[k] > 1;   // v3.4: still restarts after the data date (guide step 4 hint)
    if (S.dMinGap > 0) { var ed = el / dm(k), rd = M.rem[k] / dm(k), pl = (ed + rd) > 0 ? ed / (ed + rd) : 0; if (Math.abs(pl * 100 - M.pct0[k]) <= S.dMinGap) return false; }
    return true;
  };
  var markD = function (r) {
    var k = r.k, c = cal(k), el = c.cum(dd) - c.cum(M.actStart[k]); A.dSet[k] = 1; A.dCodes.push(M.code[k]);
    A.dEv[k] = p6Pct(M, k); A.dShare[k] = S.dRes === 'dur' ? el / (el + M.rem[k]) : A.dEv[k];   // 'pct' = the activity's own % complete type (earned value unchanged)
    if (r.method && r.method !== 'D') r.tried.push(r.method.indexOf('None') === 0 ? 'A/B/C: no method fitted' : r.method);
    r.method = 'D'; r.note = 'split at the data date: Part 1 completed (' + fmtNum(Math.round(el / dm(k) * 100) / 100) + ' d), Part 2 not started (' + fmtNum(Math.round(M.rem[k] / dm(k) * 100) / 100) + ' d)';
    r.RD1 = M.rem[k] / dm(k); r.pct1 = r.pct0; r.ai1 = r.ai0; r.pl1 = r.pl0; r.gap1 = 0;
  };
  var one = function (k) {
    var r = { k: k, code: M.code[k], name: M.name[k], tried: [], method: '', note: '', tf: Math.round(M.TF[k] / dm(k) * 10) / 10 }, rd = M.rem[k] / dm(k), pc = M.pctType[k] === 'CP_Phys' || !M.pctType[k] ? M.pct0[k] : Math.round(p6Pct(M, k) * 10000) / 100;
    if (M.actStart[k] === null) { r.method = 'Skipped - no actual start'; r.RD0 = r.RD1 = rd; r.pct0 = r.pct1 = pc; return r; }
    var ed = ED(k), pl = (ed + rd) > 0 ? ed / (ed + rd) : 0; r.ED = Math.round(ed * 100) / 100; r.RD0 = rd; r.pct0 = pc; r.ai0 = m2t(M.actStart[k]);
    if (dOn && dMode !== 'fallback' && dElig(k)) { r.pl0 = pl * 100; r.gap0 = (pl - pc / 100) * 100; markD(r); return r; }
    if (!abc) { r.method = 'Not aligned (A/B/C off)'; r.RD1 = rd; r.pct1 = pc; r.pl0 = r.pl1 = pl * 100; r.gap0 = r.gap1 = (pl - pc / 100) * 100; r.ai1 = r.ai0; if (dOn && dMode === 'fallback' && dElig(k)) markD(r); return r; }
    if (M.pctType[k] === 'CP_Drtn') { A.touched[k] = 1; r.method = 'Duration % - aligned'; r.note = 'duration % type: original duration set to elapsed + remaining, so duration % = planned %'; r.RD1 = rd; r.pl0 = r.pl1 = pl * 100; r.pct1 = pl * 100; r.gap0 = NaN; r.gap1 = 0; r.ai1 = r.ai0; return r; }
    if (M.pctType[k] && M.pctType[k] !== 'CP_Phys') { r.method = 'Skipped - units % type'; r.RD1 = rd; r.pct1 = pc; r.pl0 = r.pl1 = pl * 100; r.gap0 = r.gap1 = NaN; r.ai1 = r.ai0; return r; }
    var p = pc / 100, gap = (pl - p) * 100; r.pl0 = pl * 100; r.gap0 = gap;
    if (Math.abs(gap) <= S.alTol) r.method = 'Already aligned';
    else {
      for (var i = 0; i < order.length; i++) { var m = order[i]; if (!on[m]) continue; var res = METH[m](k, ed, rd, p, pl, gap); if (res[0]) { r.method = m; r.note = res[1]; break; } r.tried.push(m + ': ' + res[1]); }
      if (!r.method) r.method = 'None - left unchanged';
    }
    var ed2 = ED(k), rd2 = M.rem[k] / dm(k), g2 = A.gapMin[k] / dm(k), pl2 = (ed2 + g2 + rd2) > 0 ? ed2 / (ed2 + g2 + rd2) : 0, p2 = isNaN(A.pct[k]) ? pc : A.pct[k];   // v3.4: a restart after the data date lowers the planned % P6 reports
    r.RD1 = rd2; r.pct1 = p2; r.pl1 = pl2 * 100; r.gap1 = (pl2 - p2 / 100) * 100; r.ai1 = m2t(M.actStart[k]); return r;
  };
  var list = []; for (var oi = 0; oi < n; oi++) { var k0 = M.order[oi]; if (M.status[k0] === ACT && isTask(M.type[k0])) list.push(k0); }
  /* v3.4 guide step 4: every in-progress activity should restart at the data date (no gap between the data date and its remaining early start).
     The link that holds it is relaxed where the logic allows (under retained logic only FS from unfinished work and FF / SF hold started work): FS from work
     in progress becomes SS+0 (FF+0 added in the XER when it does not move the dates), FS / SS from work not started becomes FF+0 (case 2).
     A finish-driven gap (FF / SF) or a constraint is not changed: it is listed, to relink in P6 or to split with option D. */
  var gapOf = function (k) { var c = cal(k); return M.actStart[k] === null ? 0 : Math.max(0, c.cum(M.ES[k]) - c.cum(dd)); };
  var lnk = function (j) { return M.code[M.rPred[j]] + ' ' + lnkT(j); }, lnkT = function (j) { return TYPE_NAME[M.rType[j]].replace('PR_', '') + (M.rLag[j] ? (M.rLag[j] > 0 ? '+' : '') + fmtNum(Math.round(M.rLag[j] / ((M.lagCal(j) || cal(M.rPred[j])).dayHrs * 60) * 100) / 100) : '+0'); };
  if (S.alR !== false && list.length) {
    var sn0 = snap(), rr = new Map(), changedJ = new Map(), gap0 = new Map(), ssOf = [];
    list.forEach(function (k) { var g = gapOf(k); if (g > 1) gap0.set(k, g); });
    for (var pass = 0; pass < 3; pass++) {
      var did = 0;
      gap0.forEach(function (g0, k) {
        var g = gapOf(k); if (g <= 1) return; var c = cal(k), esC = c.cum(M.ES[k]), P = M.preds[k], why = [];
        for (var ii = 0; ii < P.length; ii++) {
          var j = P[ii], p = M.rPred[j], t = M.rType[j], pS = M.actStart[p], pF = M.status[p] === CMP ? M.actEnd[p] : null;
          if (t === SS || t === FS) {
            var anc = t === SS ? (pS !== null ? pS : M.ES[p]) : (pF !== null ? pF : M.EF[p]), cons = addLag(anc, j);
            if (c.cum(cons) < esC - 1 || c.cum(cons) <= c.cum(dd)) continue;   // not the link that holds it
            var old = lnkT(j);
            if (t === SS || pF !== null) continue;                              // the engine (as P6) does not hold started work by SS or by finished predecessors
            if (t === FS && pS !== null) {                               // FS from work in progress (retained logic): SS+0, FF+0 in the XER
              M.rType[j] = SS; M.rLag[j] = 0; changedJ.set(j, { k: k, old: changedJ.has(j) ? changedJ.get(j).old : old, kind: 'ss' }); ssOf.push(j); did++;
            } else if (pS === null) {                                           // predecessor not started: out of sequence, case 2 -> FF+0
              M.rType[j] = FF; M.rLag[j] = 0; changedJ.set(j, { k: k, old: changedJ.has(j) ? changedJ.get(j).old : old, kind: 'ff' }); did++;
            }
          } else why.push(lnk(j) + ' holds the finish');
        }
        if (why.length) rr.set(k, why);
      });
      if (!did) break; M.run();
    }
    M.run();
    /* a link change that does not bring its activity back to the data date is undone (no logic change without a result) */
    var back = 0; changedJ.forEach(function (x, j) { var k = M.rSucc[j]; if (gapOf(k) > 1) { M.rType[j] = A.snapType[j]; M.rLag[j] = A.snapLag[j]; changedJ.delete(j); back++; } });
    if (back) { M.run(); ssOf = ssOf.filter(function (j) { return changedJ.has(j); }); }
    if (delayed(sn0)) {   // never expected (every change relaxes the logic): undo all
      M.rType.set(A.snapType); M.rLag.set(A.snapLag); M.run(); changedJ.clear(); ssOf = []; A.rUndone = true;
    }
    ssOf.forEach(function (j) { var p = M.rPred[j], q = M.rSucc[j]; if (M.rType[j] !== SS) return; var x = changedJ.get(j);
      if (M.EF[q] >= M.EF[p] && !M.succs[p].some(function (y) { return y !== j && M.rSucc[y] === q && M.rType[y] === FF; })) { A.rTies.push({ p: p, s: q }); x.tie = true; } else x.tie = false; });
    var fixedK = new Set(), nFixed = 0, nStill = 0;
    gap0.forEach(function (g0, k) { var c = cal(k), g1 = gapOf(k), mine = []; changedJ.forEach(function (x, j) { if (M.rSucc[j] === k) mine.push(j); });
      if (g1 <= 1) nFixed++; else nStill++;
      var hold = []; M.preds[k].forEach(function (j) { var t = M.rType[j], p = M.rPred[j]; if (t === SS || (t === FS && (M.status[p] === CMP || !M.retainedLogic))) return; var x = M.relX(j); if ((t === FS && c.cum(x) >= c.cum(M.ES[k]) - 1) || ((t === FF || t === SF) && c.cum(x) >= c.cum(M.EF[k]) - 1)) hold.push(lnk(j) + (t === FS || t === SS ? '' : ' holds the finish') + (M.actStart[p] === null ? ' (predecessor not started)' : M.status[p] === ACT ? ' (predecessor in progress)' : '')); });
      var res = g1 <= 1 ? 'Restarts at the data date' : 'Still restarts ' + (Math.round(g1 / dm(k) * 10) / 10) + ' d after the data date - ' + (hold.concat(M.cstrType && M.cstrType[k] ? ['constraint ' + M.cstrType[k]] : []).join('; ') || 'held by a calendar or a constraint') + '. No link change brings it back without changing the logic: relink in P6 to a completed or in-progress activity (guide step 4), or split it with option D';
      if (!mine.length) A.rRows.push([M.code[k], M.name[k], Math.round(g0 / dm(k) * 100) / 100, '', '', '', Math.round(g1 / dm(k) * 100) / 100, res]);
      mine.forEach(function (j) { var x = changedJ.get(j); A.rRows.push([M.code[k], M.name[k], Math.round(g0 / dm(k) * 100) / 100, M.code[M.rPred[j]], x.old, lnkT(j) + (x.kind === 'ss' ? (x.tie ? ' and FF+0' : ' (no FF: the predecessor finishes later)') : ''), Math.round(g1 / dm(k) * 100) / 100, res]); });
    });
    A.rStat = { found: gap0.size, fixed: nFixed, still: nStill, links: changedJ.size, ties: A.rTies.length, undone: !!A.rUndone };
  }
  list.forEach(function (k) { A.gapMin[k] = gapOf(k); });
  /* v3.4 guide step 6: remaining durations of work in progress in whole days (below 1 -> 1; a remaining that would reach the original duration -> original - 1) */
  if (S.alRound !== false && list.length) {
    var TTr = M.xr.tables.TASK, tir = TTr.idx, upK = [], sn1 = snap();
    list.forEach(function (k) { var d = dm(k), rd = M.rem[k] / d, R = Math.round(rd); if (Math.abs(rd - R) < 0.001 && R >= 1) return;
      if (R < 1) R = 1; var od = (parseFloat(TTr.rows[k][tir.target_drtn_hr_cnt]) || 0) * 60 / d; if (rd < od && R >= od && od >= 2) R = Math.floor(od) - 1; if (R < 1) R = 1;
      A.rounded.push([M.code[k], M.name[k], Math.round(rd * 100) / 100, R]); if (R > rd) upK.push([k, Math.max(1, Math.floor(rd))]); M.rem[k] = R * d; });
    if (A.rounded.length) { M.run(); if (delayed(sn1)) { upK.forEach(function (x) { M.rem[x[0]] = x[1] * dm(x[0]); var r0 = A.rounded.find(function (y) { return y[0] === M.code[x[0]]; }); if (r0) r0[3] = x[1]; }); M.run(); A.roundedDown = upK.length; } M.backward(limit); list.forEach(function (k) { A.gapMin[k] = gapOf(k); }); }
  }
  var recs = new Array(list.length), i = 0, B = 30;
  while (i < list.length) {
    var j0 = i, sn = snap(), sv = [], nr = 0; batch = true;
    while (i < list.length && nr < B) { var k = list[i]; sv.push([k, M.rem[k], M.actStart[k]]); risky = false; recs[i] = one(k); if (risky) nr++; i++; }
    batch = false;
    if (nr) { M.run(); if (delayed(sn)) { sv.forEach(function (x) { M.rem[x[0]] = x[1]; M.actStart[x[0]] = x[2]; A.pct[x[0]] = NaN; }); M.run(); for (var q = j0; q < i; q++) recs[q] = one(list[q]); } M.backward(limit); }
    if (post && (i % 300 < B)) post({ type: 'progress', text: 'Aligning in-progress activities: ' + i + ' of ' + list.length });
  }
  M.run();
  if (dOn && dMode === 'fallback' && abc) recs.forEach(function (r) { if (r.method === 'None - left unchanged' && M.rem[r.k] === A.snapRem[r.k] && M.actStart[r.k] === A.snapAS[r.k] && isNaN(A.pct[r.k]) && dElig(r.k)) markD(r); });
  recs.forEach(function (r) { A.cnt[r.method] = (A.cnt[r.method] || 0) + 1; var k = r.k; if (M.rem[k] !== A.snapRem[k] || M.actStart[k] !== A.snapAS[k] || !isNaN(A.pct[k])) A.touched[k] = 1;
    if (r.method === 'C') { var c = cal(k), mv = Math.round((c.cum(M.actStart[k]) - c.cum(A.snapAS[k])) / dm(k) * 10) / 10; A.shifted.push({ k: k, code: r.code, name: r.name, from: m2t(A.snapAS[k]), to: m2t(M.actStart[k]), mv: mv, big: Math.abs(mv) > (S.alBigShift || 10) }); } });
  A.recs = recs; A.finish = m2t(M.EF[rec.end]); A.finishBefore = m2t(fin0); A.nBig = A.shifted.filter(function (x) { return x.big; }).length;
  A.elapsed = new Float64Array(n); list.forEach(function (k) { if (M.actStart[k] !== null) A.elapsed[k] = ED(k) * dm(k); });
  return A;
}
function alignRestore(rec, A) { var M = rec.M; M.rem.set(A.snapRem); M.actStart = A.snapAS.slice(); if (A.snapType) { M.rType.set(A.snapType); M.rLag.set(A.snapLag); } M.run(); }
/* cost-weighted programme planned % and actual % at the data date (budget from the resource assignments; equal weights if none) */
function progressPct(M, A) {
  var T = M.xr.tables, TS = T.TASKRSRC, TT = T.TASK, ti = TT.idx, n = M.n, cost = new Float64Array(n), tot = 0, k;
  if (TS && TS.idx.target_cost !== undefined) TS.rows.forEach(function (r) { var q = M.idxOf.get(r[TS.idx.task_id]); if (q !== undefined) cost[q] += parseFloat(r[TS.idx.target_cost]) || 0; });
  for (k = 0; k < n; k++) tot += cost[k]; var weighted = tot > 0; if (!weighted) { for (k = 0; k < n; k++) if (isTask(M.type[k])) { cost[k] = 1; tot++; } } tot = tot || 1;
  var pv = 0, ev = 0, dd = M.dd;
  for (k = 0; k < n; k++) {
    if (!cost[k]) continue; var c = M.cals[M.calCur[k]], st = M.status[k];
    if (!A) { var s = t2m(TT.rows[k][ti.target_start_date]), e = t2m(TT.rows[k][ti.target_end_date]); if (s !== null && e !== null) { var f = dd <= s ? 0 : dd >= e ? 1 : (c.cum(e) - c.cum(s)) > 0 ? Math.min(1, (c.cum(dd) - c.cum(s)) / (c.cum(e) - c.cum(s))) : 1; pv += cost[k] * f; } }
    if (st === CMP) { if (A) pv += cost[k]; ev += cost[k]; }
    else if (st === ACT && A && A.dSet[k]) { pv += cost[k] * A.dShare[k]; ev += cost[k] * A.dShare[k]; }
    else if (st === ACT) {
      var pc = A && !isNaN(A.pct[k]) ? A.pct[k] : M.pct0[k], el = M.actStart[k] !== null ? Math.max(0, c.cum(dd) - c.cum(M.actStart[k])) : 0, gm = A && A.gapMin ? A.gapMin[k] : 0, pl = (el + gm + M.rem[k]) > 0 ? el / (el + gm + M.rem[k]) : 0;
      var evp = M.pctType[k] === 'CP_Phys' || !M.pctType[k] ? pc / 100 : (A && A.touched[k] && M.pctType[k] === 'CP_Drtn' ? pl : p6Pct(M, k));   // a duration-% activity aligned by "original = elapsed + remaining" reports the planned %
      ev += cost[k] * evp; if (A) pv += cost[k] * pl;
    }
  }
  return { pv: pv / tot * 100, ev: ev / tot * 100, weighted: weighted };
}
var ALIGN_HEAD = ['Activity', 'Name', 'Elapsed d', 'Remaining before', 'Remaining after', 'Actual % before', 'Actual % after', 'Planned % before', 'Planned % after', 'Gap before (pts)', 'Gap after (pts)', 'Float (d)', 'Actual start before', 'Actual start after', 'Method', 'Change', 'Methods skipped (why)'];
function alignRows(A) { var r1 = function (x) { return x === undefined || isNaN(x) ? '' : Math.round(x * 100) / 100; }; return A.recs.map(function (r) { return [r.code, r.name, r1(r.ED), r1(r.RD0), r1(r.RD1), r1(r.pct0), r1(r.pct1), r1(r.pl0), r1(r.pl1), r1(r.gap0), r1(r.gap1), r1(r.tf), r.ai0 || '', r.ai1 || '', r.method, r.note, r.tried.join('; ')]; }); }

/* ===== SECTION: v2.2 option D - split an in-progress activity at the data date =====
   Part 1 = completed (actual start -> last working time before the data date), Part 2 = not started (the remaining
   duration from the data date). FS+0 from Part 1 to Part 2. Works on the written XER, then every date is recalculated
   from the split file so the output stays consistent with P6. */
function dDefaults() { return { dOn: false, dApply: 'fallback', dList: '', dMinGap: 0, dMinElapsed: 0, dMinRem: 0, dKeepId: 'p1', dIdSuffix: '-P2', dIdSuffix1: '-P1', dName1: ' - Part 1', dName2: ' - Part 2', dStart: 'dd', dLinks: 'auto', dRes: 'pct' }; }
var CS_START = { CS_MSO: 1, CS_MSOA: 1, CS_MSOB: 1, CS_MANDSTART: 1 };
function splitInProgress(xerBytes, codes, S, mo, endCode, shares) {
  var xr = parseXER(xerBytes), T = xr.tables, TT = T.TASK, ti = TT.idx, PT = T.TASKPRED, pi = PT.idx, TS = T.TASKRSRC, si = TS ? TS.idx : null;
  var Mo = makeModel(xr, mo), dd = Mo.dd, before = new Map(), splitSet = new Set(codes);
  for (var k = 0; k < Mo.n; k++) if (Mo.status[k] !== CMP && !splitSet.has(Mo.code[k])) before.set(Mo.code[k], Mo.EF[k]);
  var pe0 = new Graph(Mo).projEnds(), pStart = pe0.start, pFin = pe0.finish, idOfK = function (k) { return Mo.taskId[k]; };
  var allCodes = new Set(TT.rows.map(function (r) { return r[ti.task_code]; })), rowOfCode = new Map();
  TT.rows.forEach(function (r, i) { rowOfCode.set(r[ti.task_code], i); });
  var statusOfId = new Map(); TT.rows.forEach(function (r) { statusOfId.set(r[ti.task_id], r[ti.status_code]); });
  var maxId = function (t, f) { return t ? t.rows.reduce(function (a, r) { return Math.max(a, +r[t.idx[f]] || 0); }, 0) : 0; };
  var nTask = maxId(TT, 'task_id'), nRel = maxId(PT, 'task_pred_id'), nTr = maxId(TS, 'taskrsrc_id');
  var udfTask = new Set(); if (T.UDFTYPE) T.UDFTYPE.rows.forEach(function (r) { if (r[T.UDFTYPE.idx.table_name] === 'TASK') udfTask.add(r[T.UDFTYPE.idx.udf_type_id]); });
  var predsOf = new Map(), succsOf = new Map();
  PT.rows.forEach(function (r) { var s = r[pi.task_id], p = r[pi.pred_task_id]; if (!predsOf.has(s)) predsOf.set(s, []); predsOf.get(s).push(r); if (!succsOf.has(p)) succsOf.set(p, []); succsOf.get(p).push(r); });
  var rsrcOf = new Map(); if (TS) TS.rows.forEach(function (r) { var t = r[si.task_id]; if (!rsrcOf.has(t)) rsrcOf.set(t, []); rsrcOf.get(t).push(r); });
  var copyRows = function (tname, col, from, to) { var t = T[tname]; if (!t || t.idx[col] === undefined) return; var add = []; t.rows.forEach(function (r) { if (r[t.idx[col]] !== from) return; if (tname === 'UDFVALUE' && !udfTask.has(r[t.idx.udf_type_id])) return; var c = r.slice(); c[t.idx[col]] = to; add.push(c); }); add.forEach(function (c) { t.rows.push(c); }); };
  var set = function (r, f, v) { if (ti[f] !== undefined) r[ti[f]] = v; }, sset = function (r, f, v) { if (si[f] !== undefined) r[si[f]] = v; }, num = function (v) { return parseFloat(v) || 0; };
  var out = { rows: [], skipped: [], n: 0, dRes: S.dRes }, fixId = function (base, suf) { var c = base + suf, i = 2; while (allCodes.has(c)) c = base + suf + '-' + (i++); return c; };
  codes.forEach(function (code) {
    var ri = rowOfCode.get(code); if (ri === undefined) { out.skipped.push([code, 'not found in the written file']); return; }
    var r1 = TT.rows[ri], k = Mo.byCode.get(code), cal = Mo.cals[r1[ti.clndr_id]] || Mo.cals[Mo.defaultCal], dh = cal.dayHrs * 60;
    if (r1[ti.status_code] !== 'TK_Active') { out.skipped.push([code, 'not in progress']); return; }
    var AS = t2m(r1[ti.act_start_date]); if (AS === null) { out.skipped.push([code, 'no actual start']); return; }
    var el = cal.cum(dd) - cal.cum(AS), rem = Math.round(num(r1[ti.remain_drtn_hr_cnt]) * 60);
    if (el < 1) { out.skipped.push([code, 'nothing worked before the data date']); return; }
    var AF = cal.atEnd(cal.cum(dd)), c1 = code, c2;
    if (S.dKeepId === 'p2') { c1 = fixId(code, S.dIdSuffix1 || '-P1'); c2 = code; } else c2 = fixId(code, S.dIdSuffix || '-P2');
    if (c1.length > 40 || c2.length > 40) { out.skipped.push([code, 'new activity ID longer than the 40 characters P6 allows - shorten the suffix']); return; }
    allCodes.add(c1); allCodes.add(c2);
    var id1 = r1[ti.task_id], id2 = String(++nTask), r2 = r1.slice(), nm = r1[ti.task_name], n1 = String(S.dName1 === undefined ? ' - Part 1' : S.dName1), n2 = String(S.dName2 === undefined ? ' - Part 2' : S.dName2);
    var cut = function (x, sfx) { return (x.length + sfx.length > 120 ? x.substr(0, 120 - sfx.length) : x) + sfx; };
    // ---- resources: share of budget for Part 1
    var durShare = el / Math.max(1, el + rem), rs = rsrcOf.get(id1) || [], evShare = shares && shares.ev.has(code) ? shares.ev.get(code) : num(r1[ti.phys_complete_pct]) / 100, bud = 0, bud1 = 0;
    var shareOf = function (r) {
      if (S.dRes !== 'dur' && S.dRes !== 'units') return evShare;
      if (S.dRes === 'dur') return durShare;
      if (S.dRes === 'units') { var tq = num(r[si.target_qty]); return tq > 0 ? Math.min(1, (num(r[si.act_reg_qty]) + num(r[si.act_ot_qty])) / tq) : durShare; }
      return durShare;
    };
    var w1 = 0, w2 = 0, e1 = 0, e2 = 0, shown = null, elH = el / 60, remH = rem / 60;
    rs.forEach(function (ra) {
      var s = shareOf(ra), tq = num(ra[si.target_qty]), tc = num(ra[si.target_cost]), rb = ra.slice(), q1 = tq * s, q2 = tq - q1; if (shown === null) shown = s; bud += tc > 0 ? tc : tq; bud1 += tc > 0 ? tc * s : q1;
      sset(rb, 'taskrsrc_id', String(++nTr)); sset(rb, 'task_id', id2); sset(rb, 'guid', '');
      sset(rb, 'target_qty', numStr(q2)); sset(rb, 'remain_qty', numStr(q2)); sset(rb, 'target_cost', numStr(tc - tc * s)); sset(rb, 'remain_cost', numStr(tc - tc * s));
      ['act_reg_qty', 'act_ot_qty', 'act_reg_cost', 'act_ot_cost', 'act_this_per_cost', 'act_this_per_qty', 'target_lag_drtn_hr_cnt', 'relag_drtn_hr_cnt'].forEach(function (f) { sset(rb, f, '0'); });
      ['act_start_date', 'act_end_date'].forEach(function (f) { sset(rb, f, ''); });
      sset(rb, 'target_qty_per_hr', remH > 0 ? (q2 / remH).toFixed(4) : '0'); sset(rb, 'remain_qty_per_hr', remH > 0 ? (q2 / remH).toFixed(4) : '0');
      sset(ra, 'target_qty', numStr(q1)); sset(ra, 'remain_qty', '0'); sset(ra, 'target_cost', numStr(tc * s)); sset(ra, 'remain_cost', '0'); sset(ra, 'remain_qty_per_hr', '0');
      sset(ra, 'target_qty_per_hr', elH > 0 ? (q1 / elH).toFixed(4) : '0'); if (!ra[si.act_start_date]) sset(ra, 'act_start_date', m2t(AS)); sset(ra, 'act_end_date', m2t(AF));
      ['restart_date', 'reend_date', 'rem_late_start_date', 'rem_late_end_date'].forEach(function (f) { sset(ra, f, ''); }); sset(ra, 'target_start_date', m2t(AS)); sset(ra, 'target_end_date', m2t(AF));
      var rt = ra[si.rsrc_type]; if (rt === 'RT_Labor') { w1 += q1; w2 += q2; } else if (rt === 'RT_Equip') { e1 += q1; e2 += q2; }
      TS.rows.push(rb);
    });
    // ---- Part 2 (not started)
    set(r2, 'task_id', id2); set(r2, 'task_code', c2); set(r2, 'task_name', cut(nm, n2)); set(r2, 'guid', ''); set(r2, 'status_code', 'TK_NotStart'); set(r2, 'phys_complete_pct', '0');
    ['act_start_date', 'act_end_date', 'suspend_date', 'resume_date', 'float_path', 'float_path_order', 'external_early_start_date', 'external_late_end_date'].forEach(function (f) { set(r2, f, ''); });
    set(r2, 'target_drtn_hr_cnt', numStr(remH)); set(r2, 'remain_drtn_hr_cnt', numStr(remH));
    ['act_work_qty', 'act_equip_qty', 'act_this_per_work_qty', 'act_this_per_equip_qty'].forEach(function (f) { set(r2, f, '0'); });
    if (rs.length) { set(r2, 'target_work_qty', numStr(w2)); set(r2, 'remain_work_qty', numStr(w2)); set(r2, 'target_equip_qty', numStr(e2)); set(r2, 'remain_equip_qty', numStr(e2)); }
    else { set(r2, 'target_work_qty', r1[ti.remain_work_qty] || '0'); set(r2, 'target_equip_qty', r1[ti.remain_equip_qty] || '0'); }
    var note = [];
    if (S.dStart === 'next') {
      var t0 = (Math.floor(dd / 1440) + 1) * 1440, ns = cal.atStart(cal.cum(t0));
      if (!r2[ti.cstr_type]) { set(r2, 'cstr_type', 'CS_MSOA'); set(r2, 'cstr_date', m2t(ns)); } else if (ti.cstr_type2 !== undefined && !r2[ti.cstr_type2]) { set(r2, 'cstr_type2', 'CS_MSOA'); set(r2, 'cstr_date2', m2t(ns)); } else note.push('start-on-or-after for the next day not added: both constraint slots are in use');
    }
    // ---- Part 1 (completed)
    set(r1, 'task_code', c1); set(r1, 'task_name', cut(nm, n1)); set(r1, 'status_code', 'TK_Complete'); set(r1, 'phys_complete_pct', '100');
    set(r1, 'act_end_date', m2t(AF)); set(r1, 'remain_drtn_hr_cnt', '0'); set(r1, 'target_drtn_hr_cnt', numStr(elH)); set(r1, 'target_start_date', r1[ti.act_start_date]); set(r1, 'target_end_date', m2t(AF));
    ['early_start_date', 'early_end_date', 'late_start_date', 'late_end_date', 'restart_date', 'reend_date', 'rem_late_start_date', 'rem_late_end_date', 'total_float_hr_cnt', 'free_float_hr_cnt', 'expect_end_date', 'cstr_type', 'cstr_date', 'cstr_type2', 'cstr_date2', 'suspend_date', 'resume_date', 'float_path', 'float_path_order'].forEach(function (f) { set(r1, f, ''); });
    set(r1, 'driving_path_flag', 'N'); set(r1, 'remain_work_qty', '0'); set(r1, 'remain_equip_qty', '0');
    if (rs.length) { set(r1, 'target_work_qty', numStr(w1)); set(r1, 'target_equip_qty', numStr(e1)); } else { set(r1, 'target_work_qty', r1[ti.act_work_qty] || '0'); set(r1, 'target_equip_qty', r1[ti.act_equip_qty] || '0'); }
    TT.rows.push(r2); copyRows('TASKACTV', 'task_id', id1, id2); copyRows('UDFVALUE', 'fk_id', id1, id2);
    // ---- relationships
    var cnt = { p1: 0, p2: 0, s1: 0, s2: 0 }, retained = Mo.retainedLogic, toP1Succ = [];
    (predsOf.get(id1) || []).forEach(function (r) {
      var t = r[pi.pred_type], toP2;
      if (S.dLinks === 'simple') toP2 = false;
      else toP2 = t === 'PR_FF' || t === 'PR_SF' || (t === 'PR_FS' && retained && statusOfId.get(r[pi.pred_task_id]) !== 'TK_Complete');   // only the links P6 applied to the remaining work
      if (toP2) { r[pi.task_id] = id2; cnt.p2++; } else cnt.p1++;
    });
    (succsOf.get(id1) || []).forEach(function (r) {
      var t = r[pi.pred_type], toP2;
      if (S.dLinks === 'simple') toP2 = true;
      else toP2 = t === 'PR_FS' || t === 'PR_FF' || !Mo.lagFromActual;   // SS / SF follow the actual start only when the file measures lags from it
      if (toP2) { r[pi.pred_task_id] = id2; cnt.s2++; } else { cnt.s1++; if (t === 'PR_SS') toP2Cand(r); }
    });
    function toP2Cand(r) { toP1Succ.push(r); }
    var newLink = function (p, sId, ty) { var l = PT.fields.map(function () { return ''; }); l[pi.task_pred_id] = String(++nRel); l[pi.task_id] = sId; l[pi.pred_task_id] = p; l[pi.proj_id] = r1[ti.proj_id]; if (pi.pred_proj_id !== undefined) l[pi.pred_proj_id] = r1[ti.proj_id]; l[pi.pred_type] = ty; l[pi.lag_hr_cnt] = '0'; PT.rows.push(l); };
    // Part 2 whose finish would drive nothing: FF+0 to the SS successor, only where that cannot move a date
    if (!cnt.s2 && k !== undefined) {
      var best = null; toP1Succ.forEach(function (r) { var q = Mo.idxOf.get(r[pi.task_id]); if (q === undefined || Mo.status[q] === CMP || Mo.EF[q] < Mo.EF[k]) return; if (best === null || Mo.ES[q] < Mo.ES[best]) best = q; });
      if (best !== null) { newLink(id2, idOfK(best), 'PR_FF'); cnt.s2++; note.push('FF+0 tie added from Part 2 to ' + Mo.code[best] + ' (the finish drove nothing)'); }
      else if (pFin >= 0 && pFin !== k && Mo.EF[pFin] >= Mo.EF[k]) { newLink(id2, idOfK(pFin), 'PR_FS'); cnt.s2++; note.push('FS+0 tie added from Part 2 to the project finish ' + Mo.code[pFin] + ' (the finish drove nothing; review the logic in P6)'); }
      else note.push('Part 2 has no successor: the original finish drove nothing - add a finish successor in P6');
    }
    // Part 1 without a predecessor: tied from the project start, by the actual dates (as the logic clean-up does)
    if (!cnt.p1 && pStart >= 0 && pStart !== k) {
      var sf = Mo.actEnd[pStart] !== null ? Mo.actEnd[pStart] : Mo.EF[pStart], ss0 = Mo.actStart[pStart] !== null ? Mo.actStart[pStart] : Mo.ES[pStart];
      var ty = AS >= sf ? 'PR_FS' : AS >= ss0 ? 'PR_SS' : null;
      if (ty) { newLink(idOfK(pStart), id1, ty); cnt.p1++; note.push(ty.substr(3) + '+0 from the project start ' + Mo.code[pStart] + ' to Part 1 (no predecessor left on it)'); }
    }
    var link = PT.fields.map(function () { return ''; }); link[pi.task_pred_id] = String(++nRel); link[pi.task_id] = id2; link[pi.pred_task_id] = id1; link[pi.proj_id] = r1[ti.proj_id]; if (pi.pred_proj_id !== undefined) link[pi.pred_proj_id] = r1[ti.proj_id]; link[pi.pred_type] = 'PR_FS'; link[pi.lag_hr_cnt] = '0'; PT.rows.push(link);
    out.n++;
    out.rows.push({ code: code, name: nm, c1: c1, n1: cut(nm, n1), as: m2t(AS), af: m2t(AF), d1: Math.round(el / dh * 100) / 100, c2: c2, n2: cut(nm, n2), d2: Math.round(rem / dh * 100) / 100, share: shown === null ? '' : Math.round(shown * 1000) / 10, nRes: rs.length, pType: PCT_TYPE[r1[ti.complete_pct_type]] || r1[ti.complete_pct_type], ev0: Math.round(evShare * 1000) / 10, ev1: bud > 0 ? Math.round(bud1 / bud * 1000) / 10 : '', evOk: !(bud > 0) || Math.abs(bud1 / bud - evShare) < 0.005, cnt: cnt, note: note.join('; '), ef0: k !== undefined ? Mo.EF[k] : null });
  });
  // ---- recalculate every date from the split file
  var M2 = makeModel(xr, mo), end = M2.byCode.get(endCode); if (end === undefined) end = M2.defaultEnd();
  refreshDates(xr, M2, end);
  var moved = 0, ex = [];
  before.forEach(function (ef, c) { var kk = M2.byCode.get(c); if (kk === undefined) return; if (Math.abs(M2.EF[kk] - ef) > 1) { moved++; if (ex.length < 6) ex.push(c); } });
  out.rows.forEach(function (x) { var k2 = M2.byCode.get(x.c2); x.s2 = m2t(M2.ES[k2]); x.f2 = m2t(M2.EF[k2]); if (x.ef0 !== null && Math.abs(M2.EF[k2] - x.ef0) > 1) { moved++; if (ex.length < 6) ex.push(x.c2); } });
  out.evBad = out.rows.filter(function (x) { return !x.evOk; }).length;
  out.moved = moved; out.movedEx = ex; out.finish = m2t(M2.EF[end]); out.bytes = writeXER(xr);
  return out;
}
/* rewrite early / late dates, float, longest-path flag and assignment dates from a model of the file */
function refreshDates(xr, M, end) {
  var TT = xr.tables.TASK, ti = TT.idx, lp = M.longestPath(end), fin = M.EF[end];
  M.backward(M.useProjEndForFloat && M.mustFinish ? M.mustFinish : fin);
  for (var k = 0; k < M.n; k++) {
    if (M.status[k] === CMP || M.type[k] === 'TT_LOE' || M.type[k] === 'TT_WBS') continue;
    var r = TT.rows[k], es = m2t(M.ES[k]), ef = m2t(M.EF[k]);
    r[ti.early_start_date] = es; r[ti.early_end_date] = ef; r[ti.restart_date] = es; r[ti.reend_date] = ef;
    if (!isNaN(M.LF[k])) { r[ti.late_start_date] = m2t(M.LS[k]); r[ti.late_end_date] = m2t(M.LF[k]); if (ti.rem_late_start_date !== undefined) { r[ti.rem_late_start_date] = m2t(M.LS[k]); r[ti.rem_late_end_date] = m2t(M.LF[k]); } r[ti.total_float_hr_cnt] = numStr(M.TF[k] / 60); }
    if (M.status[k] === NS) { r[ti.target_start_date] = es; r[ti.target_end_date] = ef; }
    else if (r[ti.target_start_date] && r[ti.target_start_date] === r[ti.act_start_date]) r[ti.target_end_date] = ef;
    if (ti.driving_path_flag !== undefined) r[ti.driving_path_flag] = lp.set[k] ? 'Y' : 'N';
  }
  var TS = xr.tables.TASKRSRC; if (TS) { var ri = TS.idx; TS.rows.forEach(function (r) { var k = M.idxOf.get(r[ri.task_id]); if (k === undefined || M.status[k] === CMP || M.type[k] === 'TT_LOE' || M.type[k] === 'TT_WBS') return; r[ri.restart_date] = m2t(M.ES[k]); r[ri.reend_date] = m2t(M.EF[k]); if (!isNaN(M.LF[k]) && ri.rem_late_start_date !== undefined) { r[ri.rem_late_start_date] = m2t(M.LS[k]); r[ri.rem_late_end_date] = m2t(M.LF[k]); } if (M.status[k] === NS) { r[ri.target_start_date] = m2t(M.ES[k]); r[ri.target_end_date] = m2t(M.EF[k]); } }); }
  var P = xr.tables.PROJECT; if (P && P.idx.scd_end_date !== undefined) P.rows[0][P.idx.scd_end_date] = m2t(fin);
}
var SPLIT_HEAD = ['Original ID', 'Original name', 'Part 1 ID (completed)', 'Part 1 actual start', 'Part 1 actual finish', 'Part 1 duration (d)', 'Part 2 ID (not started)', 'Part 2 start', 'Part 2 finish', 'Part 2 duration (d)', '% complete type', 'Earned % before split', 'Budget share in Part 1 (%) = earned after', 'Earned value kept?', 'Assignments split', 'Predecessor links on Part 1 / Part 2', 'Successor links on Part 1 / Part 2', 'Note'];
function splitRows(sp) { return sp.rows.map(function (x) { return [x.code, x.name, x.c1, x.as, x.af, x.d1, x.c2, x.s2, x.f2, x.d2, x.pType, x.ev0, x.ev1 === '' ? 'no resources' : x.ev1, x.ev1 === '' ? '-' : x.evOk ? 'Yes' : 'NO - budget split by ' + (sp.dRes === 'units' ? 'actual units' : 'duration'), x.nRes, x.cnt.p1 + ' / ' + x.cnt.p2, x.cnt.s1 + ' / ' + x.cnt.s2, x.note]; }).concat(sp.skipped.map(function (s) { return [s[0], '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Not split: ' + s[1]]; })); }

/* ============================ worker API ================================== */
function loadedMsg(M, type, val) {
  M.run(true); if (val && !val.tf) val.tf = M.validateFloat(); M.run(true);
  var end = M.defaultEnd(), s = lpSummary(M, end), finishActs = [];
      for (var k = 0; k < M.n; k++) if (M.status[k] !== CMP && (M.type[k] === 'TT_FinMile' || M.type[k] === 'TT_Mile')) finishActs.push({ i: k, code: M.code[k], name: M.name[k], ef: m2t(M.EF[k]) });
      finishActs.sort(function (a, b) { return a.ef < b.ef ? 1 : -1; });
      var counts = { total: M.n, complete: 0, active: 0, notStarted: 0 };
      for (var k2 = 0; k2 < M.n; k2++) { if (M.status[k2] === CMP) counts.complete++; else if (M.status[k2] === ACT) counts.active++; else counts.notStarted++; }
  return {
    type: type, project: M.projShort, dataDate: m2t(M.dd), mustFinish: m2t(M.mustFinish), endIdx: end, endCode: M.code[end], endName: M.name[end], finish: m2t(M.EF[end]),
        lpCount: s.count, paths: s.paths, merges: s.merges, validation: val, counts: counts, rels: M.m, calendars: M.calList, warnings: M.warnings, engineVersion: ENGINE_VERSION,
        options: { retainedLogic: M.retainedLogic, lagFromActual: M.lagFromActual, lagAuto: !!M.lagAuto, lagCal: M.lagCalMode, externalLinks: M.externalLinks, multiProject: M.multiProject || 1 },
        finishActs: finishActs.slice(0, 400),
        lpList: s.list.slice(0, 3000).map(function (k) { return { code: M.code[k], name: M.name[k], es: m2t(M.ES[k]), ef: m2t(M.EF[k]), rem: fmtNum(M.rem[k] / 60 / M.cals[M.calCur[k]].dayHrs), status: M.status[k] }; })
  };
}

var STATE = {};
function lpSummary(M, end) {
  M.run();
  var lp = M.longestPath(end), pc = countPaths(M, lp, end), list = [];
  for (var k = 0; k < M.n; k++) if (lp.set[k]) list.push(k);
  list.sort(function (a, b) { return M.ES[a] - M.ES[b] || M.EF[a] - M.EF[b]; });
  return { lp: lp, count: list.length, paths: pc.paths, merges: pc.merges, list: list };
}

function handle(msg, post) {
  var d = msg;
  try {
    if (d.cmd === 'load') {
      post({ type: 'progress', text: 'Reading XER...' });
      var xr = parseXER(d.buffer);
      post({ type: 'progress', text: 'Building network and calendars...' });
      var M = new Model(xr);
      M.run();
      var val = M.validate();
      // v2.0: P6 files differ in how the SS-lag option is stored; keep the setting that reproduces P6's own dates
      if (val.mismatches) { M.lagFromActual = !M.lagFromActual; M.run(true); var val2 = M.validate(); if (val2.mismatches < val.mismatches) { val = val2; M.lagAuto = true; } else { M.lagFromActual = !M.lagFromActual; M.run(true); } }
      var end = M.defaultEnd();
      var s = lpSummary(M, end);
      STATE = { xr: xr, M: M, end: end, fileName: d.fileName, xr0: xr, M0: M, val0: val, mo: { lagFromActual: M.lagFromActual, logicMode: 'file' }, prep: null };
      post(loadedMsg(M, 'loaded', val));
    } else if (d.cmd === 'prepare') {
      if (!STATE.M0) throw new Error('No schedule is loaded yet - load the XER first.');
      if (STATE.M !== STATE.M0 && STATE.M.calEdits) { var Mc = STATE.M, M0c = STATE.M0; M0c.calEdits = Mc.calEdits; M0c.holidayReport = Mc.holidayReport; Object.keys(Mc.calEdits).forEach(function (id) { M0c.cals[id] = Mc.cals[id]; }); M0c.lastValid = false; }
      STATE.M0.reset(); STATE.M0.run(true);
      var pr = prepare(STATE.xr0, STATE.M0, d.opts || {}, STATE.mo, post);
      STATE.xr = pr.xr; STATE.M = pr.M; STATE.prep = pr.P; STATE.moRun = pr.mo; STATE.end = pr.M.defaultEnd(); STATE.rec = null; STATE.changes = null;
      var pm = loadedMsg(pr.M, 'prepared', STATE.val0), P0 = pr.P;
      pm.prep = { cfg: P0.cfg, oosBefore: P0.oosBefore, relinked: P0.relinked, fixed: P0.asb.fixed, deleted: P0.asb.deleted, keptCount: P0.asb.kept.length, goneOpen: P0.goneOpen || 0, goneLinks: P0.goneLinks || 0, merged: P0.merged, tied: P0.tied, fixes: P0.fixes.slice(0, 400), fixCount: P0.fixes.length,
        reviewRows: P0.reviewRows.slice(0, 400), reviewCount: P0.reviewCount, reviewApplied: P0.reviewApplied || null, validation: P0.validation, oosAfterCount: P0.oosAfterCount, scopeLog: P0.scopeLog, compare: P0.compare ? P0.compare.slice(0, 500) : null, compareCount: P0.compare ? P0.compare.length : 0,
        finishFile: P0.finishFile, finishBefore: P0.finishBefore, finishAfter: P0.finishAfter, scoped: !!P0.scoped };
      post(pm);
    } else if (d.cmd === 'reviewXlsx') {
      if (!STATE.prep) throw new Error('Run the logic clean-up first.');
      var rx = buildReviewXLSX(STATE.prep, d.toolVersion); post({ type: 'file', tag: 'review', data: rx }, [rx.buffer]);
    } else if (d.cmd === 'baseline') {
      post({ type: 'baseline', bl: readBaseline(d.buffer), fileName: d.fileName });
    } else if (d.cmd === 'scopeTemplate') {
      var sx = buildScopeTemplateXLSX(); post({ type: 'file', tag: 'scopeTemplate', data: sx }, [sx.buffer]);
    } else if (d.cmd !== 'load' && !STATE.M) {
      throw new Error('No schedule is loaded yet - load the XER first.');
    } else if (d.cmd === 'lpFor') {
      var M2 = STATE.M; M2.reset(); M2.run(); var s2 = lpSummary(M2, d.endIdx);
      post({ type: 'lpFor', endIdx: d.endIdx, finish: m2t(M2.EF[d.endIdx]), lpCount: s2.count, paths: s2.paths, merges: s2.merges,
        lpList: s2.list.slice(0, 3000).map(function (k) { return { code: M2.code[k], name: M2.name[k], es: m2t(M2.ES[k]), ef: m2t(M2.EF[k]), rem: fmtNum(M2.rem[k] / 60 / M2.cals[M2.calCur[k]].dayHrs), status: M2.status[k] }; }) });
    } else if (d.cmd === 'candidates') {
      // activities for AI screening: LP + near-critical (low float) open tasks
      var M3 = STATE.M; M3.reset(); M3.run(); var e3 = d.endIdx; var lp3 = M3.longestPath(e3); M3.backward(M3.EF[e3]);
      var arr = [];
      for (var k3 = 0; k3 < M3.n; k3++) {
        if (M3.status[k3] === CMP || !isTask(M3.type[k3])) continue;
        var tf = M3.TF[k3] / 60 / M3.cals[M3.calCur[k3]].dayHrs;
        if (lp3.set[k3] || tf <= d.floatDays) arr.push({ code: M3.code[k3], name: M3.name[k3], lp: !!lp3.set[k3], tf: fmtNum(tf) });
      }
      arr.sort(function (a, b) { return (b.lp - a.lp) || (a.tf - b.tf); });
      post({ type: 'candidates', list: arr.slice(0, d.max || 600) });
    } else if (d.cmd === 'health') {
      var Mh = STATE.M; Mh.reset();
      var hol = parseHolidays(d.holidays);
      post({ type: 'health', checks: Mh.healthCheck(d.endIdx !== undefined ? d.endIdx : STATE.end, hol), holidays: hol.length });
    } else if (d.cmd === 'holidays') {
      var Mo = STATE.M; Mo.reset(); Mo.run(true);
      var endH = d.endIdx !== undefined ? d.endIdx : STATE.end, finB = Mo.EF[endH];
      var rep = Mo.applyHolidays(parseHolidays(d.holidays), d.calIds, dayIndex(Mo.dd), dayIndex(Mo.EF[endH]) + 730);
      Mo.run(true); var sH = lpSummary(Mo, endH);
      STATE.rec = null; STATE.changes = null;
      post({ type: 'holidaysApplied', report: rep, finishBefore: m2t(finB), finish: m2t(Mo.EF[endH]), endIdx: endH, lpCount: sH.count, paths: sH.paths, merges: sH.merges,
        lpList: sH.list.slice(0, 3000).map(function (k) { return { code: Mo.code[k], name: Mo.name[k], es: m2t(Mo.ES[k]), ef: m2t(Mo.EF[k]), rem: fmtNum(Mo.rem[k] / 60 / Mo.cals[Mo.calCur[k]].dayHrs), status: Mo.status[k] }; }) });
    } else if (d.cmd === 'run') {
      var M4 = STATE.M; M4.reset(); M4.run(true);
      var base = { ES: Float64Array.from(M4.ES), EF: Float64Array.from(M4.EF), rem: Float64Array.from(M4.rem) };
      var tl = d.opts.targets && d.opts.targets.length ? d.opts.targets : [{ endIdx: d.opts.endIdx }];
      var primEnd = tl.reduce(function (a, t) { return M4.EF[t.endIdx] > M4.EF[a] ? t.endIdx : a; }, tl[0].endIdx);
      var lpBase = lpSummary(M4, primEnd);
      var rec = new Recovery(M4, d.settings, d.aiRules);
      var t0 = Date.now();
      var res = rec.run(d.opts, function (p) { p.type = 'runProgress'; p.elapsed = Math.round((Date.now() - t0) / 1000); post(p); });
      M4.run();
      var changes = buildChanges(rec, base);
      if (d.opts.prev) changes.forEach(function (c) {
        var pv = d.opts.prev[c.key];
        if (!pv) { c.prevStatus = 'new'; return; }
        c.prevStatus = pv.newVal === c.newVal ? 'same' : 'changed';
        if (pv.approved === false) c.approved = false;
        if (c.prevStatus === 'same') { if (pv.why) c.why = pv.why; if (pv.risk) c.risk = pv.risk; }
      });
      STATE.rec = rec; STATE.base = base; STATE.final = rec.snap(); STATE.changes = changes; STATE.opts = d.opts; STATE.settings = rec.S; STATE.res = res; STATE.lpBase = lpBase;
      res.pathsBefore = lpBase.paths; res.elapsed = Math.round((Date.now() - t0) / 1000);
      res.totalCost = changes.reduce(function (a, c) { return a + (c.cost || 0); }, 0);
      res.holidayReport = M4.holidayReport || [];
      if (d.opts.prev) res.dropped = Object.keys(d.opts.prev).filter(function (k) { return d.opts.prev[k].approved !== false && !changes.some(function (c) { return c.key === k; }); }).length;
      post({ type: 'result', res: res, changes: changes.map(stripChange), gantt: lpRowsFor(rec, changes) });
    } else if (d.cmd === 'revalidate') {
      var rec2 = STATE.rec; STATE.changes.forEach(function (c, i) { c.approved = !!d.approved[i]; });
      applySelection(rec2, STATE.final, STATE.changes);
      var M6 = rec2.M; M6.run();
      var tr = rec2.targets.map(function (t) {
        var lp = M6.longestPath(t.end), a = 0, r = 0, c = 0;
        for (var k = 0; k < M6.n; k++) { if (lp.set[k]) c++; if (lp.set[k] && !t.lp0[k]) a++; else if (!lp.set[k] && t.lp0[k]) r++; }
        return { code: M6.code[t.end], finish: m2t(M6.EF[t.end]), met: dayIndex(M6.EF[t.end]) <= t.targetDay, lpCount: c, added: a, removed: r };
      });
      var pIdx = 0; rec2.targets.forEach(function (t, i) { if (t.fin0 > rec2.targets[pIdx].fin0) pIdx = i; }); var pr = tr[pIdx];
      STATE.selRes = { finish: pr.finish, lpCount: pr.lpCount, added: tr.reduce(function (a, x) { return a + x.added; }, 0), removed: tr.reduce(function (a, x) { return a + x.removed; }, 0), targets: tr };
      post({ type: 'revalidated', res: STATE.selRes, met: tr.every(function (x) { return x.met; }), gantt: lpRowsFor(rec2, STATE.changes) });
    } else if (d.cmd === 'export') {
      var rec3 = STATE.rec, M5 = rec3.M;
      STATE.changes.forEach(function (c, i) { c.approved = !!d.approved[i]; if (d.texts && d.texts[i]) { c.why = d.texts[i].why || c.why; c.risk = d.texts[i].risk || c.risk; } });
      applySelection(rec3, STATE.final, STATE.changes);
      M5.run();
      var approved = STATE.changes.filter(function (c) { return c.approved; });
      approved.forEach(function (c) { var k = c.kind === 'rel' ? M5.rSucc[c.j] : c.k; c.aS = m2t(M5.ES[k]); c.aF = m2t(M5.EF[k]); });
      var label = d.runType === 'revised' ? 'REVISED' : 'RECOVERY';
      var S5 = Object.assign(alignDefaults(), dDefaults(), d.settings || {}), AL = null, prog0 = progressPct(STATE.M0, null), prog1 = null;
      if (S5.alOn || S5.dOn || S5.alCompleted !== false) { post({ type: 'progress', text: 'Planned = actual: aligning in-progress activities...' }); AL = alignRun(rec3, S5, post); prog1 = progressPct(M5, AL); }
      var ties = finishTies(rec3, STATE.changes); if (AL && AL.rTies.length) ties = ties.concat(AL.rTies.filter(function (t) { return !ties.some(function (x) { return x.p === t.p && x.s === t.s; }); }));   // v3.4: FF+0 for links relaxed to SS by the restart step
      var xer = buildXER(rec3, STATE.changes, { idSuffix: d.idSuffix, versionTag: d.versionTag, label: label, ties: ties, align: AL, alignCompleted: S5.alCompleted !== false, alignInProgress: S5.alOn, revisedFinish: d.runType === 'revised' ? d.revisedFinish : '' });
      var SP = null;
      if (AL && AL.dCodes.length) { post({ type: 'progress', text: 'Option D: splitting ' + AL.dCodes.length + ' in-progress activities at the data date...' }); var shr = { ev: new Map() }; AL.dCodes.forEach(function (c) { var kk = M5.byCode.get(c); shr.ev.set(c, AL.dEv[kk]); });
        SP = splitInProgress(xer, AL.dCodes, S5, STATE.moRun || STATE.mo, M5.code[rec3.end], shr); xer = SP.bytes; SP.bytes = null; }
      if (AL) alignRestore(rec3, AL);
      M5.run();
      var lpRows = lpRowsFor(rec3, STATE.changes);
      var lpA = M5.longestPath(rec3.end);
      var info = {
        versionTag: d.versionTag, generated: d.generated, project: M5.projShort, newProject: M5.projShort + d.idSuffix, dataDate: m2t(M5.dd), endActivity: M5.code[rec3.end] + ' - ' + M5.name[rec3.end],
        finishBefore: STATE.res.finishBefore, target: STATE.res.target, finishAfter: m2t(M5.EF[rec3.end]), mode: STATE.opts.mode === 'maintain' ? 'Maintain current longest path' : 'Ignore longest path (pure crashing)',
        lpBefore: STATE.res.lpBefore, lpAfter: count(lpA.set), pathsBefore: STATE.lpBase.paths, settings: STATE.settings, narrative: d.narrative || '',
        targets: rec3.targets.map(function (t) { return { code: M5.code[t.end], name: M5.name[t.end], before: m2t(t.fin0), target: m2t(t.targetDay * 1440).substr(0, 10), after: m2t(M5.EF[t.end]) }; }),
        totalCost: approved.reduce(function (a, c) { return a + (c.cost || 0); }, 0), currency: STATE.settings.currency || '', health: d.health || [], holidayReport: M5.holidayReport || []
      };
      var notes = (d.notes || []).concat([
        'Data date kept at ' + m2t(M5.dd) + '.' + (approved.some(function (c) { return c.kind === 'as' || (c.ip && c.ip.b > 0); }) ? ' In-progress methods B/C changed progress % / actual starts as listed; original actual starts are kept in a UDF and must be supported by site records.' : ' No progress or actual dates were changed.'),
        'For changed activities: Original Duration = Remaining Duration for not-started activities; only Remaining Duration changed for in-progress activities. Resource units kept (Fixed Duration & Units) and units/time recalculated; assignment dates aligned to the recovered dates so P6 keeps the new durations on import.',
        'The ' + (label === 'REVISED' ? 'revised' : 'recovered') + ' XER uses project ID "' + info.newProject + '" so it imports as a new project. Schedule it (F9) with the same options before use. Changed activities carry their references in UDF "Recovery ' + d.versionTag + ' Change Ref".',
        (M5.holidayReport && M5.holidayReport.length) ? 'Public holidays were added to calendars before the recovery: ' + M5.holidayReport.map(function (h) { return h.calendar + ' (' + h.days + ' days)'; }).join('; ') + '. Dates marked (approx.) must be confirmed against the official announcement.' : 'Calendars were used as stored in the XER. Check that public holidays (e.g. Eid, national days) for the recovery window are present in the calendars.'
      ]).concat(rec3.warnings || []);
      post({ type: 'progress', text: 'Re-reading the written XER to validate it...' });
      if (AL) { info.finishAfter = AL.finish; }
      if (SP) { info.finishAfter = SP.finish.substr(0, 16); info.split = SP;
        var p2of = new Map(); SP.rows.forEach(function (x) { p2of.set(x.code, x); });
        STATE.changes.forEach(function (c) { var x = p2of.get(c.actId); if (!x || !c.approved || (c.kind !== 'dur' && c.kind !== 'cal')) return; c.actId = x.c2; c.actName = x.n2; c.action = (c.action || '') + ' (applies to Part 2, the remaining work after the split)'; }); }
      var vx = validateXR(parseXER(xer), STATE.moRun || STATE.mo, info.finishAfter, M5.code[rec3.end]);
      info.validation = vx.rows; info.prep = STATE.prep; info.label = label; info.revisedFinish = d.runType === 'revised' ? d.revisedFinish : '';
      var alOut = null;
      if (AL) {
        info.align = { rows: alignRows(AL), cnt: AL.cnt, shifted: AL.shifted, nBig: AL.nBig, prog0: prog0, prog1: prog1, finish: SP ? SP.finish : AL.finish, finishBefore: AL.finishBefore, completed: S5.alCompleted !== false, order: S5.alOn ? S5.alOrder : 'A/B/C off', dOn: !!S5.dOn, dApply: S5.dApply, dRes: S5.dRes, dLinks: S5.dLinks, rStat: AL.rStat, rRows: AL.rRows, rounded: AL.rounded, roundedDown: AL.roundedDown || 0, rOn: S5.alR !== false, roundOn: S5.alRound !== false };
        alOut = { cnt: AL.cnt, nShift: AL.shifted.length, nBig: AL.nBig, prog0: prog0, prog1: prog1, finish: info.align.finish, finishBefore: AL.finishBefore, rows: info.align.rows.filter(function (r) { return r[14].length === 1; }).slice(0, 300),
          restart: AL.rStat, dGap: !!S5.dOn && S5.dApply === 'gap', restartRows: AL.rRows.slice(0, 300), rounded: AL.rounded.length, roundedDown: AL.roundedDown || 0, rOn: S5.alR !== false, roundOn: S5.alRound !== false, split: SP ? { n: SP.n, evBad: SP.evBad, skipped: SP.skipped.length, skippedEx: SP.skipped.slice(0, 5), moved: SP.moved, movedEx: SP.movedEx, rows: splitRows(SP).slice(0, 300) } : null, abc: !!S5.alOn };
      }
      var chOut = STATE.changes.map(stripChange);
      zipDeflate(buildLogXLSX(info, STATE.changes, lpRows, notes, d.toolVersion, true)).then(function (xlsx) {
        post({ type: 'exported', xer: xer, xlsx: xlsx, finishAfter: info.finishAfter, validation: vx.rows, label: label, changes: chOut, ties: ties.length, align: alOut }, [xer.buffer, xlsx.buffer]);
      }).catch(function (e) { post({ type: 'error', message: e && e.message ? e.message : String(e) }); });
    }
  } catch (e) {
    post({ type: 'error', message: e && e.message ? e.message : String(e), stack: e && e.stack });
  }
}
function handleXlsx(d, post) {
  return readXLSX(d.buffer).then(function (sh) {
    if (d.tag === 'scope') post({ type: 'xlsxRead', tag: 'scope', scope: scopeFromSheets(sh), fileName: d.fileName });
    else post({ type: 'xlsxRead', tag: 'review', review: reviewFromSheets(sh), fileName: d.fileName });
  }).catch(function (e) { post({ type: 'xlsxError', tag: d.tag, message: e && e.message ? e.message : String(e) }); });
}
function stripChange(c) { var o = Object.assign({}, c); return o; }

var API = { handleXlsx: handleXlsx, readXLSX: readXLSX, prepare: prepare, Graph: Graph, validateXR: validateXR, applyScope: applyScope, makeModel: makeModel, buildReviewXLSX: buildReviewXLSX, buildScopeTemplateXLSX: buildScopeTemplateXLSX, scopeFromSheets: scopeFromSheets, reviewFromSheets: reviewFromSheets, getState: function () { return STATE; }, parseHolidays: parseHolidays, calendarDataWithExceptions: calendarDataWithExceptions, parseXER: parseXER, writeXER: writeXER, Model: Model, Recovery: Recovery, defaultSettings: defaultSettings, buildChanges: buildChanges, buildXER: buildXER, buildLogXLSX: buildLogXLSX, handle: handle, m2t: m2t, t2m: t2m, countPaths: countPaths, lpSummary: lpSummary, zipDeflate: zipDeflate, alignRun: alignRun, alignDefaults: alignDefaults, dDefaults: dDefaults };
if (typeof module !== 'undefined' && typeof E === 'undefined') module.exports = API;
return API;
})();
