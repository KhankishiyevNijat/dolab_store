// Tətbiqin məntiqi telefonsuz yoxlanır: Capacitor-un öz körpüsü + saxta telefon və saxta baza
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(import.meta.dirname, '..'), www = path.join(root, 'www'), shots = process.env.SHOTS;
const HOST = { android: 'https://localhost' }.android;
const bridge = fs.readFileSync(path.join(root, 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js'), 'utf8');
const M = { App: ['getLaunchUrl', 'exitApp'], Browser: ['open', 'close'], Camera: ['takePhoto', 'chooseFromGallery'], Clipboard: ['write'], Network: ['getStatus'], Preferences: ['get', 'set', 'remove'], Share: ['share'], SystemBars: [], SplashScreen: [] };
const makeHeaders = list => Object.entries(list).map(([name, list]) => ({ name, methods: [{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener' }, ...list.map(m => ({ name: m, rtype: 'promise' }))] }));
const headers = makeHeaders(M), iosHeaders = makeHeaders({ ...M, AppleSignIn: ['authorize'] });

function phone({ headers, ios }) { // səhifənin içində işləyir
  window.calls = []; window.listeners = {};
  const kv = k => 'kv:' + k;
  const reply = {
    Preferences: { get: o => ({ value: localStorage.getItem(kv(o.key)) }), set: o => { localStorage.setItem(kv(o.key), o.value); }, remove: o => { localStorage.removeItem(kv(o.key)); } },
    Network: { getStatus: () => ({ connected: true, connectionType: 'wifi' }) },
    App: { getLaunchUrl: () => ({}) },
    AppleSignIn: { authorize: () => window.appleCancel ? { error: { message: 'x', code: 'CANCELED' } } : { identityToken: 'apple-token', fullName: 'Aysel Apple' } },
    Camera: { takePhoto: () => ({ type: 0, webPath: '/_capacitor_file_/foto.jpg' }), chooseFromGallery: o => ({ results: Array.from({ length: o.allowMultipleSelection ? 2 : 1 }, () => ({ type: 0, webPath: '/_capacitor_file_/foto.jpg' })) }) }
  };
  const receive = { postMessage(json) {
    const c = ios ? json : JSON.parse(json); if (!c.pluginId || !c.methodName) return;
    if (c.methodName === 'addListener') { (window.listeners[c.pluginId + '.' + c.options.eventName] ??= []).push(c.callbackId); return; }
    if (c.pluginId !== 'Preferences') window.calls.push([c.pluginId + '.' + c.methodName, c.options]);
    const f = (reply[c.pluginId] || {})[c.methodName], data = f ? f(c.options) : {};
    const error = data && data.error;
    setTimeout(() => window.Capacitor.fromNative({ callbackId: c.callbackId, pluginId: c.pluginId, methodName: c.methodName, success: !error, error, data: error ? undefined : data || {} }), 0);
  } };
  if (ios) window.webkit = { messageHandlers: { bridge: receive } }; else window.androidBridge = receive;
  window.fire = (event, data) => window.listeners[event].forEach(id => window.Capacitor.fromNative({ callbackId: id, pluginId: event.split('.')[0], methodName: 'addListener', success: true, save: true, data }));
  window.Capacitor = { PluginHeaders: headers, DEBUG: false, isLoggingEnabled: false, Plugins: {} };
}

const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const jwt = [{ alg: 'HS256' }, { sub: user.id, exp: 4e9, role: 'authenticated' }].map(o => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.') + '.x';
const session = { access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4e9, user };
const product = id => ({ id, title: 'Test gödəkçə', description: 'Yaxşı vəziyyətdə', price: 25, original_price: 50, brand: 'Əlvan', size: 'M', condition: 'good', category: 'Qadın', images: ['u/1.jpg'], seller_id: user.id, is_sold: false, is_approved: true, status: 'active', is_active: true, seller_name: 'Aysel', seller_username: 'aysel', created_at: '2026-12-01T10:00:00Z', profiles: { id: user.id, full_name: 'Aysel', username: 'aysel' } });
const profile = { id: user.id, full_name: 'Aysel Test', username: 'aysel', is_approved: true, is_admin: true, created_at: '2026-01-01T00:00:00Z' };

const other = { ...profile, id: '22222222-2222-4222-8222-222222222222', full_name: 'Leyla Satıcı', is_admin: false };
const browser = await chromium.launch();
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(cond ? 'PASS' : 'FAIL', name, cond ? '' : info); };
async function open(file, { login = false, ios = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'az-AZ' });
  const p = await ctx.newPage(); p.errors = []; p.requests = []; p.blocks = []; p.blocked = []; p.uploads = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('dialog', d => { p.errors.push('dialog: ' + d.message()); p.accept ? d.accept() : d.dismiss(); });
  await ctx.route('**/*', async r => {
    const req = r.request(), u = new URL(req.url());
    if (u.origin === HOST) {
      if (u.pathname.startsWith('/_capacitor_file_')) return r.fulfill({ path: path.join(root, '../assets/favicon.png'), contentType: 'image/png' });
      const f = path.join(www, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      return fs.existsSync(f) ? r.fulfill({ path: f }) : (p.blocked.push('404 ' + u.pathname), r.fulfill({ status: 404 }));
    }
    if (u.hostname.endsWith('.supabase.co')) {
      p.requests.push(req.method() + ' ' + u.pathname + u.search + ' ' + (req.postData() || ''));
      const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'content-range': '0-3/4' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
      const json = b => r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
      if (u.pathname.includes('/object/list/')) return json([{ name: '1.jpg' }]);
      if (u.pathname.endsWith('/rpc/delete_my_account')) return p.refuse ? r.fulfill({ status: 400, headers: h, contentType: 'application/json', body: '{"code":"P0001","message":"Admin hesabı buradan silinmir"}' }) : r.fulfill({ status: 204, headers: h });
      if (u.pathname.includes('/storage/') && req.method() !== 'GET') { p.uploads.push(u.pathname); return json({ Key: 'k', Id: '1', path: u.pathname }); }
      if (u.pathname.includes('/storage/')) return r.fulfill({ path: path.join(root, '../assets/banner.png'), headers: h });
      if (u.pathname.endsWith('/token')) { login = true; return json(session); }
      if (u.pathname.endsWith('/user')) return login ? json(user) : r.fulfill({ status: 401, headers: h, body: '{}' });
      if (u.pathname.endsWith('/signup')) return json({ ...user, identities: [{}] });
      if (u.pathname.includes('/auth/')) return json({});
      const one = (req.headers().accept || '').includes('vnd.pgrst.object'), t = u.pathname.split('/').pop();
      const rows = t.startsWith('products') ? [...[1, 2, 3, 4].map(product), { ...product(5), seller_id: other.id, seller_name: other.full_name }] : t === 'my_profile' ? [profile] : t.includes('profile') ? [profile, other] : t === 'blocks' ? p.blocks : t.startsWith('posts') ? [{ id: 7, user_id: other.id, author_name: "D'Leyla", content: 'Salam', images: [], created_at: profile.created_at }] : [];
      if (t === 'blocks' && req.method() !== 'GET') { p.blocks = req.method() === 'DELETE' ? [] : [{ blocked_id: other.id }]; return r.fulfill({ status: 201, headers: h }); }
      const id = (u.searchParams.get('id') || '').replace('eq.', ''), found = rows.filter(r => !id || String(r.id) === id);
      return json(one ? found[0] || null : found);
    }
    p.blocked.push(req.url()); return r.abort();
  });
  await p.addInitScript(phone, { headers: ios ? iosHeaders : headers, ios }); await p.addInitScript({ content: bridge });
  if (login) await p.addInitScript(s => localStorage.setItem('kv:sb-xgmnwhwcselxiyfzfbtm-auth-token', JSON.stringify(s)), session);
  await p.goto(HOST + '/' + file, { waitUntil: 'load' }); await p.waitForTimeout(500);
  p.done = () => ctx.close(); p.called = n => p.evaluate(n => window.calls.filter(c => c[0] === n).map(c => c[1]), n);
  return p;
}

const tests = {
  async sehifeler() {
    const files = fs.readdirSync(www).filter(f => f.endsWith('.html'));
    for (let i = 0; i < files.length; i += 5) await Promise.all(files.slice(i, i + 5).map(async f => {
      const p = await open(f + (/^(product|blog-post)/.test(f) ? '?id=1' : f === 'profile.html' ? '?id=' + user.id : ''), { login: f !== 'login.html' });
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const bad = p.blocked.filter(b => !b.includes('supabase')); const native = await p.evaluate(() => Capacitor.getPlatform());
      ok('səhifə ' + f, !p.errors.length && !bad.length && wide <= 0 && native === 'android', JSON.stringify([p.errors, bad, wide, native]));
      if (/^(index|category|product|profile|swipe)\.html/.test(f)) ok('real məlumat görünür: ' + f, await p.getByText(f === 'profile.html' ? 'Aysel Test' : 'Test gödəkçə').first().isVisible());
      if (shots) await p.screenshot({ path: `${shots}/${f}.png` });
      await p.done();
    }));
  },
  async google() {
    const p = await open('login.html?next=sell.html'); await p.evaluate(() => { doGoogleLogin(); }); await p.waitForTimeout(400);
    const [o] = await p.called('Browser.open'), u = new URL(o.url);
    ok('google: brauzer tətbiqin içində, qayıdış ünvanı düz', u.searchParams.get('redirect_to') === 'store.dolab.app://auth' && u.searchParams.get('code_challenge') && u.searchParams.get('provider') === 'google', o.url);
    await p.evaluate(() => fire('App.appUrlOpen', { url: 'store.dolab.app://auth?code=abc123' })); await p.waitForURL('**/sell.html', { timeout: 5000 }).catch(() => {});
    ok('google: giriş tamamlanır və istənilən səhifə açılır', p.url().endsWith('/sell.html'), p.url());
    ok('google: kod gizli açarla dəyişilir', p.requests.some(r => r.includes('grant_type=pkce') && r.includes('abc123') && /code_verifier":"\w{20,}/.test(r)));
    ok('google: sessiya telefon yaddaşında', await p.evaluate(() => /access_token/.test(localStorage.getItem('kv:sb-xgmnwhwcselxiyfzfbtm-auth-token') || '')));
    await p.done();
    const q = await open('login.html'); await q.evaluate(() => fire('App.appUrlOpen', { url: 'evil://auth?code=x' })); await q.evaluate(() => fire('App.appUrlOpen', { url: 'store.dolab.app://auth?error=access_denied&error_description=imtina' })); await q.waitForTimeout(300);
    ok('google: imtina aydın mesajla bildirilir', q.errors.length === 1 && q.errors[0].includes('imtina'), JSON.stringify(q.errors)); await q.done();
  },
  async apple() {
    const a = await open('login.html'); ok('apple: Android-də düymə yoxdur', !await a.$('#appleBtn')); await a.done();
    const p = await open('login.html?next=sell.html', { ios: true }); if (shots) await p.screenshot({ path: shots + '/apple.png', fullPage: true });
    ok('apple: iPhone-da düymə görünür', await p.evaluate(() => Capacitor.getPlatform()) === 'ios' && await p.isVisible('#appleBtn'));
    await p.evaluate(() => { window.appleCancel = true; }); await p.click('#appleBtn'); await p.waitForTimeout(200);
    ok('apple: istifadəçi bağlayanda səhv çıxmır', !p.errors.length && await p.isEnabled('#appleBtn') && !p.requests.some(r => r.includes('id_token')), p.errors.join());
    await p.evaluate(() => { window.appleCancel = false; }); await p.click('#appleBtn'); await p.waitForURL('**/sell.html', { timeout: 5000 }).catch(() => {});
    const r = p.requests.find(x => x.includes('grant_type=id_token')) || '', name = p.requests.find(x => x.startsWith('PATCH') && x.includes('/profiles')) || '';
    ok('apple: giriş tamamlanır', /"provider":"apple"/.test(r) && r.includes('apple-token') && /"nonce":"[0-9a-f]{64}"/.test(r) && p.url().endsWith('/sell.html'), r + p.url() + p.errors);
    ok('apple: ad yalnız boş olanda yazılır', name.includes('Aysel Apple') && name.includes('full_name=eq.'), name); await p.done();
  },
  async epoct() {
    const p = await open('login.html'); p.requests.length = 0;
    await p.evaluate(async () => { await db.auth.resetPasswordForEmail('a@example.com'); await db.auth.signUp({ email: 'a@example.com', password: '12345678', options: { data: { full_name: 'A' } } }); });
    const r = p.requests.filter(x => /recover|signup/.test(x) && x.startsWith('POST'));
    ok('e-poçt linkləri sayta aparır və hər cihazda açılır', r.length === 2 && r.every(x => x.includes('redirect_to=https%3A%2F%2Fdolab.store%2Flogin.html') && !/code_challenge":"\w/.test(x)), JSON.stringify(r)); await p.done();
  },
  async kamera() {
    const p = await open('sell.html', { login: true });
    await p.evaluate(() => document.getElementById('fileInput').click()); await p.waitForSelector('.app-sheet'); if (shots) await p.screenshot({ path: shots + '/kamera.png' });
    await p.click('.app-sheet [data-v=gallery]'); await p.waitForTimeout(700);
    ok('kamera: qalereyadan 2 şəkil yüklənir (kiçik nüsxələri ilə)', p.uploads.length === 4 && !p.errors.length, JSON.stringify([p.uploads, p.errors]));
    await p.evaluate(() => document.getElementById('fileInput').click()); await p.click('.app-sheet [data-v=camera]'); await p.waitForTimeout(500);
    ok('kamera: şəkil çəkilir', (await p.called('Camera.takePhoto')).length === 1 && p.uploads.length === 6 && !p.errors.length, JSON.stringify(p.errors));
    await p.evaluate(() => document.getElementById('fileInput').click()); await p.evaluate(() => fire('App.backButton', { canGoBack: true })); await p.waitForTimeout(100);
    ok('geri düyməsi seçim pəncərəsini bağlayır', !await p.$('.app-sheet') && p.url().endsWith('sell.html')); 
    ok('VIP ödənişi tətbiqdə görünmür', !await p.isVisible('#vipCheck')); await p.done();
  },
  async sikayet() {
    const p = await open('product.html?id=5', { login: true }); await p.click('.btn-share + .report-link');
    await p.selectOption('#reportReason', 'Spam'); await p.fill('#reportText', 'yoxlama <b>'); if (shots) await p.screenshot({ path: shots + '/sikayet.png' });
    p.requests.length = 0; await p.click('.report-send'); await p.waitForTimeout(300);
    const s = p.requests.find(r => r.startsWith('POST') && r.includes('contact_messages')) || '';
    ok('şikayət admin panelə göndərilir', s.includes('Şikayət: Elan') && s.includes('Səbəb: Spam') && s.includes('https://dolab.store/product.html?id=5') && !await p.$('.report-modal'), s);
    await p.click('.btn-share + .report-link'); await p.waitForSelector('.report-modal'); await p.evaluate(() => fire('App.backButton', { canGoBack: true })); await p.waitForTimeout(150);
    ok('geri düyməsi şikayət pəncərəsini bağlayır', !await p.$('.report-modal') && p.url().includes('product.html')); await p.done();
    const own = await open('product.html?id=1', { login: true }); ok('öz elanında şikayət düyməsi yoxdur', !await own.$('.report-link')); await own.done();
    const out = await open('product.html?id=5'); await out.click('.btn-share + .report-link'); await out.waitForURL('**/login.html**', { timeout: 3000 }).catch(() => {}); ok('şikayət üçün giriş tələb olunur', out.url().includes('login.html'), out.url()); await out.done();
    const f = await open('feed.html', { login: true }); await f.click('#post_7 .post-more'); ok('postdan şikayət etmək olur', (await f.textContent('.report-modal p')).includes("D'Leyla")); await f.done();
  },
  async hesab() {
    const p = await open('profile.html', { login: true }); await p.click('#editTab'); await p.click('.delete-account'); if (shots) await p.screenshot({ path: shots + '/hesab.png' });
    await p.click('.delete-send'); await p.waitForTimeout(200); const did = n => p.requests.some(r => r.includes(n));
    ok('hesab: təsdiq qutusu olmadan silinmir', !did('delete_my_account'));
    p.refuse = true; await p.check('.delete-agree input'); await p.click('.delete-send'); await p.waitForTimeout(400);
    ok('hesab: baza imtina edəndə şəkillərə toxunulmur', p.errors.some(e => e.includes('Admin')) && !p.requests.some(r => r.startsWith('DELETE')) && await p.isVisible('.delete-send'), p.errors.join());
    p.refuse = false; p.errors.length = 0; await p.click('.delete-send'); await p.waitForURL('**/index.html', { timeout: 5000 }).catch(() => {});
    const order = p.requests.map((r, i) => [r, i]), rpc = order.filter(([r]) => r.includes('delete_my_account')).pop()[1], del = order.filter(([r]) => r.startsWith('DELETE'));
    ok('hesab: silinir, şəkillər silinir, çıxış edilir', del.length === 2 && del.every(([r, i]) => i > rpc && r.includes(user.id + '/1.jpg')) && p.url().endsWith('index.html') && did('/logout?scope=local'), JSON.stringify([del, p.url(), p.errors])); await p.done();
  },
  async blok() {
    const p = await open('profile.html?id=' + other.id, { login: true }); p.accept = true; if (shots) await p.screenshot({ path: shots + '/blok.png' });
    await p.click('#blockBtn'); await p.waitForTimeout(300);
    ok('bloklama işləyir', p.blocks.length === 1 && (await p.textContent('#blockBtn')).includes('Blokdan çıxar') && !await p.isVisible('.profile-actions .btn-msg'), await p.textContent('#blockBtn'));
    p.requests.length = 0; await p.goto(HOST + '/index.html'); await p.waitForTimeout(400); await p.goto(HOST + '/feed.html'); await p.waitForTimeout(400);
    const hides = t => p.requests.filter(r => r.includes('/' + t) && r.startsWith('GET')).some(r => decodeURIComponent(r).includes('not.in.(' + other.id + ')'));
    ok('bloklananın elanları və postları gizlədilir', hides('products_with_seller') && hides('posts_with_details'), p.requests.join('\n').slice(0, 900));
    await p.goto(HOST + '/profile.html?id=' + other.id); await p.waitForTimeout(400); await p.click('#blockBtn'); await p.waitForTimeout(300);
    ok('blokdan çıxarmaq olur', !p.blocks.length && await p.isVisible('.profile-actions .btn-msg')); await p.done();
  },
  async paylas() {
    const p = await open('product.html?id=1', { login: true });
    await p.evaluate(() => { navigator.share({ title: 'x', url: location.href }); copyText(location.href); }); await p.waitForTimeout(300);
    const s = JSON.stringify([await p.called('Share.share'), await p.called('Clipboard.write')]);
    ok('paylaş: link sayta aparır, telefon ünvanı çıxmır', s.split('https://dolab.store/product.html?id=1').length === 3 && !s.includes('localhost'), s);
    await p.evaluate(() => { window.open('https://wa.me/?text=' + encodeURIComponent(location.href)); }).catch(() => {}); await p.waitForTimeout(300);
    ok('whatsapp: link düzgündür', p.blocked.some(b => b.startsWith('https://wa.me/') && b.includes('dolab.store') && !b.includes('localhost')), p.blocked.join()); await p.done();
    const q = await open('index.html'); await q.evaluate(() => { const a = document.createElement('a'); a.href = 'https://example.com/x'; a.target = '_blank'; document.body.append(a); a.click(); const b = document.createElement('a'); b.href = 'admin.html'; document.body.append(b); b.click(); }); await q.waitForTimeout(200);
    ok('kənar link və admin panel ayrıca pəncərədə', (await q.called('Browser.open')).map(o => o.url).join() === 'https://example.com/x,https://dolab.store/admin.html' && q.url().endsWith('index.html')); 
    await q.evaluate(() => fire('Network.networkStatusChange', { connected: false })); ok('internet yoxdur xəbərdarlığı', await q.isVisible('.app-offline')); if (shots) await q.screenshot({ path: shots + '/offline.png' });
    await Promise.all([q.waitForEvent('load'), q.evaluate(() => fire('Network.networkStatusChange', { connected: true }))]); await q.waitForTimeout(300); ok('internet qayıdanda səhifə yenilənir', !await q.$('.app-offline'));
    await q.evaluate(() => fire('App.backButton', { canGoBack: true })); await q.waitForTimeout(100); ok('ana səhifədə geri düyməsi tətbiqdən çıxır', (await q.called('App.exitApp')).length === 1); await q.done();
  }
};
const only = process.argv.slice(2);
await Promise.all(Object.entries(tests).filter(([n]) => !only.length || only.includes(n)).map(([n, f]) => f().catch(e => ok(n, false, e.message))));
await browser.close(); console.log(bad ? bad + ' səhv' : 'hamısı keçdi'); process.exit(bad ? 1 : 0);
