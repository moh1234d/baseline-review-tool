/* ===== APP PART 54 (v9.88): Back / Next navigation on every page that works in steps =====
   Full review: Project setup → Load files → Confirmations → Run checks → Report (pages). Look-ahead planner: steps 1–4 (inside the page).
   A bar with ◀ Back, "Step n of N · name" and Next ▶ sits at the top and the bottom of the page; it is put back whenever the page redraws. */
const NAV_ICO = {
  back: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  top: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const LA_STEP_NAMES = ['Baseline & update', 'Build & review', 'Compare & mitigate', 'Report'];
/* the flow the open page belongs to: { name, i (0-based), steps: [{ label, go }] } or null */
function navFlow() {
  if (STEPS.some(s => s[0] === S.step) && (typeof canSee !== 'function' || canSee('setup'))) {
    const st = STEPS.filter(s => typeof canSee !== 'function' || canSee(s[0]));
    return { name: 'Full review', i: st.findIndex(s => s[0] === S.step), steps: st.map(([k, l]) => ({ label: l, attr: `data-navgo="${k}"` })) };
  }
  if ((S.step === 'la' || S.step === 'lar') && S.la) {
    const has = !!S.la.M, i = has ? Math.max(0, Math.min(3, (S.la.step || 1) - 1)) : 0;
    return { name: 'Look-ahead planner', i, steps: LA_STEP_NAMES.map((l, k) => ({ label: l, attr: `data-navla="${k + 1}"`, off: k > 0 && !has, why: 'Load the update first' })) };
  }
  return null;
}
function navBarHtml(F, where) {
  const prev = F.steps[F.i - 1], next = F.steps[F.i + 1];
  const btn = (s, dir) => !s ? `<span class="nav-sp"></span>` : `<button type="button" class="nav-btn nav-${dir}" ${s.attr} ${s.off ? `disabled title="${esc(s.why || '')}"` : ''} aria-label="${dir === 'back' ? 'Back' : 'Next'}: ${esc(s.label)}">${dir === 'back' ? NAV_ICO.back : ''}<span><small>${dir === 'back' ? 'Back' : 'Next'}</small>${esc(s.label)}</span>${dir === 'next' ? NAV_ICO.next : ''}</button>`;
  const dots = F.steps.map((s, k) => `<button type="button" class="nav-dot ${k === F.i ? 'on' : k < F.i ? 'done' : ''}" ${s.attr} ${s.off ? 'disabled' : ''} title="${k + 1} · ${esc(s.label)}" aria-label="Step ${k + 1}: ${esc(s.label)}"></button>`).join('');
  return `<nav class="nav-bar nav-${where}" aria-label="${esc(F.name)} steps">${btn(prev, 'back')}<div class="nav-mid"><small>${esc(F.name)} · step ${F.i + 1} of ${F.steps.length}</small><b>${esc(F.steps[F.i].label)}</b><span class="nav-dots">${dots}</span></div>${where === 'bottom' ? `<button type="button" class="nav-up" data-navtop="1" title="Back to top" aria-label="Back to top">${NAV_ICO.top}</button>` : ''}${btn(next, 'next')}</nav>`;
}
function navPaint() {
  const main = document.getElementById('main'); if (!main) return; const F = navFlow();
  main.querySelectorAll(':scope > .nav-bar').forEach(n => n.remove()); if (!F || F.i < 0) return;
  main.insertAdjacentHTML('afterbegin', navBarHtml(F, 'top')); main.insertAdjacentHTML('beforeend', navBarHtml(F, 'bottom'));
}
/* repaint after any redraw of the page (views replace #main's content) */
(function () {
  let busy = false; const main = document.getElementById('main'); if (!main || !window.MutationObserver) return;
  new MutationObserver(() => { if (busy) return; const F = navFlow(), has = main.querySelector(':scope > .nav-bar'); if (!F && !has) return;
    const top = main.firstElementChild, last = main.lastElementChild; if (F && has && top && top.classList.contains('nav-top') && last && last.classList.contains('nav-bottom') && top.dataset.k === navKey(F)) return;
    busy = true; try { navPaint(); const t = main.querySelector(':scope > .nav-bar.nav-top'); if (t) t.dataset.k = F ? navKey(F) : ''; } finally { busy = false; } }).observe(main, { childList: true });
})();
const navKey = F => F.name + '|' + F.i + '|' + F.steps.map(s => s.off ? 0 : 1).join('');
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-navgo],[data-navla],[data-navtop]'); if (!b || b.disabled) return;
  if (b.dataset.navtop) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const fromBottom = !!b.closest('.nav-bottom');
  if (b.dataset.navgo) go(b.dataset.navgo);
  else { if (S.step !== 'la') go('la'); S.la.step = +b.dataset.navla; S.la.show = 40; viewLa(); }
  if (fromBottom || window.scrollY > 200) window.scrollTo({ top: 0 });
});
