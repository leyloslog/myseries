'use strict';
const App = (() => {
  const TOOLS = [['hand', '넘기기'], ['pen', '펜', 1], ['marker', '형광펜'], ['eraser', '지우개'], ['lasso', '올가미'], ['music', '음표', 1], ['text', '글자', 1], ['note', '메모'], ['media', '미디어'], ['link', '연결'], ['fold', '접기']];
  const INK = ['pen', 'marker', 'eraser', 'lasso']; // 손글씨를 끄면 감추는 도구
  const HINT = { note: '메모를 놓을 자리를 누르세요', link: '시작할 자리와 갈 곳을 차례로 누르세요', fold: '접을 부분을 위아래로 끄세요', hand: '' };
  const savePens = () => pref.set('pens', V.pen);
  function setTool(t) { V.binding = null; Exam.small(); Metro.small(); if (innerWidth <= 1000) Panel.toggle(false); if (V.tool !== t) V.hidePop(); V.tool = t; pref.set('tool', t); V.cancelLink(); bar(); if (t === 'music' && !pref.get('tipMus')) { pref.set('tipMus', 1); toast('오선을 누르면 놓이고, 놓은 것은 끌어서 옮깁니다. 누르면 고칠 수 있습니다.'); } if (t === 'text' && !pref.get('tipText')) { pref.set('tipText', 1); toast('빈 곳을 누르면 글을 씁니다. PDF의 낱말은 누르고, 문장은 끌어서 고릅니다.'); } }
  // 애플펜슬 몸통을 두 번 톡톡: 지우개로, 다시 하면 쓰던 도구로. 아이패드 앱이 부른다(사파리는 이 동작을 웹에 알려 주지 않는다)
  let before = 'pen'; function flip() { if (!V.it || V.noink || $('#reader').hidden || $('dialog[open]')) return; if (V.tool === 'eraser') return setTool(hidden(before) || before === 'hand' ? 'pen' : before); before = V.tool; setTool('eraser'); }
  window.__pencil = flip;
  const sw = (t, cur, f) => h('div', { class: 'sw' }, V.colors(t).map(c => h('button', { type: 'button', 'aria-label': '색 ' + c, 'aria-pressed': c === cur, style: '--c:' + c, onclick: () => { f(c); savePens(); bar(); } })), h('button', { type: 'button', id: 'cadd', class: 'cadd', 'aria-label': '색 넣기', onclick: e => colorBox(e.currentTarget, t, cur, f) }, icon('plus')));
  // 직접 넣는 색: 색 코드(#RRGGBB)를 적거나 색판에서 고른다
  const hex = s => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim()); return m ? '#' + (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase() : null; };
  function colorBox(at, t, cur, f) {
    const mine = () => Store.settings().colors?.[t] || [], keep = l => Store.putItem({ ...Store.settings(), colors: { ...Store.settings().colors, [t]: l } }), box = h('div', { class: 'mset cbox' }), base = t === 'marker' ? HILITES : PENS;
    const code = h('input', { id: 'chex', value: cur, maxLength: 7, spellcheck: false, autocapitalize: 'off', 'aria-label': '색 코드', placeholder: '#FFB3C7', oninput: () => { const c = hex(code.value); if (c) pick.value = c; }, onkeydown: e => { if (e.key === 'Enter') put(); } }), pick = h('input', { type: 'color', value: cur, 'aria-label': '색판', oninput: () => { code.value = pick.value; } });
    const put = () => { const c = hex(code.value); if (!c) { toast('색 코드는 #FFB3C7처럼 적어 주세요'); return code.focus(); } if (!V.colors(t).includes(c)) keep([...mine(), c]); f(c); savePens(); closeMenu(); bar(); const o = $('#opts [aria-pressed=true][aria-label^=색]'); o?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    const draw = () => fill(box, h('small', {}, (t === 'marker' ? '형광펜' : '펜') + ' 색 넣기'), h('div', { class: 'inline' }, pick, code, btn('넣기', put, 'primary')), mine().length > 0 && [h('small', {}, '넣은 색 (누르면 빠집니다)'), h('div', { class: 'sw' }, mine().map(c => h('button', { type: 'button', 'aria-label': c + ' 빼기', style: '--c:' + c, onclick: () => { keep(mine().filter(x => x !== c)); if (c === cur) { f(base[0]); savePens(); } draw(); bar(); } })))]); draw(); popover(at, box);
  }
  const ws = (a, cur, f) => h('div', { class: 'ws' }, a.map((w, i) => h('button', { type: 'button', 'aria-label': `굵기 ${i + 1}`, 'aria-pressed': w === cur, onclick: () => { f(w); savePens(); bar(); } }, h('i', { style: `--w:${4 + i * 4}px` }))));
  const seg = (a, cur, f) => segs(a, cur, v => { f(v); savePens(); bar(); });
  const hidden = t => V.noink && INK.includes(t) || !!V.it && (!!TYPES[V.it.kind].hide?.includes(t) || t === 'music' && V.it.kind !== 'score'); // 이 자료에 필요 없는 도구
  // 쓰다가 바로 지우고 되돌릴 수 있게 펜·형광펜·지우개 줄에도 둔다
  const quick = () => h('div', { class: 'oa' }, [['undo', '되돌리기', () => V.undo()], ['redo', '다시', () => V.redo()], V.tool !== 'eraser' && !V.noink && ['eraser', '지우개', () => setTool('eraser')]].filter(Boolean).map(([k, n, f]) => h('button', { type: 'button', data: { q: k }, onclick: f }, icon(k), n)));
  const undoState = () => { for (const [k, l] of [['undo', V.undoS], ['redo', V.redoS]]) $$(`#b${k},#opts [data-q=${k}]`).forEach(b => { b.disabled = !l.length; }); };
  const textOpts = () => [sw('pen', Sheet.pen().c, c => Sheet.style({ c })), seg(Sheet.SIZE, Sheet.pen().s, s => Sheet.style({ s })), h('div', { class: 'oa' }, h('button', { type: 'button', onclick: e => Sym.open(e.currentTarget, Sheet.input() || undefined) }, icon('sym'), '기호'), Sheet.on && h('button', { type: 'button', data: { t: 'toc' }, 'aria-pressed': !!Toc.at(), onclick: () => Toc.press() }, icon('toc'), '목차'))];
  // 악보 그리기 창의 펜 줄
  const penOpts = again => { const q = V.pen.pen, put = o => { Object.assign(q, o); savePens(); again(); }; return [segs([['p', '만년필'], ['b', '볼펜']], q.k, k => put({ k }), '펜 종류'), h('div', { class: 'sw' }, V.colors('pen').map(c => h('button', { type: 'button', 'aria-label': '색 ' + c, 'aria-pressed': c === q.c, style: '--c:' + c, onclick: () => put({ c }) }))), h('div', { class: 'ws' }, [.7, 1.1, 1.8, 3].map((w, i) => h('button', { type: 'button', 'aria-label': `굵기 ${i + 1}`, 'aria-pressed': w === q.w, onclick: () => put({ w }) }, h('i', { style: `--w:${4 + i * 4}px` }))))]; };
  function opts() {
    const p = V.pen; if (V.dock || Sheet.on) return null; // 쓰는 동안에는 단추가 쓰는 줄 옆에 있다
    if (V.tool === 'text') return textOpts();
    // 순서는 어느 도구나 같다: 종류 → 색 → 두께 → 되돌리기
    if (V.tool === 'pen') return [seg([['p', '만년필'], ['b', '볼펜']], p.pen.k, k => { p.pen.k = k; }), sw('pen', p.pen.c, c => { p.pen.c = c; }), ws([.7, 1.1, 1.8, 3], p.pen.w, w => { p.pen.w = w; }), quick()];
    if (V.tool === 'marker') return [seg([[false, '자유선'], [true, '직선']], !!p.marker.line, v => { p.marker.line = v; }), sw('marker', p.marker.c, c => { p.marker.c = c; }), ws([8, 12, 18], p.marker.w, w => { p.marker.w = w; }), quick()];
    if (V.tool === 'eraser') return [seg([[false, '획 전체'], [true, '지나간 곳만']], p.eraser.part, v => { p.eraser.part = v; }), ws([5, 8, 16], p.eraser.r, r => { p.eraser.r = r; }), quick()];
    if (V.tool === 'music') return [Music.opts(() => { savePens(); bar(); }), quick()];
    if (V.tool === 'lasso') return [seg([['free', '자유형'], ['rect', '사각형']], p.lasso.k, k => { p.lasso.k = k; }), quick()];
    return HINT[V.tool] ? h('span', { class: 'hint' }, HINT[V.tool]) : null;
  }
  // 손글씨를 끄면 펜슬과 손가락은 넘기고 누르는 데만 쓴다. 켜면 쓰던 도구로 돌아온다
  let pen0 = 'pen'; function ink(on) { if (INK.includes(V.tool)) pen0 = V.tool; V.noink = !on; pref.set('noink', V.noink); if (!on) { V.sel = null; V.hidePop(); if (INK.includes(V.tool)) return setTool('hand'); return bar(); } setTool(hidden(pen0) ? 'pen' : pen0); }
  const inkSw = () => h('button', { type: 'button', class: 'tool inks', role: 'switch', 'aria-checked': !V.noink, 'aria-label': '손글씨', onclick: () => ink(!!V.noink) }, h('i'), h('span', {}, '손글씨'));
  function bar() {
    if (hidden(V.tool)) V.tool = 'hand';
    fill($('#tools'), TOOLS.map(([t, n, gap]) => [t === 'pen' && [h('i', { class: 'tgap' }), inkSw()], hidden(t) ? null : [gap && t !== 'pen' && h('i', { class: 'tgap' }), h('button', { type: 'button', class: 'tool', data: { t }, ...(t === 'media' ? { 'aria-haspopup': 'true', onclick: mediaMenu } : { 'aria-pressed': V.tool === t, onclick: () => setTool(t === V.tool ? 'hand' : t) }) }, icon(t), h('span', {}, n))]]));
    const O = $('#opts'), left = O.dataset.t === V.tool ? O.scrollLeft : 0; O.dataset.t = V.tool; fill(O, opts()); Sheet.show(V.dock || Sheet.on && textOpts()); O.scrollLeft = left; undoState(); $('#opts').classList.toggle('tip', !!$('#opts .hint')); $('#sc').dataset.tool = V.tool; zoomInfo(); Exam.sync(); Metro.sync();
  }
  // 맞춤에서 벗어나면 배율을 보여 주고, 누르면 언제든 제자리로 돌아온다
  function zoomInfo() {
    if (!V.it || !V.pages.length) return; const s = V.fitState(), b = $('#bfit');
    b.textContent = s.off ? (innerWidth <= 640 ? '화면에 맞추기' : s.pct + '%') : s.both ? (s.mode === 'page' ? '노트까지 보기' : '본문만 보기') : '맞춤';
    $('#zoombar').hidden = innerWidth <= 640 && !s.off && !s.both; b.dataset.do = !s.off && s.both ? 'mode' : 'fit';
  }
  const title = () => { $('#rtitle').textContent = V.it ? titleOf(V.it) : ''; };
  function page() { const p = V.cur; if (!V.it || !p) return; const n = V.pdf?.numPages || V.pages.length; $('#bpage').textContent = p.n ? `${V.it.first ? V.label(p.key) + '쪽 (' : ''}${p.n}/${n}${V.it.first ? ')' : ''}` : V.it.hasPdf ? '추가한 쪽' : `${p.i + 1}/${V.pages.length}`; Panel.page(); Song.bar(); }

  let opening;
  async function open(it, to) {
    while (V.lent) await V.lent.catch(() => {}); // 콘티를 만드는 중이면 끝나기를 기다린다
    if (!it) return toast('그 자료는 서재에 없습니다'); if (V.it) leave();
    it.op = Date.now(); if (!it.op1) { it.op1 = it.op; if (it.hasPdf && it.st === TYPES[it.kind].st[0] && it.kind !== 'exam') it.st = TYPES[it.kind].st[1]; } adopt(it); Store.putItem(it);
    closeMenu(); $('#library').hidden = true; $('#reader').hidden = false; $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || Cite.split || !pref.get('panel', true)); V.sel = null; const my = opening = {}; pref.set('at', { i: it.id, ...(to || {}) });
    V.cur = null; $('#rtitle').textContent = titleOf(it); $('#bpage').textContent = ''; const p = V.open(it, to || (it.pos && { p: it.pos[0], y: it.pos[1] }));
    try { await p; } catch (e) { console.error(e); $('#vload').hidden = false; $('#vload').textContent = e?.name === 'PasswordException' ? '암호가 걸린 PDF라 열 수 없습니다.' : 'PDF를 열지 못했습니다: ' + (e?.message || ''); }
    if (opening !== my || V.it !== it) return; V.cur = null; Exam.enter(); Metro.enter(); Cal.enter(it); Panel.open(it); Song.bar(); V.layout(); page(); bar();
    if (!V.pdf && !it.blanks?.length && !Doc.on(it)) add($('#vload'), [h('br'), btn('PDF 넣기', () => Lib.attach(it), 'primary')]);
    $('#goback').hidden = !V.back.length;
  }
  function leave() { Song.close(); Proto.close(); const w = V.it && V.where(); if (V.it) { Exam.leave(); Metro.leave(); Panel.close(); if (w) { V.it.pos = [w.p, Math.round(w.y)]; Store.putItem(V.it); } } }
  async function shut() { closeMenu(); $('#toast').hidden = true; opening = null; document.activeElement?.blur?.(); Cite.end(); leave(); V.back = []; V.cancelLink(); await V.close(); pref.set('at', null); $('#reader').hidden = true; $('#library').hidden = false; Lib.render(); }

  function gotoDlg() {
    const i = h('input', { type: 'number', id: 'gp', inputMode: 'numeric', placeholder: V.pdf ? 'PDF 쪽 번호' : '쪽 번호', min: 1, max: V.pdf?.numPages || V.pages.length }), go = () => { const p = V.pdf ? V.page('p' + i.value) : V.pages[i.value - 1]; if (!p) return toast('없는 쪽입니다'); m.done(); V.goto({ p: p.key, y: 0 }, true); };
    const q = h('input', { type: 'search', id: 'fq', placeholder: '이 자료에서 글자 찾기' }), out = h('div', { class: 'found' }), find = async () => {
      const w = q.value.trim().toLowerCase(); if (w.length < 2 || !V.pdf) return; fill(out, h('p', { class: 'dim' }, '찾는 중')); const hits = [], it = V.it;
      for (let n = 1; n <= V.pdf.numPages && hits.length < 200; n++) { for (const l of await V.lines(n)) { const k = l.s.toLowerCase().indexOf(w); if (k >= 0) hits.push([n, l, k]); } if (V.it !== it) return; }
      fill(out, !hits.length && h('p', { class: 'empty' }, '없습니다'), hits.map(([n, l, k]) => h('button', { type: 'button', onclick: () => { m.done(); V.jump('p' + n, l.y, l.x + 20); } }, h('small', {}, V.label('p' + n) + '쪽'), h('span', {}, l.s.slice(Math.max(0, k - 30), k), h('mark', {}, l.s.substr(k, w.length)), l.s.slice(k + w.length, k + 60)))));
    };
    i.onkeydown = e => { if (e.key === 'Enter') go(); }; q.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) find(); };
    const toc = Toc.rows(f => { m.done(); f(); });
    const m = modal('쪽 이동과 찾기', [h('div', { class: 'inline' }, i, btn('이동', go, 'primary')), V.pdf && h('div', { class: 'inline' }, q, btn('찾기', find)), out, toc.length > 0 && [h('h3', {}, '목차'), toc]], V.pages.length > 1 ? [btn('쪽 순서 바꾸기', () => { m.done(); orderDlg(); })] : []);
  }
  // 쪽 순서: 왼쪽 손잡이를 끌거나, 위아래 단추로 한 칸씩
  function orderDlg() {
    let l = [...V.pages], drag = null, raf; const list = h('div', { class: 'olist' }), it = V.it, art = new Map(), H = () => list.children[0].offsetHeight;
    const io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const p = l.find(p => p.key === e.target.dataset.k); if (!p || art.has(p)) return; art.set(p, null); const c = await V.mini(p, 112).catch(() => null); if (!c || V.it !== it) return; art.set(p, c); $(`.oth[data-k="${p.key}"]`, list)?.replaceChildren(c); }), { rootMargin: '200px' });
    const move = (a, b, at) => { if (b < 0 || b >= l.length || a === b) return; l.splice(b, 0, ...l.splice(a, 1)); m.touch(); draw(); if (at) list.children[b].querySelector(at)?.focus({ preventScroll: true }); list.children[b].scrollIntoView({ block: 'nearest' }); };
    const shift = () => { const d = drag, y = d.y - d.y0 + d.box.scrollTop - d.s0; d.to = clamp(d.i + Math.round(y / d.h), 0, l.length - 1); [...list.children].forEach((e, j) => { e.style.transform = j === d.i ? `translateY(${clamp(y, -d.i * d.h, (l.length - 1 - d.i) * d.h)}px)` : j > d.i && j <= d.to ? `translateY(${-d.h}px)` : j < d.i && j >= d.to ? `translateY(${d.h}px)` : ''; }); };
    const roll = () => { if (!drag) return; const r = drag.box.getBoundingClientRect(), v = drag.y < r.top + 50 ? drag.y - r.top - 50 : drag.y > r.bottom - 50 ? drag.y - r.bottom + 50 : 0; if (v) { drag.box.scrollTop += clamp(v / 4, -14, 14); shift(); } raf = requestAnimationFrame(roll); }; // 끝에 가까이 끌면 목록이 넘어간다
    const grab = (e, i) => { if (drag || e.button > 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); drag = { i, to: i, y0: e.clientY, y: e.clientY, h: H(), box: list.closest('.mbody') }; drag.s0 = drag.box.scrollTop; list.children[i].classList.add('on'); list.classList.add('go'); roll(); };
    const drop = ok => { if (!drag) return; const { i, to } = drag; drag = null; cancelAnimationFrame(raf); list.classList.remove('go'); if (ok && i !== to) move(i, to); else draw(); };
    const draw = () => { fill(list, l.map((p, i) => h('div', { class: 'orw' }, h('button', { type: 'button', class: 'ib grip', 'aria-label': `${i + 1}번째 쪽 끌어서 옮기기`, onpointerdown: e => grab(e, i), onpointermove: e => { if (drag) { drag.y = e.clientY; shift(); } }, onpointerup: () => drop(true), onpointercancel: () => drop(false) }, icon('grip')), h('div', { class: 'oth', data: { k: p.key } }, art.get(p)), h('b', {}, it.hasPdf ? V.name(p) : i + 1 + '쪽'), h('button', { type: 'button', class: 'ib up', 'aria-label': '위로', disabled: !i, onclick: () => move(i, i - 1, '.up') }, icon('up')), h('button', { type: 'button', class: 'ib dn', 'aria-label': '아래로', disabled: i === l.length - 1, onclick: () => move(i, i + 1, '.dn') }, icon('down'))))); $$('.oth', list).forEach(e => { if (!e.firstChild) io.observe(e); }); };
    draw(); const m = editDlg('쪽 순서', list, () => V.reorder(l.map(p => p.key)), () => { io.disconnect(); drag = null; }); m.classList.add('tall'); const at = l.indexOf(V.cur); if (at > 2) list.children[at].scrollIntoView({ block: 'center' });
  }
  // 추가할 쪽의 종류. 글과 손글씨는 두 쪽 모두에 쓸 수 있고, 무엇이 먼저인지만 다르다
  const KINDS = [['ink', '필기 노트', '펜으로 쓰기 편한 쪽', 'pen'], ['text', '글 노트', '글로 정리하기 편한 쪽', 'text']];
  // 사진과 영상, PDF, 논문처럼 밖에서 가져와 넣는 것은 한 단추에 모은다
  function mediaMenu(e) {
    Exam.small(); Metro.small(); if (innerWidth <= 1000) Panel.toggle(false); V.hidePop();
    menu(e.currentTarget, [{ label: '사진·동영상', do: () => Media.choose(l => Media.insert(l)) }, { label: '유튜브·붙여넣기', do: () => Media.dlg() }, { label: 'PDF 쪽 추가', do: () => Lib.pickPages() }, V.it.kind !== 'paper' && '-', V.it.kind !== 'paper' && { label: '논문에서 가져오기', do: () => Cite.choose() }]);
  }
  const pageItems = after => { const L = (ic, n, d, f) => ({ label: h('span', { class: 'mk' }, icon(ic), h('span', {}, n, h('small', {}, d))), do: f }); return [...KINDS.map(([k, n, d, ic]) => L(ic, n, d, () => addPage(after, k))), '-', L('photo', '사진 불러오기', '고르거나 붙여넣기, 한 장이 한 쪽', () => Media.photos(l => Media.pages(l, after))), L('file', 'PDF 불러오기', 'PDF의 모든 쪽', () => Lib.pickPages(after))]; };
  function askPage(at, after) { menu(at, pageItems(after)); }
  function addPage(after, k) {
    V.addPage(after, k); if (k === 'text') { setTool('hand'); $('#sc').scrollTop -= 58; Sheet.type(V.pages[after ? after.i + 1 : V.pages.length - 1]); } // 첫 줄이 도구 줄에 가리지 않게 한다
    else if (['hand', 'text'].includes(V.tool)) setTool('pen');
  }
  const pageKind = (cur, f) => segs(KINDS.map(([k, n]) => [k, n]), cur, f, '노트 종류');
  function more(e) {
    Exam.small(); Metro.small();
    if (innerWidth <= 1000) Panel.toggle(false);
    const it = V.it, cur = V.cur, T = TYPES[it.kind], fin = V.finger ?? !V.penSeen;
    menu(e.currentTarget, [Floats.NAR() && { label: '최근 노트', do: Quick.open }, { label: '논문과 동시에 보기', do: () => Cite.choose(true) }, '-', !V.noink && { label: '손가락으로도 쓰기', on: fin, do: () => { V.finger = !fin; pref.set('finger', V.finger); toast(V.finger ? '손가락으로도 씁니다. 두 손가락으로 넘깁니다.' : '손가락은 넘기기에만 씁니다'); } },
      { label: '정리 페이지', on: Doc.on(it), do: Doc.toggle }, { label: '제스처', do: gestures }, { label: '내보내기', do: Exp.share }, '-',
      { label: '쪽 편집', sub: [{ label: '뒤에 필기 노트 추가', do: () => addPage(cur, 'ink') }, { label: '뒤에 글 노트 추가', do: () => addPage(cur, 'text') }, { label: '뒤에 사진 추가', do: () => Media.photos(l => Media.pages(l, cur)) }, { label: '뒤에 PDF 추가', do: () => Lib.pickPages(cur) }, '-', V.pages.length > 1 && { label: '쪽 순서 바꾸기', do: orderDlg }, cur && !hidden('fold') && { label: '이 쪽 접기', do: () => V.fold(cur, 0, cur, cur.h) },
        cur && !cur.n && V.pages.length > 1 && { label: '이 쪽 지우기', do: async () => { if (!cur.objs.size || await ask('이 쪽을 지울까요?', '여기에 쓴 글과 필기도 지워지고 되돌릴 수 없습니다.', '지우기', true)) V.delBlank(cur.key); } }, it.hasPdf && { label: 'PDF 바꾸기', do: async () => { if (await ask('PDF를 바꿀까요?', '필기는 같은 쪽 번호의 같은 자리에 남습니다. 쪽 구성이 다르면 어긋날 수 있습니다.', 'PDF 고르기')) Lib.attach(it); } }] },
      '-', { label: '사용법', do: help }]);
  }
  const GEST = [['undo', '두 손가락으로 톡', '되돌리기'], ['redo', '세 손가락으로 톡', '다시 하기'], ['dbl', '한 손가락으로 두 번 톡', '크게 보기, 한 번 더 하면 화면에 맞추기'], ['hold', '한 손가락으로 길게 누르기', '그 자리에 메모, 체크리스트, 캡처 붙여넣기'], ['scrib', '펜으로 글씨 위를 문지르기', '그 글씨 지우기'], ['loop', '펜으로 둘러싸고 잠깐 멈추기', '안의 글씨를 올가미로 고르기']];
  function gestures() {
    const box = h('div'), draw = () => fill(box, GEST.map(([k, n, d]) => toggle(n, !!V.gest[k], () => { V.gest[k] = V.gest[k] ? 0 : 1; pref.set('gest', V.gest); draw(); }, d)), h('p', { class: 'dim' }, '한 손가락 제스처는 손가락으로 쓰지 않을 때 됩니다.')); draw(); modal('제스처', box);
  }
  // 노트: 종이 모양, 줄 간격, 좌우 너비
  const papers = (kind, cur, f, gap = 1) => h('div', { class: 'papers' }, Object.entries(PAPERS).filter(([k]) => k !== 'staff' && kind !== 'score' || kind === 'score' && k !== 'grid').map(([k, n]) => h('button', { type: 'button', 'aria-pressed': k === cur, onclick: () => f(k) }, h('i', { style: 'background:' + V.paperCSS(k, .55, gap).replace('none', '') + ';background-color:#fff' }), n)));
  function noteBox(e) {
    const box = h('div', { class: 'nbox' }), pop = popover(e.currentTarget, box); if (!pop) return; Panel.toggle(false, true); Exam.small(); Metro.small(); // 창이 겹치지 않게 정리 칸은 닫는다
    const it = V.it, W = [.32, .5, .8, 1], pw = V.pages[0]?.w || 595, near = s => !V[s] ? 0 : W.reduce((a, r) => Math.abs(pw * r - V[s]) < Math.abs(pw * a - V[s]) ? r : a);
    const set = o => { Object.assign(it, o); Store.putItem(it); pref.set('paper.' + it.kind, { paper: it.paper, gap: it.gap }); V.layout(); draw(); };
    const draw = () => fill(box, h('div', { class: 'link' }, btn('이 쪽 뒤에 쪽 추가', () => { closeMenu(); askPage($('#bnote'), V.cur); }), V.pages.length > 1 && btn('쪽 순서 바꾸기', () => { closeMenu(); orderDlg(); }), btn('표지', () => { closeMenu(); Cover.edit(it); })), h('h3', {}, '번호 모양'), segs([[0, '1.  1)  (1)  ①'], [1, '1.  가.  1)  가)']], Store.settings().num || 0, v => { Store.putItem({ ...Store.settings(), num: v }); V.pages.forEach(p => { const e = p.sheet && $('.tx', p.sheet); if (e) e.val = null; }); V.layout(); Doc.sync(); Panel.refresh(); draw(); }, '번호 모양'), V.pages.some(p => p.txt) && [h('h3', {}, '글 노트의 글 크기'), segs([[.85, '작게'], [1, '보통'], [1.2, '크게'], [1.48, '더 크게']], it.ts || 1, v => { it.ts = v; Store.putItem(it); V.layout(); draw(); }, '글 노트의 글 크기')], h('h3', {}, '노트 모양'), papers(it.kind, it.paper || 'line', k => set({ paper: k }), it.gap),
      !['none', 'staff'].includes(it.paper) && [h('h3', {}, '간격'), segs([[.8, '좁게'], [1, '보통'], [1.3, '넓게']], it.gap || 1, g => set({ gap: g }), '간격')],
      [['ml', '왼쪽 노트'], ['mr', '오른쪽 노트']].map(([s, n]) => [h('h3', {}, n), segs([[0, '없음'], [.32, '좁게'], [.5, '보통'], [.8, '넓게'], [1, '쪽만큼']], near(s), r => { V.setMargin(s, !!r, Math.round(pw * r)); draw(); }, n)]));
    draw(); const r = e.currentTarget.getBoundingClientRect(); pop.style.left = clamp(r.right - pop.offsetWidth, 8, innerWidth - pop.offsetWidth - 8) + 'px';
  }
  function help() {
    modal('사용법', h('dl', { class: 'help' }, [['사진과 영상', '열어 둔 자료에서 위의 ‘미디어’를 누르거나, 넣을 자리를 길게 누르거나, 끌어다 놓거나, 붙여넣습니다. 넘기기에서 누르면 옮기고 크기를 바꿉니다. 사진 위에는 펜으로 쓸 수 있습니다. 유튜브는 주소를 넣습니다. 홈의 추가에서 고른 사진은 여러 장이 한 자료가 됩니다.'], ['키와 송폼', '악보나 악보 사진을 길게 눌러 ‘키와 송폼’을 누릅니다. 작은 창이 떠서 악보를 넘겨 보며 적습니다. 창은 머리를 잡아 옮기고, 동그라미로 접어 둡니다. 같은 구간을 이어 넣으면 x2가 됩니다. 악보 위에 적힌 표시는 끌어서 옮기고, 누르면 고칩니다.'], ['회의록과 업무일지', '안건(업무)마다 이야기, 정한 것, 할 일을 한 흐름으로 이어 적습니다. 빈 줄에서 줄을 바꾸면 다음 칸으로 넘어갑니다. 업무일지는 앞 일지에서 남은 일을 가져올 수 있습니다.'], ['기한과 캘린더', '글을 쓰면서 ‘기한’을 누르면 그 줄에 마감일이나 기간이 붙습니다. 홈이나 노트 위의 ‘캘린더’를 누르면 작은 달력이 뜨고, 적은 일을 누르면 그 자리로 갑니다.'], ['프로토콜', '실험노트에 되풀이해서 쓰는 방법을 적습니다. 실험 기록에서 고르면 재료와 방법 칸 옆에 나란히 보입니다. 이름을 누르면 작은 창으로도 띄웁니다. ‘새 버전’을 만들어도 전에 쓴 버전은 남습니다.'], ['손글씨 끄기', '도구 줄의 ‘손글씨’를 끄면 펜슬로 눌러도 글씨가 써지지 않습니다. 다시 누르면 쓰던 펜으로 돌아옵니다.'], ['최근 노트', '노트 위의 ‘최근’(휴대폰은 더 보기)을 누르면 작은 창에 최근에 연 노트 네 개와 검색칸이 뜹니다. 동그라미로 접어 두고 쓸 수 있습니다.'], ['논문 동시에 보기', '비교표나 여러 개 고르기에서 ‘동시에 보기’를 누르거나, 노트의 더 보기에서 ‘논문과 동시에 보기’를 누릅니다. 화면을 반으로 나눠 따로 넘깁니다. 필기는 왼쪽(휴대폰은 위쪽)에만 되고, ‘바꾸기’로 자리를 바꿉니다.'], ['비교표와 옮길 문장', '논문 카테고리 위에 있습니다. 비교표는 칸을 눌러 고치고 표로 복사합니다. 칸을 고칠 때 ‘발췌 불러오기’로 그 논문에서 고른 문장을 넣습니다. ‘EndNote용 복사’는 문장 뒤에 {Ahn, 2022}처럼 붙입니다. 그 문헌이 EndNote에 있으면 워드의 EndNote가 인용으로 바꿉니다.'], ['악보 그리기', '악보 사진을 길게 눌러 ‘악보 그리기’를 누르면 큰 창에서 음표를 놓거나 펜으로 씁니다. 두 손가락으로 키우고 옮깁니다. ‘여러 개 고르기’로 다른 사진과 쪽을 이어서 고칩니다.'], ['콘티', '홈의 악보에서 ‘새 콘티’를 누르고 곡을 고릅니다. 손잡이를 끌어 순서를 바꾸고, 곡을 누르면 이번 콘티에서만 키와 송폼을 바꿉니다. 한 부의 PDF로 저장하거나 공유합니다.'], ['논문 가져오기', '‘미디어 › 논문에서 가져오기’에서 논문을 고르면 작은 창이 뜹니다. 문장을 발췌하거나 그림을 캡처해 노트에 넣고, 넣은 것을 누르면 논문의 그 자리가 열립니다. 창은 두 편까지 띄우고, 옮기고 키우고 동그라미로 접어 둘 수 있습니다.'], ['실험 묶음', '정리 페이지 맨 위의 ‘다시 시도’나 ‘다음 단계’를 누르면 1차, 2차로 묶입니다. 이미 있는 기록은 목록에서 길게 눌러 여러 개 고르고 ‘묶기’를 누릅니다.'], ['Tab과 기호', '글을 쓸 때 나오는 줄에서 Tab을 누르면 하위로 내려가고 번호와 글머리 모양이 바뀝니다. 세 번 내린 뒤 한 번 더 누르면 맨 앞으로 돌아옵니다. 번호 모양은 ‘노트’에서 고릅니다. ‘기호’에는 단위, 수학, 그리스 문자, 화살표가 있습니다.'], ['쓰기', '펜슬로 쓰고 손가락으로 넘깁니다. 펜슬이 없으면 더 보기에서 ‘손가락으로도 쓰기’를 켭니다. 펜이나 형광펜으로 긋고 떼지 않은 채 잠깐 멈추면 직선이 되고, 그대로 움직이면 끝점이 따라옵니다. 색 줄 끝의 ＋에서 색 코드로 내 색을 넣습니다.'], ['정리 페이지', '노트 맨 위에 정리 칸의 글, 옮길 문장, 메모와 캡처가 한 장으로 모입니다. 그 자리에서 바로 고칠 수 있고, 더 보기의 ‘정리 페이지’에서 켜고 끕니다.'], ['글쓰기', '줄 앞에 [] 를 치면 체크리스트, - 는 글머리, 1. 은 번호, # ## ### 은 제목1·2·3, > 는 인용이 됩니다. 빈 줄에 / 를 치면 목록에서 고릅니다. 글을 쓰는 동안 나오는 단추로도 바꿉니다. ‘글씨’에서 제목 크기와 글씨 색을 고르고, 색은 줄마다 정해집니다.'], ['글자', '글자 도구로 빈 곳을 누르면 그 자리에 글을 씁니다. 쓰는 동안 위의 손잡이로 옮기고 오른쪽 끝을 끌어 너비를 바꿉니다. PDF에서는 낱말을 누르거나 문장을 끌어서 고릅니다.'], ['제스처', '두 손가락으로 톡 치면 되돌리기, 세 손가락은 다시 하기입니다. 펜으로 글씨 위를 문지르면 지워지고, 둘러싸고 잠깐 멈추면 골라집니다. 더 보기의 ‘제스처’에서 하나씩 끌 수 있습니다. 쓰던 도구를 다시 누르면 넘기기로 돌아갑니다.' + (window.nativeNote ? ' 애플펜슬을 두 번 톡톡 치면 지우개, 다시 치면 쓰던 도구가 됩니다.' : '')], ['단어 세기', '같은 단어를 또 담으면 활용형이 달라도, 다른 논문이어도 한 단어로 모아 몇 번 담았는지 셉니다. 이미 단어장에 보낸 단어도 다시 보낼 단어로 돌아옵니다.'], ['표지', '위의 ‘노트’나 목록의 ⋯에서 ‘표지’를 누르면 사진, 글씨, 손글씨로 표지를 만듭니다.'], ['목차 만들기', '올가미로 손글씨나 글 상자를 고르고 ‘목차’를 누릅니다. 글은 넣을 부분을 선택하고 나오는 줄에서 ‘목차’를 누릅니다. 글 노트의 제목1·2·3은 저절로 들어갑니다. 정리 칸의 ‘목차’와 쪽 번호를 눌러 나오는 창에서 그 자리로 갑니다.'], ['쪽 추가', '맨 아래로 내리면 마지막 쪽 밑에 ‘쪽 추가’가 있습니다. 펜이 먼저인 필기 노트와 글이 먼저인 글 노트 중에 고르고, 두 쪽 모두 글과 손글씨를 쓸 수 있습니다. 사진과 PDF도 쪽으로 불러옵니다. 쪽 끝을 넘은 글·사진·필기는 다음 쪽에 이어지고, PDF로 내보내면 한 쪽씩 나뉩니다. 가운데에 끼우려면 위쪽 노트 단추에서 ‘이 쪽 뒤에 쪽 추가’를 누릅니다. 순서는 그 옆의 ‘쪽 순서’에서 바꿉니다. 추가한 쪽은 더 보기의 ‘쪽 편집’에서 지웁니다.'], ['확대', '두 손가락으로 벌리거나 오므립니다. 오른쪽 아래 단추를 누르면 화면에 다시 맞춥니다.'], ['접기', '접기 도구에서 안 읽을 부분을 끌거나, 두 손가락으로 위아래를 짚고 꼬집습니다. 여러 쪽에 걸쳐도 됩니다. 접은 곳을 누르면 펴지고, 옆의 ‘접기’를 누르면 다시 접힙니다.'], ['노트', '위쪽 노트 단추에서 줄·도트·모눈·민노트를 고르고, PDF 왼쪽과 오른쪽 너비를 정합니다. PDF와 이어진 한 장이라 선을 걸쳐 그을 수 있습니다.'], ['모르는 단어', '글자 도구로 단어를 톡 누르고 ‘단어 담기’를 누르면 그 문장과 함께 정리 칸의 ‘단어’에 모입니다. ‘AI로 뜻·예문 채우기’에서 요청문을 복사해 쓰는 AI에 묻고, 받은 답을 붙여넣으면 뜻과 예문이 채워집니다. 그다음 ‘단어장으로 보내기’로 복사해 나의 단어장에 붙여넣습니다. 여러 자료의 단어는 설정의 ‘모은 단어’에서 월별이나 날짜별로 봅니다. 단어를 누르면 문장과 예문이 펼쳐집니다.'], ['나만의 카테고리', '설정의 ‘카테고리 편집’에서 실험노트, 임상노트처럼 쓰임에 맞는 카테고리를 만들고, 정리 칸에 적을 항목과 과·교수처럼 골라 넣을 정보도 정합니다. 자주 쓰는 답을 미리 적어 두면 눌러서 고르고, 하나·여러 개·숫자 가운데 고르는 방법도 정합니다. 만든 뒤에는 그 정보나 달별로 묶어 봅니다.'], ['통계', '직접 만든 카테고리에 기록이 두 개 이상 모이면 위에 통계가 보입니다. 과별, 실험 종류별로 세고, 막대를 누르면 그 기록만 모아 봅니다.'], ['음표', '악보에서 음표 도구를 고르고 오선을 누르면 놓입니다. 놓은 것은 끌어서 옮기고, 누르면 높이와 꼬리를 고치거나 점을 붙입니다. 이어진 음표는 뒤 음을 끌면 그 음만 움직입니다. 이음줄은 음표를 누르면 다음 음표와 이어지고, 끌면 끈 데까지 그어집니다.'], ['여러 개를 한꺼번에', '홈에서 자료를 길게 누르면 고르기가 켜집니다. 이어서 다른 자료를 누르면 함께 골라지고, 카테고리 옮기기, 주제 정하기, EndNote로 내보내기, 삭제를 한 번에 합니다. ‘해제’를 누르면 고르기가 끝납니다.'], ['기출문제', '위쪽 OMR 단추나 작은 창을 누르면 답안지가 열립니다. 시험지를 누르면 다시 작은 창으로 줄고, 작은 창은 끌어 옮길 수 있습니다. 번호를 누르면 다시 볼 문제로 표시합니다. ‘문항 설정’에서 배점과 모두 고르기·주관식 문항을 정합니다. 끝낸 뒤 정답을 넣으면 채점됩니다.'], ['PDF 캡처', '올가미(자유형이나 사각형)로 PDF의 표나 그림을 두르고 ‘메모에 붙이기’를 누르면 옆 노트에 메모로 붙습니다. ‘캡처 복사’를 누르면 다른 메모의 ⋯에서 ‘캡처 붙여넣기’로 넣습니다. 다른 자료의 메모에도 됩니다.'], ['메모 글자 크기', '메모의 ⋯를 누르면 색과 글자 크기를 정합니다. 글자 크기는 모든 메모에 함께 적용됩니다.'], ['연결', '연결 도구로 두 곳을 차례로 누릅니다. 처음 자리를 누른 뒤 서재로 나가 다른 자료를 열어도 이어집니다. 표시는 끌어서 옮기고, 같은 자료 안에서는 이어진 곳까지 연한 선이 보입니다. 누른 표시만 움직이고, 바로 옆의 글 상자와 손글씨는 설명으로 보아 함께 움직입니다. 올가미로 골라 ‘연결에 묶기’를 누르면 직접 정할 수 있습니다. 표시를 길게 누르면 자리를 다시 고르거나 따로 움직이게 합니다.'], ['옮길 문장', '글자 도구로 문장을 고르면 쪽수와 함께 모입니다. 서지에 시작 쪽이 있으면 실제 학술지 쪽 번호로 적힙니다.'], ['메모에 글씨 쓰기', '메모 칸에 펜슬로 쓰면 아이패드의 손글씨 입력이 글자로 바꿔 줍니다(설정 ▸ Apple Pencil에서 켠 경우).']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])));
  }

  async function start() {
    V.init(); Lib.init(); Media.init(); Exam.init(); Metro.init(); Cal.init(); Quick.init(); V.openItem = (id, to) => open(Store.items.get(id), to); V.showPanel = t => { if (!$('#reader').classList.contains('nopanel')) Panel.go(t); }; V.onpage = page; V.ontool = bar; V.askPage = askPage; V.askOrder = orderDlg;
    V.onchange = k => { undoState(); Panel.changed(k); if (k !== 'ink') Doc.changed(); }; V.onopen = undoState;
    $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || !pref.get('panel', true));
    const on = (i, f) => { $('#' + i).onclick = f; }; on('bback', shut); on('bundo', () => V.undo()); on('bredo', () => V.redo()); on('bpanel', () => { Panel.flush(); Doc.settle(); Panel.toggle(); }); on('bmoreR', more); on('bpage', gotoDlg); on('goback', V.goBack); on('lcancel', V.cancelLink); on('bzin', () => V.zoom(1.25)); on('bzout', () => V.zoom(.8)); on('bfit', e => e.currentTarget.dataset.do === 'mode' ? V.fitMode() : V.fit()); on('bnote', noteBox); on('pclose', () => Panel.toggle(false)); V.onview = zoomInfo;
    addEventListener('keydown', e => {
      if ($('#reader').hidden || $('dialog[open]')) return; const typing = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName), k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z' && !typing) { e.preventDefault(); e.shiftKey ? V.redo() : V.undo(); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { V.cancelLink(); V.hidePop(); return; } if (V.it?.turn ? ['PageDown', 'ArrowRight', 'ArrowDown', ' '].includes(e.key) : e.key === 'ArrowRight') { e.preventDefault(); V.turn(1); } else if (V.it?.turn ? ['PageUp', 'ArrowLeft', 'ArrowUp'].includes(e.key) : e.key === 'ArrowLeft') { e.preventDefault(); V.turn(-1); }
    });
    addEventListener('pagehide', () => { Doc.flush(); Panel.flush(); });
    const at = pref.get('at', null); await Promise.race([Store.init(), sleep(400)]); Lib.render(); const it = at && Store.items.get(at.i); if (it && !it.del && shown().includes(spaceOf(it.kind))) open(it, at.p ? { p: at.p, y: at.y } : null);
    await Promise.all([PM.init(), AI.init(), Exp.init()]); if (V.it && !document.activeElement?.closest?.('#panel')) Panel.open(V.it); Lib.render();
  }
  return { start, open, bar, title, page, help, papers, pageKind, penOpts };
})();
