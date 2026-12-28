// Dolab tətbiqi: saytın səhifələri ilə telefonun imkanları arasında körpü.
// supabase.js-dən sonra, supabase-client.js-dən əvvəl yüklənir (build.mjs yerləşdirir).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Camera } from '@capacitor/camera';
import { Clipboard } from '@capacitor/clipboard';
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';

const SITE = 'https://dolab.store';
const AUTH_URL = 'store.dolab.app://auth';
const HERE = location.origin;
const page = location.pathname.split('/').pop() || 'index.html';

// Telefondakı ünvan (localhost) kənara getməməlidir: paylaşılan link saytınkı olur
const publicUrl = text => String(text).replaceAll(HERE, SITE).replaceAll(encodeURIComponent(HERE), encodeURIComponent(SITE));

// ── Giriş ──
// Sessiya telefonun öz yaddaşında saxlanır (iPhone brauzer yaddaşını silə bilir)
const storage = {
  getItem: async key => (await Preferences.get({ key })).value,
  setItem: (key, value) => Preferences.set({ key, value }),
  removeItem: key => Preferences.remove({ key })
};

const { createClient } = window.supabase;
let client;
window.supabase = {
  ...window.supabase,
  createClient(url, key, options = {}) {
    client = createClient(url, key, { ...options, auth: { ...options.auth, storage, flowType: 'pkce', detectSessionInUrl: false } });
    // E-poçtdakı linklər başqa cihazda da açıla bilər, ona görə saytda tamamlanır
    const mail = createClient(url, key, { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'dolab-mail' } });
    const auth = client.auth, oauth = auth.signInWithOAuth.bind(auth);

    auth.signInWithOAuth = async args => {
      const result = await oauth({ ...args, options: { ...args.options, redirectTo: AUTH_URL, skipBrowserRedirect: true } });
      if (!result.error) await Browser.open({ url: result.data.url });
      return result;
    };
    auth.signUp = async args => {
      const result = await mail.auth.signUp({ ...args, options: { ...args.options, emailRedirectTo: SITE + '/login.html' } });
      if (result.data.session) await auth.setSession(result.data.session);
      return result;
    };
    auth.resetPasswordForEmail = email => mail.auth.resetPasswordForEmail(email, { redirectTo: SITE + '/login.html' });
    return client;
  }
};

// ── Apple ilə giriş (yalnız iPhone): Google girişi olan tətbiqdə App Store bunu tələb edir ──
const AppleSignIn = registerPlugin('AppleSignIn');
async function appleLogin() {
  const nonce = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  let apple;
  try { apple = await AppleSignIn.authorize({ nonce }); } catch (e) {
    if (e.code !== 'CANCELED') alert('Apple ilə giriş alınmadı. Yenidən cəhd edin.');
    return;
  }
  const { data, error } = await client.auth.signInWithIdToken({ provider: 'apple', token: apple.identityToken, nonce });
  if (error) { alert('Apple ilə giriş alınmadı. Yenidən cəhd edin.\n' + error.message); return; }
  if (apple.fullName) await client.from('profiles').update({ full_name: apple.fullName }).eq('id', data.user.id).eq('full_name', '');
  location.replace(window.nextUrl());
}
function addAppleButton() {
  const google = document.getElementById('googleBtn');
  if (!google || Capacitor.getPlatform() !== 'ios') return;
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'appleBtn'; button.className = 'btn-social app-apple';
  button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.54c-.03-2.7 2.2-4 2.3-4.06-1.25-1.83-3.2-2.08-3.9-2.11-1.66-.17-3.24.98-4.08.98-.84 0-2.14-.96-3.52-.93-1.81.03-3.48 1.05-4.41 2.67-1.88 3.26-.48 8.09 1.35 10.74.9 1.3 1.96 2.75 3.36 2.7 1.35-.05 1.86-.87 3.49-.87s2.09.87 3.51.84c1.45-.02 2.37-1.32 3.26-2.62 1.03-1.5 1.45-2.96 1.47-3.03-.03-.01-2.82-1.08-2.83-4.31zM14.37 4.62c.74-.9 1.25-2.15 1.11-3.4-1.07.04-2.37.72-3.14 1.61-.69.8-1.29 2.07-1.13 3.29 1.2.09 2.42-.61 3.16-1.5z"/></svg> Apple ilə daxil ol';
  button.addEventListener('click', async () => { button.disabled = true; try { await appleLogin(); } finally { button.disabled = false; } });
  google.before(button);
}

// Google-dan qayıdış: store.dolab.app://auth?code=...
async function handleAppUrl(url) {
  if (!url || !url.startsWith(AUTH_URL)) return;
  // Android açılış linkini hər səhifədə yenidən qaytarır; eyni kod iki dəfə işlənməsin
  if (sessionStorage.getItem('app-url') === url) return;
  sessionStorage.setItem('app-url', url);
  Browser.close().catch(() => {});
  const params = new URLSearchParams(url.split('#')[0].split('?')[1] || '');
  const code = params.get('code');
  const { error } = code ? await client.auth.exchangeCodeForSession(code) : { error: { message: params.get('error_description') || 'giriş tamamlanmadı' } };
  if (error) { alert('Google ilə giriş alınmadı. Yenidən cəhd edin.\n' + error.message); return; }
  location.replace(typeof window.nextUrl === 'function' ? window.nextUrl() : 'index.html');
}

// ── Paylaş və kopyala ──
Object.defineProperty(navigator, 'share', {
  configurable: true,
  value: ({ title, text, url }) => Share.share({ title, text, url: url && publicUrl(url), dialogTitle: 'Paylaş' })
});
Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: { writeText: text => Clipboard.write({ string: publicUrl(text) }) }
});

