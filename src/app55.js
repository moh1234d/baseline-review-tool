/* ===== APP PART 55 (v9.89): loops – diagram, step-through and the links to break (check L6) =====
   Shown under the L6 table in Quick review and in the full review. The shortest closed path of the chosen loop is drawn as a chain that
   returns to its start; ◀ ▶ follow it link by link; the links whose removal breaks the loop are marked ✂ and listed. */
S.loopUi = S.loopUi || {};
function loopSvg(L, cur, brk) {
  const cyc = L.cycle, k = cyc.length; if (!k) return '';
  const per = k <= 4 ? k : k <= 9 ? Math.ceil(k / 2) : 5, rows = Math.ceil(k / per), bw = 190, bh = 62, gx = 58, gy = 54, padL = 70, padT = 26;
  const W = padL + per * bw + (per - 1) * gx + 40, H = padT + rows * bh + (rows - 1) * gy + 40;
  const at = i => { const r = Math.floor(i / per), c0 = i % per, c = r % 2 ? per - 1 - c0 : c0; return { x: padL + c * (bw + gx), y: padT + r * (bh + gy), r }; };
  const wrap = (s, n) => { s = String(s || ''); if (s.length <= n) return [s]; const cut = s.lastIndexOf(' ', n); const a = s.slice(0, cut > 10 ? cut : n); const b = s.slice(a.length).trim(); return [a, b.length > n ? b.slice(0, n - 1) + '…' : b]; };
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="11" class="loop-svg"><defs>${['n', 'r', 'a'].map(id => `<marker id="lp-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${id === 'r' ? '#c0392b' : id === 'a' ? '#0b7a75' : '#64748b'}"/></marker>`).join('')}</defs><rect width="${W}" height="${H}" fill="#fff"/>`;
  const lbl = (x, y, l, col) => `<rect x="${x - 30}" y="${y - 10}" width="60" height="17" rx="8" fill="#fff" stroke="${col}" stroke-width="1"/><text x="${x}" y="${y + 3}" text-anchor="middle" fill="${col}" font-weight="700" font-size="10">${l.ty}${l.lag ? (l.lag > 0 ? '+' : '') + l.lag + 'd' : ''}${brk.has(l.f + '>' + l.t) ? ' ✂' : ''}</text>`;
  // links
  cyc.forEach((l, i) => {
    const a = at(i), b = at((i + 1) % k), isCur = i === cur, isBrk = brk.has(l.f + '>' + l.t), col = isCur ? '#0b7a75' : isBrk ? '#c0392b' : '#64748b', mk = isCur ? 'a' : isBrk ? 'r' : 'n', dash = isBrk && !isCur ? 'stroke-dasharray="6 4"' : '', sw = isCur ? 3 : 2;
    let d, lx, ly;
    if (i === k - 1) { // closing link: back to the first activity, round the left side
      const x0 = a.x + (a.r % 2 ? 0 : bw), y0 = a.y + bh / 2, x1 = padL, y1 = padT + bh / 2, left = padL - 46;
      d = a.r === 0 && rows === 1 ? `M${a.x + bw / 2} ${a.y + bh} V${a.y + bh + 26} H${left} V${y1} H${x1}` : a.r % 2 ? `M${x0} ${y0} H${left} V${y1} H${x1}` : `M${a.x + bw / 2} ${a.y + bh} V${a.y + bh + 22} H${left} V${y1} H${x1}`;
      lx = left; ly = (y0 + y1) / 2 + (rows === 1 ? 30 : 0);
    } else if (a.r === b.r) { const ltr = b.x > a.x, x0 = ltr ? a.x + bw : a.x, x1 = ltr ? b.x : b.x + bw, y = a.y + bh / 2; d = `M${x0} ${y} H${x1}`; lx = (x0 + x1) / 2; ly = y - 14; }
    else { const x = a.x + bw / 2; d = `M${x} ${a.y + bh} V${b.y}`; lx = x + 36; ly = (a.y + bh + b.y) / 2; }
    s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" ${dash} marker-end="url(#lp-${mk})"/>` + lbl(lx, ly, l, col);
  });
  // activities
  cyc.forEach((l, i) => {
    const p = at(i), on = i === cur || i === (cur + 1) % k, nm = wrap(l.fn, 30);
    s += `<g><rect x="${p.x}" y="${p.y}" width="${bw}" height="${bh}" rx="9" fill="${on ? '#e6f3f2' : '#f8fafc'}" stroke="${on ? '#0b7a75' : '#cbd5e1'}" stroke-width="${on ? 2.2 : 1.2}"/>
    <text x="${p.x + 9}" y="${p.y + 17}" font-weight="700" fill="#1b2a41">${esc(dtr(l.f, 28))}</text><text x="${p.x + bw - 8}" y="${p.y + 17}" text-anchor="end" fill="#94a3b8" font-size="10">${i + 1}</text>
    ${nm.map((t, j) => `<text x="${p.x + 9}" y="${p.y + 33 + j * 13}" fill="#334155">${esc(t)}</text>`).join('')}<title>${esc(l.f + ' – ' + l.fn)}</title></g>`;
  });
  return s + '</svg>';
}
function loopPanel(c, key) {
  if (!c || c.id !== 'L6' || !c.loops || !c.loops.length) return '';
  const st = S.loopUi[key] = S.loopUi[key] || { i: 0, step: 0 }, li = Math.min(st.i, c.loops.length - 1), L = c.loops[li], k = L.cycle.length, cur = Math.min(st.step, Math.max(0, k - 1));
  const brk = new Set(L.breaks.map(b => b.f + '>' + b.t)), l = L.cycle[cur] || null;
  const sel = c.loops.length > 1 ? `<select data-loopsel="${esc(key)}">${c.loops.map((x, i) => `<option value="${i}" ${i === li ? 'selected' : ''}>Loop ${i + 1} · ${x.n} activities</option>`).join('')}</select>` : `<b>Loop 1 · ${L.n} activities</b>`;
  return `<div class="loop-box"><div class="loop-hd"><h3>🔁 Loop diagram</h3>${sel}<span class="hint">shortest closed path: <b>${k} link${k === 1 ? '' : 's'}</b> · fewest links to remove: <b style="color:#c0392b">${L.breaks.length}</b></span></div>
  ${k ? `<div class="loop-trace"><button type="button" class="nav-btn" data-looptr="${esc(key)}" data-d="-1" aria-label="Previous link">${NAV_ICO.back}</button><div><small>Link ${cur + 1} of ${k}</small><b>${esc(l.f)}</b> <span class="hint">${esc(dtr(l.fn, 60))}</span><br><span class="loop-arr">→ ${l.ty}${l.lag ? ' ' + (l.lag > 0 ? '+' : '') + l.lag + ' d' : ''} →</span> <b>${esc(l.t)}</b> <span class="hint">${esc(dtr(l.tn, 60))}</span>${brk.has(l.f + '>' + l.t) ? ' <span class="chip r">✂ remove this link</span>' : ''}${l.back ? ' <span class="chip y">goes back in time</span>' : ''}</div><button type="button" class="nav-btn" data-looptr="${esc(key)}" data-d="1" aria-label="Next link">${NAV_ICO.next}</button></div>
  <div class="loop-scroll">${loopSvg(L, cur, brk)}</div><p class="hint">Follow the loop with ◀ ▶ (or click a row below). The last arrow returns to the first activity – that closes the loop. ✂ red dashed = a link to remove.</p>` : ''}
  <h4>Links to remove to break this loop <small class="hint">fewest found · links that go back in time first</small></h4><div class="scroll" style="max-height:260px"><table class="tbl compact"><thead><tr><th>Predecessor</th><th>Successor</th><th>Type</th><th class="n">Lag (d)</th><th>Why this link</th><th></th></tr></thead><tbody>
  ${L.breaks.slice(0, 50).map(b => { const ci = L.cycle.findIndex(x => x.f === b.f && x.t === b.t); return `<tr><td><b>${esc(b.f)}</b><small class="ws-sub">${esc(b.fn)}</small></td><td><b>${esc(b.t)}</b><small class="ws-sub">${esc(b.tn)}</small></td><td>${esc(b.ty)}</td><td class="n">${b.lag}</td><td>${b.back ? 'Goes back in time – the successor starts before its predecessor' : 'Closes the loop – remove it, or re-link to the correct predecessor'}</td><td>${ci >= 0 ? `<button type="button" class="btn sm" data-loopgo="${esc(key)}" data-s="${ci}">Show</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
  ${L.breaks.length > 50 ? `<p class="hint">${L.breaks.length - 50} more in the Excel.</p>` : ''}</div>`;
}
function loopRedraw(key) {
  const box = document.querySelector(`[data-loopkey="${CSS.escape(key)}"]`); const c = loopCheckOf(key); if (box && c) box.innerHTML = loopPanel(c, key);
}
function loopCheckOf(key) { const arr = key === 'q' ? (S.qk && S.qk.rules) || [] : (S.out && S.out.results) || []; return arr.find(x => x && x.id === 'L6') || null; }
document.addEventListener('change', e => { const t = e.target; if (t && t.matches && t.matches('[data-loopsel]')) { const k = t.dataset.loopsel; S.loopUi[k] = { i: +t.value, step: 0 }; loopRedraw(k); } });
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-looptr],[data-loopgo]'); if (!b) return; const key = b.dataset.looptr || b.dataset.loopgo, st = S.loopUi[key] = S.loopUi[key] || { i: 0, step: 0 }, c = loopCheckOf(key); if (!c) return;
  const k = (c.loops[st.i] || c.loops[0]).cycle.length || 1;
  if (b.dataset.looptr) st.step = (st.step + +b.dataset.d + k) % k; else st.step = +b.dataset.s;
  loopRedraw(key);
});
