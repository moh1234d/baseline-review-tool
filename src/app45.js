/* ===== APP PART 45 (v9.68): Quick review > Productivity & manpower – the planner chose layouts A + B.
   Top (B): bank-based manpower histogram by package against the labour loaded on the same activities, and a table by trade.
   Below (A): every activity with a quantity – the productivity its labour (or, without labour, its duration with the bank crew) implies
   against the productivity bank; flags only where the bank rate is High or Medium confidence (or your company rate).
   Units are read from the file; where the file gives none the tool guesses from the bank activity and you confirm. All settings are saved. ===== */
QTABS.splice(QTABS.findIndex(t => t[0] === 'man') + 1, 0, ['prod', 'Productivity & manpower']);
const PBQ_PKG = { Skeleton: '#1b2a41', MEP: '#1d5fa8', Finishing: '#7aa7d6', Earthworks: '#8a6d3b', Facade: '#2e7d4f', 'External works': '#b07d2b' };
const PBQ_ST = { fast: ['Too fast', '#c0392b'], slow: ['Too slow', '#b45309'], ok: ['In range', '#2e7d4f'], low: ['Low confidence – not flagged', '#5b6b7b'], check: ['Quantity or unit to check', '#7b2fa8'], unit: ['Unit does not match', '#b45309'], nomatch: ['No bank activity', '#5b6b7b'], nodata: ['No bank rate', '#5b6b7b'], nolab: ['No labour or crew', '#5b6b7b'] };
const PBQ_UNITS = ['m', 'm2', 'm3', 't', 'kg', 'no'];
function pbqCfg() { S.cfg.pbq = Object.assign({ src: 'auto', unitUdf: '', fast: 1.5, slow: 0.67, outlier: 10, flagLow: false, units: {}, keyOv: {}, filter: 'flag', q: '' }, S.cfg.pbq || {}); S.cfg.pbq.units = S.cfg.pbq.units || {}; S.cfg.pbq.keyOv = S.cfg.pbq.keyOv || {}; return S.cfg.pbq; }
const pbqHpd = () => (S.cfg.bankProd || {}).hpd || 8;
function pbqRun(force) {
  const c = pbqCfg(), bp = S.cfg.bankProd || {}, sig = JSON.stringify([c.src, c.unitUdf, c.fast, c.slow, c.outlier, c.flagLow, c.units, c.keyOv, bp.hpd, bp.ov]);
  if (!force && S.qk.pb && S.qk.pbFor === S.qk.q && S.qk.pbSig === sig) return S.qk.pb;
  S.qk.pb = E.prodCheck(S.M, S.cfg, PB, { hpd: pbqHpd(), ov: bp.ov || {}, src: c.src, unitUdf: c.unitUdf, fast: +c.fast || 1.5, slow: +c.slow || 0.67, outlier: +c.outlier || 10, flagLow: !!c.flagLow, units: c.units, keyOv: c.keyOv, progId: S.cfg.rsrc && S.cfg.rsrc.progress });
  S.qk.pbFor = S.qk.q; S.qk.pbSig = sig; return S.qk.pb;
}
const pbqN = v => v == null || !isFinite(v) ? '–' : v >= 100 ? fmtN(Math.round(v)) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
const pbqBadge = (t, c) => `<span class="ql-bd" style="color:${c};border-color:${c}66;background:${c}14">${esc(t)}</span>`;
const pbqConf = s => pbqBadge(s === 'Low (single Gulf source)' ? 'Low · 1 source' : (s || '–'), PB_CONF[s] || '#5b6b7b');

