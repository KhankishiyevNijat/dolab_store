// ══════════════════════════════════════
// DOLAB.STORE — Supabase Client
// Bütün səhifələr bu faylı import edir
// ══════════════════════════════════════

const SUPABASE_URL = 'https://xgmnwhwcselxiyfzfbtm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhnbW53aHdjc2VseGl5ZnpmYnRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1MDE4MTEsImV4cCI6MjA5MTA3NzgxMX0._C6i5SgkqdnIMPT77-fyh14tgK_I-teLVOcAgk1B5Gk';

// Şifrə bərpası / vaxtı keçmiş link başqa səhifəyə düşübsə (məs. Supabase "Site URL"-ə
// yönləndirib), giriş səhifəsinə ötürülür — yeni şifrə forması yalnız oradadır.
const INITIAL_HASH = location.hash; // klient hash-ı oxuyub təmizləyir, ona görə əvvəlcədən saxlanır
const AUTH_LINK_ELSEWHERE = !/\/login(\.html)?\/?$/.test(location.pathname) &&
  /[#&](type=recovery|error_code=)/.test(INITIAL_HASH);
if (AUTH_LINK_ELSEWHERE) location.replace('login.html' + INITIAL_HASH);

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { detectSessionInUrl: !AUTH_LINK_ELSEWHERE }
});

// ── HTML escape helper (XSS qarşısının alınması)
// İstifadəçi/DB məzmunu innerHTML-ə yazılmazdan əvvəl bundan keçirilməlidir.
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── İnline onclick="fn('...')" içində tək-dırnaqlı JS sətri üçün təhlükəsiz qaçış.
// Bütün xüsusi simvollar \uXXXX olur: HTML entity-lər (məs. &#39;) atributda
// açıldığı üçün & işarəsi də mütləq qaçırılmalıdır.
function jsString(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/[\\'"<>&`\r\n\u2028\u2029]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

// ── URL təmizləyici: yalnız http(s) və data:image icazəlidir (javascript: bloklanır)
function safeUrl(value) {
  if (!value) return '';
  const url = String(value).trim();
  if (/^https?:\/\//i.test(url) || /^data:image\//i.test(url)) return escapeHtml(url);
  return '';
}

// ── Auth helper: cari user
async function getCurrentUser() {
  const { data: { user } } = await db.auth.getUser();
  return user;
}

// ── Girişə göndər və sonra eyni səhifəyə qaytar
function goLogin() {
  location.href = 'login.html?next=' + encodeURIComponent(location.pathname + location.search);
}

// ── Nav-ı auth vəziyyətinə görə yenilə
function applyNavAuth(user) {
  const authBtn = document.getElementById('nav-auth-btn');
  const profileBtn = document.getElementById('nav-profile-btn');
  if (authBtn) authBtn.style.display = user ? 'none' : '';
  if (profileBtn) profileBtn.href = user ? 'profile.html' : 'login.html';
}

async function updateNavAuth() {
  const { data: { session } } = await db.auth.getSession();
  applyNavAuth(session && session.user);
}

// ── Dəvət linki (login?ref=kod): kod qeydiyyata qədər brauzerdə saxlanılır
const INVITE_KEY = 'dolab-invite';
function savedInvite() {
  try { return localStorage.getItem(INVITE_KEY) || ''; } catch (e) { return ''; }
}
(() => {
  const ref = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  if (/^[0-9a-f]{8}$/.test(ref)) try { localStorage.setItem(INVITE_KEY, ref); } catch (e) { /* yaddaş bağlıdır */ }
})();
// İlk girişdə dəvət bazaya yazılır (köhnə hesabı baza özü saymır)
async function claimInvite() {
  const code = savedInvite();
  if (!code) return;
  const { error } = await db.rpc('claim_invite', { code });
  if (!error) localStorage.removeItem(INVITE_KEY);
}

// ── Auth state dinlə
db.auth.onAuthStateChange((event, session) => {
  applyNavAuth(session && session.user);
  // Bu funksiyanın içindən birbaşa sorğu göndərmək Supabase-i kilidləyir
  if (session && savedInvite()) setTimeout(claimInvite, 0);
});

// ── Məhsul şəkli URL-i al
function getProductImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const { data } = db.storage.from('product-images').getPublicUrl(path);
  return data.publicUrl;
}

// ── Kiçik nüsxə: siyahılarda böyük şəkil yerinə yüklənir (uid/123_0.jpg → uid/123_0_s.jpg).
// Nüsxəsi olmayan köhnə şəkildə site.js böyük şəklə keçir.
const THUMB_SIDE = 640;
function thumbPath(path) {
  return path.replace(/(\.[a-z0-9]+)?$/i, '_s.jpg');
}
function thumbImg(path, alt = '', attrs = '') {
  const full = safeUrl(getProductImageUrl(path));
  if (path.startsWith('http')) return `<img src="${full}" data-full="${full}" alt="${escapeHtml(alt)}" ${attrs}>`;
  return `<img src="${safeUrl(getProductImageUrl(thumbPath(path)))}" data-full="${full}" alt="${escapeHtml(alt)}" ${attrs}>`;
}

// ── Instagram: "@ad", "ad" və ya profil linki → "ad"; boşdursa '', yanlışdırsa null
function instagramName(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const m = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#]+)\/?(?:[?#].*)?$/i);
  const name = (m ? m[1] : text.replace(/^@/, '')).toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(name) && !/^(p|reel|reels|stories|explore|accounts)$/.test(name) ? name : null;
}
function instagramLink(value) {
  const name = instagramName(value);
  if (!name) return '';
  return `<a class="ig-link" href="https://www.instagram.com/${name}/" target="_blank" rel="noopener nofollow ugc" aria-label="Instagram: ${name}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg><span>${name}</span></a>`;
}

// ── Qiymət formatı
function formatPrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n)) return '—';
  return '₼' + (Number.isInteger(n) ? n : n.toFixed(2));
}

