// İkon və açılış ekranı: node icons/make.cjs (mark.svg dəyişəndə)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const mark = fs.readFileSync(path.join(__dirname, 'mark.svg'), 'utf8');
const res = path.join(__dirname, '../android/app/src/main/res/'), ios = path.join(__dirname, '../ios/App/App/Assets.xcassets/');
const CREAM = '#faf8f5';
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const shot = async (file, w, h, { bg = 'transparent', svg = mark, size, round = false }) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>*{margin:0}html,body{background:transparent}div{width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${bg};${round ? 'border-radius:50%' : ''}}svg{height:${size}px;width:auto}</style><div>${svg}</div>`);
    await p.screenshot({ path: file, omitBackground: bg === 'transparent' || round });
  };
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    const dir = res + 'mipmap-' + d + '/';
    await shot(dir + 'ic_launcher.png', 48 * k, 48 * k, { bg: CREAM, size: 36 * k });
    await shot(dir + 'ic_launcher_round.png', 48 * k, 48 * k, { bg: CREAM, size: 30 * k, round: true });
    await shot(dir + 'ic_launcher_foreground.png', 108 * k, 108 * k, { size: 56 * k });
  }
  for (const [d, w, h] of [['mdpi', 320, 480], ['hdpi', 480, 800], ['xhdpi', 720, 1280], ['xxhdpi', 960, 1600], ['xxxhdpi', 1280, 1920]]) {
    await shot(`${res}drawable-port-${d}/splash.png`, w, h, { bg: CREAM, size: w * 0.36 });
    await shot(`${res}drawable-land-${d}/splash.png`, h, w, { bg: CREAM, size: w * 0.36 });
  }
  await shot(res + 'drawable/splash.png', 480, 800, { bg: CREAM, size: 170 });
  await shot(ios + 'AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, { bg: CREAM, size: 760 });
  for (const s of ['', '-1', '-2']) await shot(`${ios}Splash.imageset/splash-2732x2732${s}.png`, 2732, 2732, { bg: CREAM, size: 520 });
  await shot(path.join(__dirname, 'store-512.png'), 512, 512, { bg: CREAM, size: 380 });
  await b.close();
})();
