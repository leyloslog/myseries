'use strict';
// 최근 노트: 최근에 연 노트 네 개와 검색칸을 작은 창으로 띄워 두고, 눌러서 바로 연다.
const Quick = (() => {
  let win = null, q, box, t; const N = 4;
  const all = () => Store.live().filter(i => TYPES[i.kind] && shown().includes(spaceOf(i.kind)) && !(i.id === V.it?.id && !$('#reader').hidden)).sort((a, b) => (b.op || 0) - (a.op || 0) || b.at - a.at);
  const list = () => { const w = q.value.trim().toLowerCase(); return w ? all().filter(i => w.split(/\s+/).every(x => Lib.hay(i).includes(x))).slice(0, 40) : all().filter(i => i.op).slice(0, N); };
  async function go(i) { q.value = ''; document.activeElement?.blur?.(); if (Floats.NAR()) win?.min(true); await App.open(i); draw(); }
  const pic = i => { const e = h('i', { class: 'qpic' }, icon(SPACES[spaceOf(i.kind)].ic)), put = u => u && fill(e, h('img', { src: u, alt: '' })); i.cv?.u ? put(i.cv.u) : Store.misc.get('misc', 'thumb|' + i.id).then(put, () => {}); return e; };
  function draw() {
    if (!win) return; const l = list(), w = q.value.trim();
    fill(box, l.map(i => h('button', { type: 'button', class: 'orow', data: { id: i.id }, onclick: () => go(i) }, pic(i), h('span', {}, h('b', {}, titleOf(i)), h('small', {}, [SPACES[spaceOf(i.kind)].name, Bib.byline(i.bib)].filter(Boolean).join(' · '))))), !l.length && h('p', { class: 'empty' }, w ? '맞는 노트가 없습니다.' : '최근에 연 다른 노트가 없습니다.'));
  }
  const mark = () => $('#bquick').classList.toggle('on', !!win);
  /** 같은 단추를 다시 누르면 닫힌다 */
  function open() {
    if (win) return win.small ? win.min(false) : win.close(); q = h('input', { type: 'search', id: 'qkq', placeholder: '제목, 저자, 내용 검색', 'aria-label': '노트 찾기', oninput: draw, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { const i = q.value.trim() && list()[0]; if (i) go(i); } } }); box = h('div', { class: 'qkl' });
    win = Floats.open({ id: 'quickw', key: 'quickw', label: '최근 노트', home: true, min: [240, 200], size: () => Floats.NAR() ? [innerWidth - 24, 370] : [300, 370], body: [h('div', { class: 'qks' }, q), h('div', { class: 'fbody' }, box)], onclose: () => { win = null; mark(); } }); win.title('최근 노트', [icon('recent'), h('small', {}, '최근')]); draw(); mark();
  }
  function init() { $('#bquick').onclick = open; Store.onchange(() => { if (win) { clearTimeout(t); t = setTimeout(draw, 250); } }); }
  return { open, init, draw };
})();
