'use strict';
// 콘티: 모아 둔 악보에서 곡을 골라 순서를 정하고, 키와 송폼이 적힌 PDF 한 부로 만든다.
// 콘티 하나가 저장소의 물건 하나다: { kind: 'conti', t 이름, d 날짜, l: [{ id, i 자료, s 악보, key?, f? }] }. key와 f는 이 콘티에서만 바꾼 것이다.
const Conti = (() => {
  const all = () => [...Store.items.values()].filter(c => c.kind === 'conti' && !c.del).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.at - a.at), day = d => d ? `${+d.slice(5, 7)}/${+d.slice(8)}` : '';
  /** 악보 자료 하나에 곡이 여러 개면 나누어 센다 */
  const songs = () => Store.live().filter(i => i.kind === 'score').flatMap(it => { const l = Song.list(it); return (l.length ? l : [{ id: '' }]).map(s => ({ it, s })); });
  function see(e) { const it = Store.items.get(e.i); if (!it || it.del) return { gone: 1, name: e.n || $t('지워진 악보'), key: '', f: [] }; const s = Song.list(it).find(x => x.id === e.s) || Song.list(it)[0] || { id: '' }; return { it, s, name: s.id ? Song.name(it, s) : titleOf(it), key: e.key ?? s.key ?? '', f: e.f || s.f || [], own: e.key != null || !!e.f }; }
  const last = (it, s, but) => { const c = all().find(c => c.id !== but && c.l.some(e => e.i === it.id && (!e.s || !s.id || e.s === s.id))); return c ? $t('최근 {0} {1}', day(c.d), see(c.l.find(e => e.i === it.id && (!e.s || !s.id || e.s === s.id))).key).trim() : ''; };
  const text = c => [`${c.t || $t('콘티')}${c.d ? ` (${c.d})` : ''}`, '', ...c.l.map((e, i) => { const q = see(e); return `${i + 1}. ${q.name}${q.key ? ` (${q.key})` : ''}${q.f.length ? '\n   ' + Song.flow(q.f) : ''}`; })].join('\n');

  // 악보 화면 위쪽의 콘티 줄
  const bar = () => { const l = all(); return h('section', { class: 'ctbar' }, h('h2', { class: 'gh' }, $t('콘티'), l.length > 0 && h('small', {}, l.length)), h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'ctn new', onclick: () => make([]) }, icon('plus'), h('b', {}, $t('새 콘티'))), l.slice(0, 30).map(c => h('button', { type: 'button', class: 'ctn', onclick: () => edit(c) }, h('small', {}, day(c.d) || $t('날짜 없음')), h('b', {}, c.t || $t('콘티')), h('small', {}, $t('{0}곡 {1}', c.l.length, [...new Set(c.l.map(e => see(e).key).filter(Boolean))].join(' '))))))); };
  const entry = ({ it, s }) => ({ id: uid(), i: it.id, s: s.id, n: Song.name(it, s) });
  const room = go => Pro.ok('conti', all().length) || void Pro.open('conti', go);
  function make(items) { if (!room(() => make(items))) return; const l = items.flatMap(it => { const q = Song.list(it); return (q.length ? q : [{ id: '' }]).map(s => entry({ it, s })); }), c = { id: uid(), kind: 'conti', at: Date.now(), t: '', d: today(), l }; Store.putItem(c); edit(c); }

  function edit(c0) {
    let c = structuredClone(c0); const save = ch => { c = { ...c, ...ch }; Store.putItem(c); }, box = h('div', { class: 'olist2' }), redo = ch => { save(ch); draw(); };
    const draw = () => { fill(box, !c.l.length && h('p', { class: 'empty' }, $t('아래 ‘곡 넣기’에서 모아 둔 악보를 고르세요.')), c.l.map((e, i) => { const q = see(e); return h('div', { class: 'cr2' }, h('button', { type: 'button', class: 'ib grip', 'aria-label': $t('{0} 끌어서 옮기기', q.name) }, icon('grip')), h('b', {}, i + 1), h('button', { type: 'button', class: 'crn', disabled: q.gone, onclick: () => only(e) }, h('span', {}, q.name, q.key && h('i', { class: 'kp' }, q.key), q.own && h('small', { class: 'own' }, $t('이 콘티만'))), h('small', {}, q.gone ? $t('서재에서 지워졌습니다') : Song.flow(q.f) || $t('송폼 없음'))),
        ibtn($t('{0} 더 보기', q.name), 'more', ev => menu(ev.currentTarget, [i > 0 && { label: $t('위로'), do: () => move(i, i - 1) }, i < c.l.length - 1 && { label: $t('아래로'), do: () => move(i, i + 1) }, !q.gone && { label: $t('키·송폼 바꾸기'), do: () => only(e) }, q.own && { label: $t('악보에 적힌 대로'), do: () => redo({ l: c.l.map(x => { if (x !== e) return x; const { key, f, ...r } = x; return r; }) }) }, !q.gone && { label: $t('악보 열기'), do: () => { m.done(); App.open(q.it); } }, '-', { label: $t('콘티에서 빼기'), do: () => redo({ l: c.l.filter(x => x !== e) }) }]), 'tiny')); })); $$('footer .need', m).forEach(b => { b.disabled = !c.l.some(e => !see(e).gone); }); };
    const move = (a, b) => { const l = [...c.l]; l.splice(b, 0, ...l.splice(a, 1)); redo({ l }); };
    // 이번 콘티에서만 키와 송폼을 바꾼다. 원래 악보에 적힌 것은 그대로다
    function only(e) { const q = see(e); let s = { ...q.s, key: q.key, f: structuredClone(q.f) }; const d = editDlg(q.name, [h('p', { class: 'dim only' }, $t('여기서 바꾸면 이 콘티에만 적용됩니다.')), Song.editor(s, n => { s = n; d.touch(); }, { name: q.name })], () => redo({ l: c.l.map(x => x.id === e.id ? { ...x, key: s.key, f: s.f, ...(s.t && { n: s.t }) } : x) })); }
    const t = h('input', { id: 'ctt', value: c.t, placeholder: $t('이름 (예: 주일 2부)'), 'aria-label': $t('콘티 이름'), onchange: e => save({ t: e.target.value.trim() }) }), d = h('input', { type: 'date', id: 'ctd', value: c.d, 'aria-label': $t('날짜'), onchange: e => save({ d: e.target.value }) });
    const m = modal($t('콘티'), [h('div', { class: 'cth' }, t, d), box, h('div', { class: 'link' }, btn($t('곡 넣기'), () => pick(c, l => redo({ l: [...c.l, ...l] })), '', 'plus'))], [ibtn($t('콘티 더 보기'), 'more', e => menu(e.currentTarget, [{ label: $t('똑같이 하나 더 만들기'), do: function twin() { if (!room(twin)) return; m.done(); const n = { ...structuredClone(c), id: uid(), at: Date.now(), d: today(), t: c.t }; delete n.u; Store.putItem(n); edit(n); toast($t('복사했습니다. 날짜와 곡을 고치세요.')); } }, '-', { label: $t('콘티 지우기'), do: async () => { if (!await ask($t('콘티를 지울까요?'), $t('모아 둔 악보는 그대로 있습니다.'), $t('지우기'), true)) return; Store.putItem({ id: c.id, del: 1, u: c.u }); c = null; m.done(); } }]), 'cmo'), h('button', { type: 'button', class: 'btn need', onclick: () => copyText(text(c)) }, h('span', {}, $t('순서 복사'))), h('button', { type: 'button', class: 'btn primary need', onclick: e => out(c, e.currentTarget) }, h('span', {}, window.nativeNote ? $t('PDF 공유') : $t('PDF 저장')))], () => Lib.render());
    m.classList.add('tall', 'conti'); dragSort(box, move); draw(); if (!c.l.length) pick(c, l => redo({ l }));
  }
  // 모아 둔 악보에서 고르기. 키로 거르고, 언제 어떤 키로 했는지 함께 보인다
  function pick(c, done) {
    const l = songs().sort((a, b) => Song.name(a.it, a.s).localeCompare(Song.name(b.it, b.s), LOC)), on = [], q = h('input', { type: 'search', id: 'ctq', placeholder: $t('곡 이름으로 찾기') }), ks = h('div', { class: 'chips' }), box = h('div', { class: 'clist' }), keys = [...new Set(l.map(x => x.s.key).filter(Boolean))].sort(); let key = '';
    const draw = () => { fill(ks, keys.length > 1 && [['', $t('모든 키')], ...keys.map(k => [k, k])].map(([k, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': k === key, onclick: () => { key = k; draw(); } }, n))); const w = q.value.trim().toLowerCase(), a = l.filter(x => (!key || x.s.key === key) && [Song.name(x.it, x.s), titleOf(x.it), ...(x.it.bib?.authors || [])].join(' ').toLowerCase().includes(w));
      fill(box, !a.length && h('p', { class: 'empty' }, l.length ? $t('맞는 악보가 없습니다') : $t('악보 카테고리에 악보를 먼저 넣어 주세요.')), a.map(x => { const n = on.indexOf(x), nm = Song.name(x.it, x.s); return h('button', { type: 'button', class: 'orow', 'aria-pressed': n >= 0, onclick: () => { n < 0 ? on.push(x) : on.splice(n, 1); draw(); } }, h('b', { class: 'num' }, n >= 0 ? n + 1 : ''), h('span', {}, h('b', {}, nm, x.s.key && h('i', { class: 'kp' }, x.s.key)), h('small', {}, [nm !== titleOf(x.it) && titleOf(x.it), Song.flow(x.s.f), last(x.it, x.s, c.id)].filter(Boolean).join(' · ') || $t('키와 송폼 없음')))); })); const b = $('footer .primary', m); b.disabled = !on.length; b.lastChild.textContent = on.length ? $t('{0}곡 넣기', on.length) : $t('곡 넣기'); };
    q.oninput = draw; const m = modal($t('곡 고르기'), [q, ks, box], [btn($t('곡 넣기'), () => { m.done(); done(on.map(entry)); }, 'primary')]); m.classList.add('tall'); draw();
  }

  async function out(c, b) {
    b.disabled = true; try { const r = await pdf(c, (n, k) => toast($t('PDF를 만드는 중 ({0}/{1})', n, k))); $('#toast').hidden = true; await Exp.save(`${Exp.safe([c.d, c.t || $t('콘티')].filter(Boolean).join(' '))}.pdf`, new Blob([r.bytes], { type: 'application/pdf' })).then(() => { if (r.miss.length) toast($t('원본 PDF가 이 기기에 없어 빠진 곡: {0}', r.miss.join(', '))); }, () => {}); }
    catch (e) { console.error(e); toast(/encrypt/i.test(e?.message || '') ? $t('암호로 보호된 악보가 있어 만들 수 없습니다') : $t('PDF를 만들지 못했습니다: {0}', e?.message || '')); } finally { b.disabled = false; }
  }
  /** 곡 순서대로 이어 붙인 PDF. 필기와 음표, 키와 송폼이 들어간다 */
  async function pdf(c, say) {
    const doc = await PDFLib.PDFDocument.create(), miss = []; let k = 0; for (const e of c.l) {
      const q = see(e); say?.(++k, c.l.length); if (q.gone) { miss.push(q.name); continue; } const s = q.s.id ? { ...q.s, key: q.key, f: q.f } : q.key || q.f.length ? { id: 'own', key: q.key, f: q.f } : null, it = { ...q.it, songs: s ? [...Song.list(q.it).filter(x => x.id !== s.id), s] : [] };
      await V.lend(it, async src => { if (it.hasPdf && !src) return miss.push(q.name); const l = s ? Song.pages(it, s) : V.pages.map(p => ({ p, o: null })); if (!l.length) return miss.push(q.name); const uniq = [...new Set(l.map(x => x.p))], one = await PDFLib.PDFDocument.load(await Exp.annotated(src, uniq, it, true));
        for (const { p, o } of l) { const i = uniq.indexOf(p); if (!o || p.n) { const [g] = await doc.copyPages(one, [i]); doc.addPage(g); continue; } // 사진 악보는 그 부분만 오려 A4에 가득 놓는다
          const t = Song.tags(p).find(t => t.s.id === s.id), x0 = Math.min(o.x, t ? t.x : o.x), y0 = Math.max(0, Math.min(o.y, t ? t.y - 2 : o.y)), x1 = Math.max(o.x + o.w, t ? t.x + t.w : 0), y1 = Math.max(o.y + o.h, t ? t.y + t.h : 0), g = one.getPage(i), em = await doc.embedPage(g, { left: x0, right: x1, bottom: p.h - y1, top: p.h - y0 }), w = x1 - x0, H = y1 - y0, land = w > H * 1.15, W = land ? 842 : 595, Q = land ? 595 : 842, z = Math.min((W - 28) / w, (Q - 28) / H); doc.addPage([W, Q]).drawPage(em, { x: (W - w * z) / 2, y: Q - 14 - H * z, width: w * z, height: H * z }); } });
    }
    if (!doc.getPageCount()) throw new Error($t('넣을 수 있는 쪽이 없습니다')); return { bytes: await doc.save(), miss, pages: doc.getPageCount() };
  }
  return { all, songs, bar, make, edit, pdf, text, see };
})();
