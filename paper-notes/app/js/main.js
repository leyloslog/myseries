'use strict';
const App = (() => {
  const TOOLS = [['hand', '넘기기'], ['pen', '펜'], ['marker', '형광펜'], ['eraser', '지우개'], ['lasso', '올가미'], ['text', '글자 고르기'], ['note', '메모'], ['link', '연결'], ['fold', '접기']];
  const HINT = { lasso: '글씨를 둘러 그리면 옮기거나 지울 수 있습니다', text: '문장을 끌어 고르면 밑줄·메모·옮길 문장·번역', note: '메모를 놓을 자리를 누르세요', link: '시작할 자리를 누르고, 이어서 갈 곳을 누르세요', fold: '접을 부분을 위아래로 끌거나 두 손가락으로 꼬집으세요', hand: '' };
  const savePens = () => pref.set('pens', V.pen);
  function setTool(t) { if (V.tool !== t) V.hidePop(); V.tool = t; pref.set('tool', t); V.cancelLink(); bar(); }
  const sw = (cs, cur, f) => h('div', { class: 'sw' }, cs.map(c => h('button', { type: 'button', 'aria-label': '색 ' + c, 'aria-pressed': c === cur, style: '--c:' + c, onclick: () => { f(c); savePens(); bar(); } })));
  const ws = (a, cur, f) => h('div', { class: 'ws' }, a.map((w, i) => h('button', { type: 'button', 'aria-label': `굵기 ${i + 1}`, 'aria-pressed': w === cur, onclick: () => { f(w); savePens(); bar(); } }, h('i', { style: `--w:${4 + i * 4}px` }))));
  const seg = (a, cur, f) => h('div', { class: 'seg' }, a.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': v === cur, onclick: () => { f(v); savePens(); bar(); } }, n)));
  function opts() {
    const p = V.pen;
    if (V.tool === 'pen') return [sw(PENS, p.pen.c, c => { p.pen.c = c; }), ws([.7, 1.1, 1.8, 3], p.pen.w, w => { p.pen.w = w; }), seg([['p', '만년필'], ['b', '볼펜']], p.pen.k, k => { p.pen.k = k; })];
    if (V.tool === 'marker') return [sw(HILITES, p.marker.c, c => { p.marker.c = c; }), seg([[false, '형광'], [true, '밑줄']], p.marker.u, u => { p.marker.u = u; if (u) p.marker.snap = true; }), seg([[true, '글자에 맞춤'], [false, '자유롭게']], p.marker.snap, s => { p.marker.snap = s; if (!s) p.marker.u = false; }), !p.marker.snap && ws([8, 12, 18], p.marker.w, w => { p.marker.w = w; })];
    if (V.tool === 'eraser') return [seg([[false, '획 전체'], [true, '지나간 곳만']], p.eraser.part, v => { p.eraser.part = v; }), ws([5, 8, 16], p.eraser.r, r => { p.eraser.r = r; })];
    return HINT[V.tool] ? h('span', { class: 'hint' }, h('b', {}, TOOLS.find(t => t[0] === V.tool)[1]), ' ', HINT[V.tool]) : null;
  }
  function bar() {
    fill($('#tools'), TOOLS.map(([t, n]) => { const b = ibtn(n, t, () => setTool(t), 'tool'); b.setAttribute('aria-pressed', V.tool === t); return b; }));
    fill($('#opts'), opts()); const f = $('#bfinger'), on = V.finger ?? !V.penSeen; f.setAttribute('aria-pressed', on); f.title = on ? '손가락으로도 쓰기: 켬' : '손가락으로도 쓰기: 끔';
    $('#bml').setAttribute('aria-pressed', !!V.ml); $('#bmr').setAttribute('aria-pressed', !!V.mr); $('#sc').dataset.tool = V.tool;
  }
  const title = () => { $('#rtitle').textContent = V.it ? titleOf(V.it) : ''; };
  function page() { const p = V.cur; if (!V.it || !p) return; const n = V.pdf?.numPages || V.pages.length; $('#bpage').textContent = p.n ? `${V.it.first ? V.label(p.key) + '쪽 (' : ''}${p.n}/${n}${V.it.first ? ')' : ''}` : '빈 쪽'; Panel.page(); }

  let opening;
  async function open(it, to) {
    if (!it) return toast('그 자료는 서재에 없습니다'); if (V.it) leave();
    it.op = Date.now(); if (!it.op1) { it.op1 = it.op; if (it.hasPdf && ['안 읽음', '연습 전'].includes(it.st)) it.st = TYPES[it.kind].st[1]; } Store.putItem(it);
    $('#library').hidden = true; $('#reader').hidden = false; V.sel = null; const my = opening = {}; pref.set('at', { i: it.id, ...(to || {}) });
    V.cur = null; $('#rtitle').textContent = titleOf(it); $('#bpage').textContent = ''; const p = V.open(it, to || (it.pos && { p: it.pos[0], y: it.pos[1] }));
    try { await p; } catch (e) { console.error(e); $('#vload').hidden = false; $('#vload').textContent = e?.name === 'PasswordException' ? '암호가 걸린 PDF라 열 수 없습니다.' : 'PDF를 열지 못했습니다: ' + (e?.message || ''); }
    if (opening !== my || V.it !== it) return; V.cur = null; Panel.open(it); V.layout(); page(); bar();
    if (!V.pdf && !it.blanks?.length) add($('#vload'), [h('br'), btn('PDF 넣기', () => Lib.attach(it), 'primary')]);
    $('#goback').hidden = !V.back.length;
  }
  function leave() { const w = V.it && V.where(); if (V.it) { Panel.close(); if (w) { V.it.pos = [w.p, Math.round(w.y)]; Store.putItem(V.it); } } }
  async function shut() { opening = null; document.activeElement?.blur?.(); leave(); V.back = []; V.cancelLink(); await V.close(); pref.set('at', null); $('#reader').hidden = true; $('#library').hidden = false; Lib.render(); }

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
    const it = V.it, cur = V.cur; const w = (s, n) => ({ label: n, do: () => V.setMargin(s, true, 0) });
    menu(e.currentTarget, [{ label: '필기한 PDF 저장', do: Exp.pdf }, { label: '정리 노트 저장 (글)', do: Exp.notes }, { label: 'EndNote로 내보내기', do: () => Exp.library([it]) }, it.hasPdf && { label: '원본 PDF 저장', do: Exp.original }, '-',
      { label: '이 쪽 뒤에 빈 쪽 넣기', do: () => V.addBlank(cur?.key || '') }, cur && !cur.n && V.pages.length > 1 && { label: '이 빈 쪽 지우기', danger: true, do: async () => { if (!cur.objs.size || await ask('빈 쪽을 지울까요?', '이 쪽에 쓴 필기도 지워지고 되돌릴 수 없습니다.', '지우기', true)) V.delBlank(cur.key); } }, cur && { label: '이 쪽 접기', do: () => V.fold(cur, 0, cur, cur.h) }, { label: '여백 모양과 너비', do: paper }, { label: it.hasPdf ? 'PDF 바꾸기' : 'PDF 넣기', do: async () => { if (!it.hasPdf || await ask('PDF를 바꿀까요?', '필기는 같은 쪽 번호의 같은 자리에 남습니다. 쪽 구성이 다르면 어긋날 수 있습니다.', 'PDF 고르기')) Lib.attach(it); } }, '-', { label: '사용법', do: help }]);
  }
  function paper() {
    const it = V.it, box = h('div'), W = [['좁게', .32], ['보통', .5], ['넓게', .8], ['쪽만큼', 1]], pw = V.pages[0]?.w || 595;
    const draw = () => fill(box, h('h3', {}, '종이'), h('div', { class: 'kinds' }, Object.entries(PAPERS).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': k === (it.paper || 'line'), onclick: () => { it.paper = k; Store.putItem(it); V.layout(); draw(); } }, n))), [['ml', '왼쪽 여백'], ['mr', '오른쪽 여백']].map(([s, n]) => [h('h3', {}, n), h('div', { class: 'kinds' }, h('button', { type: 'button', 'aria-pressed': !V[s], onclick: () => { V.setMargin(s, false); draw(); } }, '없음'), W.map(([x, r]) => h('button', { type: 'button', 'aria-pressed': V[s] === Math.round(pw * r), onclick: () => { V.setMargin(s, true, Math.round(pw * r)); draw(); } }, x)))]), h('p', { class: 'dim' }, '여백을 없애도 거기에 쓴 필기는 남아 있고, 다시 켜면 보입니다.')); draw(); modal('여백', box);
  }
  function help() {
    modal('사용법', h('dl', { class: 'help' }, [['쓰기', '펜슬로 쓰고 손가락으로 넘깁니다. 펜슬이 없으면 손 모양 단추를 켜 손가락으로 씁니다. 선 끝에서 잠깐 멈추면 직선이 됩니다.'], ['확대', '두 손가락으로 벌리거나 오므립니다. 두 손가락으로 톡 치면 되돌리기, 세 손가락은 다시 하기입니다.'], ['접기', '접기 도구에서 안 읽을 부분을 끌거나, 두 손가락으로 위아래를 짚고 꼬집습니다. 여러 쪽에 걸쳐도 됩니다. 접힌 띠를 누르면 펴집니다.'], ['여백', '위쪽 단추로 PDF 왼쪽·오른쪽에 공책을 켭니다. PDF와 이어진 한 장이라 선을 걸쳐 그을 수 있습니다.'], ['연결', '연결 도구로 두 곳을 차례로 누릅니다. 처음 자리를 누른 뒤 서재로 나가 다른 자료를 열어도 이어집니다.'], ['옮길 문장', '글자 도구로 문장을 고르면 쪽수와 함께 모입니다. 서지에 시작 쪽이 있으면 실제 학술지 쪽 번호로 적힙니다.'], ['메모에 글씨 쓰기', '메모 칸에 펜슬로 쓰면 아이패드의 손글씨 입력이 글자로 바꿔 줍니다(설정 ▸ Apple Pencil에서 켠 경우).']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])));
  }

  async function start() {
    V.init(); Lib.init(); V.openItem = (id, to) => open(Store.items.get(id), to); V.showPanel = t => { if (!$('#reader').classList.contains('nopanel')) Panel.go(t); }; V.onpage = page; V.ontool = bar;
    const undoState = () => { $('#bundo').disabled = !V.undoS.length; $('#bredo').disabled = !V.redoS.length; }; V.onchange = k => { undoState(); Panel.changed(k); }; V.onopen = undoState;
    $('#reader').classList.toggle('nopanel', !pref.get('panel', innerWidth > 1000));
    const on = (i, f) => { $('#' + i).onclick = f; }; on('bback', shut); on('bundo', () => V.undo()); on('bredo', () => V.redo()); on('bpanel', () => Panel.toggle()); on('bmoreR', more); on('bpage', gotoDlg); on('goback', V.goBack); on('lcancel', V.cancelLink); on('bzin', () => V.zoom(1.25)); on('bzout', () => V.zoom(.8)); on('bfit', V.fit);
    on('bml', () => V.setMargin('ml', !V.ml)); on('bmr', () => V.setMargin('mr', !V.mr)); on('bfinger', () => { V.finger = !(V.finger ?? !V.penSeen); pref.set('finger', V.finger); bar(); toast(V.finger ? '손가락으로도 씁니다. 두 손가락으로 넘깁니다.' : '손가락은 넘기기에만 씁니다'); });
    addEventListener('keydown', e => {
      if ($('#reader').hidden || $('dialog[open]')) return; const typing = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName), k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z' && !typing) { e.preventDefault(); e.shiftKey ? V.redo() : V.undo(); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { V.cancelLink(); V.hidePop(); return; } if (V.it?.turn ? ['PageDown', 'ArrowRight', 'ArrowDown', ' '].includes(e.key) : e.key === 'ArrowRight') { e.preventDefault(); V.turn(1); } else if (V.it?.turn ? ['PageUp', 'ArrowLeft', 'ArrowUp'].includes(e.key) : e.key === 'ArrowLeft') { e.preventDefault(); V.turn(-1); }
    });
    addEventListener('pagehide', () => { Panel.flush(); });
    const at = pref.get('at', null); await Promise.race([Store.init(), sleep(400)]); Lib.render(); const it = at && Store.items.get(at.i); if (it && !it.del) open(it, at.p ? { p: at.p, y: at.y } : null);
    await Promise.all([PM.init(), AI.init(), Exp.init()]); $('#bpm').hidden = !PM.on(); if (V.it && !document.activeElement?.closest?.('#panel')) Panel.open(V.it); Lib.render();
  }
  return { start, open, bar, title, page, help };
})();