// ── Vəziyyət adları
const conditionLabels = {
  'new_with_tags': '✨ Yeni, etiketlə',
  'excellent':     '⭐ Əla vəziyyət',
  'good':          '👍 Yaxşı vəziyyət',
  'fair':          '✔️ Kafi vəziyyət'
};

// ── Tarix formatı (brauzerlərin çoxunda az-AZ ay adları yoxdur)
const AZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
function formatDate(value) {
  const d = new Date(value);
  return isNaN(d) ? '' : `${d.getDate()} ${AZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function formatMonth(value) {
  const d = new Date(value);
  return isNaN(d) ? '' : `${AZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function formatTime(value) {
  const d = new Date(value);
  return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// ── Kateqoriya adı: bazada "Dizayner", saytda "Brendlər"
function categoryLabel(name) {
  return name === 'Dizayner' ? 'Brendlər' : (name || '');
}

// ── Mesaj məzmunu: adi mətn, qiymət təklifi və ya şəkil
function parseMessage(content) {
  try {
    const p = JSON.parse(content);
    if (p && p.type === 'offer' && Number(p.amount) > 0) return p;
    if (p && p.type === 'image' && p.url) return p;
  } catch (e) { /* adi mətndir */ }
  return { type: 'text', text: content || '' };
}
function messagePreview(content) {
  const m = parseMessage(content);
  if (m.type === 'image') return '📷 Şəkil';
  if (m.type === 'offer') {
    const status = { accepted: ' — qəbul edildi', rejected: ' — rədd edildi' }[m.status] || '';
    return '💰 Qiymət təklifi: ' + formatPrice(m.amount) + status;
  }
  return m.text.length > 100 ? m.text.slice(0, 100) + '...' : m.text;
}

// ── Satışda olan (silinməmiş, satılmamış) məhsullar
function isAvailable(p) {
  return p.is_active !== false && !p.is_sold;
}

// ── Endirim faizi (yalnız köhnə qiymət həqiqətən yüksəkdirsə)
function discountPercent(product) {
  const price = Number(product.price), old = Number(product.old_price);
  return old > price && price > 0 ? Math.round((1 - price / old) * 100) : 0;
}

// ── İstifadəçinin mətnini təhlükəsiz HTML kimi göstər (blog yazıları).
// Yalnız icazəli teqlər saxlanır; skriptlər, on* atributları və qalan hər şey atılır.
function renderSafeHtml(target, html) {
  const ALLOWED = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE', 'IMG', 'HR', 'FIGURE', 'FIGCAPTION', 'SPAN', 'DIV']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH', 'TITLE', 'TEXTAREA', 'SELECT']);
  const isWeb = url => /^https?:\/\//i.test((url || '').trim());

  function copy(from, to) {
    from.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) { to.appendChild(document.createTextNode(node.data)); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName.toUpperCase();
      if (DROP.has(tag)) return;
      if (!ALLOWED.has(tag)) { copy(node, to); return; }
      if (tag === 'IMG' && !isWeb(node.getAttribute('src'))) return;
      const el = document.createElement(tag);
      if (tag === 'A' && isWeb(node.getAttribute('href'))) {
        el.href = node.getAttribute('href').trim();
        el.target = '_blank';
        el.rel = 'noopener nofollow';
      }
      if (tag === 'IMG') {
        el.src = node.getAttribute('src').trim();
        el.alt = node.getAttribute('alt') || '';
      }
      copy(node, el);
      to.appendChild(el);
    });
  }

  target.textContent = '';
  copy(new DOMParser().parseFromString(String(html || ''), 'text/html').body, target);
}
function htmlToText(html) {
  const div = document.createElement('div');
  renderSafeHtml(div, html);
  return div.textContent.replace(/\s+/g, ' ').trim();
}

