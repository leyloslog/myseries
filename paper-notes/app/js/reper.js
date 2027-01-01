'use strict';
// 레퍼토리: 자주 하는 곡을 한 번 적어 두고 악보와 콘티에서 불러 쓴다. 실험노트의 프로토콜과 같은 자리다.
// 곡 하나가 저장소의 물건 하나다: { kind: 'song', t 제목, key 키, f 송폼, bpm 빠르기, beat 박자 }. 악보의 곡(songs)에는 g로 어느 곡인지 적는다.
const Reper = (() => {
  const all = () => [...Store.items.values()].filter(s => s.kind === 'song' && !s.del).sort((a, b) => (a.t || '').localeCompare(b.t || '', LOC)), get = id => { const s = id && Store.items.get(id); return s && !s.del ? s : null; };
  const name = s => s.t || $t('제목 없는 곡'), tempo = s => s.bpm ? `♩=${s.bpm} · ${$t('{0}박', s.beat || 4)}` : '', bare = f => (f || []).map(({ p, y, ...x }) => ({ ...x, id: uid() }));
  /** 이 곡을 쓴 악보들 */
  const scores = id => Store.live().filter(i => i.kind === 'score' && i.songs?.some(s => s.g === id));

  // ───────── 홈의 악보: 콘티 아래에 곡을 카드로 보여 준다
  const card = s => h('button', { type: 'button', class: 'ctn sgc', data: { sg: s.id }, onclick: () => edit(s) }, h('b', {}, name(s), s.key && h('i', { class: 'kp' }, s.key)), h('small', {}, tempo(s) || $t('메트로놈 없음')), h('small', {}, Song.flow(s.f) || $t('송폼 없음')));
  const bar = () => { const l = all(); return h('section', { class: 'ctbar' }, h('h2', { class: 'gh' }, $t('레퍼토리'), l.length > 0 && h('small', {}, l.length), l.length > 6 && h('button', { type: 'button', class: 'txt', onclick: () => pick(edit, $t('레퍼토리')) }, $t('모두 보기'))), h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'ctn new', onclick: () => edit() }, icon('plus'), h('b', {}, $t('새 곡'))), l.slice(0, 30).map(card))); };

  function edit(s0, after) {
    let s = structuredClone(s0 || { id: uid(), kind: 'song', at: Date.now(), t: '', key: '', f: [], bpm: 0, beat: 4 }), taps = []; const met = h('div', { class: 'sgm' });
    const tick = ch => { Object.assign(s, ch); m.touch(); draw(); }, bpm = v => tick({ bpm: v ? clamp(Math.round(v), 30, 260) : 0 });
    const draw = () => fill(met, h('h3', {}, $t('메트로놈')), h('div', { class: 'inline' }, ibtn($t('1 느리게'), 'minus', () => bpm((s.bpm || 80) - 1)), h('input', { class: 'sgb', type: 'text', inputMode: 'numeric', value: s.bpm || '', placeholder: $t('빠르기'), 'aria-label': $t('빠르기'), onchange: e => bpm(+e.target.value.replace(/\D/g, '')) }), ibtn($t('1 빠르게'), 'plus', () => bpm((s.bpm || 80) + 1)), btn($t('두드려서 맞추기'), () => { taps = [...taps, performance.now()].slice(-8); const v = Metro.tapped(taps); if (v) bpm(v); }, 'small')), segs([2, 3, 4, 6].map(b => [b, $t('{0}박', b)]), s.beat || 4, b => tick({ beat: b }), $t('박자')));
    const use = s0 ? scores(s.id) : [];
    const m = editDlg(s0 ? name(s0) : $t('새 곡'), [Song.editor(s, n => { s = { ...s, t: n.t, key: n.key, f: n.f }; m.touch(); }, { name: $t('제목') }), met, use.length > 0 && h('section', {}, h('h3', {}, $t('이 곡의 악보')), use.map(i => h('button', { type: 'button', class: 'orow', onclick: async () => { if (await m.guard()) { m.done(); App.open(i); } } }, h('span', {}, h('b', {}, titleOf(i))), icon('chev')))),
      s0 && h('div', { class: 'link' }, btn($t('곡 지우기'), async () => { if (!await ask($t('곡을 지울까요?'), $t('악보와 콘티에 이미 넣은 것은 그대로 있습니다.'), $t('지우기'), true)) return; Store.putItem({ id: s.id, del: 1, u: s.u }); m.done(); }))], () => { if (!s.t?.trim()) { toast($t('제목을 적어 주세요')); $('.stt', m)?.focus(); return false; } const old = Store.items.get(s.id); s.u = old?.u || s.u; Store.putItem(s); after?.(s); if (!s0) setTimeout(() => m.done()); }, () => Lib.render());
    m.classList.add('tall'); draw(); if (!s0) $('.stt', m)?.focus();
  }
  /** 곡 고르기. done에 고른 곡을 준다 */
  function pick(done, title = $t('레퍼토리에서 고르기')) {
    const q = h('input', { type: 'search', id: 'sgq', placeholder: $t('곡 이름으로 찾기') }), box = h('div', { class: 'clist' }), l = all();
    const draw = () => { const w = q.value.trim().toLowerCase(), a = l.filter(s => [s.t, s.key].join(' ').toLowerCase().includes(w)); fill(box, !a.length && h('p', { class: 'empty' }, l.length ? $t('맞는 곡이 없습니다') : $t('아직 저장한 곡이 없습니다.')), a.map(s => h('button', { type: 'button', class: 'orow', onclick: () => { m.done(); done(s); } }, h('span', {}, h('b', {}, name(s), s.key && h('i', { class: 'kp' }, s.key)), h('small', {}, [tempo(s), Song.flow(s.f)].filter(Boolean).join(' · ') || $t('송폼 없음'))), icon('chev')))); };
    q.oninput = draw; const m = modal(title, [l.length > 6 && q, box], [btn($t('새 곡'), () => { m.done(); edit(null, done); })]); m.classList.add('tall'); draw();
  }
  /** 악보에 곡을 넣는다. 제목·키·송폼은 그 악보의 곡으로, 빠르기와 박자는 메트로놈으로 */
  function put(it, id, s) { Song.save(it, Song.list(it).map(q => q.id === id ? { ...q, g: s.id, t: s.t, key: s.key || '', f: bare(s.f) } : q)); if (s.bpm) { it.met = { bpm: s.bpm, beat: s.beat || 4 }; Store.putItem(it); if (V.it === it) { Metro.leave(); Metro.enter(); } } }
  /** 악보에 적은 것을 곡으로 저장한다. 이미 이어진 곡이면 그 곡을 고친다 */
  function keep(it, id) { const q = Song.list(it).find(x => x.id === id); if (!q) return; const old = get(q.g), s = { ...(old || { id: uid(), kind: 'song', at: Date.now() }), t: q.t || old?.t || titleOf(it), key: q.key || '', f: bare(q.f), bpm: it.met?.bpm || old?.bpm || 0, beat: it.met?.beat || old?.beat || 4 }; Store.putItem(s); if (q.g !== s.id) Song.save(it, Song.list(it).map(x => x.id === id ? { ...x, g: s.id } : x)); toast(old ? $t('레퍼토리의 곡도 고쳤습니다') : $t('레퍼토리에 저장했습니다'), [$t('보기'), () => edit(Store.items.get(s.id))]); }
  /** 콘티의 한 쪽: 악보 없이 곡만 넣었을 때. 제목, 키, 빠르기, 송폼을 크게 적는다 */
  function sheet(s) {
    const K = 2.5, c = document.createElement('canvas'), g = c.getContext('2d'), F = (z, b) => `${b} ${z}px ${FONT}`; c.width = 595 * K; c.height = 842 * K; g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, 595, 842); g.fillStyle = '#000'; g.textBaseline = 'alphabetic'; let y = 92, x = 52;
    if (s.key) { g.font = F(24, 800); const w = g.measureText(s.key).width + 26; g.beginPath(); g.roundRect(x, y - 27, w, 38, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(s.key, x + 13, y); g.fillStyle = '#000'; x += w + 14; } g.font = F(27, 700); g.fillText(name(s), x, y, 543 - x);
    if (tempo(s)) { y += 34; g.font = F(14, 500); g.fillStyle = '#6c6c70'; g.fillText(tempo(s), 52, y); } y += 50; const l = s.f || [], H = Math.min(40, (790 - y) / Math.max(1, l.length)); l.forEach((q, i) => { g.fillStyle = '#6c6c70'; g.font = F(H * .32, 500); g.fillText(i + 1, 52, y); g.fillStyle = '#000'; g.font = F(H * .5, 700); const t = q.n + (q.r > 1 ? `  x${q.r}` : ''); g.fillText(t, 82, y); if (q.t) { const w = g.measureText(t).width; g.font = F(H * .36, 500); g.fillStyle = '#48484a'; g.fillText(q.t, 94 + w, y, 449 - w); } y += H; }); return c;
  }
  return { all, get, name, tempo, bar, edit, pick, put, keep, scores, sheet };
})();