// ── Kənar linklər ──
// WhatsApp, Instagram və Telegram öz tətbiqində, qalanları tətbiqin içindəki brauzerdə açılır
const OWN_APP = /^https:\/\/(wa\.me|t\.me|(www\.)?instagram\.com|(www\.)?tiktok\.com)\//i;
function openOutside(url) {
  if (OWN_APP.test(url)) location.href = url;
  else Browser.open({ url });
}
const isOutside = url => /^https?:/i.test(url) && !url.startsWith(HERE + '/');

window.open = url => {
  const full = new URL(publicUrl(url), location.href).href;
  if (isOutside(full)) openOutside(full);
  else location.href = full;
  return null;
};

document.addEventListener('click', e => {
  const link = e.target.closest && e.target.closest('a[href]');
  if (!link) return;
  if (link.pathname.endsWith('/admin.html')) { e.preventDefault(); Browser.open({ url: SITE + '/admin.html' }); return; }
  if (isOutside(link.href)) { e.preventDefault(); openOutside(publicUrl(link.href)); }
  else if (link.target === '_blank') link.target = '';
}, true);

// ── Şəkil seçimi: kamera və ya qalereya ──
function chooseSource() {
  return new Promise(done => {
    const sheet = document.createElement('div');
    sheet.className = 'app-sheet';
    sheet.innerHTML = '<div role="dialog" aria-label="Şəkil əlavə et"><button data-v="camera">📷 Şəkil çək</button><button data-v="gallery">🖼️ Qalereyadan seç</button><button data-v="">Ləğv et</button></div>';
    sheet.addEventListener('click', e => {
      e.stopPropagation();
      const btn = e.target.closest('button');
      if (!btn && e.target !== sheet) return;
      sheet.remove();
      done(btn ? btn.dataset.v : '');
    });
    document.body.append(sheet);
  });
}

async function pickPhotos(input) {
  const source = await chooseSource();
  if (!source) return;
  let results;
  try {
    results = source === 'camera'
      ? [await Camera.takePhoto({ quality: 90, targetWidth: 2000, targetHeight: 2000, correctOrientation: true })]
      : (await Camera.chooseFromGallery({ mediaType: 0, allowMultipleSelection: input.multiple, limit: input.multiple ? 10 : 1 })).results;
  } catch (e) {
    if (/denied|permission/i.test(e.message)) alert('Kamera və ya şəkillərə icazə verilməyib. Telefonun ayarlarından Dolab-a icazə verin.');
    return; // istifadəçi ləğv edib
  }
  const box = new DataTransfer();
  for (const [i, photo] of results.entries()) {
    const src = photo.webPath || (photo.uri && Capacitor.convertFileSrc(photo.uri));
    if (!src) continue;
    const blob = await (await fetch(src)).blob();
    const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
    box.items.add(new File([blob], `foto_${Date.now()}_${i}.${type.split('/')[1]}`, { type }));
  }
  if (!box.files.length) return;
  input.files = box.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

document.addEventListener('click', e => {
  if (!e.target.matches || !e.target.matches('input[type="file"][accept^="image/"]')) return;
  e.preventDefault();
  pickPhotos(e.target);
}, true);

// ── İnternet yoxdur ──
let wasOffline = false;
function showNetwork({ connected }) {
  let bar = document.querySelector('.app-offline');
  if (!connected && !bar) {
    bar = document.createElement('div');
    bar.className = 'app-offline';
    bar.setAttribute('role', 'status');
    bar.textContent = '📡 İnternet yoxdur. Bağlantı qayıdanda davam edəcəyik.';
    document.body.append(bar);
  }
  if (connected && bar) bar.remove();
  // yazılmış mətn itməsin deyə yalnız baxış səhifələri yenilənir
  if (connected && wasOffline && /^(index|category|product|favorites|feed|swipe|auction|blog|blog-post)\.html$/.test(page)) location.reload();
  wasOffline = !connected;
}

// ── Android "geri" düyməsi: əvvəl açıq pəncərəni bağlayır, sonra səhifədən qayıdır ──
function closeOpenLayer() {
  const sheet = document.querySelector('.app-sheet');
  if (sheet) { sheet.remove(); return true; }
  const layer = [...document.querySelectorAll('.report-modal, .modal-overlay, .msg-modal, .share-modal, .lightbox, .filter-overlay')]
    .find(el => getComputedStyle(el).display !== 'none');
  if (!layer) return false;
  layer.click(); // sayt bu pəncərələri fona toxunanda bağlayır
  return true;
}

document.addEventListener('DOMContentLoaded', () => {
  if (/^(login|sell|profile|product|category|favorites|feed|swipe|auction)\.html$/.test(page)) document.body.classList.add('app-tool');
  document.querySelectorAll('.faq-q').forEach(q => { if (/VIP/.test(q.textContent)) q.classList.add('app-vip'); });
  if (!Capacitor.isNativePlatform()) return;
  addAppleButton();
  App.addListener('appUrlOpen', ({ url }) => handleAppUrl(url));
  App.getLaunchUrl().then(launch => handleAppUrl(launch && launch.url));
  App.addListener('backButton', ({ canGoBack }) => {
    if (closeOpenLayer()) return;
    if (canGoBack && page !== 'index.html') history.back();
    else App.exitApp();
  });
  Network.getStatus().then(showNetwork);
  Network.addListener('networkStatusChange', showNetwork);
});
