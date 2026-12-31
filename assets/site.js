// ══════════════════════════════════════
// DOLAB.STORE — bütün səhifələrdə ortaq interfeys davranışı
// (kataloq menyusu, axtarış, mobil alt panel). Supabase-dən asılı deyil.
// ══════════════════════════════════════
(function () {
  // Yeni il bəzəyi: yalnız bayram günlərində yüklənir
  if (Date.now() < Date.parse('2027-01-20T00:00+04:00')) {
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="assets/bayram.css?v=20261231">');
    const js = document.createElement('script');
    js.src = 'assets/bayram.js?v=20261231';
    document.body.append(js);
  }

  const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

  function closeCatalog() {
    document.querySelectorAll('.catalog-dropdown.open').forEach(d => d.classList.remove('open'));
    document.querySelectorAll('.catalog-btn').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }

  function setSearchOpen(nav, open) {
    nav.classList.toggle('search-open', open);
    nav.querySelector('.search-bar').classList.toggle('expanded', open);
  }

  function runSearch(input) {
    if (input.dataset.local !== undefined) return; // səhifənin öz axtarışı var (auksiyon)
    const q = input.value.trim();
    if (q) location.href = 'category.html?q=' + encodeURIComponent(q);
  }

  document.addEventListener('click', e => {
    const catalogBtn = e.target.closest('.catalog-btn');
    if (catalogBtn) {
      const open = catalogBtn.nextElementSibling.classList.toggle('open');
      catalogBtn.setAttribute('aria-expanded', String(open));
      return;
    }
    const subBtn = e.target.closest('.dropdown-sub-btn');
    if (subBtn) {
      subBtn.nextElementSibling.classList.toggle('open');
      return;
    }
    if (!e.target.closest('.catalog-dropdown')) closeCatalog();

    const bar = e.target.closest('.search-bar');
    if (bar) {
      const input = bar.querySelector('input');
      const nav = bar.closest('nav');
      if (isMobile() && !bar.classList.contains('expanded')) {
        setSearchOpen(nav, true);
        input.focus();
      } else if (e.target.closest('.icon')) {
        runSearch(input);
      }
      return;
    }
    document.querySelectorAll('nav.search-open').forEach(n => setSearchOpen(n, false));
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeCatalog();
      document.querySelectorAll('nav.search-open').forEach(n => setSearchOpen(n, false));
    }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('.search-bar input')) runSearch(e.target);
  });

  // Kiçik nüsxəsi olmayan şəkil böyüyü ilə əvəz olunur (thumbImg);
  // o da yüklənməsə, məhsul şəkli "sınıq şəkil" ikonu əvəzinə 👗 ilə göstərilir
  document.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName !== 'IMG') return;
    if (img.dataset.full && !img.dataset.tried) {
      img.dataset.tried = '1';
      img.src = img.dataset.full;
      return;
    }
    if (img.closest('.card-img, .swipe-card-img, .acard-img, .modal-img, .post-product')) {
      const span = document.createElement('span');
      span.textContent = '👗';
      span.className = 'img-fallback';
      img.replaceWith(span);
    }
  }, true);

  // Aşağı sürüşdürəndə mobil alt panel gizlənir, yuxarı qayıdanda görünür
  let lastScroll = 0;
  window.addEventListener('scroll', () => {
    const bar = document.querySelector('.mobile-bottom-nav');
    if (!bar) return;
    const curr = window.scrollY;
    bar.style.transform = curr > lastScroll && curr > 100 ? 'translateY(calc(100% + 16px))' : 'translateY(0)';
    lastScroll = curr;
  }, { passive: true });
})();