// stacked bars by package + loaded line(s)
function pbqSVG(R, man, W, H) {
  W = W || 1060; H = H || 360; const L = 54, Rr = 16, Tp = 30, B = 70, iw = W - L - Rr, ih = H - Tp - B, ms = R.months, n = ms.length || 1;
  const whole = new Map((man || []).map(m => [m.ym, m.lab]));
  const mx = Math.max(1, ...ms.map(m => Math.max(m.bank, m.lab, whole.get(m.ym) || 0)));
  const pw = Math.pow(10, Math.floor(Math.log10(mx / 4))), f = mx / 4 / pw, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pw, nt = Math.max(1, Math.ceil(mx / step - 1e-9)), top = step * nt;
  const bw = iw / n, gw = bw * 0.8, y = v => Tp + ih - ih * v / top;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="11"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let i = 0; i <= nt; i++) s += `<line x1="${L}" x2="${W - Rr}" y1="${y(step * i).toFixed(1)}" y2="${y(step * i).toFixed(1)}" stroke="#e3e8ee"/><text x="${L - 6}" y="${(y(step * i) + 4).toFixed(1)}" text-anchor="end" fill="#5b6b7b">${fmtN(step * i)}</text>`;
  s += `<text x="${L - 6}" y="14" text-anchor="end" fill="#5b6b7b">men</text>`;
  const xs = Math.max(1, Math.ceil(n / 24));
  ms.forEach((m, i) => { const x = L + i * bw + (bw - gw) / 2; let acc = 0;
    R.pkgs.forEach(p => { const v = m.p[p] || 0; if (!v) return; const y0 = y(acc), y1 = y(acc + v); acc += v; s += `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${gw.toFixed(1)}" height="${(y0 - y1).toFixed(1)}" fill="${PBQ_PKG[p] || '#8a96a3'}"><title>${fmtM(m.ym)} · ${esc(p)}: ${Math.round(v)} men (bank)</title></rect>`; });
    if (i % xs === 0) s += `<text x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - B + 16}" text-anchor="end" fill="#5b6b7b" transform="rotate(-45 ${(L + i * bw + bw / 2).toFixed(1)} ${H - B + 16})">${fmtM(m.ym)}</text>`; });
  const line = (get, col, dash) => { const pts = ms.map((m, i) => (L + i * bw + bw / 2).toFixed(1) + ',' + y(get(m)).toFixed(1)).join(' '); return `<polyline fill="none" stroke="${col}" stroke-width="2.4" ${dash ? 'stroke-dasharray="6 4"' : ''} points="${pts}"/>`; };
  s += line(m => m.lab, '#c0392b'); if (man && man.length) s += line(m => whole.get(m.ym) || 0, '#8a96a3', true);
  let lx = L; R.pkgs.map(p => [PBQ_PKG[p] || '#8a96a3', p + ' (bank)', 0]).concat([['#c0392b', 'Loaded – same activities', 1]]).concat(man && man.length ? [['#8a96a3', 'Loaded – whole schedule', 2]] : []).forEach(([c, t, k]) => {
    s += k ? `<line x1="${lx}" x2="${lx + 16}" y1="${H - 12}" y2="${H - 12}" stroke="${c}" stroke-width="2.4" ${k === 2 ? 'stroke-dasharray="5 3"' : ''}/>` : `<rect x="${lx}" y="${H - 17}" width="12" height="10" fill="${c}"/>`; s += `<text x="${lx + 20}" y="${H - 8}" fill="#1b2a41">${esc(t)}</text>`; lx += 20 + t.length * 6.2 + 22; });
  return s + '</svg>';
}

