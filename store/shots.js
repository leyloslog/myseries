// 스토어 화면 사진을 만든다. 앱 화면(index.html)을 예시 기록으로 열어 찍고 설명을 얹는다. 표지는 모두 새로 그린 그림이다.
//   node store/shots.js <글꼴 폴더> <출력 폴더> <ko,en,ja,hans> <iphone,ipad,android>
// 글꼴 폴더: PretendardJP-Bold.otf, PretendardJP-Medium.otf, PretendardJPVariable.woff2, NotoSansSC_400Regular.ttf, NotoSansSC_700Bold.ttf
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const [fonts, out, langs, devices] = process.argv.slice(2), root = path.join(__dirname, '..');
const captions = JSON.parse(fs.readFileSync(path.join(__dirname, 'captions.json'))), page = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<html lang="ko">', '<html lang="ko" data-api="1">');
const LOCALE = {ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', hans: 'zh-CN'};
const LINE = {ko: '데미안 어제 다 읽음 4.5 오래 남을 책', en: 'Walden finished 2026.3.2 4.5 quiet and clear', ja: 'ウォールデン 4.5 静かで良かった 2026.3.2', hans: '瓦尔登湖 4.5 安静而清澈 2026.3.2'};
const FOUND = {ko: ['데미안', '헤르만 헤세'], en: ['Walden', 'Henry David Thoreau'], ja: ['ウォールデン', 'ヘンリー・デイヴィッド・ソロー'], hans: ['瓦尔登湖', '亨利·戴维·梭罗']};
const LISTS = {ko: ['다시 읽고 싶은 책', '짧아서 좋은 책', '겨울에 읽을 책'], en: ['Worth rereading', 'Short and good', 'For winter'], ja: ['また読みたい本', '短くて良い本', '冬に読む本'], hans: ['想重读的书', '短而精彩', '冬天读的书']};
const POSTIT = {ko: '여기부터 다시', en: 'Start here again', ja: 'ここからもう一度', hans: '从这里重读'};
const MEMBERS = [['s3', 's6', 's7', 's11', 's12', 's14', 's17', 's0'], ['s4', 's9', 's10', 's13', 's16', 's2', 's21'], ['s8', 's19', 's22', 's1', 's18', 's5']];
// 완성 크기(w, h)와 앱 화면 크기(app), 기기 그림의 위치(top)·폭(wide), 상태 표시줄 높이(bar)
const DEVICE = {
  iphone: {w: 1320, h: 2868, app: [402, 815], top: 640, wide: 980, bar: 54, round: 55, edge: 22, title: 112, sub: 50, pad: 150},
  ipad: {w: 2064, h: 2752, app: [820, 1156], top: 600, wide: 1440, bar: 24, round: 24, edge: 34, title: 124, sub: 56, pad: 130},
  android: {w: 1080, h: 1920, app: [412, 859], top: 415, wide: 640, bar: 28, round: 32, edge: 14, title: 78, sub: 34, pad: 92},
};

async function shoot(browser, lang, name) {
  const d = DEVICE[name], [W, H] = d.app, shots = {};
  const ctx = await browser.newContext({viewport: {width: W, height: H}, deviceScaleFactor: Math.min(3, d.wide / W * 1.05), locale: LOCALE[lang], timezoneId: 'Asia/Seoul', colorScheme: 'light', isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u === 'http://shelf.local/') return r.fulfill({contentType: 'text/html', body: page});
    if (/pretendard[^/]*\.css$/.test(u)) return r.fulfill({contentType: 'text/css', body: ['Pretendard Variable', 'Pretendard JP Variable'].map(f => `@font-face{font-family:"${f}";font-weight:45 920;src:url(http://shelf.local/f.woff2)}`).join('')});
    if (u.endsWith('/f.woff2')) return r.fulfill({path: path.join(fonts, 'PretendardJPVariable.woff2'), contentType: 'font/woff2', headers: {'access-control-allow-origin': '*'}});
    if (u.includes('/api/')) {
      const q = new URL(u).searchParams.get('q'), [title, author] = FOUND[lang];
      return r.fulfill({json: {items: q === title ? [{id: '1', title, author, publisher: '', year: '', pages: 240, cover: false}] : []}});
    }
    r.abort();
  });
  // 예시 기록이 2026년이므로 언제 찍어도 같은 날 낮 12시로 맞춘다
  await ctx.clock.setFixedTime(new Date('2026-12-30T12:00:00+09:00'));
  // 앱 안에서 열었을 때의 화면으로 찍는다
  await ctx.addInitScript(() => { window.ShelfApp = {platform: 'ios', widget: async () => true, save: async () => true, server() {}}; });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => { throw e; });
  const open = async () => { await p.goto('http://shelf.local/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700); };
  const to = async (sel, gap = 20) => { await p.evaluate(([s, g]) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - g), [sel, gap]); };
  const snap = async k => { await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; document.activeElement?.blur(); }); await p.waitForTimeout(450); shots[k] = (await p.screenshot()).toString('base64'); };
  await open();
  await p.click('#d-hide');
  // 예시 책을 저장시킨 뒤 컬렉션을 넣고 다시 연다
  await p.click('#shelves [data-id=s1]'); await p.click('[data-paste="1"]');
  await p.evaluate(([names, m, t]) => { const k = 'my-bookshelf-v1', j = JSON.parse(localStorage[k]); j.books.find(b => b.id === 's1').posts = []; j.lists = names.map((n, i) => ({id: 'l' + i, n, m: m[i]})); localStorage[k] = JSON.stringify(j); }, [LISTS[lang], MEMBERS, POSTIT[lang]]);
  await open();
  await p.click('#shelves .note [data-close]').catch(() => {});
  await to('#shelves', 24); await snap('home');
  await p.click('#shelves [data-id=s0]'); await p.waitForTimeout(400); if (await p.isVisible('[data-wide]')) await p.click('[data-wide]'); await p.waitForTimeout(500); await to('#shelves .note', 8); await snap('book');
  await p.click('#shelves .note [data-close]');
  await p.evaluate(() => scrollTo(0, 0));
  await p.click('#add'); await p.click('[data-am=fast]'); await p.fill('#f-q', LINE[lang]); await p.click('#f-go'); await p.waitForTimeout(900); await snap('fast');
  await open(); await p.click('#shelves .note [data-close]').catch(() => {});
  await to('#colls', 0); await snap('lists');
  await open();
  await p.click('nav [data-v=report]'); await p.click('#r-mode [data-m=y]'); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await snap('report');
  await p.click('#r-mode [data-m=a]'); await p.click('#r-share'); await p.waitForTimeout(500); await p.click('#s-kind [data-j=grid]'); await p.waitForTimeout(1600); await snap('share');
  await p.click('#s-close');
  await p.click('nav [data-nav=film]'); await p.waitForTimeout(500);
  if (await p.isVisible('#d-hide')) await p.click('#d-hide');
  await p.click('#shelves .note [data-close]').catch(() => {});
  await p.click('#view [data-v=cover]'); await to('#shelves', 24); await snap('film');
  await ctx.close();
  return shots;
}

