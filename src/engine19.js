/* ===== ENGINE PART 19 (v9.75): out-of-sequence progress in a progress update – what broke, the likely reason, and the effect on the forecast.
   A relationship is out of sequence when its successor has progress the link does not allow yet:
   FS – successor started (or finished) while the predecessor is not finished; SS – successor started while the predecessor has not started;
   FF – successor finished while the predecessor is not finished. ===== */
E.OOS_PATTERNS = {
  stale: ['Predecessor never updated', 'The predecessor shows no progress although it was planned to start well before the data date while its successor went ahead – it was probably done (or dropped) but not progressed in P6.', 'Ask the contractor to actualise, or delete, these predecessors.'],
  approval: ['Approval / delivery / clearance not actualised', 'The predecessor is an approval, submittal, delivery, permit, clearance, handover or milestone. Either the work started at risk or the date was not entered.', 'Get the real dates; flag work that started before approval or delivery.'],
  parallel: ['Parallel work linked in series', 'Both activities are in the same area and stage and are done side by side; the “successor” finished or started first, so the order of the link is arbitrary.', 'Use SS / FF without lag between them, or remove the link.'],
  strict: ['Logic stricter than the work', 'Both activities are progressing at the same time on an FS link: in reality the work overlaps.', 'Change FS to SS + lag (keep an FF), as the recovery tool does for work in progress.'],
  reversed: ['Reversed order', 'The successor started before its predecessor started: the area / crew sequence changed (e.g. zone B before zone A) or the link points the wrong way.', 'Reverse or re-link to the as-built order.'],
  behind: ['Predecessor behind its successor', 'The successor is finished while its predecessor is still open (in progress, or planned only recently) – the predecessor’s progress was probably not reported, or the link is not needed.', 'Update the predecessor’s progress, or remove the link if it is not needed.'],
  other: ['Other', 'No clear pattern – check the pair.', 'Confirm the intended sequence with the contractor.']
};
E.OOS_APPROVAL = /submi|approv|shop ?draw|procure|purchas|deliver|fabricat|permit|authorit|\bnoc\b|inspection|mock ?-?up|sample|clearance|hand ?over|access|release|\bntp\b|notice to proceed|award|mobili/i;
E.oosCheck = function (M, opt) {
  opt = opt || {}; const dd = M.dataDate, stale = opt.staleDays == null ? 30 : opt.staleDays;
  const live = t => t && t.type !== 'TT_LOE' && t.type !== 'TT_WBS', NS = 'TK_NotStart', AC = 'TK_Active', CP = 'TK_Complete';
  const progressed = M.tasks.filter(t => live(t) && t.status !== NS).length;
  const so = M.so || {}, setting = so.sched_retained_logic === 'N' ? (so.sched_progress_override === 'Y' ? 'Progress override' : 'Actual dates') : 'Retained logic', retained = setting === 'Retained logic';
  const parent = t => { const p = String(t.wbsPath || ''); return p.slice(0, p.lastIndexOf(' / ') > 0 ? p.lastIndexOf(' / ') : p.length); };
  const trades = (opt.trades || E.STRUCT_TRADES || []).map(r => [r[0], new RegExp(r[1], 'i')]), tradeOf = t => { for (const [n, rx] of trades) if (rx.test(t.name)) return n; return 'Other'; };
  const links = [];
  for (const t of M.tasks) { if (!live(t) || (t.status !== AC && t.status !== CP)) continue;
    for (const l of t.pre) { const p = l.from; if (!live(p)) continue; let kind = null;
      if (l.type === 'FS' && p.status !== CP) kind = p.status === NS ? (t.status === CP ? 'done_nostart' : 'start_nostart') : (t.as != null && p.as != null && t.as < p.as ? 'reversed' : 'overlap');
      else if (l.type === 'SS' && p.status === NS) kind = t.status === CP ? 'done_nostart' : 'start_nostart';
      else if (l.type === 'FF' && t.status === CP && p.status !== CP) kind = p.status === NS ? 'done_nostart' : 'ff_first';
      if (!kind) continue;
      const planned = p.ts != null ? p.ts : p.es, sameArea = p.wbs === t.wbs || (parent(p) === parent(t) && parent(t).split(' / ').length >= 3); // same WBS node, or siblings deep in the WBS (same room / floor)
      let pat;
      if (E.OOS_APPROVAL.test(p.name) || p.isMile) pat = 'approval';
      else if (p.status === NS && planned != null && dd != null && planned < dd - stale && (t.status === CP || kind === 'done_nostart')) pat = 'stale';
      else if (sameArea && (l.type !== 'FS' || kind === 'ff_first' || kind === 'done_nostart')) pat = 'parallel';
      else if (kind === 'overlap') pat = 'strict';
      else if (kind === 'reversed' || kind === 'start_nostart') pat = sameArea ? 'parallel' : 'reversed';
      else if (p.status === NS && planned != null && dd != null && planned < dd - stale) pat = 'stale';
      else if (t.status === CP) pat = 'behind';
      else pat = 'other';
      // effect on the forecast: the successor still has work left and the predecessor is unfinished – with retained logic its remaining work waits
      const open = t.status === AC && p.status !== CP, lag = l.lagWd || 0;
      let hold = 0; if (open && dd != null && p.ef != null) hold = l.type === 'FS' ? Math.max(0, Math.round(p.ef - dd + lag * 7 / 6)) : l.type === 'FF' ? Math.max(0, Math.round(p.ef - (t.ef || dd))) : l.type === 'SS' ? Math.max(0, Math.round((p.es || dd) - dd)) : 0;
      const crit = t.tfWd != null && t.tfWd <= (opt.critTf == null ? 0 : opt.critTf);
      links.push({ key: p.code + '>' + t.code + ':' + l.type, p, t, l, kind, pat, open, hold: retained ? hold : 0, holdIf: hold, crit, area: parent(t), trade: tradeOf(t) });
    } }
  const acts = new Set(links.map(x => x.t.id)), byPat = {};
  links.forEach(x => { const o = byPat[x.pat] || (byPat[x.pat] = { pat: x.pat, n: 0, acts: new Set(), pairs: {}, ex: null }); o.n++; o.acts.add(x.t.id);
    const k = E.oosPairName(x.p.name) + ' → ' + E.oosPairName(x.t.name) + ' [' + x.l.type + ']'; o.pairs[k] = (o.pairs[k] || 0) + 1; if (!o.ex || (x.t.status === CP && o.ex.t.status !== CP)) o.ex = x; });
  const pats = Object.values(byPat).map(o => Object.assign(o, { acts: o.acts.size, top: Object.entries(o.pairs).sort((a, b) => b[1] - a[1]).slice(0, 4) })).sort((a, b) => b.n - a.n);
  const kinds = {}; links.forEach(x => { kinds[x.kind] = (kinds[x.kind] || 0) + 1; });
  return { links, pats, kinds, acts: acts.size, progressed, setting, retained, dd,
    doneNoStart: links.filter(x => x.kind === 'done_nostart').length, holding: links.filter(x => x.open).length, holdingCrit: links.filter(x => x.open && x.crit).length, hasProgress: progressed > 0 };
};
// a pair name without the location part: "Installation of Power Outlets (T05-KR) - Walls - Wet Area" -> "Installation of Power Outlets"
E.OOS_LOC = /^(\d+(st|nd|rd|th)?\s*(floor|flr|level|lvl)?|(ground|first|second|third|typical|roof|basement|mezzanine|podium|upper|lower)\s*(floor|level|roof)?|floor|level|zone\s*\w*|area\s*\w*|block\s*\w*|tower\s*\w*|plot\s*\w*|villa\s*\w*|bldg\s*\w*|building\s*\w*|[a-z]{1,3}-?\d{0,3}[a-z]?|[a-z]{1,3}-[a-z0-9-]+|wet area|dry area|walls?|ceiling|floors?|internal|external)$/i;
E.oosPairName = n => { const segs = String(n || '').replace(/\(.*?\)|\[.*?\]/g, ' ').split(/\s*[\/;|]\s*|\s[-–—]\s|:\s|,\s/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x && !E.OOS_LOC.test(x) && /[a-z]{3}/i.test(x));
  const best = segs.sort((a, b) => b.replace(/[^a-z]/gi, '').length - a.replace(/[^a-z]/gi, '').length)[0] || String(n || '');
  return best.replace(/\b(level|lvl|floor|zone)\s*\w*$/i, '').trim().slice(0, 48); };
// trend against the previous update: new, cleared and still open broken links
E.oosTrend = function (cur, prev) {
  const a = new Set(prev.links.map(x => x.key)), b = new Set(cur.links.map(x => x.key));
  return { newN: cur.links.filter(x => !a.has(x.key)).length, cleared: prev.links.filter(x => !b.has(x.key)).length, still: cur.links.filter(x => a.has(x.key)).length, prevActs: prev.acts, prevLinks: prev.links.length };
};