// ── Şəklin qara zolaqlardan sonra qalan hissəsi: {x, y, w, h, trimmed}
function withoutBlackBars(bitmap) {
  const W = bitmap.width, H = bitmap.height;
  const scale = Math.min(1, 320 / Math.max(W, H));
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.max(1, Math.round(W * scale));
  const h = canvas.height = Math.max(1, Math.round(H * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const black = (x, y) => { const i = (y * w + x) * 4; return Math.max(px[i], px[i + 1], px[i + 2]) <= 18; };

  // Kənardan içəri ardıcıl neçə sətir (sütun) tam qaradır
  function bar(lines, length, isBlack) {
    let n = 0;
    for (; n < lines; n++) {
      let light = 0;
      for (let i = 0; i < length; i++) if (!isBlack(n, i)) light++;
      if (light > length * 0.015) break;
    }
    return n < lines * 0.03 ? 0 : n + 1; // +1: zolağın bulanıq kənarı
  }
  const top = bar(h, w, (n, i) => black(i, n)), bottom = bar(h, w, (n, i) => black(i, h - 1 - n));
  const left = bar(w, h, (n, i) => black(n, i)), right = bar(w, h, (n, i) => black(w - 1 - n, i));
  const rest = { w: w - left - right, h: h - top - bottom };
  if (!(top + bottom + left + right) || rest.w < w * 0.25 || rest.h < h * 0.25) return { x: 0, y: 0, w: W, h: H, trimmed: false };
  return { x: left / w * W, y: top / h * H, w: rest.w / w * W, h: rest.h / h * H, trimmed: true };
}

// ── Şəkli yükləməzdən əvvəl kiçilt (telefon şəkilləri 5-10 MB olur).
// Oxuna bilməyən fayl üçün istifadəçiyə göstəriləcək xəta atır.
// Kənardakı qara zolaqlar (ekran görüntülərində olur) avtomatik kəsilir.
async function prepareImage(file, maxSide = 1600, quality = 0.85) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    throw new Error(`"${file.name}" açıla bilmədi. JPG və ya PNG şəkil seçin.`);
  }
  const crop = withoutBlackBars(bitmap);
  const scale = Math.min(1, maxSide / Math.max(crop.w, crop.h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(crop.w * scale));
  canvas.height = Math.max(1, Math.round(crop.h * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error(`"${file.name}" emal edilə bilmədi.`);
  return blob;
}

// ── Şəkli hazırla və bucket-ə yüklə (pathBase — uzantısız yol). Yüklənən yolu qaytarır.
// Hər şəklin adı təkrarsızdır, ona görə brauzer onu 1 il yaddaşında saxlaya bilər.
const IMAGE_OPTIONS = { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' };
async function uploadImage(bucket, pathBase, file, maxSide) {
  const blob = await prepareImage(file, maxSide);
  const path = pathBase + '.jpg';
  const { error } = await db.storage.from(bucket).upload(path, blob, IMAGE_OPTIONS);
  if (error) throw new Error('Şəkil yüklənmədi: ' + error.message);
  return path;
}

// ── Elan şəkli: böyük şəkil + siyahılar üçün kiçik nüsxə.
// Kiçik nüsxə alınmasa da elan yerləşdirilir (thumbImg böyük şəklə keçir).
async function uploadThumb(path, source) {
  const blob = await prepareImage(source, THUMB_SIDE, 0.75);
  const { error } = await db.storage.from('product-images').upload(thumbPath(path), blob, IMAGE_OPTIONS);
  if (error) throw new Error(error.message);
}
async function uploadProductPhoto(pathBase, file) {
  const path = await uploadImage('product-images', pathBase, file);
  try { await uploadThumb(path, file); } catch (e) { console.warn('Kiçik nüsxə yaradılmadı:', e.message); }
  return path;
}

// ── Məhsul kartı HTML-i yarat
const NEW_BADGE_DAYS = 7;
// Ürək və boş avatar SVG-dir: emoji hər telefonda fərqli görünür
const HEART = '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>';
const NO_AVATAR = '<span class="no-avatar"></span>';
function setHeart(btn, on) {
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
}

function createProductCard(product) {
  const img = product.images && product.images[0];
  const discount = discountPercent(product);
  const isNew = Date.now() - new Date(product.created_at) < NEW_BADGE_DAYS * 86400000;
  const isVip = !!product.vip_at && !product.is_sold;
  const badge = (cls, text) => `<span class="card-badge ${cls}${isVip ? ' badge-below' : ''}">${text}</span>`;

  return `
    <a class="card" href="product.html?id=${encodeURIComponent(product.id)}">
      <div class="card-img">
        ${img
          ? thumbImg(img, product.title, 'loading="lazy"')
          : '<span class="img-fallback">👗</span>'
        }
        ${isVip ? '<span class="card-badge badge-vip">👑 VIP</span>' : ''}
        ${product.is_sold ? badge('badge-sold', 'Satılıb') : discount ? badge('badge-sale', `−${discount}%`) : isNew ? badge('badge-new', 'Yeni') : ''}
        <div class="fav-btn" role="button" tabindex="0" aria-label="Sevimlilərə əlavə et" data-product-id="${escapeHtml(product.id)}">${HEART}</div>
      </div>
      <div class="card-body">
        <div class="card-brand" lang="en">${escapeHtml(product.brand || '')}</div>
        <div class="card-name">${escapeHtml(product.title)}</div>
        ${product.size ? `<span class="card-size">${escapeHtml(product.size)}</span>` : ''}
        <div class="card-footer">
          <div>
            <span class="card-price">${formatPrice(product.price)}</span>
            ${discount ? `<span class="card-price-old">${formatPrice(product.old_price)}</span>` : ''}
          </div>
          <span class="card-rating">${product.seller_rating ? '⭐ ' + escapeHtml(product.seller_rating) : ''}</span>
        </div>
      </div>
    </a>
  `;
}

// ── Kartları göstər və istifadəçinin sevimlilərini işarələ
async function renderProductCards(grid, products) {
  grid.innerHTML = products.map(createProductCard).join('');
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;
  const { data } = await db.from('favorites').select('product_id')
    .eq('user_id', session.user.id).in('product_id', products.map(p => p.id));
  const favs = new Set((data || []).map(f => String(f.product_id)));
  grid.querySelectorAll('.fav-btn').forEach(btn => {
    if (favs.has(btn.dataset.productId)) setHeart(btn, true);
  });
}

// ── Sevimlini dəyiş. Yeni vəziyyəti (true/false), xəta olarsa null qaytarır.
async function setFavorite(userId, productId, on) {
  const { error } = on
    ? await db.from('favorites').insert({ user_id: userId, product_id: productId })
    : await db.from('favorites').delete().eq('user_id', userId).eq('product_id', productId);
  // 23505 — artıq sevimlilərdədir
  if (error && error.code !== '23505') {
    alert('Sevimlilər yenilənmədi. Yenidən cəhd edin.');
    return null;
  }
  return on;
}
async function isFavorite(userId, productId) {
  const { data } = await db.from('favorites').select('product_id')
    .eq('user_id', userId).eq('product_id', productId).limit(1);
  return !!(data && data.length);
}
async function toggleFavorite(btn, productId) {
  if (btn.dataset.busy) return;
  btn.dataset.busy = '1';
  try {
    const user = await getCurrentUser();
    if (!user) { goLogin(); return; }
    const state = await setFavorite(user.id, productId, !(await isFavorite(user.id, productId)));
    if (state !== null) setHeart(btn, state);
  } finally {
    delete btn.dataset.busy;
  }
}

function onFavButton(e) {
  const btn = e.target.closest && e.target.closest('.fav-btn[data-product-id]');
  if (!btn || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault(); // kart linkinə keçməsin
  toggleFavorite(btn, btn.dataset.productId);
}
document.addEventListener('click', onFavButton);
document.addEventListener('keydown', onFavButton);

// ── Blok: bloklanan istifadəçinin elanları, postları və mesajları göstərilmir.
// Mesaj göndərməsinə baza icazə vermir. Siyahı hər səhifədə yenidən sorğulanmasın deyə yadda saxlanır.
const BLOCKS_KEY = 'dolab-blocks';
async function blockedIds() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(BLOCKS_KEY));
    if (saved.user === session.user.id) return saved.ids;
  } catch (e) { /* hələ saxlanmayıb */ }
  const { data, error } = await db.from('blocks').select('blocked_id').eq('blocker_id', session.user.id);
  if (error) return [];
  const ids = data.map(b => b.blocked_id);
  sessionStorage.setItem(BLOCKS_KEY, JSON.stringify({ user: session.user.id, ids }));
  return ids;
}
async function setBlocked(userId, blockedId, on) {
  const { error } = on
    ? await db.from('blocks').upsert({ blocker_id: userId, blocked_id: blockedId }, { ignoreDuplicates: true })
    : await db.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', blockedId);
  sessionStorage.removeItem(BLOCKS_KEY);
  return error;
}

// ── Şikayət: admin panelin "Əlaqə" bölməsinə düşür
const REPORT_REASONS = ['Saxta və ya aldadıcı', 'Qadağan olunmuş əşya', 'Təhqir və ya təhdid', 'Uyğunsuz şəkil və ya mətn', 'Spam', 'Digər'];
async function openReport(kind, name, path) {
  const user = await getCurrentUser();
  if (!user) { goLogin(); return; }
  const modal = document.createElement('div');
  modal.className = 'report-modal';
  modal.innerHTML = `
    <form role="dialog" aria-modal="true" aria-label="Şikayət et">
      <h3>🚩 Şikayət et</h3>
      <p>${escapeHtml(kind)}: ${escapeHtml(name)}</p>
      <label for="reportReason">Səbəb</label>
      <select id="reportReason" required><option value="">Seçin</option>${REPORT_REASONS.map(r => `<option>${r}</option>`).join('')}</select>
      <label for="reportText">Ətraflı (istəyə görə)</label>
      <textarea id="reportText" maxlength="1000" rows="3"></textarea>
      <button type="submit" class="report-send">Göndər</button>
      <button type="button" class="report-cancel">Ləğv et</button>
    </form>`;
  modal.addEventListener('click', e => { if (e.target === modal || e.target.className === 'report-cancel') modal.remove(); });
  modal.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const send = modal.querySelector('.report-send'), text = modal.querySelector('#reportText').value.trim();
    send.disabled = true;
    const { error } = await db.from('contact_messages').insert({
      name: (user.user_metadata && user.user_metadata.full_name) || user.email,
      email: user.email,
      subject: `🚩 Şikayət: ${kind}`,
      message: [`Səbəb: ${modal.querySelector('#reportReason').value}`, text, `${kind}: ${name}`, `https://dolab.store/${path}`].filter(Boolean).join('\n'),
      is_read: false
    });
    send.disabled = false;
    if (error) { alert('Şikayət göndərilmədi. Yenidən cəhd edin.'); return; }
    modal.remove();
    alert('Təşəkkürlər! Şikayətiniz bizə çatdı, yoxlayacağıq.');
  });
  document.body.append(modal);
}

