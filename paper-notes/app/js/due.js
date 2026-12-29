'use strict';
// 기한: 글 한 줄의 끝에 붙는 마감일이나 기간. '@2026-12-30' 또는 '@2026-12-28~2026-12-30'으로 저장한다.
// 회의에서 정한 것, 업무일지의 할 일처럼 언제까지인지가 중요한 줄에 단다.
const Due = (() => {
  const RE = /(?:^| )@(\d{4}-\d\d-\d\d)(?:~(\d{4}-\d\d-\d\d))?\s*$/, day = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; }, now = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  /** 줄 끝의 기한을 떼어 낸다: [글, 기한] */
  const cut = s => { const m = RE.exec(s); return m ? [s.slice(0, m.index), m[1] + (m[2] ? '~' + m[2] : '')] : [s, '']; };
  const ends = d => { const [a, z] = d.split('~'); return z ? [a, z] : ['', a]; }, left = (d, t = now()) => day(ends(d)[1]) - t, md = (s, y) => (s.slice(0, 4) !== y ? s.slice(0, 4) + '/' : '') + `${+s.slice(5, 7)}/${+s.slice(8)}`, year = () => String(new Date().getFullYear());
  /** 화면에 적는 말: 12/30까지 · D-1, 12/28 ~ 1/4 · D-6. 끝낸 일이면 남은 날을 뺀다 */
  function say(d, done, t = now(), y = year()) { const [a, z] = ends(d), n = left(d, t); return (a ? `${md(a, y)} ~ ${md(z, y)}` : `${md(z, y)}까지`) + (done ? '' : ' · ' + (a && day(a) > t ? `${day(a) - t}일 뒤 시작` : n > 0 ? 'D-' + n : n === 0 ? '오늘' : `${-n}일 지남`)); }
  if (typeof module !== 'undefined') return { cut, say, left, ends };

  const on = k => !!catOf(k) || k === 'note' || k === 'sem';
  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** 기한을 고르는 작은 창. set은 바뀔 때마다 받는다 */
  function pick(at, cur, set, near) {
    let [a, z] = cur ? ends(cur) : ['', ''], span = !!a; const box = h('div', { class: 'duebox' }), out = () => set(z ? (span && a && a < z ? a + '~' + z : z) : ''), fri = (5 - new Date().getDay() + 7) % 7;
    const date = (label, v, f) => h('label', {}, h('span', {}, label), h('input', { type: 'date', value: v, 'aria-label': label, onchange: e => { f(e.target.value); out(); draw(); } }));
    const draw = () => fill(box, segs([[false, '마감일'], [true, '기간']], span, v => { span = v; if (v && !a) a = today(); if (!v) a = ''; out(); draw(); }, '기한 종류'),
      span ? h('div', { class: 'dd2' }, date('시작', a, v => { a = v; if (z && z < v) z = v; }), date('끝', z, v => { z = v; if (a && v && v < a) a = v; })) : [h('div', { class: 'chips' }, [['오늘', 0], ['내일', 1], ...(fri > 1 ? [['금요일', fri]] : []), ['일주일 뒤', 7]].map(([n, k]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': z === plus(k), onclick: () => { z = plus(k); out(); draw(); } }, n))), date('날짜', z, v => { z = v; })],
      z && h('button', { type: 'button', class: 'dlast', onclick: () => { a = z = ''; span = false; out(); closeMenu(); } }, '기한 빼기'));
    draw(); near ? Sym.pop(at, box, near) : popover(at, box);
  }

  // ───────── 모아 보기. 끝낸 할 일과, 날짜가 지난 '정한 것'은 빼고 센다
  const rowsOf = (i, k, text) => { const l = Blocks.parse(text); return l.map((b, n) => ({ i, k, n, b })).filter(({ b }) => b.d && b.v.trim() && (b.t === 'todo' ? !b.on : left(b.d) >= 0)); };
  const of = i => fieldsOf(i).flatMap(([k]) => rowsOf(i, k, i.f?.[k])), sort = l => l.sort((x, y) => left(x.b.d) - left(y.b.d)), all = sp => sort(Store.live().filter(i => spaceOf(i.kind) === sp).flatMap(of));
  /** 목록의 한 줄 소개에 적는 가장 가까운 기한 */
  const next = i => { const r = sort(of(i))[0], n = r && left(r.b.d); return !r ? '' : n < 0 ? `기한 ${-n}일 지남` : n ? `기한 D-${n}` : '기한 오늘'; };
  function tick(r) { const l = Blocks.parse(r.i.f[r.k]), b = l[r.n]; if (b?.v !== r.b.v) return false; b.on = true; r.i.f[r.k] = Blocks.text(l); Store.putItem(r.i); return true; }
  async function open(sp) {
    const box = h('div', { class: 'duel' }); let pages = []; const G = [[n => n < 0, '지난 것'], [n => n === 0, '오늘'], [n => n > 0 && n <= 7, '일주일 안'], [n => n > 7, '그 뒤']];
    const line = r => h('div', { class: 'duer' }, r.b.t === 'todo' && r.k ? h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': 'false', 'aria-label': r.b.v + ' 끝냄', onclick: () => { if (tick(r)) toast('끝낸 일로 표시했습니다', ['되돌리기', () => { const l = Blocks.parse(r.i.f[r.k]); if (l[r.n]?.v === r.b.v) { l[r.n].on = false; r.i.f[r.k] = Blocks.text(l); Store.putItem(r.i); } if (box.isConnected) draw(); }]); draw(); } }) : h('i', {}),
      h('button', { type: 'button', onclick: () => { m.done(); App.open(r.i, r.p ? { p: r.p, y: 0 } : { p: 'doc', y: 0 }); } }, h('b', {}, r.b.v), h('small', {}, `${say(r.b.d)} · ${titleOf(r.i)}`)));
    const draw = () => { const l = sort([...all(sp), ...pages]); fill(box, !l.length && h('p', { class: 'empty' }, '남은 기한이 없습니다.'), G.map(([f, n]) => { const a = l.filter(r => f(left(r.b.d))); return a.length > 0 && h('section', {}, h('h3', {}, n), a.map(line)); })); };
    const m = modal(`${SPACES[sp].name} 기한`, box, [], () => Lib.render()); draw();
    // 글 노트에 적은 기한은 필기와 함께 저장되어 있어, 창을 연 뒤에 읽어 온다
    for (const i of Store.live().filter(i => spaceOf(i.kind) === sp && i.blanks?.some(b => b.k === 'text'))) { const add = []; for (const [k, d] of await Store.readAnn(i.id)) if (k.startsWith('a~')) for (const o of d.o || []) if (o.t === 'b' && !o.x1 && o.v) add.push(...rowsOf(i, '', o.v).map(r => ({ ...r, p: k.split('~')[1] }))); if (!box.isConnected) return; if (add.length) { pages.push(...add); draw(); } }
  }
  const chip = sp => { const n = catOf(sp) ? all(sp).length : 0; return n > 0 && hchip('cal', '기한', n, () => open(sp)); };
  return { cut, say, left, ends, on, pick, next, open, chip, all };
})();
if (typeof module !== 'undefined') module.exports = Due;
