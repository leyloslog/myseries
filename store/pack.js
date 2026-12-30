// 아이콘 512, 구글 대표 그림 1024×500을 만들고 화면 사진을 JPG로 바꿔 스토어에 올릴 폴더로 정리한다.
//   node store/pack.js <shots.js 출력> <글꼴 폴더> <listing.json> <결과 폴더>
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const [shots, fonts, listing, out] = process.argv.slice(2), root = path.join(__dirname, '..');
const NAME = {ko: '한국어', en: '영어', ja: '일본어', hans: '중국어_간체'};
const APP = {ko: '나의 책장', en: 'My Bookshelf', ja: 'わたしの本棚', hans: '我的书架'};
const SIZES = {iphone: [['애플_아이폰_큰화면', 1320, 2868], ['애플_아이폰_중간화면', 1206, 2622]], ipad: [['애플_아이패드', 2064, 2752]], android: [['구글_휴대폰', 1080, 1920]]};
const caps = JSON.parse(fs.readFileSync(path.join(__dirname, 'captions.json'))), text = JSON.parse(fs.readFileSync(listing));
const url = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
const icon = url(path.join(root, 'ios/Bookshelf/Assets.xcassets/AppIcon.appiconset/icon.png'), 'image/png');
const LABEL = {name: '이름', subtitle: '부제', promo: '홍보 문구', keywords: '검색어', short: '짧은 설명', description: '설명', new: '새로운 기능'};
(async () => {
  const b = await chromium.launch();
  const draw = async (p, w, h, html, file, type) => {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    await p.setViewportSize({width: w, height: h});
    await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;background:#fff}img{display:block;width:100%;height:100%}</style>${html}`);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
    await p.screenshot({path: file, ...(type === 'png' ? {} : {type: 'jpeg', quality: 93})});
  };
  await draw(await b.newPage(), 512, 512, `<img src="${icon}">`, path.join(out, '구글_아이콘_512.png'), 'png');
  await Promise.all(Object.entries(NAME).map(async ([l, name]) => {
    const p = await b.newPage(), zh = l === 'hans', font = w => url(path.join(fonts, zh ? (w === 'Bold' ? 'NotoSansSC_700Bold.ttf' : 'NotoSansSC_400Regular.ttf') : `PretendardJP-${w}.otf`), 'font/otf');
    for (const [d, sizes] of Object.entries(SIZES)) for (const f of fs.readdirSync(path.join(shots, l, d))) for (const [folder, w, h] of sizes)
      await draw(p, w, h, `<img src="${url(path.join(shots, l, d, f), 'image/png')}">`, path.join(out, name, folder, f.replace('.png', '.jpg')));
    await draw(p, 1024, 500, `<style>@font-face{font-family:S;font-weight:700;src:url(${font('Bold')})}@font-face{font-family:S;font-weight:500;src:url(${font('Medium')})}
body{background:#F2F2F7!important;font-family:S;display:flex;align-items:center;justify-content:center;gap:56px;color:#000}img{width:208px!important;height:208px!important;border-radius:47px;box-shadow:0 10px 34px rgba(0,0,0,.12)}
h1{font-size:76px;letter-spacing:-.04em;line-height:1.15}p{font-size:30px;font-weight:500;color:#6c6c70;margin-top:14px}</style><img src="${icon}"><div><h1>${APP[l]}</h1><p>${caps[l].home[1]}</p></div>`, path.join(out, name, '구글_대표그림_1024x500.jpg'));
    for (const [s, label] of [['apple', '애플'], ['google', '구글']])
      fs.writeFileSync(path.join(out, name, `소개글_${label}.txt`), Object.entries(text[l][s]).map(([k, v]) => `── ${LABEL[k]} ──\n${v}\n`).join('\n'));
  }));
  fs.copyFileSync(path.join(__dirname, '스토어_등록_안내.md'), path.join(out, '스토어_등록_안내.md'));
  fs.copyFileSync(path.join(root, 'docs/privacy.html'), path.join(out, '개인정보_처리방침.html'));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
