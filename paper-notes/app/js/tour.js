'use strict';
// 사용법: 글로 읽지 않고 연습 노트에서 하나씩 눌러 보며 익힌다. 누를 곳에 테두리를 두르고, 해내면 다음으로 넘어간다.
// 걸음 하나는 { t 할 말, at 누를 곳(없으면 종이), b 시작할 때의 값, ok 해냈는지 }. 마친 것은 설정의 tour에 남아 여러 기기에서 같다.
const Tour = (() => {
  const n = (...t) => V.all(...t).length, ink = k => V.all('s').filter(x => (x.o.k === 'h') === (k === 'h')).length, tool = t => `#tools [data-t=${t}]`, sgl = () => Song.list(V.it)[0], recs = () => Blocks.parse(V.it.f?.[flowOf(V.it.kind)[0]]).filter(b => b.v.trim()), pop = () => !$('#pop').hidden && !!$('#pop .acts');
  const sheet = (kind, o, title) => { const i = newItem(kind, { title }); Object.assign(i, { sample: 2, blanks: [{ id: uid(), after: '', w: 595, h: 842 }], ...o }); Store.putItem(i); return i; };
  const menuOf = (group, name) => () => $$('.menu button').find(b => b.textContent.trim() === name) || $(tool(group)) || $('#g' + group);

  const LIST = [
    { k: 'paper', ic: 'paper', on: 'paper', make: async () => { const i = newItem('paper', { title: $t('연습 논문') }); i.sample = 2; await Store.putPDF(i, await Sample.make()); V.pen.text.w = false; return i; }, steps: [
      { t: $t('‘글자’를 누르세요.'), at: () => $(tool('text')), ok: () => V.tool === 'text' },
      { t: $t('문장을 끌어서 고르세요. 낱말 하나는 누르기만 해도 골라집니다.'), ok: pop },
      { t: $t('색을 누르면 형광펜이 칠해집니다.'), at: () => pop() && $('#pop .sw'), b: () => n('m'), ok: b => n('m') > b },
      { t: $t('다른 문장을 고르고 ‘메모’를 누르세요. 옆 노트에 메모가 이어집니다.'), b: () => n('n'), ok: b => n('n') > b },
      { t: $t('‘펜’을 누르세요.'), at: () => $(tool('pen')), ok: () => V.tool === 'pen' },
      { t: $t('문장에서 옆 노트까지 선을 그어 보세요. 종이 한 장처럼 이어집니다.'), b: () => ink(), ok: b => ink() > b },
      { t: $t('‘되돌리기’를 누르세요. 두 손가락으로 톡 쳐도 됩니다.'), at: '#bundo', ok: () => V.redoS.length > 0 },
      { t: $t('‘정리’를 누르세요. 요약과 서지를 적고 비교표로 모읍니다.'), at: '#bpanel', b: () => Panel.toggle(false), ok: () => !$('#reader').classList.contains('nopanel') }] },
    { k: 'study', ic: 'book', on: 'study', make: () => sheet('note', { doc: 0, ml: 0, mr: 0 }, $t('연습 노트')), text: $t('세포 호흡\n미토콘드리아에서 ATP를 만든다.'), steps: [
      { t: $t('‘펜’을 누르세요.'), at: () => $(tool('pen')), ok: () => V.tool === 'pen' },
      { t: $t('빈 곳에 아무 글자나 써 보세요.'), b: () => ink(), ok: b => ink() > b },
      { t: $t('‘형광펜’을 누르고, 쓴 글자 위를 칠하세요.'), at: () => V.tool !== 'marker' && $(tool('marker')), b: () => ink('h'), ok: b => ink('h') > b },
      { t: $t('‘도구’에서 ‘테이프’를 고르세요.'), at: menuOf('more', $t('테이프')), ok: () => V.tool === 'tape' },
      { t: $t('외울 곳 위를 옆으로 그어 가리세요.'), b: () => n('c'), ok: b => n('c') > b },
      { t: $t('테이프를 누르면 열립니다. 눌러 보세요.'), at: '.tape', ok: () => V.all('c').some(x => x.o.o) },
      { t: $t('‘노트’를 눌러 종이 모양을 바꿔 보세요.'), at: () => $('.nbox .papers') || $('#bnote'), b: () => V.it.paper, ok: b => V.it.paper !== b }] },
    { k: 'exam', ic: 'omr', on: 'exam', make: async () => { const i = newItem('exam', { title: $t('연습 시험지') }); Object.assign(i, { sample: 2, ex: { c: 5, n: 5, min: 10 } }); await Store.putPDF(i, await Sample.exam()); return i; }, steps: [
      { t: $t('‘OMR’을 누르면 답안지가 열립니다.'), at: '#bomr', ok: () => !$('#omr').hidden },
      { t: $t('▶를 누르면 시간을 잽니다.'), at: '#omr .xp', ok: () => !!V.it.run?.at },
      { t: $t('1번부터 5번까지 답을 고르세요.'), at: '#omr .olist', ok: () => Object.values(V.it.run?.a || {}).filter(Boolean).length > 4 },
      { t: $t('‘끝내기’를 누르세요.'), at: () => $('dialog .primary') || $('#omr .ofoot .btn'), ok: () => !!V.it.run?.end },
      { t: $t('‘정답 넣기’에서 정답을 고르세요. 넣는 대로 채점됩니다.'), at: '#omr .olist', ok: () => Object.values(V.it.key || {}).filter(Boolean).length > 4 },
      { t: $t('‘내 답’을 누르면 맞고 틀린 문항이 보입니다.'), at: '#omr .seg', ok: () => $('#omr .seg [aria-pressed=true]')?.textContent === $t('내 답') }] },
    { k: 'score', ic: 'score', on: 'score', make: () => sheet('score', { paper: 'staff', ml: 0, mr: 0 }, $t('연습 악보')), steps: [
      { t: $t('‘정리’를 누르세요.'), at: '#bpanel', b: () => Panel.toggle(false), ok: () => !$('#reader').classList.contains('nopanel') },
      { t: $t('‘키와 송폼 적기’를 누르세요.'), at: '.sg.add', ok: () => !!$('#songw') },
      { t: $t('곡의 키를 고르세요.'), at: () => $('.menu') || $('#songw .skey'), ok: () => !!sgl()?.key },
      { t: $t('Verse와 Chorus를 차례로 누르세요. 악보 위에 적힙니다.'), at: '#songw .chips', ok: () => sgl()?.f.length > 1 },
      { t: $t('‘레퍼토리에 저장’을 누르세요. 다른 악보와 콘티에서 불러 쓸 수 있습니다.'), at: () => $$('#songw .btn').find(b => b.textContent === $t('레퍼토리에 저장')), ok: () => !!sgl()?.g },
      { t: $t('X를 눌러 창을 닫으세요.'), at: () => $$('#songw header button').at(-1), ok: () => !$('#songw') },
      { t: $t('메트로놈의 ▶를 누르세요.'), at: () => $('#metro .xp') || $('#bmet'), ok: () => Metro.running },
      { t: $t('‘음표’를 누르고 오선 위를 누르세요.'), at: () => V.tool !== 'music' && $(tool('music')), b: () => n('g'), ok: b => n('g') > b }] },
    { k: 'flow', ic: 'people', on: k => flowOf(k), make: k => sheet(k, { doc: 1, ml: 0, mr: 0, blanks: [] }, $t('연습 기록')), steps: [
      { t: $t('첫 줄에 안건이나 업무의 이름을 적으세요.'), at: () => $('#doc .bkl textarea'), ok: () => recs().length > 0 && !$('#doc .bkl textarea')?.matches(':focus') || recs().length > 1 },
      { t: $t('줄을 바꾸면 다음 칸입니다. 이야기한 내용을 적으세요.'), at: '#doc .bkl', ok: () => recs().some(b => b.t === 'p') },
      { t: $t('빈 줄에서 줄을 바꾸며 ‘할 일’ 칸까지 가서 할 일을 적으세요.'), at: '#doc .bkl', ok: () => recs().some(b => b.t === 'todo') },
      { t: $t('할 일 줄에서 ‘기한’을 누르고 날짜를 고르세요.'), at: () => $('.duebox') || $$('.btb button').find(b => b.textContent.includes($t('기한'))), ok: () => recs().some(b => b.d) },
      { t: $t('‘캘린더’를 누르면 기한을 정한 일이 모여 있습니다.'), at: '#bdue', ok: () => !!$('#calw') }] },
    { k: 'lab', ic: 'flask', on: k => labOf(k), any: 1, make: k => { const p = Proto.make(k, null, $t('연습 프로토콜')); p.sample = 2; p.blanks = []; p.f = { pm: $t('- [ ] 완충액 10 mL'), ps: $t('1. 완충액 10 mL를 넣는다\n1. 5분 동안 둔다\n1. 상층액을 옮긴다') }; Store.putItem(p); return p; }, steps: [
      { t: $t('프로토콜에는 되풀이하는 방법을 적어 둡니다. ‘실험 시작’을 누르세요.'), at: '.rgo', ok: () => !!$('.runw') },
      { t: $t('첫 단계를 마쳤다고 표시하세요.'), at: () => $('.runw .rstep .ck'), ok: () => Object.values(V.it.run?.s || {}).some(s => s.d) },
      { t: $t('‘5분’을 누르면 시간을 잽니다.'), at: () => $('.runw .rtm'), ok: () => Object.values(V.it.run?.s || {}).some(s => Object.keys(s.e || {}).length) },
      { t: $t('‘마치고 기록에 넣기’를 누르세요. 한 일이 실험 기록에 남습니다.'), at: () => $$('dialog[open] footer .primary').at(-1), ok: () => !V.it.run && !$('.runw') }] },
    { k: 'case', ic: 'scope', on: k => clinOf(k) && !flowOf(k) && !labOf(k), make: k => sheet(k, { doc: 1, ml: 0, mr: 0, blanks: [] }, ''), steps: [
      { t: $t('제목을 적으세요.'), at: '.dtitle', ok: () => !!V.it.bib?.title && !$('.dtitle').matches(':focus') },
      { t: $t('정보 한 가지를 눌러 고르거나 새로 적으세요. 같은 것끼리 나중에 모아 봅니다.'), at: () => $('.pick') || $('#doc .dprops .pval'), ok: () => propsOf(V.it).some(([k]) => ptext(V.it, k)) },
      { t: $t('아래 칸에 배운 점이나 과정을 적으세요.'), at: '#doc .dsec .bkl', ok: () => Object.values(V.it.f || {}).some(v => Blocks.plain(v).trim()) }] },
  ];
  const kindOf = T => typeof T.on === 'string' ? shown().includes(T.on) && T.on : shown().find(T.on), name = T => T.k === 'flow' ? shown().filter(flowOf).map(k => TYPES[k].name).join(' · ') : SPACES[kindOf(T)].name;
  const did = k => Store.settings().tour?.[k], done = k => { const s = Store.settings(); Store.putItem({ ...s, tour: { ...s.tour, [k]: today() } }); };

  // ───────── 사용법 창: 카테고리마다 하나씩, 마친 것은 체크하고 어둡게
  function open() {
    const box = h('div', { class: 'tours' }, LIST.filter(kindOf).map(T => h('button', { type: 'button', class: 'orow' + (did(T.k) ? ' did' : ''), onclick: () => { m.done(); start(T); } }, icon(SPACES[kindOf(T)].ic || T.ic), h('span', {}, h('b', {}, name(T)), h('small', {}, did(T.k) ? $t('해 봤습니다') : $t('따라 하기 {0}단계', T.steps.length))), icon(did(T.k) ? 'check2' : 'chev'))));
    const m = modal($t('사용법'), [box, h('h3', { class: 'tipsh' }, $t('기능 찾기')), App.tips().map(([a, b]) => h('details', { class: 'tip1' }, h('summary', {}, a), h('p', {}, b)))]); m.classList.add('tall');
  }

  let now = null;
  async function start(T) {
    stop(); const since = Date.now(), k = kindOf(T), me = now = { T, i: -1, since }; Floats.closeAll(); const it = await T.make(k); if (now !== me) return; if (V.it !== it) await App.open(it); if (now !== me || V.it !== it) return stop();
    me.it = it; if (T.text && V.pages[0]) V.add(V.pages[0], { t: 't', x: 60, y: 60, w: 380, h: 60, v: T.text, c: PENS[0], s: 16 }, false); if (V.tool !== 'hand') App.tool('hand'); if (V.pages[0] && !it.doc) V.goto({ p: V.pages[0].key, y: 0 }, false, true); V.undoS = []; V.redoS = [];
    me.ring = h('div', { class: 'tring', hidden: true }); me.card = h('section', { class: 'tcard', role: 'status', 'aria-label': $t('사용법') }); step(); me.t = setInterval(beat, 160);
  }
  function step() { const me = now, S = me.T.steps; if (++me.i >= S.length) return finish(); const s = S[me.i]; me.good = 0; me.b = s.b?.();
    fill(me.card, h('div', { class: 'tch' }, h('small', {}, `${me.i + 1}/${S.length}`), h('i', {}, h('i', { style: `width:${me.i / S.length * 100}%` })), ibtn($t('그만하기'), 'x', () => end($t('여기까지 할까요?')), 'tiny')), h('p', {}, s.t), h('button', { type: 'button', class: 'txt', onclick: step }, $t('건너뛰기'))); beat(); }
  function beat() {
    const me = now; if (!me?.card) return; if (!V.it || V.it !== me.it && !me.T.any) return stop(); const host = $$('dialog[open]').at(-1) || document.body; if (me.card.parentNode !== host) host.append(me.ring, me.card);
    const s = me.T.steps[me.i]; let e = null, ok = false; if (s) { try { const q = typeof s.at === 'function' ? s.at() : s.at && $(s.at); e = q && q.isConnected && q.getClientRects().length ? q : null; ok = s.ok(me.b); } catch { /* 화면이 바뀌는 중 */ } }
    const r = e?.getBoundingClientRect(); me.ring.hidden = !r || me.good; if (r) Object.assign(me.ring.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' });
    me.card.classList.toggle('up', !!r && r.top + r.height / 2 > innerHeight * .55 && r.height < innerHeight * .5); if (ok && !me.good) { me.good = 1; me.card.classList.add('good'); setTimeout(() => { if (now === me) { me.card.classList.remove('good'); step(); } }, 650); }
  }
  function finish() { done(now.T.k); end($t('다 해 봤습니다')); }
  function end(t) { const me = now; me.i = me.T.steps.length; fill(me.card, h('p', {}, h('b', {}, t)), h('div', { class: 'link' }, btn($t('연습한 것 지우기'), () => leave(true)), btn($t('남겨 두기'), () => leave(), 'primary'))); }
  const stop = () => { const me = now; now = null; if (me) { clearInterval(me.t); me.ring?.remove(); me.card?.remove(); } };
  /** 연습 노트와, 연습하면서 생긴 기록과 곡을 지운다 */
  async function leave(wipe) { const me = now; stop(); if (!wipe) return; const gs = (Store.items.get(me.it.id)?.songs || []).map(s => Reper.get(s.g)).filter(s => s && s.at >= me.since), l = Store.live().filter(i => i.id === me.it.id || i.at >= me.since && i.pr?.some(x => x.i === me.it.id)); Floats.closeAll(); $('#bback').click(); await sleep(50); for (const i of [...l, ...gs]) await Store.removeItem(i.id); Lib.render(); }
  return { open, start: k => start(LIST.find(T => T.k === k)), list: () => LIST.filter(kindOf).map(T => T.k), stop, get on() { return !!now; }, get step() { return now?.i ?? -1; } };
})();
