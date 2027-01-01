// 앱 아이콘 세 장(밝은 화면, 어두운 화면, 색조 화면)을 그린다: node store/icon.js
const {chromium} = require('playwright'), path = require('path');
const dir = path.join(__dirname, '../ios/Bookshelf/Assets.xcassets/AppIcon.appiconset');
const art = f => `<svg viewBox="0 0 100 100" width="1024" height="1024" style="display:block" fill="${f}">
<rect x="24" y="31" width="12" height="43" rx="2"/>
<path d="M40.500 26h8a2 2 0 0 1 2 2v4.700h-12V28a2 2 0 0 1 2-2zM38.500 35.300h12v29.400h-12zM38.500 67.300h12V72a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z"/>
<rect x="63.500" y="30" width="12" height="44" rx="2" transform="rotate(-13 63.500 74)"/></svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1024, height: 1024}});
  // 어두운 화면용은 바탕을 비워 두면 아이폰이 어두운 바탕을 깔아 준다
  for (const [file, ink, paper] of [['icon', '#000', '#fff'], ['icon-dark', '#fff', ''], ['icon-tinted', '#fff', '#000']]) {
    await p.setContent(`<body style="margin:0;background:${paper || 'transparent'}">${art(ink)}`);
    await p.screenshot({path: path.join(dir, file + '.png'), omitBackground: !paper});
  }
  await b.close();
})();
