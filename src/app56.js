/* v9.91 – user guide (PDF) carried inside the tool: sidebar and Home download. Reading the guide is not an "export", so it does not use download(). */
function guideDownload() {
  const bin = atob(GUIDE_PDF), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: 'application/pdf' })); a.download = GUIDE_NAME;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
document.addEventListener('click', e => { if (e.target.closest('[data-guide]')) { guideDownload(); if (typeof brtLog === 'function') brtLog('guide', GUIDE_NAME); } });
