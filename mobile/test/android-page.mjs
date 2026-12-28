// Emulyatordakı tətbiqin içinə baxır: real məhsullar gəlirmi, səhifələr açılırmı
const list = async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find(t => t.type === 'page');
const ws = new WebSocket((await list()).webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
let n = 0; const wait = new Map(), errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m.result); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(r => { const id = ++n; wait.set(id, r); setTimeout(() => { if (wait.delete(id)) r({}); }, 12000); ws.send(JSON.stringify({ id, method, params })); });
const js = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable');
const fail = [];
const check = (name, ok, info) => { console.log(`::${ok ? 'notice' : 'error'}::${ok ? 'OK' : 'SƏHV'} ${name}: ${info}`); if (!ok) fail.push(name); };
async function go(page, ready) {
  await js(`location.href = ${JSON.stringify(page)}`); await sleep(1500);
  for (let i = 0; i < 25; i++) { if (await js(ready).catch(() => 0)) return true; await sleep(1000); }
  return false;
}
// İlk açılış ayrıca yazılır: telefon təzə açılanda internet hazır olmaya bilər
const first = () => js(`JSON.stringify({ online: navigator.onLine, url: location.href, grid: document.getElementById('productsGrid')?.innerText.trim().slice(0, 120), cards: document.querySelectorAll('.card').length, offline: !!document.querySelector('.app-offline') })`);
console.log('::notice::ilk açılış: ' + await first());
const t0 = Date.now(), loaded = await go('index.html', `document.querySelectorAll('.card').length`);
console.log(`::notice::ana səhifə ${loaded ? 'yükləndi' : 'yüklənmədi'}, ${Math.round((Date.now() - t0) / 1000)} san: ` + await first());
if (!loaded) await go('index.html', `document.querySelectorAll('.card').length`);
const home = JSON.parse(await js(`JSON.stringify({ platform: Capacitor.getPlatform(), cards: document.querySelectorAll('.card').length, img: [...document.images].filter(i => i.naturalWidth > 0).length, top: getComputedStyle(document.body).paddingTop, wide: document.documentElement.scrollWidth - innerWidth, font: document.fonts.check('16px Inter'), ua: navigator.userAgent.match(/Chrome\\/\\d+/)?.[0] })`) || '{}');
check('ana səhifə', home.platform === 'android' && home.cards > 0 && home.img > 0 && home.wide <= 0, JSON.stringify(home));
check('yuxarı zolaq üçün yer', parseFloat(home.top) > 0 || Number(home.ua?.split('/')[1]) < 140, home.top);
check('kataloq', await go('category.html', `document.querySelectorAll('.card').length`), await js(`document.querySelectorAll('.card').length + ' elan'`));
const id = await js(`db.from('products_with_seller').select('id').limit(1).then(r => r.data?.[0]?.id)`);
check('elan səhifəsi', await go('product.html?id=' + id, `!!document.querySelector('.gallery img')?.naturalWidth`), await js(`document.title`));
check('giriş səhifəsi', await go('login.html', `!!document.getElementById('loginEmail')`), await js(`document.title`));
await js(`db.auth.signInWithOAuth({ provider: 'google' }).then(r => window.o = r.data.url)`); await sleep(2500);
const oauth = String(await js('window.o')); check('Google girişi', oauth.includes('store.dolab.app') && oauth.includes('code_challenge'), oauth.split('?')[0]);
check('JS xətası yoxdur', !errors.length, errors.join(' | ') || '0');
process.exit(fail.length ? 1 : 0);
