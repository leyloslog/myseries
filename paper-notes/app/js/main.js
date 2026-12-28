'use strict';
const App = (() => {
  const TOOLS = [['hand', '넘기기'], ['pen', '펜', 1], ['marker', '형광펜'], ['eraser', '지우개'], ['lasso', '올가미'], ['text', '글자', 1], ['note', '메모'], ['link', '연결'], ['fold', '접기']];
  const HINT = { lasso: '글씨를 둘러 그리세요', text: '낱말은 톡, 문장은 끌기', note: '메모를 놓을 자리를 누르세요', link: '시작할 자리와 갈 곳을 차례로 누르세요', fold: '접을 부분을 위아래로 끄세요', hand: '' };
  const savePens = () => pref.set('pens', V.pen);
  function setTool(t) { Exam.small(); if (innerWidth <= 1000) Panel.toggle(false); if (V.tool !== t) V.hidePop(); V.tool = t; pref.set('tool', t); V.cancelLink(); bar(); }
  const sw = (cs, cur, f) => h('div', { class: 'sw' }, cs.map(c => h('button', { type: 'button', 'aria-label': '색 ' + c, 'aria-pressed': c === cur, style: '--c:' + c, onclick: () => { f(c); savePens(); bar(); } })));
  const ws = (a, cur, f) => h('div', { class: 'ws' }, a.map((w, i) => h('button', { type: 'button', 'aria-label': `굵기 ${i + 1}`, 'aria-pressed': w === cur, onclick: () => { f(w); savePens(); bar(); } }, h('i', { style: `--w:${4 + i * 4}px` }))));
  const seg = (a, cur, f) => segs(a, cur, v => { f(v); savePens(); bar(); });
  const hidden = t => !!V.it && !!TYPES[V.it.kind].hide?.includes(t); // 이 자료에 필요 없는 도구
  function opts() {
    const p = V.pen;
    if (V.tool === 'pen') return [sw(PENS, p.pen.c, c => { p.pen.c = c; }), ws([.7, 1.1, 1.8, 3], p.pen.w, w => { p.pen.w = w; }), seg([['p', '만년필'], ['b', '볼펜']], p.pen.k, k => { p.pen.k = k; })];
    if (V.tool === 'marker') { const free = hidden('text') || !p.marker.snap; return [sw(HILITES, p.marker.c, c => { p.marker.c = c; }), !hidden('text') && seg([['h', '형광'], ['u', '밑줄'], ['f', '자유롭게']], free ? 'f' : p.marker.u ? 'u' : 'h', k => { p.marker.snap = k !== 'f'; p.marker.u = k === 'u'; }), free && ws([8, 12, 18], p.marker.w, w => { p.marker.w = w; })]; }
    if (V.tool === 'eraser') return [seg([[false, '획 전체'], [true, '지나간 곳만']], p.eraser.part, v => { p.eraser.part = v; }), ws([5, 8, 16], p.eraser.r, r => { p.eraser.r = r; })];
    return HINT[V.tool] ? h('span', { class: 'hint' }, HINT[V.tool]) : null;
  }
  function bar() {
    if (hidden(V.tool)) V.tool = 'hand';
    fill($('#tools'), TOOLS.map(([t, n, gap]) => hidden(t) ? null : [gap && h('i', { class: 'tgap' }), h('button', { type: 'button', class: 'tool', 'aria-pressed': V.tool === t, onclick: () => setTool(t) }, icon(t), h('span', {}, n))]));
    fill($('#opts'), opts()); $('#opts').classList.toggle('tip', !!$('#opts .hint')); $('#sc').dataset.tool = V.tool; zoomInfo(); Exam.sync();
  }
  // 맞춤에서 벗어나면 배율을 보여 주고, 누르면 언제든 제자리로 돌아온다
  function zoomInfo() {
    if (!V.it || !V.pages.length) return; const s = V.fitState(), b = $('#bfit');
    b.textContent = s.off ? (innerWidth <= 640 ? '화면에 맞추기' : s.pct + '%') : s.both ? (s.mode === 'page' ? '노트까지 보기' : '본문만 보기') : '맞춤';
    $('#zoombar').hidden = innerWidth <= 640 && !s.off && !s.both; b.dataset.do = !s.off && s.both ? 'mode' : 'fit';
  }
  const title = () => { $('#rtitle').textContent = V.it ? titleOf(V.it) : ''; };
  function page() { const p = V.cur; if (!V.it || !p) return; const n = V.pdf?.numPages || V.pages.length; $('#bpage').textContent = p.n ? `${V.it.first ? V.label(p.key) + '쪽 (' : ''}${p.n}/${n}${V.it.first ? ')' : ''}` : '빈 쪽'; Panel.page(); }

  let opening;
  async function open(it, to) {
    if (!it) return toast('그 자료는 서재에 없습니다'); if (V.it) leave();
    it.op = Date.now(); if (!it.op1) { it.op1 = it.op; if (it.hasPdf && ['안 읽음', '연습 전'].includes(it.st)) it.st = TYPES[it.kind].st[1]; } Store.putItem(it);
    closeMenu(); $('#library').hidden = true; $('#reader').hidden = false; $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || !pref.get('panel', true)); V.sel = null; const my = opening = {}; pref.set('at', { i: it.id, ...(to || {}) });
    V.cur = null; $('#rtitle').textContent = titleOf(it); $('#bpage').textContent = ''; const p = V.open(it, to || (it.pos && { p: it.pos[0], y: it.pos[1] }));
    try { await p; } catch (e) { console.error(e); $('#vload').hidden = false; $('#vload').textContent = e?.name === 'PasswordException' ? '암호가 걸린 PDF라 열 수 없습니다.' : 'PDF를 열지 못했습니다: ' + (e?.message || ''); }
    if (opening !== my || V.it !== it) return; V.cur = null; Exam.enter(); Panel.open(it); V.layout(); page(); bar();
    if (!V.pdf && !it.blanks?.length) add($('#vload'), [h('br'), btn('PDF 넣기', () => Lib.attach(it), 'primary')]);
    $('#goback').hidden = !V.back.length;
  }
  function leave() { const w = V.it && V.where(); if (V.it) { Exam.leave(); Panel.close(); if (w) { V.it.pos = [w.p, Math.round(w.y)]; Store.putItem(V.it); } } }
  async function shut() { closeMenu(); $('#toast').hidden = true; opening = null; document.activeElement?.blur?.(); leave(); V.back = []; V.cancelLink(); await V.close(); pref.set('at', null); $('#reader').hidden = true; $('#library').hidden = false; Lib.render(); }

  function gotoDlg() {
    const i = h('input', { type: 'number', id: 'gp', inputMode: 'numeric', placeholder: 'PDF 쪽 번호', min: 1, max: V.pdf?.numPages || V.pages.length }), go = () => { const p = V.pdf ? V.page('p' + i.value) : V.pages[i.value - 1]; if (!p) return toast('없는 쪽입니다'); m.done(); V.goto({ p: p.key, y: 0 }, true); };
    const q = h('input', { type: 'search', id: 'fq', placeholder: '이 자료에서 글자 찾기' }), out = h('div', { class: 'found' }), find = async () => {
      const w = q.value.trim().toLowerCase(); if (w.length < 2 || !V.pdf) return; fill(out, h('p', { class: 'dim' }, '찾는 중')); const hits = [], it = V.it;
      for (let n = 1; n <= V.pdf.numPages && hits.length < 200; n++) { for (const l of await V.lines(n)) { const k = l.s.toLowerCase().indexOf(w); if (k >= 0) hits.push([n, l, k]); } if (V.it !== it) return; }
      fill(out, !hits.length && h('p', { class: 'empty' }, '없습니다'), hits.map(([n, l, k]) => h('button', { type: 'button', onclick: () => { m.done(); V.jump('p' + n, l.y, l.x + 20); } }, h('small', {}, V.label('p' + n) + '쪽'), h('span', {}, l.s.slice(Math.max(0, k - 30), k), h('mark', {}, l.s.substr(k, w.length)), l.s.slice(k + w.length, k + 60)))));
    };
    i.onkeydown = e => { if (e.key === 'Enter') go(); }; q.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) find(); };
    const m = modal('쪽 이동과 찾기', [h('div', { class: 'inline' }, i, btn('이동', go, 'primary')), V.pdf && h('div', { class: 'inline' }, q, btn('찾기', find)), out]);
  }
  function more(e) {
    Exam.small();
    if (innerWidth <= 1000) Panel.toggle(false);
    const it = V.it, cur = V.cur, T = TYPES[it.kind], fin = V.finger ?? !V.penSeen;
    menu(e.currentTarget, [{ label: '손가락으로도 쓰기', on: fin, do: () => { V.finger = !fin; pref.set('finger', V.finger); toast(V.finger ? '손가락으로도 씁니다. 두 손가락으로 넘깁니다.' : '손가락은 넘기기에만 씁니다'); } }, '-',
      { label: '필기한 PDF 저장', do: Exp.pdf }, { label: '정리 노트 저장 (글)', do: Exp.notes }, T.cite && { label: 'EndNote로 내보내기', do: () => Exp.library([it]) }, it.hasPdf && { label: '원본 PDF 저장', do: Exp.original }, '-',
      { label: '이 쪽 뒤에 빈 쪽 넣기', do: () => V.addBlank(cur?.key || '') }, cur && !cur.n && V.pages.length > 1 && { label: '이 빈 쪽 지우기', do: async () => { if (!cur.objs.size || await ask('빈 쪽을 지울까요?', '이 쪽에 쓴 필기도 지워지고 되돌릴 수 없습니다.', '지우기', true)) V.delBlank(cur.key); } }, cur && !hidden('fold') && { label: '이 쪽 접기', do: () => V.fold(cur, 0, cur, cur.h) }, { label: it.hasPdf ? 'PDF 바꾸기' : 'PDF 넣기', do: async () => { if (!it.hasPdf || await ask('PDF를 바꿀까요?', '필기는 같은 쪽 번호의 같은 자리에 남습니다. 쪽 구성이 다르면 어긋날 수 있습니다.', 'PDF 고르기')) Lib.attach(it); } }, '-', { label: '설정', do: settings }, { label: '사용법', do: help }]);
  }
  // 설정은 계정에 저장되어 다른 기기에도 똑같이 적용된다
  function settings() {
    const box = h('div'), save = o => { Store.putItem({ ...Store.settings(), ...o }); draw(); if (V.it) V.layout(); Lib.render(); };
    const draw = () => { const on = shown(), n = s => Store.live().filter(i => SPACES[s].kinds.includes(i.kind)).length; fill(box,
      h('h3', {}, '홈 화면에 보이기'), PARTS.map(s => { const y = on.includes(s); return toggle(SPACES[s].name, y, () => save({ hide: PARTS.filter(x => x === s ? y : !on.includes(x)) }), `자료 ${n(s)}개${y ? '' : ' · 숨김'}`, y && on.length === 1); }),
      h('p', { class: 'dim' }, '끄면 홈 화면의 메뉴와 목록에서만 사라집니다. 자료와 필기는 지워지지 않고, 다시 켜면 그대로 보입니다. 하나는 켜 두어야 합니다.'),
      h('h3', {}, '메모 글자 크기'), segs([['s', '작게'], ['m', '보통'], ['l', '크게']], Store.settings().memo || 'm', v => save({ memo: v }), '메모 글자 크기')); };
    draw(); modal('설정', box);
  }

  // 노트: 종이 모양, 줄 간격, 좌우 너비
  const papers = (kind, cur, f, gap = 1) => h('div', { class: 'papers' }, Object.entries(PAPERS).filter(([k]) => k !== 'staff' && kind !== 'score' || kind === 'score' && k !== 'grid').map(([k, n]) => h('button', { type: 'button', 'aria-pressed': k === cur, onclick: () => f(k) }, h('i', { style: 'background:' + V.paperCSS(k, .55, gap).replace('none', '') + ';background-color:#fff' }), n)));
  function noteBox(e) {
    const box = h('div', { class: 'nbox' }), pop = popover(e.currentTarget, box); if (!pop) return; Panel.toggle(false, true); Exam.small(); // 창이 겹치지 않게 정리 칸은 닫는다
    const it = V.it, W = [.32, .5, .8, 1], pw = V.pages[0]?.w || 595, near = s => !V[s] ? 0 : W.reduce((a, r) => Math.abs(pw * r - V[s]) < Math.abs(pw * a - V[s]) ? r : a);
    const set = o => { Object.assign(it, o); Store.putItem(it); pref.set('paper.' + it.kind, { paper: it.paper, gap: it.gap }); V.layout(); draw(); };
    const draw = () => fill(box, h('h3', {}, '노트 모양'), papers(it.kind, it.paper || 'line', k => set({ paper: k }), it.gap),
      !['none', 'staff'].includes(it.paper) && [h('h3', {}, '간격'), segs([[.8, '좁게'], [1, '보통'], [1.3, '넓게']], it.gap || 1, g => set({ gap: g }), '간격')],
      [['ml', '왼쪽 노트'], ['mr', '오른쪽 노트']].map(([s, n]) => [h('h3', {}, n), segs([[0, '없음'], [.32, '좁게'], [.5, '보통'], [.8, '넓게'], [1, '쪽만큼']], near(s), r => { V.setMargin(s, !!r, Math.round(pw * r)); draw(); }, n)]));
    draw(); const r = e.currentTarget.getBoundingClientRect(); pop.style.left = clamp(r.right - pop.offsetWidth, 8, innerWidth - pop.offsetWidth - 8) + 'px';
  }
  function help() {
    modal('사용법', h('dl', { class: 'help' }, [['쓰기', '펜슬로 쓰고 손가락으로 넘깁니다. 펜슬이 없으면 더 보기에서 ‘손가락으로도 쓰기’를 켭니다. 선 끝에서 잠깐 멈추면 직선이 됩니다.'], ['확대', '두 손가락으로 벌리거나 오므립니다. 오른쪽 아래 단추를 누르면 화면에 다시 맞춥니다. 두 손가락으로 톡 치면 되돌리기, 세 손가락은 다시 하기입니다.'], ['접기', '접기 도구에서 안 읽을 부분을 끌거나, 두 손가락으로 위아래를 짚고 꼬집습니다. 여러 쪽에 걸쳐도 됩니다. 접은 곳을 누르면 펴지고, 옆의 ‘접기’를 누르면 다시 접힙니다.'], ['노트', '위쪽 노트 단추에서 줄·도트·모눈·민노트를 고르고, PDF 왼쪽과 오른쪽 너비를 정합니다. PDF와 이어진 한 장이라 선을 걸쳐 그을 수 있습니다.'], ['모르는 단어', '글자 도구로 단어를 톡 누르고 ‘단어 담기’를 누르면 그 문장과 함께 정리 칸의 ‘단어’에 모입니다. ‘AI로 뜻·예문 채우기’에서 요청문을 복사해 쓰는 AI에 묻고, 받은 답을 붙여넣으면 뜻과 예문이 채워집니다. 그다음 ‘단어장으로 보내기’로 복사해 나의 단어장에 붙여넣습니다. 여러 자료의 단어는 홈 화면의 ‘모은 단어’에서 한꺼번에 봅니다.'], ['기출문제', '위쪽 OMR 단추나 작은 창을 누르면 답안지가 열립니다. 시험지를 누르면 다시 작은 창으로 줄고, 작은 창은 끌어 옮길 수 있습니다. 번호를 누르면 다시 볼 문제로 표시합니다. ‘문항 설정’에서 배점과 모두 고르기·주관식 문항을 정합니다. 끝낸 뒤 정답을 넣으면 채점됩니다.'], ['연결', '연결 도구로 두 곳을 차례로 누릅니다. 처음 자리를 누른 뒤 서재로 나가 다른 자료를 열어도 이어집니다.'], ['옮길 문장', '글자 도구로 문장을 고르면 쪽수와 함께 모입니다. 서지에 시작 쪽이 있으면 실제 학술지 쪽 번호로 적힙니다.'], ['메모에 글씨 쓰기', '메모 칸에 펜슬로 쓰면 아이패드의 손글씨 입력이 글자로 바꿔 줍니다(설정 ▸ Apple Pencil에서 켠 경우).']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])));
  }

  async function start() {
    V.init(); Lib.init(); Exam.init(); V.openItem = (id, to) => open(Store.items.get(id), to); V.showPanel = t => { if (!$('#reader').classList.contains('nopanel')) Panel.go(t); }; V.onpage = page; V.ontool = bar;
    const undoState = () => { $('#bundo').disabled = !V.undoS.length; $('#bredo').disabled = !V.redoS.length; }; V.onchange = k => { undoState(); Panel.changed(k); }; V.onopen = undoState;
    $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || !pref.get('panel', true));
    const on = (i, f) => { $('#' + i).onclick = f; }; on('bback', shut); on('bundo', () => V.undo()); on('bredo', () => V.redo()); on('bpanel', () => Panel.toggle()); on('bmoreR', more); on('bpage', gotoDlg); on('goback', V.goBack); on('lcancel', V.cancelLink); on('bzin', () => V.zoom(1.25)); on('bzout', () => V.zoom(.8)); on('bfit', e => e.currentTarget.dataset.do === 'mode' ? V.fitMode() : V.fit()); on('bnote', noteBox); on('pclose', () => Panel.toggle(false)); V.onview = zoomInfo;
    addEventListener('keydown', e => {
      if ($('#reader').hidden || $('dialog[open]')) return; const typing = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName), k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z' && !typing) { e.preventDefault(); e.shiftKey ? V.redo() : V.undo(); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { V.cancelLink(); V.hidePop(); return; } if (V.it?.turn ? ['PageDown', 'ArrowRight', 'ArrowDown', ' '].includes(e.key) : e.key === 'ArrowRight') { e.preventDefault(); V.turn(1); } else if (V.it?.turn ? ['PageUp', 'ArrowLeft', 'ArrowUp'].includes(e.key) : e.key === 'ArrowLeft') { e.preventDefault(); V.turn(-1); }
    });
    addEventListener('pagehide', () => { Panel.flush(); });
    const at = pref.get('at', null); await Promise.race([Store.init(), sleep(400)]); Lib.render(); const it = at && Store.items.get(at.i); if (it && !it.del && shown().includes(spaceOf(it.kind))) open(it, at.p ? { p: at.p, y: at.y } : null);
    await Promise.all([PM.init(), AI.init(), Exp.init()]); if (V.it && !document.activeElement?.closest?.('#panel')) Panel.open(V.it); Lib.render();
  }
  return { start, open, bar, title, page, help, papers, settings };
})();
