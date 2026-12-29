'use strict';
// 악보마다의 키와 송폼(Verse 1 → Chorus → Verse 2 → Bridge). 한 자료에 악보가 여러 개면 악보마다 따로 적는다.
// 자료의 songs = [{ id, t 곡 이름, key, f: [{ id, n, t 메모, p, y }], p 시작 쪽, at: [[쪽, 사진]], x, y 표시 자리 }]
// 적은 것은 악보의 첫 쪽(사진 악보는 사진 바로 위)에 표시되고, PDF로 내보낼 때도 그대로 들어간다.
const Song = (() => {
  const PARTS = ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Interlude', 'Bridge', 'Tag', 'Outro'], KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap(k => [k, k + 'm']);
  const OLD = { 인트로: 'Intro', 벌스: 'Verse', 프리코러스: 'Pre-Chorus', 코러스: 'Chorus', 간주: 'Interlude', 브릿지: 'Bridge', 태그: 'Tag', 아웃트로: 'Outro' }, bare = n => n.replace(/\s*\d+$/, ''), en = n => OLD[bare(n)] ? OLD[bare(n)] + n.slice(bare(n).length) : n;
  /** 자료의 악보들. 예전에 자료 하나에 적어 둔 키와 송폼은 첫 악보의 것으로 읽는다 */
  const list = it => it.songs || (it.form?.length || it.bib?.key ? [{ id: 'first', key: it.bib?.key || '', f: (it.form || []).map(x => ({ ...x, n: en(x.n) })) }] : []);
  const save = (it, l) => { it.songs = l; delete it.form; (it.bib ||= Bib.blank()).key = [...new Set(l.map(s => s.key).filter(Boolean))].join(', '); Store.putItem(it); if (V.it === it) { V.pages.forEach(p => p.over && draw(p)); bar(); } };
  /** Verse를 두 번째 넣으면 Verse 1, Verse 2가 된다. Chorus는 같은 이름으로 되풀이한다 */
  function added(l, n) {
    l = l.map(x => ({ ...x })); if (n !== 'Verse') { const old = l.find(x => x.n === n && x.p); return [...l, { id: uid(), n, ...(old && { p: old.p, y: old.y }) }]; }
    const same = l.filter(x => bare(x.n) === n); if (same.length === 1 && same[0].n === n) same[0].n = n + ' 1'; const k = Math.max(0, ...same.map(x => +(/\d+$/.exec(x.n)?.[0] || 1))); return [...l, { id: uid(), n: same.length ? `${n} ${k + 1}` : n }];
  }
  const flow = f => (f || []).map(x => x.n + (x.t ? ` (${x.t})` : '')).join(' → ');
  const text = it => list(it).map(s => [s.t, s.key, flow(s.f)].filter(Boolean).join(' · ')).join('\n  - ');
  if (typeof module !== 'undefined') return { added, flow, text, list, en };

  // ───────── 악보가 놓인 자리
  const home = s => { const k = s.at?.[0]?.[0] || s.p, p = k && V.page(k), o = p && s.at?.[0]?.[1] && p.objs.get(s.at[0][1]); return { p: p || V.pages[0], o, lost: !!k && !p || !!s.at?.[0]?.[1] && !o }; };
  const sorted = it => list(it).map(s => ({ s, ...home(s) })).filter(q => q.p).sort((a, b) => a.p.i - b.p.i || (a.o?.y || 0) - (b.o?.y || 0) || (a.o?.x || 0) - (b.o?.x || 0));
  /** 지금 보는 쪽의 악보. 보고 있는 자리보다 앞에서 시작한 것 가운데 마지막 */
  function now(it) { const w = V.where(), p = w && V.page(w.p); if (!p) return null; let r = null; for (const q of sorted(it)) if (q.p.i < p.i || q.p === p && (!q.o || q.o.y <= Math.max(0, w.y) + 160 || !r)) r = q.s; return r; }
  /** 악보 하나가 차지하는 쪽: 고른 사진이나 쪽이 있으면 그것, 없으면 시작 쪽부터 다음 악보 앞까지 */
  function pages(it, s) {
    if (s.at?.length) return s.at.map(([k, o]) => { const p = V.page(k), q = p && o && p.objs.get(o); return p && (!o || q) && { p, o: q || null }; }).filter(Boolean);
    const l = sorted(it), a = l.find(q => q.s.id === s.id)?.p.i ?? 0, z = l.find(q => q.p.i > a)?.p.i ?? V.pages.length; return V.pages.slice(a, z).map(p => ({ p, o: null }));
  }
  const name = (it, s) => s.t || (list(it).length > 1 ? V.it === it && home(s).p ? V.name(home(s).p) + ' 악보' : `${titleOf(it)} ${list(it).indexOf(s) + 1}` : titleOf(it));

  // ───────── 악보 위의 표시. 화면과 PDF가 같은 그림을 쓴다
  const arts = new Map();
  function art(s, W) {
    if (!s.key && !s.f?.length) return null; const id = JSON.stringify([s.key, s.f?.map(x => [x.n, x.t]), Math.round(W)]); if (arts.has(id)) return arts.get(id);
    const K = 3, c = document.createElement('canvas'), g = c.getContext('2d'), F = (z, b) => `${b} ${z}px "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`, w = (t, f) => { g.font = f; return g.measureText(t).width; }, A = F(12, 700), B = F(9.5, 500), L = 19, out = []; let x = 4, y = 0, R = 0;
    if (s.key) { const n = w(s.key, A) + 14; out.push(['key', s.key, 0, 0, n]); x = R = n + 7; }
    (s.f || []).forEach((q, i) => { const n = w(q.n, A), m = q.t ? w(q.t, B) + 4 : 0, a = i ? 15 : 0; if (x + a + n + m > W - 5 && x > 4) { x = 4; y += L; } else if (a) { out.push(['arr', '→', x + 1, y]); x += a; } out.push(['n', q.n, x, y]); if (q.t) out.push(['t', q.t, x + n + 4, y]); x += n + m; R = Math.max(R, x + 5); x += 3; });
    const H = y + L; W = Math.min(W, R); c.width = Math.ceil(W * K); c.height = Math.ceil(H * K); g.scale(K, K); g.fillStyle = '#ffffffeb'; g.beginPath(); g.roundRect(0, 0, W, H, 5); g.fill(); g.textBaseline = 'middle';
    for (const [k, t, X, Y, n] of out) { if (k === 'key') { g.fillStyle = '#000'; g.beginPath(); g.roundRect(X, Y, n, L, 9.5); g.fill(); g.fillStyle = '#fff'; g.font = A; g.fillText(t, X + 7, Y + L / 2 + .5); } else { g.fillStyle = k === 'n' ? '#000' : k === 't' ? '#48484a' : '#8e8e93'; g.font = k === 't' ? B : k === 'n' ? A : F(11, 400); g.fillText(t, X, Y + L / 2 + .5); } }
    const r = { url: c.toDataURL('image/png'), w: W, h: H }; if (document.fonts?.status === 'loaded') arts.set(id, r); return r;
  }
  /** 이 쪽에서 시작하는 악보들의 표시: [{ s, x, y, w, h, url }] */
  const tags = p => V.it?.kind !== 'score' ? [] : list(V.it).map(s => { const q = home(s); if (q.p !== p) return null; const a = art(s, (q.o ? Math.max(120, q.o.w) : p.w - 16)); if (!a) return null; const x = q.o ? q.o.x + (s.x ?? 0) : s.x ?? 8, y = q.o ? q.o.y + (s.y ?? -a.h - 3) : s.y ?? 6; return { s, ...a, x: clamp(x, 0, Math.max(0, p.w - 24)), y: clamp(y, 1, p.h - a.h) }; }).filter(Boolean);
  function draw(p) {
    $$('.stag', p.over).forEach(e => e.remove());
    for (const t of tags(p)) {
      const e = h('button', { type: 'button', class: 'stag', 'aria-label': `키와 송폼: ${[t.s.key, flow(t.s.f)].filter(Boolean).join(', ')}`, style: `left:${(V.ml + t.x) * V.z}px;top:${V.mapY(p, t.y)}px;width:${t.w * V.z}px;height:${t.h * V.z}px` }, h('img', { src: t.url, alt: '' })); let d = null; p.over.append(e);
      e.addEventListener('touchstart', q => q.preventDefault(), { passive: false });
      e.addEventListener('pointerdown', q => { q.preventDefault(); q.stopPropagation(); e.setPointerCapture(q.pointerId); d = { x: q.clientX, y: q.clientY }; });
      e.addEventListener('pointermove', q => { if (!d) return; const X = q.clientX - d.x, Y = q.clientY - d.y; if (d.go || Math.hypot(X, Y) > 6) { d.go = [X / V.z, Y / V.z]; e.style.transform = `translate(${X}px,${Y}px)`; } });
      e.addEventListener('pointerup', () => { const g = d; d = null; if (!g) return; if (!g.go) return dlg(V.it, t.s.id); const o = home(t.s).o, nx = clamp(t.x + g.go[0], 0, p.w - 24), ny = clamp(t.y + g.go[1], 1, p.h - t.h); save(V.it, list(V.it).map(s => s.id === t.s.id ? { ...s, x: +(nx - (o?.x || 0)).toFixed(1), y: +(ny - (o?.y || 0)).toFixed(1) } : s)); });
      e.addEventListener('pointercancel', () => { d = null; e.style.transform = ''; });
    }
  }
  async function paint(g, p) { for (const t of tags(p)) { const m = await Media.load(t.url); if (m) g.drawImage(m, t.x, t.y, t.w, t.h); } }

  // ───────── 적는 칸. s는 악보 하나, set은 바뀐 것을 받는다. 콘티에서도 같은 칸을 쓴다
  const here = x => { const w = V.where(); return { ...x, p: w.p, y: Math.max(0, Math.round(w.y)) }; }, spot = x => x.p && V.it && V.page(x.p) ? V.name(V.page(x.p)) : '';
  function editor(s, set, { place, name: ph, more } = {}) {
    const box = h('div', { class: 'song' }), put = ch => { s = { ...s, ...ch }; set(s); }, go = ch => { put(ch); draw(); };
    const draw = () => {
      const l = s.f || [], own = h('input', { placeholder: '직접 적기 (예: Ending)', 'aria-label': '직접 적기', enterKeyHint: 'done', class: 'sown', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) mine(); } }), mine = () => { if (own.value.trim()) go({ f: added(l, own.value.trim()) }); else own.focus(); }, edit = (x, ch) => put({ f: s.f.map(q => q.id === x.id ? { ...q, ...ch } : q) });
      fill(box, h('label', { class: 'bl' }, h('span', {}, '곡 이름'), h('input', { class: 'stt', value: s.t || '', placeholder: ph || '없어도 됩니다', onchange: e => put({ t: e.target.value.trim() }) })),
        h('label', { class: 'bl' }, h('span', {}, '키'), h('input', { class: 'skey', list: 'skeys', value: s.key || '', placeholder: '예: G, Am', autocapitalize: 'characters', spellcheck: false, onchange: e => put({ key: e.target.value.trim() }) })), h('datalist', { id: 'skeys' }, KEYS.map(k => h('option', { value: k }))),
        l.length > 0 && h('ol', { class: 'form' }, l.map((x, i) => h('li', {}, h('b', {}, i + 1), h('div', {}, h('input', { value: x.n, 'aria-label': `${i + 1}번째 이름`, onchange: e => { e.target.value.trim() ? edit(x, { n: e.target.value.trim() }) : e.target.value = x.n; } }), h('input', { class: 'sn', value: x.t || '', placeholder: i ? '메모' : '메모 (예: 2번 반복, 키 올림)', 'aria-label': `${x.n} 메모`, onchange: e => edit(x, { t: e.target.value.trim() }) })),
          place ? h('button', { type: 'button', class: 'at' + (spot(x) ? '' : ' none'), 'aria-label': `${x.n} 자리`, onclick: e => spots(e.currentTarget, x, f => go({ f: f(s.f) })) }, spot(x) || '자리') : h('i'),
          h('button', { type: 'button', class: 'ib tiny', 'aria-label': `${x.n} 더 보기`, onclick: e => menu(e.currentTarget, [i > 0 && { label: '위로', do: () => go({ f: l.map((q, j) => j === i - 1 ? l[i] : j === i ? l[i - 1] : q) }) }, i < l.length - 1 && { label: '아래로', do: () => go({ f: l.map((q, j) => j === i + 1 ? l[i] : j === i ? l[i + 1] : q) }) }, { label: '한 번 더 넣기', do: () => go({ f: [...l.slice(0, i + 1), { ...x, id: uid() }, ...l.slice(i + 1)] }) }, '-', { label: '빼기', do: () => go({ f: l.filter(q => q !== x) }) }]) }, icon('more'))))),
        h('div', { class: 'chips' }, PARTS.map(n => h('button', { type: 'button', class: 'chip', onclick: () => go({ f: added(l, n) }) }, n))), h('div', { class: 'inline' }, own, btn('넣기', mine)), more?.(s));
    }; draw(); return box;
  }
  // 이름이 같은 구간은 자리도 같다
  const spots = (at, x, put) => { const f = q => put(l => l.map(o => o.id === x.id ? q : o.n === x.n && !o.p && q.p ? { ...o, p: q.p, y: q.y } : o)); menu(at, [spot(x) && { label: '그 자리로 가기', do: () => go(x) }, { label: '지금 보는 곳으로 정하기', do: () => { f(here(x)); toast(`${x.n}: ${V.name(V.page(V.where().p))}의 지금 보는 곳`); } }, x.p && { label: '자리 빼기', do: () => { const { p, y, ...r } = x; f(r); } }]); };
  const change = (it, s) => save(it, list(it).map(q => q.id === s.id ? { ...q, ...s } : q));
  async function drop(it, id, after) { if (!await ask('키와 송폼을 지울까요?', '악보와 필기는 그대로 있습니다.', '지우기', true)) return; save(it, list(it).filter(s => s.id !== id)); after?.(); }
  const editFor = (it, s, after) => editor(s, q => change(it, q), { place: true, name: titleOf(it), more: () => h('div', { class: 'link' }, btn('이 악보의 키와 송폼 지우기', () => drop(it, s.id, after))) });
  function dlg(it, id) { const s = list(it).find(s => s.id === id); if (!s) return; const m = modal('키와 송폼', editFor(it, s, () => m.done()), [btn('끝내기', () => m.done(), 'primary')], () => { document.activeElement?.blur?.(); Panel.refresh(); }); }
  /** 악보를 하나 정하고 적는 창을 연다. at은 사진이나 쪽의 목록 */
  function start(p, at) {
    const it = V.it, o = at?.[0]?.[1], old = list(it).find(s => { const q = home(s); return q.p === p && (q.o?.id || '') === (o || '') && (!at || at.length < 2 || JSON.stringify(s.at) === JSON.stringify(at)); }); if (old) return dlg(it, old.id);
    const s = { id: uid(), key: '', f: [], p: p.key, ...(at && (at.length > 1 || o) && { at }) }; save(it, [...list(it), s]); dlg(it, s.id);
  }
  let sel = '', box = null, shown = '';
  // 정리 칸: 악보를 고르고, 고른 악보의 키와 송폼을 적는다
  function panel(it, redo) {
    const l = sorted(it).map(q => q.s), cur = l.find(s => s.id === sel) || now(it) || l[0], p = V.cur || V.pages[0], free = p && !l.some(s => home(s).p === p && !home(s).o); sel = ''; shown = [it.id, cur?.id, p?.key].join();
    return box = h('section', {}, h('h3', {}, '키와 송폼', l.length > 1 && h('small', {}, ` 악보 ${l.length}개`)), l.length > 1 && h('div', { class: 'chips' }, l.map(s => h('button', { type: 'button', class: 'chip', 'aria-pressed': s === cur, onclick: () => { sel = s.id; const q = home(s); V.goto({ p: q.p.key, y: q.o ? Math.max(0, q.o.y - 30) : 0 }); redo(); } }, name(it, s) + (s.key ? ` · ${s.key}` : '')))),
      cur && editFor(it, cur, redo), free && h('div', { class: 'link' }, btn(cur ? `${V.name(p)}부터 다른 악보로 적기` : '이 악보의 키와 송폼 적기', () => { const s = { id: uid(), key: '', f: [], p: p.key }; sel = s.id; save(it, [...list(it), s]); redo(); })),
      l.length > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!it.flow, onchange: e => { it.flow = e.target.checked ? 1 : 0; Store.putItem(it); bar(); } }), '넘기는 동안에도 화면 위에 흐름 보이기'));
  }
  let at = '';
  function go(x) { at = x.id; if (innerWidth <= 1000) Panel.toggle(false); $$('dialog[open]').forEach(d => d.done?.()); V.goto({ p: x.p, y: Math.max(0, x.y - 4) }, true); bar(); }
  // 쪽을 넘기면 정리 칸도 그 악보의 것으로 바꾼다. 적는 중이면 그대로 둔다
  const follow = () => { const it = V.it; if (it?.kind !== 'score' || !box?.isConnected || box.contains(document.activeElement)) return; const l = sorted(it).map(q => q.s); if (shown !== [it.id, (now(it) || l[0])?.id, (V.cur || V.pages[0])?.key].join()) box.replaceWith(panel(it, () => { document.activeElement?.blur?.(); Panel.refresh(); })); };
  // 화면 위의 흐름 줄. 지금 보는 악보의 것을 보여 주고, 누르면 그 구간으로 간다
  function bar() {
    follow();
    const e = $('#flow'), it = V.it, s = it?.kind === 'score' && it.flow && now(it), show = !!s && !!(s.key || s.f?.length), was = e.hidden; e.hidden = !show; if (was !== e.hidden && it) requestAnimationFrame(() => V.it && V.layout()); if (!show) return;
    const put = f => change(it, { ...s, f: f(s.f) }); fill(e, s.key && h('b', {}, s.key), (s.f || []).map((x, i) => [i > 0 && h('i', { 'aria-hidden': 'true' }, '→'), h('button', { type: 'button', 'aria-current': x.id === at ? 'true' : null, onclick: ev => spot(x) ? go(x) : spots(ev.currentTarget, x, put) }, x.n, x.t && h('small', {}, x.t))]));
    const c = $('[aria-current]', e); if (c) e.scrollLeft = c.offsetLeft - e.clientWidth / 2 + c.offsetWidth / 2;
  }
  return { panel, bar, text, flow, added, list, save, pages, name, tags, draw, paint, editor, dlg, start };
})();
if (typeof module !== 'undefined') module.exports = Song;
