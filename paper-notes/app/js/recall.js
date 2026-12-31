'use strict';
// 백지학습: 외운 쪽을 접어 두고 빈 쪽에 떠올려 쓴 다음, 원본과 나란히 놓고 견준다.
// 백지는 blanks의 k:'rec'이고 of(외운 쪽들), d(날짜), no(몇 번째)를 적어 둔다. 노트에 남아 있어 전에 쓴 것과 견줄 수 있다.
const Recall = (() => {
  const full = p => [...p.objs.values()].filter(o => o.t === 'f' && !o.o && o.y0 <= 1 && o.y1 >= p.h - 1), day = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  function start() {
    const c = V.cur?.rec ? V.page(V.cur.rec.of[0]) : V.cur, all = V.pages.filter(p => !p.rec); if (!c || !all.length) return; let k = 'one';
    const box = h('div'), draw = () => fill(box, all.length > 1 && segs([['one', $t('이 쪽만')], ['all', $t('노트 전체')]], k, v => { k = v; draw(); }, $t('외운 쪽')), h('p', { class: 'dim' }, $t('외운 쪽은 접히고, 바로 아래에 백지가 생깁니다. 떠올려 쓴 뒤 ‘원본과 비교’를 누르세요.'))); draw();
    const d = modal($t('백지학습'), box, [btn($t('취소'), () => d.done()), btn($t('시작'), () => { d.done(); begin(k === 'all' ? all : [c]); }, 'primary')]);
  }
  function begin(l) {
    const of = l.map(p => p.key), no = 1 + Math.max(0, ...V.pages.filter(p => p.rec && p.rec.of.join() === of.join()).map(p => p.rec.no)), last = V.pages.filter(p => p.rec && p.rec.of.join() === of.join()).at(-1) || l.at(-1), w = l[0].w > l[0].h ? 842 : 595;
    const q = V.insert(last, { w, h: w === 595 ? 842 : 595, k: 'rec', of, d: today(), no }), now = of.map(V.page).filter(Boolean);
    V.apply(now.filter(p => !full(p).length).map(p => { const o = V.make(p, { t: 'f', y0: 0, y1: p.h, o: 0 }); return { p, id: o.id, b: null, a: o }; }), false); V.goto({ p: q.key, y: 0 }); App.tool('pen');
  }
  const unfold = p => V.apply(p.rec.of.map(V.page).filter(Boolean).flatMap(q => full(q).map(o => ({ p: q, id: o.id, b: o, a: null }))), false);
  async function compare(p) {
    const it = V.it, r = p.rec, of = r.of.map(V.page).filter(Boolean), A = h('div', { class: 'rcol' }), B = h('div', { class: 'rcol' });
    const d = modal($t('원본과 비교'), h('div', { class: 'rcmp' }, h('section', {}, h('h3', {}, $t('원본')), A), h('section', {}, h('h3', {}, $t('내가 쓴 것')), B)), [btn($t('이 백지 지우기'), async () => { if (!await ask($t('이 백지를 지울까요?'), $t('여기에 떠올려 쓴 것이 지워지고 되돌릴 수 없습니다.'), $t('지우기'), true) || V.it !== it) return; d.done(); unfold(p); V.delBlank(p.key); }), btn($t('원본 펴 두기'), () => { d.done(); unfold(p); V.goto({ p: p.key, y: 0 }); }, 'primary')]); d.classList.add('wide', 'tall');
    if (!of.length) fill(A, h('p', { class: 'dim' }, $t('원본 쪽이 지워졌습니다'))); const w = Math.round(Math.min(1400, Math.max(700, A.clientWidth * 2)));
    B.append(await V.picture(p, w)); for (const q of of) { if (!d.isConnected || V.it !== it) return; A.append(await V.picture(q, w)); }
  }
  function draw(p) {
    $$('.rcb', p.over).forEach(e => e.remove()); if (!p.rec || p.all) return;
    p.over.append(h('div', { class: 'rcb', style: `top:${V.mapY(p, 0) + 8}px;left:${V.ml * V.z + 10}px;width:${p.w * V.z - 20}px` }, h('span', {}, $t('백지 {0}차', p.rec.no) + ' · ' + day(p.rec.d)), h('button', { type: 'button', onclick: () => compare(p) }, $t('원본과 비교'))));
  }
  return { start, begin, compare, draw };
})();
