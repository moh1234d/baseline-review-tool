/* ===== ENGINE PART 23 (v9.83): shared project workspace – file signature, project match, automatic roles ===== */
/* A schedule file is summarised once (signature) so the tool can tell which project it belongs to and what role it plays,
   without reading the stored files again. */
E.wsHash = function (s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/* deterministic, nested sample of activity IDs: an ID is kept when its hash is a multiple of k (k a power of two).
   A file sampled at k=8 holds every ID a k=16 sample of the same IDs would hold, so any two samples can be compared. */
E.wsSample = function (codes, want) {
  want = want || 1500; let k = 1; while (codes.length / k > want) k *= 2;
  return { k, codes: (k === 1 ? codes.slice() : codes.filter(c => E.wsHash(c) % k === 0)).sort() };
};
/* progress by duration: done share of the planned working days of task-dependent activities (milestones and LOE left out) */
E.wsPct = function (M) {
  let d = 0, r = 0; for (const t of M.tasks) { if (t.type !== 'TT_Task' && t.type !== 'TT_Rsrc') continue; const du = +t.durWd || 0; if (du <= 0) continue; d += du;
    r += t.status === 'TK_Complete' ? 0 : t.status === 'TK_NotStart' ? du : Math.min(du, Math.max(0, +t.remWd || 0)); }
  return d ? Math.round((1 - r / d) * 1000) / 10 : 0;
};
/* a readable project name from the top WBS node: the parts that name the update, revision or date are dropped */
E.wsName = function (M) {
  const top = Object.values(M.wbs || {}).find(w => !w.parent || !(M.wbs || {})[w.parent]);
  const raw = String((top && top.name) || (M.proj && M.proj.proj_short_name) || '').trim();
  const noise = /\b(upd(ate)?|as on|as of|rev(ision)?\s*\d*|r\d+|baseline|submit(ted)?|programme|program|schedule|data date)\b|\d{1,2}[-./ ]\d{1,2}[-./ ]\d{2,4}|\d{1,2}[-./ ]?[a-z]{3}[-./ ]?\d{2,4}|\b\d{4}\b/i;
  const parts = raw.split(/\s+[-–—|]\s+/).map(s => s.trim()).filter(Boolean), keep = parts.filter(p => !noise.test(p));
  const pick = (keep.length ? keep : parts).slice().sort((a, b) => b.length - a.length)[0] || raw;
  return pick.replace(/\s+/g, ' ').slice(0, 80) || 'Untitled project';
};
E.wsSig = function (M, o) {
  o = o || {}; const codes = M.tasks.filter(t => t.type !== 'TT_WBS').map(t => t.code);
  return { n: M.tasks.length, dd: M.dataDate == null ? null : M.dataDate, pct: E.wsPct(M), short: (M.proj && M.proj.proj_short_name) || '', title: E.wsName(M),
    start: M.minES == null ? null : M.minES, finish: M.maxEF == null ? null : M.maxEF, ...(() => { const x = E.wsSample(codes, o.sample); return { k: x.k, codes: x.codes }; })() };
};
/* share (%) of b's activity IDs found in a, both cut down to the coarser of the two samples */
E.wsMatch = function (a, b) {
  if (!a || !b || !a.codes || !b.codes || !b.codes.length) return 0; const K = Math.max(a.k || 1, b.k || 1);
  const cut = s => (s.k || 1) === K ? s.codes : s.codes.filter(c => E.wsHash(c) % K === 0);
  const A = new Set(cut(a)), B = cut(b); if (!B.length) return 0; let hit = 0; for (const c of B) if (A.has(c)) hit++;
  return Math.round(hit / B.length * 1000) / 10;
};
/* best match of a signature among the projects' schedule files: { p, pct } */
E.wsFindProject = function (projects, sig, min) {
  min = isFinite(+min) ? +min : 60; let best = null;
  for (const p of projects || []) for (const f of p.files || []) { if (f.kind !== 'xer' || !f.sig) continue; const m = E.wsMatch(f.sig, sig); if (!best || m > best.pct) best = { p, pct: m }; }
  return best && best.pct >= min ? best : best ? Object.assign(best, { weak: true }) : null;
};
/* roles: files [{ sha, kind:'xer', role:'auto'|'base'|'upd'|'prev'|'cur'|'extra', sig:{dd,pct} }]
   baseline = the file marked Baseline, else the earliest file with no progress (pct <= baseMax)
   updates  = the rest, by data date; Current = marked or newest; Previous = marked or the one before Current */
E.wsRoles = function (files, o) {
  o = o || {}; const baseMax = isFinite(+o.baseMax) ? +o.baseMax : 1; const dd = f => (f.sig && f.sig.dd != null ? f.sig.dd : -1e9);
  const xs = (files || []).filter(f => f.kind === 'xer' && f.role !== 'extra').sort((a, b) => dd(a) - dd(b) || String(a.name).localeCompare(String(b.name)));
  let base = xs.find(f => f.role === 'base') || null;
  if (!base) base = xs.find(f => f.role === 'auto' || !f.role ? (f.sig && +f.sig.pct <= baseMax) : false) || null;
  const ups = xs.filter(f => f !== base);
  let cur = ups.find(f => f.role === 'cur') || ups[ups.length - 1] || null;
  let prev = ups.find(f => f.role === 'prev' && f !== cur) || null;
  if (!prev && cur) { const before = ups.filter(f => f !== cur && dd(f) <= dd(cur)); prev = before[before.length - 1] || null; }
  const role = {}; (files || []).forEach(f => { role[f.sha] = f.kind !== 'xer' ? 'doc' : f.role === 'extra' ? 'extra' : f === base ? 'base' : f === cur ? 'cur' : f === prev ? 'prev' : 'upd'; });
  /* what each page uses */
  const use = {
    quick: [cur || base].filter(Boolean),
    compare: prev && cur ? [prev, cur] : base && cur ? [base, cur] : [],
    delay: (base || ups[0]) && ups.filter(f => f !== (base || ups[0])).length ? [base || ups[0], ...ups.filter(f => f !== (base || ups[0]) && dd(f) <= dd(cur))] : [],
    recovery: (base || prev) && cur ? [base || prev, cur] : []
  };
  return { base, cur, prev, ups, role, use, latest: cur || base };
};
E.WS_ROLE_LABEL = { base: 'Baseline', upd: 'Update', prev: 'Previous', cur: 'Current', extra: 'Extra (not used)', doc: 'Document' };