// ── Satışda olan məhsulları sorğula. `build(sorğu)` əlavə filtrləri qoyur.
// Görünüşdə (view) is_sold / is_active sütunu yoxdursa, süzgəc klientdə tətbiq olunur.
async function queryAvailable(build) {
  const blocked = await blockedIds();
  const base = () => {
    const q = db.from('products_with_seller').select('*', { count: 'exact' });
    return blocked.length ? q.not('seller_id', 'in', `(${blocked})`) : q;
  };
  let res = await build(base().not('is_sold', 'is', true).not('is_active', 'is', false));
  if (res.error && res.error.code === '42703') res = await build(base());
  if (res.data) res.data = res.data.filter(isAvailable);
  return res;
}

// ── Əsas sıralama: aktiv VIP-lər üstdə (ən son təsdiqlənən birinci), sonra ən yeni elanlar.
// vip_at müddət bitəndə bazada özü boşalır.
function orderVipFirst(query) {
  return query.order('vip_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false }).order('id');
}

// ── VIP sorğusu (elan yerləşdirəndə və elan səhifəsində eyni xanalar).
// Məbləği baza hesablayır; VIP_DAY_PRICE yalnız göstərmək üçündür.
const VIP_DAY_PRICE = 5;
const VIP_DAYS = [1, 2, 3, 5, 7, 10, 14, 30];
function vipFieldsHtml() {
  return `
    <div class="vip-fields">
      <div>
        <label for="vipDays">Müddət</label>
        <select id="vipDays">${VIP_DAYS.map(d => `<option value="${d}">${d} gün — ${formatPrice(d * VIP_DAY_PRICE)}</option>`).join('')}</select>
      </div>
      <div>
        <label for="vipPhone">Əlaqə nömrəniz</label>
        <input type="tel" id="vipPhone" maxlength="30" autocomplete="tel" placeholder="+994 50 000 00 00">
      </div>
      <p>Ödəniş üçün bu nömrə ilə sizinlə əlaqə saxlayacağıq. Ödənişdən sonra elan VIP olur və müddət həmin andan başlayır.</p>
    </div>`;
}
async function prefillVipPhone() {
  const { data } = await db.rpc('my_profile').maybeSingle();
  const input = document.getElementById('vipPhone');
  if (input && !input.value && data && data.phone) input.value = data.phone;
}
// Nömrə yanlışdırsa null qaytarır
function readVipFields() {
  const phone = document.getElementById('vipPhone').value.trim();
  if (phone.replace(/\D/g, '').length < 7) return null;
  return { days: Number(document.getElementById('vipDays').value), phone };
}
async function requestVip(productId, sellerId, fields) {
  const { error } = await db.from('vip_requests').insert({ product_id: productId, seller_id: sellerId, ...fields });
  // 23505 — bu elan üçün gözləyən sorğu artıq var
  return error && error.code !== '23505' ? error.message : null;
}

// ── Dostunu dəvət et: neçə dost, neçə hədiyyə (baza hesablayır). Skript işlədilməyibsə null
async function getInvites() {
  const { data, error } = await db.rpc('my_invites');
  return error || !data || !data.code ? null : data;
}
// ── Yeni il püşkü (campaign_* funksiyaları). Skript işlədilməyibsə data null olur
async function campaign(fn, args) {
  const { data, error } = await db.rpc('campaign_' + fn, args);
  return { data: error ? null : data, error: error && (error.code === 'P0001' ? error.message : 'Xəta baş verdi. Bir az sonra yenidən yoxlayın.') };
}
const inviteUrl = code => 'https://dolab.store/login?ref=' + encodeURIComponent(code);
const INVITE_LINK_TEXT = v => `🎁 ${v.need} dost dəvət edin — ${v.days} gün pulsuz VIP qazanın`;

// ── PostgREST or() filtri üçün dəyəri dırnaqla
function pgQuote(value) {
  return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

// ── Mətni buferə kopyala (köhnə brauzerlərdə prompt ilə)
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    prompt('Linki kopyalayın:', text);
  }
}
