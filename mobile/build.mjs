// Saytın fayllarını tətbiqin içinə (www/) yığır. Sayt dəyişəndə: npm run sync
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname, site = path.join(here, '..'), out = path.join(here, 'www');
const NOT_IN_APP = ['admin.html']; // admin panel yalnız saytdadır
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';

// Mətn tapılmasa quruluş dayanır: sayt dəyişibsə, bu fayl da yenilənməlidir
function swap(text, from, to, file) {
  if (!text.includes(from)) throw new Error(`${file}: tapılmadı → ${from}`);
  return text.replaceAll(from, to);
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(site, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.mkdirSync(path.join(out, 'app'));

for (const file of fs.readdirSync(site).filter(f => f.endsWith('.html') && !NOT_IN_APP.includes(f))) {
  let html = fs.readFileSync(path.join(site, file), 'utf8');
  html = swap(html, CDN, 'app/supabase.js', file);
  html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="app/fonts.css"/>');
  html = swap(html, '<script src="app/supabase.js"></script>', '<script src="app/supabase.js"></script>\n<script src="app/app.js"></script>', file);
  html = swap(html, '</head>', '  <link rel="stylesheet" href="app/app.css"/>\n</head>', file);
  html = html.replaceAll('tariflər.html', 'tarifler.html'); // fayl adında yalnız latın hərfləri
  // iPhone-da səhifə ünvanı capacitor://localhost olur və URL.origin orada "null" qaytarır
  if (file === 'login.html') html = swap(html, 'url.origin === location.origin', "url.href.startsWith(location.origin + '/')", file);
  if (/https:\/\/(cdn|fonts)\./.test(html)) throw new Error(`${file}: internetdən yüklənən skript/şrift qalıb`);
  fs.writeFileSync(path.join(out, file.replace('ə', 'e')), html);
}

const pkg = name => path.join(here, 'node_modules', name);
fs.copyFileSync(path.join(pkg('@supabase/supabase-js'), 'dist/umd/supabase.js'), path.join(out, 'app/supabase.js'));
fs.copyFileSync(path.join(here, 'src/app.css'), path.join(out, 'app/app.css'));

// Şriftlər telefonda saxlanır: internet zəif olanda da yazı düzgün görünür
let css = '';
for (const [font, family, weights] of [['inter', 'Inter', [400, 500, 600, 700]], ['amatic-sc', 'Amatic SC', [700]]]) {
  for (const w of weights) for (const set of ['latin', 'latin-ext']) {
    const name = `${font}-${set}-${w}-normal.woff2`;
    fs.copyFileSync(path.join(pkg('@fontsource/' + font), 'files', name), path.join(out, 'app', name));
    const range = fs.readFileSync(path.join(pkg('@fontsource/' + font), `${w}.css`), 'utf8')
      .split('@font-face').find(b => b.includes(name)).match(/unicode-range:\s*([^;]+);/)[1];
    css += `@font-face{font-family:'${family}';font-weight:${w};font-display:swap;src:url(${name}) format('woff2');unicode-range:${range}}\n`;
  }
}
fs.writeFileSync(path.join(out, 'app/fonts.css'), css);

await build({ entryPoints: [path.join(here, 'src/app.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: path.join(out, 'app/app.js') });
console.log('www/ hazırdır:', fs.readdirSync(out).filter(f => f.endsWith('.html')).length, 'səhifə');