function qProd(q) {
  const c = pbqCfg(), R = pbqRun(), K = R.kpi, H = pbqHpd();
  const srcOpts = [['auto', 'Material resources (with units)']].concat(R.udfs.map(u => [u.id, 'Activity field: ' + u.label + ' (' + u.n + ')']));
  const sel = (attr, v, opts) => `<select data-${attr}>${opts.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const set = `<section class="card"><h2>Productivity &amp; manpower <small>against the productivity bank v${PB.v} (Knowledge › Relationship bank › Productivity)</small></h2>
    <div class="ql-ctl" style="flex-wrap:wrap;gap:10px 16px"><label>Quantity from ${sel('pbqsrc', c.src, srcOpts)}</label>${c.src !== 'auto' ? `<label>Unit from ${sel('pbqudfu', c.unitUdf, [['', 'none – confirm below']].concat(R.udfTxt.map(u => [u.id, u.label])))}</label>` : ''}
    <label>Hours / man-day <input type="number" data-pbqhpd min="1" max="24" step="0.5" value="${H}" style="width:60px"></label>
    <label title="Bank man-hours ÷ loaded man-hours above this = too fast">Too fast above <input type="number" data-pbqn="fast" min="1" step="0.1" value="${c.fast}" style="width:58px">×</label>
    <label title="Below this = too slow">Too slow below <input type="number" data-pbqn="slow" min="0.05" max="1" step="0.05" value="${c.slow}" style="width:58px">×</label>
    <label title="Beyond this either way the quantity or its unit is probably wrong: listed for checking, left out of the histogram">Check beyond <input type="number" data-pbqn="outlier" min="2" step="1" value="${c.outlier}" style="width:52px">×</label>
    <label><input type="checkbox" data-pbqlow ${c.flagLow ? 'checked' : ''}> Flag Low-confidence rates too</label></div>
    <p class="hint">Bank man-hours = quantity × bank MH/unit (your company rate where you set one). With labour loaded: ratio = bank man-hours ÷ loaded man-hours (above 1 = the schedule allows fewer man-hours than the bank, i.e. faster). Without labour: bank duration with the bank crew ÷ activity duration. Settings are saved for this project.</p></section>`;
  if (!K.withQty) return set + `<section class="card"><p class="bad" style="margin:0">No activity carries a quantity${c.src === 'auto' ? ' in a material resource' : ' in this field'}.</p><p class="hint">${R.udfs.length ? 'Try a numeric activity field in "Quantity from" above.' : 'The file has no material resource with a quantity and no numeric activity field. Load quantities as material resources (with a unit of measure) or as an activity field in P6.'}</p></section>`;
  // B: KPIs, histogram, trades
  const pb = K.pkBank, pl = K.pkLab, gap = pb ? (pl ? pb.bank - pb.lab : pb.bank) : 0;
  const kp = (l, v, s, cl) => `<div class="pbq-k"><span>${l}</span><b class="${cl || ''}">${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const hb = `<section class="card"><h2>Manpower the bank needs <small>average men per working day, by month · ${fmtN(K.matched)} matched activities</small></h2>
    <div class="pbq-ks">${kp('Peak – bank based', pb ? fmtN(Math.round(pb.bank)) : '–', pb ? fmtM(pb.ym) : '')}${kp('Peak – loaded, same activities', pl && pl.lab ? fmtN(Math.round(pl.lab)) : '–', pl && pl.lab ? fmtM(pl.ym) : 'no labour loaded')}
      ${kp('Loaded in the bank peak month', pb ? fmtN(Math.round(pb.lab)) : '–', pb && pb.bank ? (gap > 0 ? '−' : '+') + fmtN(Math.abs(Math.round(gap))) + ' (' + (gap > 0 ? '−' : '+') + Math.round(Math.abs(gap) / pb.bank * 100) + ' %)' : '', gap > 0 ? 'pbq-r' : 'pbq-g')}
      ${kp('Man-hours – bank', fmtN(Math.round(K.bankMH)), 'vs ' + fmtN(Math.round(K.labMH)) + ' loaded on the same activities')}</div>
    ${R.months.length ? `<div class="dg" style="margin-top:10px">${pbqSVG(R, q.man && q.man.months)}</div><div class="actions"><button class="btn sm" data-qx="pbpng">Download chart (PNG)</button></div>` : '<p class="hint">No dated activity to spread.</p>'}
    <p class="hint">Bars: bank man-hours spread over each activity's working days ÷ ${H} h. Red line: labour loaded on the same activities. Grey dashed: all labour in the schedule (Manpower tab). Activities listed under "Quantity or unit to check" are left out.</p></section>`;
  const tr = R.trades.map(t => { const d = t.labBankMH ? (t.labMH - t.labBankMH) / t.labBankMH * 100 : null, cf = Object.entries(t.conf).sort((a, b) => b[1] - a[1])[0];
    return `<tr><td>${esc(t.trade)}<br><small class="mut">${esc(t.pkg)}</small></td><td class="n">${Object.entries(t.qty).map(([u, v]) => fmtN(Math.round(v)) + ' ' + esc(u)).join('<br>')}</td><td class="n">${t.n}</td><td class="n">${fmtN(Math.round(t.bankMH))}</td><td class="n">${t.labMH ? fmtN(Math.round(t.labMH)) : '–'}</td>
      <td class="n ${d == null ? '' : d < -33 ? 'pbq-r' : d > 50 ? 'pbq-a' : 'pbq-g'}"><b>${d == null ? '–' : (d > 0 ? '+' : '') + Math.round(d) + ' %'}</b></td><td class="n">${t.fast ? `<b class="pbq-r">${t.fast}</b>` : 0} / ${t.slow ? `<b style="color:#b45309">${t.slow}</b>` : 0}</td><td>${cf ? pbqConf(cf[0]) : ''}</td></tr>`; });
  const ht = `<section class="card"><h2>By trade</h2>${qtbl(['Trade', 'Quantity', 'Activities', 'Bank man-hours', 'Loaded man-hours', 'Loaded vs bank', 'Too fast / slow', 'Main confidence'], tr, { num: [1, 2, 3, 4, 5, 6], h: 380 })}
    <p class="hint">Loaded vs bank compares only activities that carry labour. Below −33 % = the schedule allows much less labour than the bank needs.</p></section>`;
  // A: activity check
  const ka = `<section class="card"><h2>Activity check</h2><div class="pbq-ks">${kp('Activities with quantities', fmtN(K.withQty))}${kp('Matched to the bank', fmtN(K.matched), Math.round(K.matched / Math.max(1, K.withQty) * 100) + ' %')}${kp('Too fast', fmtN(K.fast), '> ' + c.fast + '× bank', K.fast ? 'pbq-r' : '')}${kp('Too slow', fmtN(K.slow), '< ' + c.slow + '× bank', K.slow ? 'pbq-a' : '')}${kp('Quantity or unit to check', fmtN(K.check + K.unit), 'beyond ' + c.outlier + '× or unit mismatch', K.check + K.unit ? 'pbq-a' : '')}${kp('Units to confirm', fmtN(K.unitsToConfirm), '', K.unitsToConfirm ? 'pbq-a' : '')}</div></section>`;
  return set + hb + ht + ka + pbqUnits(R) + pbqTable(R, c);
}
function pbqUnits(R) {
  const c = pbqCfg(), list = R.units.filter(u => u.needs);
  const done = R.units.filter(u => u.confirmed);
  if (!list.length && !done.length) return '';
  const rows = list.slice(0, 150).map(u => `<tr><td>${esc(u.src)}</td><td>${esc(u.raw || '–')}</td><td class="n">${u.n}</td><td>${esc(u.guess || '–')}</td><td><select data-pbqu="${esc(u.src)}"><option value="">choose…</option>${PBQ_UNITS.map(x => `<option ${x === (u.unit || u.guess) ? 'selected' : ''}>${x}</option>`).join('')}<option value="skip">not a quantity</option></select></td></tr>`);
  return `<section class="card"><h2>Units to confirm <small>${list.length} quantity source${list.length === 1 ? '' : 's'}</small></h2>
    ${list.length ? `<p class="hint" style="margin-top:0">The file gives no unit (the tool uses its guess until you confirm), or a unit that does not fit the bank activity (that quantity is not used until you set the right unit or mark it as not a quantity). Saved for this project.</p>${qtbl(['Quantity source', 'Unit in the file', 'Activities', 'Bank unit (guess)', 'Your unit'], rows, { num: [2], h: 300 })}<div class="actions"><button class="btn sm primary" data-pbqall>Confirm all guessed units</button></div>` : '<p class="hint">All units confirmed.</p>'}
    ${done.length ? `<details><summary>Confirmed by you: ${done.length}</summary><p class="hint">${done.map(u => esc(u.src) + ' = ' + esc(c.units[u.src])).join(' · ')}</p><button class="btn sm" data-pbqureset>Clear confirmed units</button></details>` : ''}</section>`;
}
function pbqTable(R, c) {
  const F = { flag: r => ['fast', 'slow', 'check', 'unit'].includes(r.st), fast: r => r.st === 'fast', slow: r => r.st === 'slow', check: r => r.st === 'check' || r.st === 'unit', ok: r => r.st === 'ok', low: r => r.st === 'low', none: r => ['nomatch', 'nodata', 'nolab'].includes(r.st), all: () => true };
  const q = String(c.q || '').toLowerCase(), list = R.rows.filter(F[c.filter] || F.flag).filter(r => !q || (r.code + ' ' + r.name + ' ' + (r.src || '') + ' ' + (r.K ? r.K.act : '')).toLowerCase().includes(q));
  const cnt = k => R.rows.filter(F[k]).length, MAX = 300;
  const seg = `<span class="ql-seg sm">${[['flag', 'Flagged'], ['fast', 'Too fast'], ['slow', 'Too slow'], ['check', 'To check'], ['ok', 'In range'], ['low', 'Low confidence'], ['none', 'Not matched'], ['all', 'All']].map(([k, l]) => `<button class="${c.filter === k ? 'on' : ''}" data-pbqf="${k}">${l} (${fmtN(cnt(k))})</button>`).join('')}</span>`;
  const bar = r => { if (r.ratio == null) return ''; const x = Math.max(-2, Math.min(2, Math.log2(r.ratio))), col = (PBQ_ST[r.st] || [])[1] || '#5b6b7b'; return `<div class="pbq-bar"><i></i><s style="left:calc(${(x + 2) / 4 * 100}% - 5px);background:${col}"></s></div><small>${r.ratio >= 1 ? r.ratio.toFixed(1) + '× faster' : (1 / r.ratio).toFixed(1) + '× slower'}</small>`; };
  const rows = list.slice(0, MAX).map(r => { const st = PBQ_ST[r.st] || ['', '#5b6b7b'];
    return `<tr class="${S.qk.pbSel === r.code ? 'on' : ''}" data-pbqsel="${esc(r.code)}"><td><small class="mut">${esc(r.code)}</small><br>${esc(r.name)}</td><td>${r.K ? esc(r.K.act) + '<br><small class="mut">' + esc(r.key) + (r.parts && r.parts.length > 1 ? ' + ' + (r.parts.length - 1) : '') + '</small>' : '<span class="mut">–</span>'}</td>
      <td class="n nw">${r.qty != null ? pbqN(r.qty) : ''} ${esc(r.unit || '')}${r.guessed ? ' <small class="pbq-a" title="unit guessed – confirm above">?</small>' : ''}</td><td class="n">${r.t.durWd != null ? Math.round(r.t.durWd) : ''}</td><td class="n">${r.lab ? fmtN(Math.round(r.lab)) : '–'}</td><td class="n">${r.bankMH ? fmtN(Math.round(r.bankMH)) : '–'}</td>
      <td class="n">${r.implied != null ? pbqN(r.implied) : '–'}</td><td class="n">${r.K && r.K.rec ? pbqN(r.K.rec) : '–'}</td><td class="nw">${bar(r)}</td><td>${r.conf || (r.K && r.K.conf) ? pbqConf(r.conf || r.K.conf) : ''}</td><td><b style="color:${st[1]}">${esc(st[0])}</b>${r.basis === 'duration' ? '<br><small class="mut">from duration</small>' : ''}</td></tr>`; });
  return `${S.qk.pbSel && R.rows.some(x => x.code === S.qk.pbSel) ? `<section class="card pbq-det">${pbqSide(R)}</section>` : ''}<section class="card" style="min-width:0"><div class="ql-ctl" style="flex-wrap:wrap">${seg}<label><input type="search" data-pbqq value="${esc(c.q || '')}" placeholder="Search activity, ID or source" style="width:200px"></label></div>
    <div class="mut" style="font-size:12.5px;margin:6px 0">${fmtN(list.length)} activit${list.length === 1 ? 'y' : 'ies'}${list.length > MAX ? ' (first ' + MAX + ' shown – the Excel download has all)' : ''} · click a row for the details and to change its bank activity</div>
    <div class="bk-tw"><table class="bk-t"><thead><tr><th style="width:24%">Activity</th><th style="width:18%">Bank activity</th><th>Quantity</th><th>Dur (d)</th><th>Loaded MH</th><th>Bank MH</th><th>Implied MH/unit</th><th>Bank MH/unit</th><th>Speed vs bank</th><th>Confidence</th><th>Finding</th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="11" class="mut">Nothing in this filter.</td></tr>'}</tbody></table></div>
    <p class="hint">${pbqSide(null, true)}</p></section>`;
}
function pbqSide(R, guide) {
  const c = pbqCfg(), H = pbqHpd();
  if (guide) return `<b>Too fast</b>: the schedule allows fewer man-hours (or a shorter duration) than the bank needs – check the crew or the duration. <b>Too slow</b>: much more labour or time than the bank needs – padding to question. <b>To check</b>: beyond ${c.outlier}× either way, or a unit that does not fit the bank activity – usually a wrong quantity or unit in the file. Only High and Medium bank rates (and your company rates) raise flags; set company rates in Knowledge › Relationship bank › Productivity.`;
  const r = R.rows.find(x => x.code === S.qk.pbSel);
  const ov = c.keyOv[r.code], keyOpts = PB.keys.map(k => `<option value="${esc(k[0])}" ${ov === k[0] ? 'selected' : ''}>${esc(k[0] + ' · ' + k[3] + ' (' + k[4] + ')')}</option>`).join('');
  const parts = (r.parts || []).map(p => `<div style="padding:4px 0;border-bottom:1px solid var(--line)"><b>${esc(p.K.act)}</b> <small class="mut">${esc(p.key)}</small><br><small>${pbqN(p.qty)} ${esc(p.K.unit)} × ${pbqN(p.K.rec)} MH/${esc(p.K.unit)}${p.K.company ? ' (your rate)' : ''} = <b>${fmtN(Math.round(p.mh))} MH</b> · ${pbqConf(p.K.conf)}</small><br><small class="mut">from ${esc(p.src)}${p.guessed ? ' · unit guessed' : ''}</small></div>`).join('');
  return `<div class="ql-top"><h3 style="margin:0">${esc(r.name)}</h3><button class="btn sm" data-pbqsel="${esc(r.code)}">Close</button></div><div class="mut" style="font-size:12.5px">${esc(r.code)} · ${esc(r.t.wbsPath || '')}</div><div class="pbq-dg"><div>
    <p style="margin:8px 0"><b style="color:${(PBQ_ST[r.st] || [])[1]}">${esc((PBQ_ST[r.st] || [''])[0])}</b>${r.ratio != null ? ' · bank ÷ ' + (r.basis === 'labour' ? 'loaded' : 'scheduled') + ' = <b>' + r.ratio.toFixed(2) + '×</b>' : ''}</p>
    ${parts ? `<h4 style="margin:10px 0 4px">Bank man-hours</h4>${parts}` : ''}
    <div class="kv" style="margin-top:8px;font-size:13px"><span>Duration <b>${r.t.durWd != null ? Math.round(r.t.durWd) + ' d' : '–'}</b></span><span>Labour loaded <b>${r.lab ? fmtN(Math.round(r.lab)) + ' MH' : 'none'}</b></span>${r.bankDur ? `<span>Bank duration with ${pbqN(r.crew)} men × ${H} h <b>${pbqN(r.bankDur)} d</b></span>` : ''}${r.lab && r.t.durWd ? `<span>Loaded crew <b>${pbqN(r.lab / r.t.durWd / H)} men</b></span>` : ''}${r.bankMH && r.t.durWd ? `<span>Crew the bank needs in this duration <b>${pbqN(r.bankMH / r.t.durWd / H)} men</b></span>` : ''}</div>
    </div><div><h4 style="margin:0 0 4px">Quantities on this activity</h4><div style="font-size:12.5px">${r.cands.map(x => `${esc(x.src)}: <b>${pbqN(x.qty)}</b> ${esc(x.unit || x.raw || '?')}${x.guessed ? ' (guessed)' : ''}`).join('<br>')}</div>
    <h4 style="margin:12px 0 4px">Bank activity</h4><select data-pbqkey="${esc(r.code)}" style="width:100%"><option value="">Automatic${r.hits && r.hits.length ? ' (' + esc(r.hits[0]) + ')' : ' – none found'}</option><option value="none" ${ov === 'none' ? 'selected' : ''}>Not a bank activity – leave out</option>${keyOpts}</select>
    <p class="hint">Your choice is saved for this activity in this project.</p></div></div>`;
}
function pbqRedraw() { autosave(); const y = window.scrollY; qRenderTab(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  if (S.step !== 'quick' || S.qk.tab !== 'prod') return; const t = e.target.closest('[data-pbqsel],[data-pbqf],[data-pbqall],[data-pbqureset]'); if (!t) return; const d = t.dataset, c = pbqCfg();
  if (d.pbqsel) S.qk.pbSel = S.qk.pbSel === d.pbqsel ? null : d.pbqsel;
  else if (d.pbqf) c.filter = d.pbqf;
  else if ('pbqall' in d) { const R = pbqRun(); let n = 0; R.units.forEach(u => { if (u.needs && u.guessed && u.guess && !c.units[u.src]) { c.units[u.src] = u.guess; n++; } }); toast(n + ' unit' + (n === 1 ? '' : 's') + ' confirmed', 'ok'); }
  else if ('pbqureset' in d) { c.units = {}; toast('Confirmed units cleared', 'ok'); }
  pbqRedraw();
});
document.addEventListener('change', e => {
  if (S.step !== 'quick' || S.qk.tab !== 'prod') return; const d = e.target.dataset, c = pbqCfg(), v = e.target.value;
  if ('pbqsrc' in d) { c.src = v; c.unitUdf = ''; } else if ('pbqudfu' in d) c.unitUdf = v;
  else if ('pbqhpd' in d) { const h = +v; if (h > 0 && h <= 24) { S.cfg.bankProd = Object.assign({ hpd: 8, ov: {} }, S.cfg.bankProd || {}); S.cfg.bankProd.hpd = h; } }
  else if (d.pbqn) { const n = +v; if (n > 0) c[d.pbqn] = n; }
  else if ('pbqlow' in d) c.flagLow = e.target.checked;
  else if (d.pbqu) { if (v) c.units[d.pbqu] = v; else delete c.units[d.pbqu]; }
  else if (d.pbqkey) { if (v) c.keyOv[d.pbqkey] = v; else delete c.keyOv[d.pbqkey]; }
  else return;
  pbqRedraw();
});
document.addEventListener('input', e => {
  if (S.step !== 'quick' || S.qk.tab !== 'prod' || !('pbqq' in e.target.dataset)) return; pbqCfg().q = e.target.value; clearTimeout(S.qk.pbqt);
  S.qk.pbqt = setTimeout(() => { const el = $('[data-pbqq]'), pos = el ? el.selectionStart : 0; pbqRedraw(); const n = $('[data-pbqq]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } }, 250);
});
// Excel sheet for the Quick review download
function qpbSheet(wb, tableSheet, info) {
  if (!S.M || typeof PB === 'undefined') return; const R = pbqRun(); if (!R.kpi.withQty) return;
  tableSheet('Productivity check', 'Productivity against the bank v' + PB.v + ' (' + pbqHpd() + ' h per man-day)', info, ['ID', 'Activity', 'WBS', 'Bank key', 'Bank activity', 'Quantity', 'Unit', 'Unit guessed', 'Quantity source', 'Bank parts', 'Duration (d)', 'Loaded MH', 'Bank MH', 'Implied MH/unit', 'Bank MH/unit', 'Bank ÷ loaded (or duration)', 'Basis', 'Confidence', 'Finding'],
    R.rows.map(r => [r.code, r.name, r.t.wbsPath || '', r.key || '', r.K ? r.K.act : '', r.qty != null ? +(+r.qty).toFixed(3) : '', r.unit || '', r.guessed ? 'Yes' : '', r.src || '', (r.parts || []).map(x => x.key + ' ' + (+x.qty.toFixed(2)) + ' ' + x.K.unit + ' = ' + Math.round(x.mh) + ' MH').join(' + '), r.t.durWd != null ? Math.round(r.t.durWd) : '', r.lab ? Math.round(r.lab) : '', r.bankMH ? Math.round(r.bankMH) : '', r.implied != null ? +r.implied.toFixed(3) : '', r.K && r.K.rec ? +(+r.K.rec).toFixed(3) : '', r.ratio != null ? +r.ratio.toFixed(2) : '', r.basis || '', r.conf || (r.K ? r.K.conf : ''), (PBQ_ST[r.st] || [''])[0]]),
    [22, 50, 36, 8, 40, 11, 6, 8, 30, 34, 9, 11, 11, 11, 11, 12, 10, 14, 26]);
  tableSheet('Manpower by bank', 'Men per working day by month: bank-based (by package) and loaded on the same activities', info, ['Month'].concat(R.pkgs.map(p => p + ' (bank)')).concat(['Bank total', 'Loaded – same activities']),
    R.months.map(m => [fmtM(m.ym)].concat(R.pkgs.map(p => Math.round((m.p[p] || 0) * 10) / 10)).concat([Math.round(m.bank * 10) / 10, Math.round(m.lab * 10) / 10])), [12].concat(R.pkgs.map(() => 14)).concat([12, 18]));
  tableSheet('Productivity by trade', 'Bank vs loaded man-hours by trade', info, ['Trade', 'Package', 'Activities', 'Quantity', 'Bank MH', 'Loaded MH', 'Bank MH on activities with labour', 'Loaded vs bank %', 'Too fast', 'Too slow'],
    R.trades.map(t => [t.trade, t.pkg, t.n, Object.entries(t.qty).map(([u, v]) => Math.round(v) + ' ' + u).join(' + '), Math.round(t.bankMH), Math.round(t.labMH), Math.round(t.labBankMH), t.labBankMH ? Math.round((t.labMH - t.labBankMH) / t.labBankMH * 100) : '', t.fast, t.slow]), [24, 12, 10, 22, 12, 12, 18, 14, 9, 9]);
}