async function compose(browser, lang, name, shots) {
  const d = DEVICE[name], k = d.wide / d.app[0], dir = path.join(out, lang, name), zh = lang === 'hans';
  fs.mkdirSync(dir, {recursive: true});
  const p = await browser.newPage({viewport: {width: d.w, height: d.h}});
  const font = f => `data:font/otf;base64,${fs.readFileSync(path.join(fonts, f)).toString('base64')}`;
  const bold = font(zh ? 'NotoSansSC_700Bold.ttf' : 'PretendardJP-Bold.otf'), regular = font(zh ? 'NotoSansSC_400Regular.ttf' : 'PretendardJP-Medium.otf');
  let n = 1;
  for (const [key, [title, sub]] of Object.entries(captions[lang])) {
    const bar = d.bar * k, r = d.round * k, big = d.bar > 40 ? 1.25 : 1;
    await p.setContent(`<style>
@font-face{font-family:S;font-weight:700;src:url(${bold})}@font-face{font-family:S;font-weight:500;src:url(${regular})}
*{margin:0;box-sizing:border-box}body{width:${d.w}px;height:${d.h}px;overflow:hidden;background:#F2F2F7;font-family:S;text-align:center;color:#000;word-break:keep-all}
h1{position:absolute;top:${d.pad}px;width:100%;font-size:${d.title}px;line-height:1.22;letter-spacing:-.03em;white-space:pre-line}
p{position:absolute;top:${d.pad + d.title * 2.44 + d.sub * .75}px;width:100%;font-size:${d.sub}px;line-height:1.3;font-weight:500;letter-spacing:-.01em;color:#6c6c70}
div.f{position:absolute;top:${d.top}px;left:${(d.w - d.wide) / 2 - d.edge}px;width:${d.wide + d.edge * 2}px;border:${d.edge}px solid #000;border-radius:${r + d.edge}px;background:#fff;overflow:hidden;box-shadow:0 ${d.w * .02}px ${d.w * .06}px rgba(0,0,0,.14)}
.b{height:${bar}px;position:relative}.b.dim{background:#737373}.b span{position:absolute;left:${(big > 1 ? 34 : 20) * k}px;top:${bar * .36}px;font-size:${13 * big * k}px;line-height:1;font-weight:700}
.b i{position:absolute;right:${(big > 1 ? 32 : 20) * k}px;top:${bar * .39}px;width:${20 * big * k}px;height:${10 * big * k}px;border:${1.2 * k}px solid #000;border-radius:${3 * k}px;padding:${1.3 * k}px}.b i:after{content:"";display:block;height:100%;background:#000;border-radius:${k}px}
.b u{position:absolute;left:50%;top:${bar * .28}px;width:${13 * k}px;height:${13 * k}px;margin-left:${-6.5 * k}px;border-radius:50%;background:#000}
img{display:block;width:100%}</style><h1>${title}</h1><p>${sub}</p>
<div class="f"><div class="b"><span>12:00</span>${name === 'android' ? '<u></u>' : ''}<i></i></div><img src="data:image/png;base64,${shots[key]}"></div>`);
    await p.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
    // 창이 떠 있어 어두워진 화면이면 상태 표시줄도 같은 색으로 맞춘다
    await p.evaluate(() => { const i = document.querySelector('img'), c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 3, 3, 1, 1, 0, 0, 1, 1); document.querySelector('.b').style.background = `rgb(${[...x.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; });
    const over = await p.evaluate(() => [...document.querySelectorAll('h1,p')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > innerWidth * .92; }).map(e => e.textContent));
    const lines = await p.evaluate(() => { const e = document.querySelector('h1'); return Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)); });
    if (over.length || lines !== 2) { console.log('설명이 넘침', lang, name, key, over, lines); process.exitCode = 1; }
    await p.screenshot({path: path.join(dir, `${n++}_${key}.png`)});
  }
  await p.close();
}

(async () => {
  for (const lang of langs.split(',')) {
    // 날짜 칸의 순서는 브라우저의 언어를 따르므로 언어마다 새로 연다
    const code = LOCALE[lang], browser = await chromium.launch({args: ['--lang=' + code], env: {...process.env, LANGUAGE: code.replace('-', '_'), LANG: code.replace('-', '_') + '.UTF-8', LC_ALL: ''}});
    await Promise.all(devices.split(',').map(async name => { await compose(browser, lang, name, await shoot(browser, lang, name)); console.log(lang, name); }));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
