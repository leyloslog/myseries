'use strict';
// 서재: 종류·주제·상태로 묶어 보기, 불러오기, PubMed 찾기
const Lib = (() => {
  const S = { kind: 'all', topic: '', st: '', q: '', by: 'topic', sort: 'open', ...pref.get('lib', {}), q: '' }, picked = new Set(); let picking = false, thumbs = new Map();
  const keep = () => pref.set('lib', { ...S, q: '' });
  const hay = i => [titleOf(i), ...(i.bib?.authors || []), i.bib?.journal, i.bib?.year, i.bib?.abstract, ...(i.topics || []), ...Object.values(i.f || {}), i.bib?.doi, i.bib?.pmid].join(' ').toLowerCase();
  const list = () => Store.live().filter(i => (S.kind === 'all' || i.kind === S.kind) && (!S.topic || (i.topics || []).includes(S.topic)) && (!S.st || i.st === S.st) && (!S.q || S.q.toLowerCase().split(/\s+/).every(w => hay(i).includes(w))))
    .sort((a, b) => S.sort === 'title' ? titleOf(a).localeCompare(titleOf(b), 'ko') : S.sort === 'year' ? (b.bib?.year || '').localeCompare(a.bib?.year || '') : S.sort === 'author' ? byOf(a).localeCompare(byOf(b), 'ko') : S.sort === 'add' ? b.at - a.at : (b.op || b.at) - (a.op || a.at));
  function groups(l) {
    if (S.by === 'none') return [['', l]]; const m = new Map(), put = (k, i) => { m.has(k) || m.set(k, []); m.get(k).push(i); };
    for (const i of l) if (S.by === 'topic') { const t = S.topic ? [S.topic] : i.topics?.length ? i.topics : ['주제 없음']; t.forEach(k => put(k, i)); } else if (S.by === 'st') put(i.st || '상태 없음', i); else if (S.by === 'kind') put(TYPES[i.kind].name, i); else put(i.bib?.year || '연도 없음', i);
    const ord = S.by === 'st' ? [...new Set(Object.values(TYPES).flatMap(t => t.st))] : null; return [...m].sort((a, b) => /없음$/.test(a[0]) - /없음$/.test(b[0]) || (ord ? ord.indexOf(a[0]) - ord.indexOf(b[0]) : S.by === 'year' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0], 'ko')));
  }
  const set = o => { Object.assign(S, o); keep(); render(); };

  function side() {
    const all = Store.live(), n = k => all.filter(i => k === 'all' || i.kind === k).length;
    fill($('#kinds'), [['all', '전체'], ...Object.entries(TYPES).map(([k, t]) => [k, t.name])].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': S.kind === k, onclick: () => set({ kind: k, st: '' }) }, k !== 'all' && h('i', { style: '--c:' + TYPES[k].c }), h('span', {}, t), h('small', {}, n(k)))));
    const T = allTopics(); fill($('#tlist'), T.length ? h('h2', {}, '주제') : null, T.map(t => h('button', { type: 'button', 'aria-pressed': S.topic === t, onclick: () => set({ topic: S.topic === t ? '' : t }) }, h('span', {}, t), h('small', {}, all.filter(i => i.topics?.includes(t)).length))));
  }
  function render() {
    if ($('#library').hidden) return; side(); status();
    const l = list(), sts = S.kind === 'all' ? RD : TYPES[S.kind].st;
    fill($('#stf'), ['', ...sts].map(s => h('button', { type: 'button', 'aria-pressed': S.st === s, onclick: () => set({ st: s }) }, s || '모든 상태')));
    $('#ltitle').textContent = S.topic || (S.kind === 'all' ? '모든 자료' : TYPES[S.kind].name); $('#sby').value = S.by; $('#ssort').value = S.sort;
    const empty = !Store.live().length, box = $('#items'); $('#pickbar').hidden = !picking; if (picking) $('#pickn').textContent = `${picked.size}개 고름`;
    if (empty) return fill(box, Store.state.remote === 'wait' ? h('p', { class: 'dim' }, '서재를 불러오는 중') : welcome());
    if (!l.length) return fill(box, h('p', { class: 'empty' }, '조건에 맞는 자료가 없습니다.'));
    fill(box, groups(l).map(([g, a]) => h('section', {}, g && h('h2', { class: 'gh' }, g, h('small', {}, a.length)), a.map(row)))); lazy();
  }
  function row(i) {
    const T = TYPES[i.kind], b = i.bib || {}, open = () => picking ? (picked.has(i.id) ? picked.delete(i.id) : picked.add(i.id), render()) : App.open(i);
    return h('article', { class: 'it' + (picking && picked.has(i.id) ? ' on' : '') }, h('button', { type: 'button', class: 'cover', data: { id: i.id }, style: '--c:' + T.c, 'aria-label': titleOf(i) + ' 열기', onclick: open }, h('span', {}, T.name)),
      h('button', { type: 'button', class: 'main', onclick: open }, h('strong', {}, titleOf(i)), h('span', {}, [byOf(i), b.year, i.kind === 'paper' ? b.journal : b.publisher || b.subject || b.key, !i.hasPdf && !i.blanks?.length && 'PDF 없음', i.local && '이 기기에만'].filter(Boolean).join(' · ') || T.name), i.f?.summary && h('em', {}, i.f.summary.slice(0, 160))),
      h('div', { class: 'meta' }, h('select', { class: 'st s' + T.st.indexOf(i.st), 'aria-label': '상태', onchange: e => { i.st = e.target.value; Store.putItem(i); } }, T.st.map(s => h('option', { selected: s === i.st }, s))), h('div', { class: 'tags' }, (i.topics || []).map(t => h('span', {}, t)))),
      ibtn('더 보기', 'more', e => rowMenu(e.currentTarget, i)));
  }
  function rowMenu(at, i) {
    menu(at, [{ label: '열기', do: () => App.open(i) }, { label: '주제 정하기', do: () => topicDlg([i]) }, i.kind === 'paper' && PM.on() && { label: 'PubMed에서 서지 채우기', do: () => pubmed(i) }, { label: 'EndNote로 내보내기', do: () => Exp.library([i]) }, '-', { label: '삭제', danger: true, do: () => del([i]) }]);
  }
  async function del(a) { if (!await ask('삭제할까요?', `${a.length === 1 ? `‘${titleOf(a[0])}’` : a.length + '개 자료'}의 PDF 원본, 필기, 정리 내용이 모든 기기에서 지워지고 되돌릴 수 없습니다.`, '삭제', true)) return; for (const i of a) await Store.removeItem(i.id); stopPick(); toast('삭제했습니다'); }
  function topicDlg(a) {
    const cur = new Set(a.flatMap(i => i.topics || [])), box = h('div', { class: 'chips' }), inp = h('input', { id: 'tnew', placeholder: '새 주제 이름', enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) more(); } }), known = new Set(allTopics());
    const draw = () => fill(box, [...known].map(t => h('button', { type: 'button', class: 'chip', 'aria-pressed': cur.has(t), onclick: () => { cur.has(t) ? cur.delete(t) : cur.add(t); draw(); } }, t))), more = () => { const t = inp.value.trim(); if (t) { known.add(t); cur.add(t); inp.value = ''; draw(); } }; draw();
    const m = modal('주제 정하기', [box, h('div', { class: 'inline' }, inp, btn('더하기', more))], [btn('저장', () => { more(); a.forEach(i => setTopics(i, [...cur])); m.done(); stopPick(); }, 'primary')]);
  }
  const stopPick = () => { picking = false; picked.clear(); render(); };

  let io; function lazy() {
    io?.disconnect(); io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const id = e.target.dataset.id; if (!thumbs.has(id)) { const t = await Store.misc.get('misc', 'thumb|' + id).catch(() => null); if (t) thumbs.set(id, t); } const t = thumbs.get(id); if (t) fill(e.target, h('img', { src: t, alt: '' })); }), { rootMargin: '300px' }); $$('.cover').forEach(c => io.observe(c));
  }
  function status() { const s = Store.state, e = $('#sync'); e.textContent = s.error || (s.remote === 'on' ? (s.pending ? '저장 중' : '계정에 저장됨') : s.remote === 'wait' ? '연결 중' : s.remote === 'slow' ? '계정 저장소가 응답하지 않아 이 기기에 저장 중' : '이 기기에만 저장됨'); e.className = s.error || s.remote === 'off' || s.remote === 'slow' ? 'warn' : ''; }

  const welcome = () => h('div', { class: 'welcome' }, h('div', { class: 'wart', 'aria-hidden': 'true' }, h('div', { class: 'wp' }, ...Array.from({ length: 13 }, (_, i) => h('i', { class: i === 3 || i === 4 ? 'hl' : i === 9 ? 'fd' : '' }))), h('div', { class: 'wm' }, h('b', {}, '왜 이 대조군?'), h('b', {}, '표 2와 비교'))),
    h('div', {}, h('h2', {}, '읽을 자료를 넣어 보세요'), h('p', {}, 'PDF를 고르면 종류를 묻고, 논문이면 저자·연도·제목을 PubMed에서 채웁니다. EndNote에서 내보낸 파일도 같은 단추로 넣습니다.'), h('div', { class: 'link' }, btn('파일 불러오기', pick, 'primary', 'plus'), btn('예시로 연습하기', () => Sample.open()))));

  // ── 불러오기: PDF, EndNote/PubMed 파일, 백업을 내용으로 구분한다
  const pick = () => { const f = $('#file'); f.value = ''; f.click(); };
  async function take(files) {
    const pdfs = [];
    for (const f of files) {
      const head = new Uint8Array(await f.slice(0, 1024).arrayBuffer()); if (String.fromCharCode(...head).includes('%PDF-')) { pdfs.push(f); continue; }
      let t; const raw = await f.arrayBuffer(); try { t = new TextDecoder(head[0] === 255 && head[1] === 254 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(raw); } catch { t = new TextDecoder('euc-kr').decode(raw); }
      try { if (/^\s*\{/.test(t) && t.includes('"yeobaek"')) await Exp.restore(JSON.parse(t)); else await refsIn(Bib.parse(t), f.name); } catch (e) { modal('읽지 못한 파일', h('p', {}, `${f.name}: ${e.message}`)); }
    }
    if (pdfs.length) kindDlg(pdfs);
  }
  function kindDlg(files) {
    const guess = n => /악보|score|sheet|piano|sonata|etude/i.test(n) ? 'score' : /교재|textbook|edition|\bed\b|개론|전공/i.test(n) ? 'book' : /노트|강의|lecture|note|수업/i.test(n) ? 'note' : S.kind !== 'all' ? S.kind : 'paper', ks = files.map(f => guess(f.name)), box = h('div', { class: 'klist' });
    const draw = () => fill(box, files.map((f, n) => h('fieldset', {}, h('legend', {}, f.name.replace(/\.pdf$/i, '')), h('div', { class: 'kinds' }, Object.entries(TYPES).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': ks[n] === k, style: '--c:' + t.c, onclick: () => { ks[n] = k; draw(); } }, t.name))), h('p', { class: 'dim' }, TYPES[ks[n]].f.map(x => x[1]).join(', ') + (ks[n] === 'paper' ? ', 옮길 문장, 참고문헌, 서지' : ks[n] === 'score' ? ', 메트로놈, 연습 기록' : ks[n] === 'etc' ? ', 옮길 문장' : ks[n] === 'book' ? ', 목차, 옮길 문장' : ', 목차'))))); draw();
    const tp = h('input', { id: 'imptopic', list: 'topics', placeholder: '주제 (없어도 됩니다)', value: S.topic });
    const m = modal(files.length === 1 ? '어떤 자료인가요?' : `자료 ${files.length}개의 종류`, [box, tp], [btn('불러오기', async () => { m.done(); const made = []; for (let i = 0; i < files.length; i++) made.push(await addPDF(files[i], ks[i], tp.value)); render(); if (made.length === 1 && made[0]) App.open(made[0]); }, 'primary')]);
  }
  async function addPDF(f, kind, topic) {
    const it = newItem(kind, { title: f.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ') }); it.title = it.bib.title; if (topic?.trim()) it.topics = [topic.trim()];
    try {
      const buf = await f.arrayBuffer(); let use = it; await (await V.loadPDF(buf)).destroy(); // 깨졌거나 암호가 걸린 파일은 여기서 걸러진다
      if (kind === 'paper') { toast('서지 정보를 찾는 중'); const id = await probe(buf).catch(e => { if (e?.name === 'PasswordException') throw e; return null; }); if (id) { const have = Store.live().find(i => i.kind === 'paper' && !i.hasPdf && Bib.same(i.bib, id.sure || { doi: id.doi, title: id.title })); if (have) { use = have; if (topic?.trim()) use.topics = [...new Set([...use.topics || [], topic.trim()])]; } else if (id.sure) { it.bib = { ...it.bib, ...id.sure }; it.first = firstPage(id.sure.pages); } else { if (id.title.length > 15) it.bib.title = id.title; it.bib.doi = id.doi; } toast(have ? '서재에 있던 문헌에 PDF를 붙였습니다' : id.sure ? 'PubMed에서 서지를 채웠습니다' : 'PubMed에서 확실한 짝을 찾지 못했습니다. 정리 칸에서 찾아 넣을 수 있습니다.'); } }
      await Store.putPDF(use, buf); if (use.local === 2) toast('32MB가 넘어 원본은 이 기기에만 저장됩니다. 필기는 계정에 저장됩니다.'); return use;
    } catch (e) { modal('불러오지 못했습니다', h('p', {}, `${f.name}: ${e?.name === 'PasswordException' ? '암호가 걸린 PDF입니다. 암호를 푼 파일로 다시 넣어 주세요.' : e?.name === 'InvalidPDFException' ? '파일이 깨져 있습니다. 다시 내려받아 주세요.' : e?.message || '오류'}`)); return null; }
  }
  async function probe(buf) { const d = await V.loadPDF(buf); try { const old = V.pdf, lines = []; const meta = (await d.getMetadata().catch(() => null))?.info?.Title; for (let n = 1; n <= Math.min(2, d.numPages); n++) lines.push(...await linesOf(d, n)); V.pdf = old; return await PM.identify(lines, meta); } finally { d.destroy(); } }
  async function linesOf(d, n) { const o = { pdf: V.pdf, pages: V.pages }; V.pdf = d; V.pages = []; try { return await V.lines(n); } finally { V.pdf = o.pdf; V.pages = o.pages; } }
  async function attach(it) { const f = $('#file1'); f.value = ''; f.onchange = async () => { if (!f.files[0]) return; const b = await f.files[0].arrayBuffer(); try { await (await V.loadPDF(b)).destroy(); } catch { return toast('열 수 없는 PDF입니다'); } await Store.misc.del('misc', 'sizes|' + it.id); await Store.misc.del('misc', 'thumb|' + it.id); thumbs.delete(it.id); await Store.putPDF(it, b); App.open(it); }; f.click(); }

  async function refsIn(list, name) {
    list = list.filter(b => b.title); if (!list.length) throw new Error('문헌을 찾지 못했습니다.'); const topic = h('input', { id: 'reft', list: 'topics', placeholder: '주제 (없어도 됩니다)' }), fresh = list.filter((b, i) => !Store.live().some(x => Bib.same(x.bib || {}, b)) && !list.slice(0, i).some(x => Bib.same(x, b)));
    const m = modal(`${name}: 문헌 ${list.length}개`, [h('p', {}, fresh.length === list.length ? '모두 새 문헌입니다.' : `이미 있는 ${list.length - fresh.length}개는 빼고 ${fresh.length}개를 넣습니다.`), h('ul', { class: 'prev' }, fresh.slice(0, 8).map(b => h('li', {}, h('strong', {}, b.title), h('br'), [Bib.byline(b), b.year, b.journal].filter(Boolean).join(' · ')))), topic],
      [btn(`${fresh.length}개 넣기`, () => { fresh.forEach(b => { const { notes, ...r } = b, it = newItem(b.type === 'BOOK' ? 'book' : 'paper', { ...r, notes: '' }); if (notes) it.f[it.kind === 'book' ? 'unit' : 'summary'] = notes; if (topic.value.trim()) it.topics = [topic.value.trim()]; Store.putItem(it); }); m.done(); render(); toast(`${fresh.length}개를 넣었습니다. PDF를 넣으면 DOI나 제목이 같은 문헌에 붙습니다.`); }, 'primary')]);
  }

  // ── PubMed: target이 있으면 그 자료의 서지를 채우고, 없으면 서재에 담는다
  function pubmed(target) {
    if (!PM.on()) return toast('PubMed 커넥터를 쓸 수 없는 화면입니다'); const q = h('input', { type: 'search', id: 'pmq', placeholder: '제목, 저자, DOI, PMID', value: target ? target.bib?.doi || target.bib?.pmid || titleOf(target) : '', enterKeyHint: 'search' }), box = h('div', { class: 'pml' }), go = async () => {
      if (!q.value.trim()) return; fill(box, h('p', { class: 'dim' }, '찾는 중'));
      try { const r = await PM.search(q.value); fill(box, !r.length && h('p', { class: 'empty' }, '결과가 없습니다. 낱말을 줄이거나 DOI로 찾아 보세요.'), r.map(b => { const have = Store.live().find(i => Bib.same(i.bib || {}, b)); return h('article', { class: 'ref' }, h('div', {}, h('strong', {}, b.title), h('p', {}, [Bib.byline(b), b.year, b.journal].filter(Boolean).join(' · ')), h('div', { class: 'acts' }, target ? h('button', { type: 'button', onclick: () => { target.bib = { ...target.bib, ...b }; target.first = firstPage(b.pages) || target.first; Store.putItem(target); m.done(); if (V.it === target) { Panel.show(); App.title(); App.page(); } render(); toast('서지를 채웠습니다'); } }, '이 서지로 채우기') : have ? h('button', { type: 'button', onclick: () => { m.done(); App.open(have); } }, '서재에서 열기') : h('button', { type: 'button', onclick: e => { const n = newItem('paper', b); if (S.topic) n.topics = [S.topic]; Store.putItem(n); e.currentTarget.disabled = true; e.currentTarget.textContent = '담았습니다'; render(); } }, '서재에 담기'), b.doi && h('a', { href: 'https://doi.org/' + encodeURI(b.doi), target: '_blank', rel: 'noopener' }, 'DOI')), b.abstract && h('details', {}, h('summary', {}, '초록'), h('p', { class: 'abs' }, b.abstract)))); }), r.length ? h('p', { class: 'dim' }, '출처: PubMed. PDF 원문은 학술지나 도서관에서 받아 넣어 주세요.') : null); }
      catch (e) { fill(box, h('p', { class: 'empty' }, PM.why(e))); }
    };
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); }); const m = modal(target ? 'PubMed에서 서지 채우기' : 'PubMed에서 찾기', [h('div', { class: 'inline' }, q, btn('찾기', go, 'primary')), box]); m.classList.add('tall'); if (target) go(); else q.focus();
  }
  function blankDlg() {
    let kind = S.kind !== 'all' && S.kind !== 'paper' ? S.kind : 'note', paper = TYPES[kind].paper; const t = h('input', { id: 'nbt', placeholder: '공책 이름' }), box = h('div'), draw = () => fill(box, h('div', { class: 'kinds' }, Object.entries(TYPES).filter(([k]) => k !== 'paper').map(([k, x]) => h('button', { type: 'button', 'aria-pressed': k === kind, style: '--c:' + x.c, onclick: () => { kind = k; paper = x.paper; draw(); } }, x.name))), h('div', { class: 'kinds' }, Object.entries(PAPERS).map(([k, x]) => h('button', { type: 'button', 'aria-pressed': k === paper, onclick: () => { paper = k; draw(); } }, x)))); draw();
    const m = modal('빈 공책', [t, box], [btn('만들기', () => { const it = newItem(kind, { title: t.value.trim() || '빈 공책 ' + today() }); it.paper = paper; it.ml = it.mr = 0; it.blanks = [{ id: uid(), after: '', w: 595, h: 842 }]; Store.putItem(it); m.done(); App.open(it); }, 'primary')]);
  }
  function init() {
    $('#file').addEventListener('change', e => take([...e.target.files])); $('#q').addEventListener('input', e => { S.q = e.target.value; render(); });
    $('#sby').onchange = e => set({ by: e.target.value }); $('#ssort').onchange = e => set({ sort: e.target.value }); $('#badd').onclick = pick; $('#bpm').onclick = () => pubmed(); $('#bnb').onclick = blankDlg;
    $('#bmore').onclick = e => menu(e.currentTarget, [{ label: '보이는 문헌을 EndNote로', do: () => Exp.library(list()) }, { label: '여러 개 고르기', do: () => { picking = true; render(); } }, '-', { label: '전체 백업 저장', do: Exp.backup }, { label: '백업 불러오기', do: pick }, '-', { label: '예시로 연습하기', do: () => Sample.open() }, { label: '사용법', do: App.help }]);
    const P = () => [...picked].map(i => Store.items.get(i)).filter(Boolean); $('#ptopic').onclick = () => picked.size && topicDlg(P()); $('#pexp').onclick = () => Exp.library(P()); $('#pdel').onclick = () => picked.size && del(P()); $('#pend').onclick = stopPick;
    const L = $('#library'); L.addEventListener('dragover', e => e.preventDefault()); L.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]); });
    let t; Store.onchange(() => { clearTimeout(t); t = setTimeout(() => { status(); if (!$('#library').contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') render(); }, 80); });
  }
  return { init, render, take, addPDF, attach, pubmed, blankDlg, forget: id => thumbs.delete(id) };
})();
