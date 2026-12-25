// ══════════════════════════════════════
// DOLAB.AZ — Supabase Client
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

// ── Auth state dinlə
db.auth.onAuthStateChange((event, session) => applyNavAuth(session && session.user));

// ── Məhsul şəkli URL-i al
function getProductImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const { data } = db.storage.from('product-images').getPublicUrl(path);
  return data.publicUrl;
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

// ── Şəkli yükləməzdən əvvəl kiçilt (telefon şəkilləri 5-10 MB olur).
// Oxuna bilməyən fayl üçün istifadəçiyə göstəriləcək xəta atır.
async function prepareImage(file, maxSide = 1600) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    throw new Error(`"${file.name}" açıla bilmədi. JPG və ya PNG şəkil seçin.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error(`"${file.name}" emal edilə bilmədi.`);
  return blob;
}

// ── Şəkli hazırla və bucket-ə yüklə (pathBase — uzantısız yol). Yüklənən yolu qaytarır.
async function uploadImage(bucket, pathBase, file, maxSide) {
  const blob = await prepareImage(file, maxSide);
  const path = pathBase + '.jpg';
  const { error } = await db.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('Şəkil yüklənmədi: ' + error.message);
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
  const img = product.images && product.images.length > 0 ? getProductImageUrl(product.images[0]) : '';
  const discount = discountPercent(product);
  const isNew = Date.now() - new Date(product.created_at) < NEW_BADGE_DAYS * 86400000;
  const isVip = !!product.vip_at && !product.is_sold;
  const badge = (cls, text) => `<span class="card-badge ${cls}${isVip ? ' badge-below' : ''}">${text}</span>`;

  return `
    <a class="card" href="product.html?id=${encodeURIComponent(product.id)}">
      <div class="card-img">
        ${img
          ? `<img src="${safeUrl(img)}" alt="${escapeHtml(product.title)}" loading="lazy">`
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

// ── Satışda olan məhsulları sorğula. `build(sorğu)` əlavə filtrləri qoyur.
// Görünüşdə (view) is_sold / is_active sütunu yoxdursa, süzgəc klientdə tətbiq olunur.
async function queryAvailable(build) {
  const base = () => db.from('products_with_seller').select('*', { count: 'exact' });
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
