// 휴대폰 앱 검사: node test/native.js. native/web의 다리를 진짜로 끼우고, 아이폰 쪽(App.swift)이 하는 일은 여기서 폴더로 흉내 낸다.
// 진짜 아이폰 시뮬레이터 검사는 native/ios/check.sh (GitHub의 맥에서 돈다).
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { cloud, server, attach } = require('./mock.js');
const OUT = process.env.OUT || '', W = path.join(__dirname, '../native/web'), APP = path.join(__dirname, '../app'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' }; let n = 0, bad = 0;
const step = async (t, f) => { try { await f(); n++; console.log('✓ ' + t); } catch (e) { bad++; console.log('✗ ' + t + '\n   ' + String(e.message).split('\n').slice(0, 8).join('\n   ')); } };
const XML = `<?xml version="1.0"?><PubmedArticleSet><PubmedArticle><MedlineCitation><PMID>35486828</PMID><Article><Journal><JournalIssue><Volume>39</Volume><Issue>7</Issue><PubDate><Year>2022</Year></PubDate></JournalIssue><Title>Food additives</Title><ISOAbbreviation>Food Addit</ISOAbbreviation></Journal><ArticleTitle>Three <i>Angelica</i> herbs.</ArticleTitle><Pagination><MedlinePgn>1195-1205</MedlinePgn></Pagination><Abstract><AbstractText Label="AIM">Test</AbstractText></Abstract><AuthorList><Author><LastName>Ahn</LastName><ForeName>Su-Jin</ForeName></Author></AuthorList></Article><KeywordList><Keyword>herb</Keyword></KeywordList></MedlineCitation><PubmedData><ArticleIdList><ArticleId IdType="doi">10.1080/x</ArticleId></ArticleIdList></PubmedData><ReferenceList/></PubmedArticle></PubmedArticleSet>`;
class Phone { // App.swift의 NoteStore와 같은 규칙
  constructor() { this.root = fs.mkdtempSync(path.join(os.tmpdir(), 'note-')); this.shared = []; this.clip = null; this.image = null; }
  file(b, k) { return path.join(this.root, b, encodeURIComponent(k)); }
  on(m) {
    const f = m.key != null && this.file(m.store, m.key), part = m.id && path.join(this.root, 'tmp-' + m.id);
    switch (m.op) {
      case 'list': { const d = path.join(this.root, m.store); return Object.fromEntries((fs.existsSync(d) ? fs.readdirSync(d) : []).map(decodeURIComponent).filter(k => k.startsWith(m.prefix)).map(k => [k, fs.readFileSync(this.file(m.store, k), 'utf8')])); }
      case 'get': return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; case 'has': return fs.existsSync(f);
      case 'set': fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, m.value); return true; case 'del': fs.rmSync(f, { force: true }); return true;
      case 'chunk': (m.first ? fs.writeFileSync : fs.appendFileSync)(part, Buffer.from(m.data, 'base64')); return true;
      case 'keep': fs.mkdirSync(path.dirname(f), { recursive: true }); fs.renameSync(part, f); return true;
      case 'share': this.shared.push({ name: m.name, data: fs.readFileSync(part) }); fs.rmSync(part); return true;
      case 'widget': this.widget = JSON.parse(m.value); this.sent = (this.sent || 0) + 1; return true;
      case 'video': this.video = m; return true; case 'peek': return { title: '피아노 연주', image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }; case 'paste': return this.board || { text: '' };
      case 'copy': this.clip = m.text; return true; case 'copyImage': this.image = Buffer.from(m.data, 'base64'); return true;
    } throw new Error('unknown op ' + m.op);
  }
}
(async () => {
  let phone = new Phone();
  const web = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/_file/blobs/') ? phone.file('blobs', u.slice(13)) : u.startsWith('/_native/') ? path.join(W, u.slice(9)) : path.join(APP, u);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (u === '/index.html') b = String(b).replace(/https:\/\/cdn\.jsdelivr\.net\S+?\.css/, '_native/fonts/pretendard.css'); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/pdf' }); r.end(b);
  }); await new Promise(r => web.listen(8151, r)); await new Promise(r => server.listen(8152, r));
  const b = await chromium.launch(), out = [], errors = [];
  let ctx, owner, lang = 'ko';
  const launch = async () => { // 같은 휴대폰이면 껐다 켠 것이고, 새 휴대폰이면 빈 앱이다
    if (owner !== phone) { ctx = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }); owner = phone; } const p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(u => u.hostname !== 'localhost', r => { const u = r.request().url(); out.push(u); if (u.includes('esearch')) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"esearchresult":{"idlist":["35486828"]}}' }); if (u.includes('efetch')) return r.fulfill({ contentType: 'text/xml', headers: { 'access-control-allow-origin': '*' }, body: XML }); return r.abort(); });
    await p.exposeFunction('__phone', m => phone.on(m)); await p.addInitScript(l => { window.appLang = l; }, lang); await p.addInitScript(() => { window.webkit = { messageHandlers: { note: { postMessage: m => window.__phone(m) } } }; });
    for (const f of ['pubmed', 'bridge', 'widget']) await p.addInitScript(fs.readFileSync(path.join(W, f + '.js'), 'utf8')); // App.swift와 같은 차례
    await p.goto('http://localhost:8151/index.html'); await p.waitForFunction(() => Store.state.remote === 'off'); return p;
  };
  const until = async (p, f, a) => { for (let k = 0; ; k++) { const r = await p.evaluate(f, a); if (r) return r; if (k >= 60 && OUT) await p.screenshot({ path: OUT + 'fail.png' }); assert(k < 60, '기다리다 끝남: ' + f + (await p.evaluate(() => ' 화면: ' + $('#toast').textContent + ' | ' + (V.it?.id || '서재') + ' | ' + $('#vload').textContent + ' | 메모 ' + V.all?.('n').length))); await p.waitForTimeout(80); } }, shot = async (p, k) => { if (OUT) { await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'app-' + k + '.png' }); } };
  let p = await launch(), pdf;

  await step('첫 화면: 앱에 담긴 글꼴, 인터넷 없이 열린다', async () => { assert(await p.evaluate(async () => (await document.fonts.load('600 16px "Pretendard Variable"', '가')).length > 0)); assert.deepEqual(out, []); assert.match(await p.textContent('#sync'), /이 기기에만 저장됨/); await shot(p, 'home'); });
  await step('이름: 휴대폰 언어를 따르고, 다섯 언어가 아니면 영어다. 아이폰의 홈 화면 이름과 같다', async () => {
    const X = JSON.parse(fs.readFileSync(path.join(__dirname, '../native/ios/InfoPlist.xcstrings'))).strings.CFBundleDisplayName.localizations, was = phone;
    assert.deepEqual(await p.evaluate(() => [['ko-KR'], ['en-GB'], ['ja'], ['zh-CN'], ['zh-Hant-HK'], ['zh-TW'], ['fr', 'de'], ['fr', 'ja'], []].map(l => NAMES[langFor(l)])), ['나의 노트', 'My Notes', 'マイノート', '我的笔记', '我的筆記', '我的筆記', 'My Notes', 'マイノート', 'My Notes']);
    for (const l of Object.keys(X)) { lang = l; phone = new Phone(); const q = await launch(); assert.deepEqual(await q.evaluate(() => [$('#ltitle').textContent, document.title]), Array(2).fill(X[l].stringUnit.value)); if (l === 'ja') { await q.evaluate(() => Exp.backup(false)); await until(q, () => true); for (let k = 0; !phone.shared.length && k < 40; k++) await q.waitForTimeout(80); assert.match(phone.shared[0].name, /^マイノート バックアップ/); } await q.context().close(); }
    lang = 'ko'; phone = was; owner = was; ctx = p.context();
  });
  await step('PDF를 넣고 쓰면 파일로 남는다', async () => {
    pdf = Buffer.from(await p.evaluate(async () => { const d = await PDFLib.PDFDocument.create(), g = d.addPage([400, 560]); g.drawText('Angelica test page', { x: 40, y: 480 }); return [...await d.save()]; })); const big = Buffer.concat([pdf, Buffer.from('\n%' + 'x'.repeat(7e6) + '\n')]); pdf = big; // 3MB씩 나누는 자리도 지난다
    await p.setInputFiles('#file', { name: '한글 자료.pdf', mimeType: 'application/pdf', buffer: big }); await p.click('.modal footer .primary'); await until(p, () => V.pages[0]?.ink); await shot(p, 'read');
    await p.evaluate(() => { V.memoAt(V.pages[0], 0, 100, { v: '아이폰 메모' }, false); }); await until(p, () => Store.live().length === 1);
    const id = await p.evaluate(() => V.it.id); assert(fs.readFileSync(phone.file('blobs', id)).equals(big)); assert.equal(await p.evaluate(() => V.it.local), undefined);
  });
  await step('유튜브는 앱 안의 재생 창으로 열고 제목과 그림을 채운다. 붙여넣기 단추가 복사한 것을 읽는다', async () => {
    phone.board = { text: 'https://youtu.be/dQw4w9WgXcQ?t=30' }; await p.evaluate(() => Media.dlg()); assert.doesNotMatch(await p.textContent('dialog[open]'), /재생/); await p.click('dialog >> text="붙여넣기"'); await until(p, () => document.querySelector('.pic b')?.textContent === '피아노 연주' && document.querySelector('.pic img')); await p.evaluate(() => { Media.off(); V.hidePop(); }); await p.click('button.play'); await until(p, () => true); assert.deepEqual([phone.video.id, phone.video.at, phone.video.w > 100], ['dQw4w9WgXcQ', 30, true]); await shot(p, 'tube');
    phone.board = { image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }; await p.evaluate(() => Media.dlg()); await p.click('dialog >> text="붙여넣기"'); await until(p, () => V.all('i').length === 2);
    await p.evaluate(async () => { await Store.putMedia(V.it, 'vid1', new Blob([new Uint8Array(4e6)], { type: 'video/mp4' })); }); assert.equal(await p.evaluate(async () => (await Store.getMedia(V.it, 'vid1')).size), 4e6); await p.evaluate(() => { for (const x of V.all('i')) V.remove(x.p, x.o); return Store.dropMedia(V.it, 'vid1'); }); assert(!fs.existsSync(phone.file('blobs', 'vid1')));
  });
  await step('앱을 껐다 켜도 자료·필기·보던 쪽이 그대로다', async () => {
    await p.evaluate(() => { __leave(); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); await p.close(); p = await launch(); await until(p, () => V.pages[0]?.ink && V.all('n').some(x => x.o.v === '아이폰 메모')); assert.equal(fs.readdirSync(path.join(phone.root, 'misc')).filter(k => k.startsWith('dirty')).length, 0);
  });
  await step('백업: PDF까지 담은 파일을 새 휴대폰에서 불러온다', async () => {
    await p.click('#bback'); await p.evaluate(() => Exp.backupDlg(() => {}, null)); await shot(p, 'backup'); await p.click('.modal >> text=PDF·동영상까지 담아 저장'); for (let k = 0; !phone.shared.length && k < 60; k++) await p.waitForTimeout(80); const z = phone.shared.pop(); assert.match(z.name, /^나의 노트 백업 [\d-]+\.zip$/); const zf = path.join(phone.root, 'b.zip'); fs.writeFileSync(zf, z.data); require('child_process').execFileSync('unzip', ['-tq', zf]);
    await p.context().close(); phone = new Phone(); p = await launch(); await p.setInputFiles('#file', { name: z.name, mimeType: 'application/zip', buffer: z.data }); await until(p, () => Store.live().length === 1 && /PDF 1개/.test($('#toast').textContent)); await p.click('#items .cover'); await until(p, () => V.pages[0]?.ink && V.all('n').some(x => x.o.v === '아이폰 메모')); assert(fs.readFileSync(phone.file('blobs', await p.evaluate(() => V.it.id))).equals(pdf)); assert.equal(await p.locator('.it').count(), 1);
    await p.setInputFiles('#file', { name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('PK\x03\x04 broken') }); assert.match(await p.textContent('.modal'), /깨졌거나/); await p.evaluate(() => document.querySelector('dialog').close());
  });
  await step('Claude에서 쓰던 자료를 앱으로 옮긴다', async () => {
    const c = await b.newContext({ viewport: { width: 1180, height: 820 } }), q = await attach(c); await q.goto('http://localhost:8152/'); await q.waitForFunction(() => Store.state.remote === 'on'); await q.setInputFiles('#file', { name: '옮길 노트.pdf', mimeType: 'application/pdf', buffer: pdf }); await q.click('.modal footer .primary'); await until(q, () => V.pages[0]?.ink && V.it.asset); await q.evaluate(() => { V.memoAt(V.pages[0], 0, 90, { v: 'Claude 메모' }, false); }); await q.waitForTimeout(1600); await q.evaluate(() => Exp.backup(true)); const z = q.saved.pop(); await c.close();
    await p.context().close(); phone = new Phone(); p = await launch(); await p.setInputFiles('#file', { name: z.name, mimeType: 'application/zip', buffer: z.data }); await until(p, () => /PDF 1개/.test($('#toast').textContent)).catch(async e => { throw new Error(z?.name + ' ' + z?.data.length + ' ' + await p.evaluate(() => document.querySelector('dialog')?.innerText + '|' + $('#toast').textContent)); }); await p.click('#items .cover'); await until(p, () => V.pages[0]?.ink && V.all('n').some(x => x.o.v === 'Claude 메모'));
  });
  await step('PubMed: 커넥터 없이 찾는다', async () => { const [r] = await p.evaluate(() => PM.search('angelica')); assert.deepEqual([r.pmid, r.doi, r.title, r.journal, r.year, r.volume, r.pages, r.authors[0], r.abstract], ['35486828', '10.1080/x', 'Three Angelica herbs', 'Food additives', '2022', '39', '1195-1205', 'Ahn, Su-Jin', 'AIM: Test']); assert(out.length && out.every(u => u.startsWith('https://eutils.ncbi.nlm.nih.gov/'))); });
  await step('복사와 내보내기는 휴대폰 기능으로 간다', async () => { await p.evaluate(() => copyText('가나다')); assert.equal(phone.clip, '가나다'); await p.evaluate(() => navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(ok => { const c = document.createElement('canvas'); c.width = c.height = 4; c.toBlob(ok); }) })])); assert.equal(phone.image.toString('latin1', 1, 4), 'PNG'); await p.evaluate(() => Exp.pdf()); assert.match(phone.shared.pop().name, /필기\.pdf$/); });
  await step('Claude에만 있는 기능은 보이지 않는다', async () => { await p.click('#bpanel'); assert(!await p.evaluate(() => AI.on())); assert.doesNotMatch(await p.textContent('#ptabs'), /번역|요약|AI/); await shot(p, 'panel'); });
  await step('지우면 PDF 파일도 지워진다', async () => { await p.evaluate(async () => { const id = V.it.id; await V.close(); await Store.removeItem(id); }); await p.waitForTimeout(200); assert.deepEqual(fs.readdirSync(path.join(phone.root, 'blobs')), []); assert.deepEqual(fs.readdirSync(path.join(phone.root, 'ann')), []); });
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, wait = async (f, m) => { for (let k = 0; !f(); k++) { assert(k < 80, m); await p.waitForTimeout(80); } }, go = u => p.evaluate(u => __go(u), u), url = (w, l, k = 'n', v) => l.find(x => x[k] === v)?.u;
  await step('위젯: 보일 것을 추려 휴대폰에 맡긴다', async () => {
    await p.evaluate(async ([a, z, late, off]) => {
      for (const i of Store.live()) await Store.removeItem(i.id); for (const [id, name, ro] of [['cm', '회의록', 'meet'], ['cw', '업무일지', 'work']]) Store.putItem({ id, kind: 'cat', at: 1, name, ic: 'people', f: [['fl', '흐름', ro, ro]], p: [], fn: {} });
      const m = newItem('cm', { title: '주간 회의' }); m.f = { fl: `## 안건\n- [ ] 자료 & 표 100% 보내기 @${z}\n- [ ] 시료 정리 @${a}~${z}\n- [x] 끝낸 일 @${a}\n- [ ] 늦은 일 @${late}\n=> 정한 것 @${late}\n날짜 없는 말` }; m.op = 5; Store.putItem(m);
      const t = newItem('note', { title: '글 노트' }); t.blanks = [{ id: 'q', after: '', w: 440, h: 623, k: 'text' }]; t.op = 9; Store.putItem(t); await Store.writeAnn(t.id, 'a~bq~0', { u: 1, o: [{ id: 'body', t: 'b', s: 0, u: 1, v: `첫 줄\n- [ ] 글 쪽의 할 일 @${a}` }] });
      for (let i = 0; i < 4; i++) { const n = newItem('paper', { title: '논문 ' + i }); n.op = 10 + i; if (i === 3) { const c = document.createElement('canvas'); c.width = 460; c.height = 600; c.getContext('2d').fillRect(0, 0, 200, 200); n.cv = { u: c.toDataURL('image/jpeg') }; } Store.putItem(n); } const h = newItem('paper', { title: '안 연 논문' }); Store.putItem(h);
    }, [day(1), day(3), day(-2)]);
    await wait(() => phone.widget?.due.length === 6 && phone.widget.recent.length === 4, '위젯 자료가 오지 않음'); const w = phone.widget;
    assert.deepEqual(w.make.map(x => x.n), ['새 노트', '회의록', '업무일지', '세미나·학회']); assert.deepEqual(w.recent.map(x => x.t), ['논문 3', '논문 2', '논문 1', '논문 0']); assert(w.recent[0].pic.length > 200 && !w.recent[1].pic && w.recent[1].ic.length > 100);
    assert.deepEqual(w.due.map(d => [d.t, d.s, d.e, d.todo, d.done]).sort(), [['늦은 일', '', day(-2), true, false], ['정한 것', '', day(-2), false, false], ['끝낸 일', '', day(1), true, true], ['글 쪽의 할 일', '', day(1), true, false], ['자료 & 표 100% 보내기', '', day(3), true, false], ['시료 정리', day(1), day(3), true, false]].sort());
    assert.equal(w.due.find(d => d.t === '시료 정리').w, '회의록 · 주간 회의'); assert(JSON.stringify(w).length < 200000); if (OUT) fs.writeFileSync(OUT + 'widget.json', JSON.stringify(w)); const n = phone.sent; await p.evaluate(() => Lib.render()); await p.waitForTimeout(1800); assert.equal(phone.sent, n, '바뀐 것이 없는데 또 보냄');
  });
  await step('위젯: 기한과 날짜를 누르면 그 자리로 간다', async () => {
    const due = t => url('due', phone.widget.due, 't', t); await go(due('자료 & 표 100% 보내기')); await until(p, () => titleOf(V.it) === '주간 회의' && document.querySelector('.hit')?.textContent.includes('자료 & 표') || [...document.querySelectorAll('.hit textarea')].some(e => e.value.includes('자료 & 표')));
    await go(due('글 쪽의 할 일')); await until(p, () => titleOf(V.it) === '글 노트'); await go('mynotes://cal?d=' + day(3)); await until(p, d => document.querySelector('#calw')?.textContent.includes('시료 정리') && document.querySelector('#calw .cd.on'), day(3)); await go('mynotes://cal'); assert(await p.isVisible('#calw')); await p.evaluate(() => Cal.close());
  });
  await step('위젯: 최근 노트를 열고, 지운 노트는 알려 준다', async () => { const u = phone.widget.recent.find(x => x.t === '논문 2').u; await go(u); await until(p, () => titleOf(V.it) === '논문 2'); await go(u); assert.equal(await p.evaluate(() => titleOf(V.it)), '논문 2'); await go('mynotes://open?i=none'); assert.match(await p.textContent('#toast'), /지워졌습니다/); });
  await step('위젯: 바로 쓰기는 빈 노트를 열고, 쓰지 않은 것은 다시 쓴다', async () => {
    const mk = n => url('new', phone.widget.make, 'n', n), id = () => p.evaluate(() => V.it.id); await go(mk('회의록')); await until(p, () => V.it?.kind === 'cm' && V.pages.length === 1); const a = await id(); await go(mk('회의록')); assert.equal(await id(), a, '빈 노트가 또 생김');
    await p.evaluate(() => { V.memoAt(V.pages[0], 10, 50, { v: '씀' }, false); }); await p.evaluate(() => V.flush()); await go(mk('회의록')); await until(p, a => V.it?.id !== a && V.it?.kind === 'cm', a);
    await go(mk('업무일지')); const w = await id(); await p.evaluate(() => { V.it.f = { fl: '한 일' }; Store.putItem(V.it); }); await go(mk('업무일지')); assert.equal(await id(), w, '오늘 업무일지가 또 생김'); await go(mk('새 노트')); await until(p, () => V.it?.kind === 'note' && V.it.bib.date === today());
  });
  await step('위젯: 앱이 켜지는 중에 눌러도 그 노트가 열린다', async () => { const u = phone.widget.recent[0].u, t = phone.widget.recent[0].t; await p.close(); p = await launch(); await go(u); await until(p, t => V.it && titleOf(V.it) === t && !document.querySelector('#reader').hidden, t); });
  await step('오류 없음', () => assert.deepEqual(errors, []));
  await b.close(); web.close(); server.close(); console.log(`\n${n}개 통과, ${bad}개 실패`); process.exit(bad ? 1 : 0);
})();
