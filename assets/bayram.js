// ══════════════════════════════════════
// Yeni il bəzəyi: loqoda papaq, işıqlar, qar, yuxarı zolaqda püşk linki.
// site.js yükləyir; 20 yanvardan sonra özü söndürülür.
// ══════════════════════════════════════
(function () {
  const HAT = `<svg class="ny-hat" viewBox="0 0 120 100" aria-hidden="true"><path d="M14 72C16 34 40 8 70 10c22 2 36 18 40 40-12-8-20-8-26-4 8 8 12 17 13 27z" fill="#d3242f"/><path d="M84 46c-8-10-20-15-32-14 14 4 24 14 31 40h14c-1-10-5-19-13-26z" fill="#a8141f"/><rect x="4" y="66" width="104" height="24" rx="12" fill="#fff" stroke="#e3dcd2" stroke-width="2"/><circle cx="109" cy="54" r="11" fill="#fff" stroke="#e3dcd2" stroke-width="2"/></svg>`;
  document.querySelectorAll('.logo-wrap img, .footer-logo img').forEach(img => {
    const box = document.createElement('span');
    box.className = 'ny-logo';
    img.replaceWith(box);
    box.append(img);
    box.insertAdjacentHTML('beforeend', HAT);
  });

  const page = decodeURI(location.pathname).split('/').pop().replace(/\.html$/, '') || 'index';
  const topbar = document.querySelector('.topbar');
  if (topbar && page !== 'admin') {
    topbar.classList.add('ny-topbar');
    if (Date.now() < Date.parse('2027-01-17T00:00+04:00') && page !== 'yeni-il')
      topbar.innerHTML = '<a href="yeni-il.html">🎁 <span class="topbar-hi">Yeni iliniz mübarək! </span><strong>Yeni il püşkü: 50 ₼ qazanmaq şansı</strong> →</a>';
    else topbar.innerHTML = '🎄 <strong>Yeni iliniz mübarək!</strong>';
    topbar.insertAdjacentHTML('beforeend', '<i class="ny-lights" aria-hidden="true"></i>');
  }

  // Qar: yazı yazılan səhifələrdə və hərəkəti azaldan telefonlarda yağmır
  if (['admin', 'sell', 'login'].includes(page) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const snow = document.createElement('div');
  snow.className = 'ny-snow';
  snow.setAttribute('aria-hidden', 'true');
  const n = innerWidth < 769 ? 14 : 26, r = (a, b) => (a + Math.random() * (b - a)).toFixed(1);
  snow.innerHTML = Array.from({ length: n }, (_, i) =>
    `<i style="left:${r(0, 100)}%;--s:${r(6, 13)}px;--d:${r(9, 18)}s;--w:-${r(0, 18)}s;--x:${r(-40, 60)}px;opacity:${r(0.35, 0.8)}"></i>`).join('');
  document.body.append(snow);
})();
