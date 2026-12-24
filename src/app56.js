/* v9.91 / v9.92 – user guide inside the tool: a viewer for each tool and the combined guide, with PDF downloads made in the browser from the page images.
   Reading the guide is not an "export", so it does not use download(). */
function guidePdf(ids) { // one JPEG per page, 1440×810
  const parts = [], off = []; let n = 0;
  const put = s => { const u = typeof s === 'string' ? Uint8Array.from(s, c => c.charCodeAt(0)) : s; parts.push(u); n += u.length; };
  const obj = (i, dict, data) => { off[i] = n; put(i + ' 0 obj\n' + dict); if (data !== undefined) { put('\nstream\n'); put(data); put('\nendstream'); } put('\nendobj\n'); };
  put('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, '<</Type/Pages/Count ' + ids.length + '/Kids[' + ids.map((s, k) => (3 + k * 3) + ' 0 R').join(' ') + ']>>');
  ids.forEach((s, k) => {
    const p = 3 + k * 3, jpg = atob(GUIDE.img[s]), draw = 'q 960 0 0 540 0 0 cm /I Do Q';
    obj(p, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 960 540]/Resources<</XObject<</I ' + (p + 2) + ' 0 R>>>>/Contents ' + (p + 1) + ' 0 R>>');
    obj(p + 1, '<</Length ' + draw.length + '>>', draw);
    obj(p + 2, '<</Type/XObject/Subtype/Image/Width 1440/Height 810/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>', jpg);
  });
  const x = n, size = 3 + ids.length * 3;
  put('xref\n0 ' + size + '\n0000000000 65535 f \n' + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<</Size ' + size + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}
const guideKey = step => GUIDE.pages[step] ? step : (typeof SEC_OF === 'function' && GUIDE.pages[SEC_OF(step)] ? SEC_OF(step) : null);
const guideTitle = key => key === 'full' ? 'Full review' : (NAV_GROUPS.flatMap(g => g[1]).find(i => i[0] === key) || [0, 0, 'All tools'])[2];
function guideDownload(key) {
  const ids = key ? GUIDE.pages[key] : GUIDE.order;
  const name = 'Baseline_Review_Tool_Guide_' + (key ? guideTitle(key).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') : 'Complete') + '_v' + GUIDE.ver + '.pdf';
  const a = document.createElement('a'); a.href = URL.createObjectURL(guidePdf(ids)); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  if (typeof brtLog === 'function') brtLog('guide', name);
}
function guideClose() { const el = document.getElementById('guide'); if (el) el.remove(); }
function guideOpen(key) { // key: a page of GUIDE.pages, or null for the combined guide
  guideClose();
  const ids = key ? GUIDE.pages[key] : GUIDE.order, own = guideKey(S.step), el = document.createElement('div'); el.id = 'guide';
  el.innerHTML = '<div class="gbox" role="dialog" aria-modal="true" aria-label="User guide"><div class="ghd"><b>📖 ' + esc(key ? guideTitle(key) : 'Complete user guide') + ' · v' + GUIDE.ver + '</b>'
    + '<button type="button" class="btn sm primary" data-guide-pdf="' + (key || '') + '">⬇ ' + (key ? 'This tool (PDF)' : 'Complete guide (PDF)') + '</button>'
    + (key ? '<button type="button" class="btn sm" data-guide-open="all">All tools</button>' : own ? '<button type="button" class="btn sm" data-guide-open="' + own + '">This tool only</button>' : '')
    + '<button type="button" class="btn sm" data-guide-close>✕ Close</button></div><div class="gbd">'
    + ids.map((s, i) => '<img loading="lazy" alt="Guide page ' + (i + 1) + '" src="data:image/jpeg;base64,' + GUIDE.img[s] + '">').join('') + '</div></div>';
  document.body.appendChild(el);
}
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-guide]')) return guideDownload(null);
  const p = t.closest('[data-guide-pdf]'); if (p) return guideDownload(p.dataset.guidePdf || null);
  const o = t.closest('[data-guide-open]'); if (o) { document.body.classList.remove('navopen'); return guideOpen(o.dataset.guideOpen === 'all' ? null : o.dataset.guideOpen || guideKey(S.step)); }
  if (t.closest('[data-guide-close]') || t.id === 'guide') guideClose();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') guideClose(); });
