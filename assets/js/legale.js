/* Riempie i dati legali della pagina privacy leggendoli da config.js */
(() => {
  const L = (window.SITO && window.SITO.legale) || {};
  document.querySelectorAll('[data-legale]').forEach(n => {
    const v = L[n.dataset.legale];
    if (v) { n.textContent = v; n.classList.remove('da-inserire'); }
  });
})();
