// Yalnız yoxlama üçün: yığılmadan əvvəl səhifələrə qoyulur, real məlumatın gəlib-gəlmədiyini tətbiqin loquna yazır
import fs from 'node:fs';
const www = new URL('../ios/App/App/public/', import.meta.url);
const steps = { 'index.html': ['.card', 'category.html'], 'category.html': ['.card', 'login.html'], 'login.html': ['#appleBtn', ''] };
for (const [file, [selector, next]] of Object.entries(steps)) {
  const f = new URL(file, www), html = fs.readFileSync(f, 'utf8');
  const script = `<script>(() => { const errors = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
let n = 0; const t = setInterval(() => { const found = document.querySelectorAll('${selector}').length, img = [...document.images].filter(i => i.naturalWidth > 0).length;
if ((!found || !img) && ++n < 40) return; clearInterval(t);
console.log('DOLAB-TEST ' + JSON.stringify({ page: '${file}', platform: Capacitor.getPlatform(), found, img, sec: n / 2, top: getComputedStyle(document.body).paddingTop, wide: document.documentElement.scrollWidth - innerWidth, errors }));
setTimeout(() => { ${next ? `location.href = '${next}'` : `console.log('DOLAB-TEST-END')`} }, 4000); }, 500); })();</script>`;
  if (!html.includes('</body>')) throw new Error(file);
  fs.writeFileSync(f, html.replace('</body>', () => script + '</body>'));
}
