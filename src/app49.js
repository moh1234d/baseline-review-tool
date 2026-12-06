/* ===== APP PART 49 (v9.77): install the tool as an app (icon, manifest, service worker) – "Install app" in the top bar when the browser offers it ===== */
(function () {
  const btn = () => document.getElementById('tb-install');
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let ask = null;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(e => console.warn('service worker', e));
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; const b = btn(); if (b) b.style.display = ''; });
  window.addEventListener('appinstalled', () => { ask = null; const b = btn(); if (b) b.style.display = 'none'; if (typeof toast === 'function') toast('Installed – open Baseline Review from your apps or home screen.', 'ok'); });
  // iPhone / iPad Safari has no install prompt: show the button with the steps instead
  if (ios && !standalone() && location.protocol === 'https:') document.addEventListener('DOMContentLoaded', () => { const b = btn(); if (b) b.style.display = ''; });
  document.addEventListener('click', async e => { if (!e.target.closest('#tb-install')) return;
    if (ask) { ask.prompt(); const r = await ask.userChoice.catch(() => null); ask = null; if (r && r.outcome === 'accepted') btn().style.display = 'none'; return; }
    if (typeof toast === 'function') toast(ios ? 'In Safari tap Share, then “Add to Home Screen”.' : 'Use your browser menu: “Install app” (Chrome / Edge) or “Add to Home screen”.', 'info'); });
})();
