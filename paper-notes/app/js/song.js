'use strict';
// 악보의 키와 송폼(벌스 1 → 코러스 → 벌스 2 → 브릿지). 정리 칸에서 적고, 악보 위의 흐름 줄을 누르면 그 자리로 간다.
const Song = (() => {
  const PARTS = ['인트로', '벌스', '프리코러스', '코러스', '간주', '브릿지', '아웃트로'], KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap(k => [k, k + 'm']);
  const parts = it => it.form || [], bare = n => n.replace(/\s*\d+$/, '');
  /** 벌스를 두 번째 넣으면 벌스 1, 벌스 2가 된다. 코러스는 같은 이름으로 되풀이한다 */
  function added(l, n) {
    l = l.map(x => ({ ...x })); if (n !== '벌스') { const old = l.find(x => x.n === n && x.p); return [...l, { id: uid(), n, ...(old && { p: old.p, y: old.y }) }]; }
    const same = l.filter(x => bare(x.n) === n); if (same.length === 1 && same[0].n === n) same[0].n = n + ' 1'; const k = Math.max(0, ...same.map(x => +(/\d+$/.exec(x.n)?.[0] || 1))); return [...l, { id: uid(), n: same.length ? `${n} ${k + 1}` : n }];
  }
  const text = it => parts(it).map(x => x.n + (x.t ? ` (${x.t})` : '')).join(' → ');
  const save = (it, l) => { it.form = l; Store.putItem(it); bar(); };
  const here = x => { const w = V.where(); return { ...x, p: w.p, y: Math.max(0, Math.round(w.y)) }; };
  const spot = x => x.p && V.page(x.p) ? V.name(V.page(x.p)) : '';

  function panel(it, redo) {
    const l = parts(it), set = n => { save(it, n); redo(); }, own = h('input', { id: 'sown', placeholder: '직접 적기 (예: 태그)', enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) put(); } }), put = () => { if (own.value.trim()) set(added(l, own.value.trim())); else own.focus(); };
    const edit = (x, ch) => { const n = parts(it).map(q => q.id === x.id ? { ...q, ...ch } : q); save(it, n); };
    const key = h('input', { id: 'skey', list: 'skeys', value: it.bib?.key || '', placeholder: '예: G, Am', autocapitalize: 'characters', spellcheck: false, oninput: e => { (it.bib ||= Bib.blank()).key = e.target.value.trim(); bar(); }, onchange: () => Store.putItem(it) });
    return h('section', { class: 'song' }, h('h3', {}, '키와 송폼'), h('label', { class: 'bl' }, h('span', {}, '키'), key), h('datalist', { id: 'skeys' }, KEYS.map(k => h('option', { value: k }))),
      l.length > 0 && h('ol', { class: 'form' }, l.map((x, i) => h('li', {}, h('b', {}, i + 1), h('div', {}, h('input', { value: x.n, 'aria-label': `${i + 1}번째 이름`, onchange: e => { e.target.value.trim() ? edit(x, { n: e.target.value.trim() }) : e.target.value = x.n; } }), h('input', { class: 'sn', value: x.t || '', placeholder: i ? '메모' : '메모 (예: 2번 반복, 키 올림)', 'aria-label': `${x.n} 메모`, onchange: e => edit(x, { t: e.target.value.trim() }) })),
        h('button', { type: 'button', class: 'at' + (spot(x) ? '' : ' none'), 'aria-label': `${x.n} 자리`, onclick: e => spots(e.currentTarget, it, x, redo) }, spot(x) || '자리'),
        h('button', { type: 'button', class: 'ib tiny', 'aria-label': `${x.n} 더 보기`, onclick: e => menu(e.currentTarget, [i > 0 && { label: '위로', do: () => set(l.map((q, j) => j === i - 1 ? l[i] : j === i ? l[i - 1] : q)) }, i < l.length - 1 && { label: '아래로', do: () => set(l.map((q, j) => j === i + 1 ? l[i] : j === i ? l[i + 1] : q)) }, { label: '한 번 더 넣기', do: () => set([...l.slice(0, i + 1), { ...x, id: uid() }, ...l.slice(i + 1)]) }, '-', { label: '빼기', do: () => set(l.filter(q => q !== x)) }]) }, icon('more'))))),
      h('div', { class: 'chips' }, PARTS.map(n => h('button', { type: 'button', class: 'chip', onclick: () => set(added(l, n)) }, n))), h('div', { class: 'inline' }, own, btn('넣기', put)),
      l.length > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !it.noflow, onchange: e => { it.noflow = e.target.checked ? 0 : 1; Store.putItem(it); bar(); } }), '악보 위에 곡의 흐름 보이기'));
  }
  // 이름이 같은 구간은 자리도 같다
  const spots = (at, it, x, redo) => { const f = q => { save(it, parts(it).map(o => o.id === x.id ? q : o.n === x.n && !o.p && q.p ? { ...o, p: q.p, y: q.y } : o)); redo?.(); }; menu(at, [spot(x) && { label: '그 자리로 가기', do: () => go(it, x) }, { label: '지금 보는 곳으로 정하기', do: () => { f(here(x)); toast(`${x.n}: ${V.name(V.page(V.where().p))}의 지금 보는 곳`); } }, x.p && { label: '자리 빼기', do: () => { const { p, y, ...r } = x; f(r); } }]); };
  let now = '';
  function go(it, x) { now = x.id; if (innerWidth <= 1000) Panel.toggle(false); V.goto({ p: x.p, y: Math.max(0, x.y - 4) }, true); bar(); }
  // 악보 위의 흐름 줄. 도구 줄 아래에 따로 한 줄을 써서 악보를 가리지 않는다
  function bar() {
    const e = $('#flow'), it = V.it, show = it?.kind === 'score' && !it.noflow && (parts(it).length || it.bib?.key); const was = e.hidden; e.hidden = !show; if (was !== e.hidden && it) requestAnimationFrame(() => V.it && V.layout()); if (!show) return;
    fill(e, it.bib?.key && h('b', {}, it.bib.key), parts(it).map((x, i) => [i > 0 && h('i', { 'aria-hidden': 'true' }, '→'), h('button', { type: 'button', 'aria-current': x.id === now ? 'true' : null, onclick: ev => spot(x) ? go(it, x) : spots(ev.currentTarget, it, x) }, x.n, x.t && h('small', {}, x.t))]));
    const c = $('[aria-current]', e); if (c) e.scrollLeft = c.offsetLeft - e.clientWidth / 2 + c.offsetWidth / 2;
  }
  return { panel, bar, text, added, parts };
})();
if (typeof module !== 'undefined') module.exports = Song;
