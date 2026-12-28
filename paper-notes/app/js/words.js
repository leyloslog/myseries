'use strict';
// 단어: 읽다가 모르는 단어를 문장과 함께 담고, 뜻·예문을 채워 '나의 단어장'으로 보낸다.
// 단어 하나가 저장소의 물건 하나(kind: 'word')라, 여러 기기에서 담아도 서로 덮어쓰지 않는다.
const Words = (() => {
  const APP = 'https://claude.ai/artifact/STZcV6VkSoT9oKhogrzwhG', DECK = '논문 단어', MAX = 60;
  const COLS = [['단어', 'f'], ['뜻', 'b'], ['품사', 'ps'], ['발음', 'pr'], ['예문', 's'], ['예문뜻', 'sx'], ['예문2', 'e'], ['예문뜻2', 'ex'], ['함께 쓰는 말', 'k'], ['도움말', 'tip'], ['분류', 'tag'], ['메모', 'memo'], ['단어장', 'deck']];
  const FILL = ['b', 'ps', 'pr', 'sx', 'e', 'ex', 'k', 'tip'];

  // ── 계산만 하는 부분
  const tidy = s => String(s || '').replace(/\s+/g, ' ').trim().replace(/^[\s"'“”‘’([{.,;:!?·]+|[\s"'“”‘’\]}.,;:!?·]+$/g, '').replace(/^([^(]*)\)+$/, '$1').trim();
  const key = s => tidy(s).toLowerCase();
  const ABBR = /(?:\b(?:et al|figs?|eqs?|refs?|tabs?|i\.e|e\.g|vs|cf|ca|approx|nos?|vol|pp?|dr|prof|st|sp|spp|var|subsp|inc|ltd|co|resp)|\b[A-Z])\.$/i;
  /** 글 t에서 at번째 글자가 든 문장 */
  function sentence(t, at) {
    let a = 0, b = t.length;
    for (const m of t.matchAll(/[.!?。]["”’)\]]*\s+(?=["“‘([]?[A-Z0-9가-힣])/g)) {
      if (ABBR.test(t.slice(0, m.index + 1).slice(-14))) continue; const end = m.index + m[0].length;
      if (end <= at) a = end; else { b = end; break; }
    }
    let s = t.slice(a, b).trim(); if (s.length <= 420) return s;
    const c = at - a, from = Math.max(0, c - 180), to = Math.min(s.length, c + 200); s = s.slice(from ? s.indexOf(' ', from) + 1 : 0, to < s.length ? s.lastIndexOf(' ', to) : to); // 문장 끝을 못 찾은 긴 글은 앞뒤만
    return (from ? '… ' : '') + s + (to < b - a ? ' …' : '');
  }
  function toCsv(list, deckOf) {
    const cell = s => /[",\n\r]/.test(s = String(s ?? '').replace(/\s*\n\s*/g, ' ').trim()) ? '"' + s.replace(/"/g, '""') + '"' : s;
    const val = (w, k) => k === 'deck' ? deckOf(w) : k === 'tag' ? (w.tag || []).map(t => t.replace(/[\s,;#]+/g, '_')).join(' ') : k === 'memo' ? w.src ? `출처: ${w.src}${w.pg ? `, ${w.pg}쪽` : ''}` : '' : w[k];
    const keep = COLS.filter(([, k]) => ['f', 'b', 'deck'].includes(k) || list.some(w => val(w, k))); // 아무도 안 쓴 칸은 뺀다
    return [keep.map(c => c[0]), ...list.map(w => keep.map(([, k]) => val(w, k)))].map(r => r.map(cell).join(',')).join('\n');
  }
  if (typeof module !== 'undefined') { module.exports = { tidy, key, sentence, toCsv }; return module.exports; }

  // ── 담기
  const all = () => [...Store.items.values()].filter(w => w.kind === 'word' && !w.del).sort((a, b) => b.at - a.at);
  const of = id => all().filter(w => w.i === id).sort((a, b) => (+(a.p || '').slice(1) || 0) - (+(b.p || '').slice(1) || 0) || (a.y || 0) - (b.y || 0) || a.at - b.at);
  const upd = (id, o) => { const w = Store.items.get(id); if (w && !w.del) Store.putItem({ ...w, ...o }); };
  const drop = id => { const w = Store.items.get(id); if (!w || w.del) return; Store.putItem({ id, kind: 'word', del: 1, u: w.u }); repaint(w); };
  const repaint = w => { const p = V.it?.id === w.i && w.p && V.page(w.p); if (p) V.redraw(p); };
  const can = x => { const t = tidy(x); return t.length > 0 && t.length <= MAX && /\p{L}/u.test(t); };
  const srcOf = it => { const by = byOf(it); return titleOf(it) + (by || it.bib?.year ? ` (${[by, it.bib?.year].filter(Boolean).join(', ')})` : ''); };
  function put(f, it, more = {}) {
    const w = { id: uid(), kind: 'word', at: Date.now(), f, x: f, i: it?.id || '', src: it ? srcOf(it) : '', tag: it?.topics || [], ...more }; Store.putItem(w); repaint(w); return w;
  }
  const have = (f, id) => all().find(w => w.i === id && (key(w.f) === key(f) || key(w.x) === key(f)));
  async function add(p, s) {
    const it = V.it, f = tidy(s.x), old = have(f, it.id); if (old) return toast(`‘${old.f}’은(는) 이미 담았습니다`, ['보기', () => Panel.go('word')]);
    const r = s.r[0], pg = p.n ? V.label(p.key) : ''; const t = p.n ? await context(p.n, r, f).catch(() => '') : '';
    const w = put(f, it, { p: p.key, pg, y: r[1], cx: r[0] + r[2] / 2, r: s.r, s: t }); Panel.show2('word');
    toast(`‘${w.f}’ 담았습니다 (이 자료에서 ${of(it.id).length}개)`, ['보기', () => Panel.go('word')]);
  }
  // 고른 자리의 앞뒤 줄을 이어, 그 단어가 든 문장을 찾는다
  async function context(n, r, f) {
    const L = await V.lines(n); let k = -1, d = 1e9; const cy = r[1] + r[3] / 2, cx = r[0] + r[2] / 2;
    L.forEach((l, i) => { const e = Math.abs(l.y + l.h / 2 - cy) * 3 + Math.max(0, l.x - cx); if (e < d) { d = e; k = i; } }); if (k < 0) return '';
    const other = l => Math.abs(l.h - L[k].h) > L[k].h * .08 || /^\s*\d+(\.\d+)*\.?\s+\p{Lu}[^.]{2,70}$/u.test(l.s); // 소제목이 문장에 섞이지 않게
    let u = k, v = k + 1; while (u > 0 && k - u < 7 && !other(L[u - 1])) u--; while (v < L.length && v - k < 8 && !other(L[v])) v++;
    const J = (a, b) => Bib.joinLines(L.slice(a, b).map(l => l.s)), t = J(u, v), low = t.toLowerCase(), q = f.toLowerCase(), near = J(u, k).length + Math.max(0, L[k].s.toLowerCase().indexOf(q)); let at = -1;
    for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, i + 1)) if (at < 0 || Math.abs(i - near) < Math.abs(at - near)) at = i;
    return at < 0 ? '' : sentence(t, at);
  }
  // 담은 단어 밑에 점선
  function mark(g, p) { const id = V.it?.id; g.fillStyle = '#000'; for (const w of Store.items.values()) if (w.kind === 'word' && !w.del && w.i === id && w.p === p.key) for (const r of w.r || []) for (let x = r[0]; x < r[0] + r[2] - .5; x += 3) g.fillRect(x, r[1] + r[3] + .2, 1.3, 1.3); }
  const at = (p, x, y) => all().find(w => w.i === V.it.id && w.p === p.key && (w.r || []).some(r => x > r[0] - 2 && x < r[0] + r[2] + 2 && y > r[1] - 2 && y < r[1] + r[3] + 3));
  const pop = (w, cx, cy) => V.pop(cx, cy, h('p', { class: 'trout' }, h('b', {}, w.f), w.b ? ' ' + w.b : h('span', { class: 'dim' }, ' 뜻이 아직 없습니다')), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { V.hidePop(); Panel.go('word'); } }, '단어 보기'), h('button', { type: 'button', onclick: () => { V.hidePop(); drop(w.id); Panel.show2('word'); } }, '빼기')));

  // ── AI로 채우기: 비어 있는 칸만 채우고, 직접 적은 뜻은 그대로 둔다
  const empty = w => !w.b || !w.e;
  async function fillAI(list, say) {
    let n = 0; list = list.filter(empty);
    for (let i = 0; i < list.length; i += 12) {
      say(`채우는 중 ${i}/${list.length}`); const part = list.slice(i, i + 12), r = await AI.words(part.map((w, k) => ({ n: k + 1, word: w.f, sentence: w.s || '' })));
      for (const a of Array.isArray(r) ? r : []) {
        const w = Store.items.get(part[a?.n - 1]?.id); if (!w || w.del) continue; const o = {}, str = v => typeof v === 'string' ? v.trim().slice(0, 600) : Array.isArray(v) ? v.filter(x => typeof x === 'string').join(', ').slice(0, 600) : '';
        for (const k of FILL) if (!w[k] && str(a[k])) o[k] = str(a[k]); if (!w.s) delete o.sx;
        if (w.f === w.x && str(a.f) && str(a.f).length <= MAX) o.f = str(a.f); // 활용형은 사전에 나오는 꼴로. 원래 꼴은 문장에 남는다
        if (Object.keys(o).length) { upd(w.id, o); n++; }
      }
    }
    return n;
  }

  // ── 목록. it이 있으면 그 자료의 단어만
  function view(box, it, leave) {
    let tab = 'new'; const mine = () => it ? of(it.id) : all(), inTab = () => mine().filter(w => !!w.sent === (tab === 'sent'));
    const draw = () => {
      const a = mine(), l = inTab(), todo = l.filter(empty).length, nw = h('input', { placeholder: '단어 직접 넣기', 'aria-label': '단어 직접 넣기', enterKeyHint: 'done', autocapitalize: 'off' }), more = () => { const f = tidy(nw.value); if (!f) return; if (have(f, it?.id || '')) return toast('이미 담은 단어입니다'); put(f.slice(0, MAX), it); tab = 'new'; draw(); $('input', box)?.focus(); };
      nw.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) more(); });
      const ai = AI.on() && tab === 'new' && todo > 0 && btn('AI로 뜻·예문 채우기', async e => {
        const b = e.currentTarget; if (b.dataset.on) return AI.stop(); b.dataset.on = 1; let msg = ''; const say = t => { b.lastChild.textContent = t + ' · 멈추기'; };
        try { const n = await fillAI(l, say); msg = n ? `단어 ${n}개를 채웠습니다. 뜻이 맞는지 한 번 확인하세요.` : '채운 것이 없습니다. 다시 눌러 주세요.'; } catch (x) { msg = AI.why(x); }
        toast(msg); if (box.isConnected && (!it || V.it === it)) draw();
      }, 'primary');
      fill(box, h('div', { class: 'inline' }, nw, btn('넣기', more)),
        a.some(w => w.sent) && segs([['new', `보낼 단어 ${a.filter(w => !w.sent).length}`], ['sent', `보낸 단어 ${a.filter(w => w.sent).length}`]], tab, v => { tab = v; draw(); }, '보낸 상태'),
        l.length > 0 && h('div', { class: 'link wacts' }, tab === 'new' ? [ai, btn('단어장으로 보내기', () => send(inTab(), draw), ai ? '' : 'primary')] : btn('다시 보낼 단어로', () => { l.forEach(w => upd(w.id, { sent: 0 })); tab = 'new'; draw(); })),
        !l.length && h('p', { class: 'empty' }, tab === 'sent' || a.length ? '모두 보냈습니다. 새로 담은 단어가 여기에 모입니다.' : '글자 도구로 모르는 단어를 톡 누르고 ‘단어 담기’를 누르면, 그 단어가 든 문장과 함께 여기에 모입니다.'),
        group(l).map(([g, ws]) => [g && h('h3', { class: 'wg' }, g), ws.map(w => row(w, draw))]));
    };
    const group = l => { if (it) return [['', l]]; const m = new Map(); for (const w of l) { const g = w.src || '직접 넣은 단어'; m.has(g) || m.set(g, []); m.get(g).push(w); } return [...m]; };
    const row = (w, redo) => {
      const src = Store.items.get(w.i), go = w.p && src && !src.del && h('button', { type: 'button', class: 'at', onclick: () => leave(w, src) }, w.pg ? w.pg + '쪽' : '빈 쪽');
      const inp = (k, ph, big) => h('input', { class: big ? 'wf' : 'wb', value: w[k] || '', placeholder: ph, 'aria-label': ph, autocapitalize: 'off', onchange: e => { const v = e.target.value.trim(); if (k === 'f' && !v) return void (e.target.value = w.f); w = { ...w, [k]: v }; upd(w.id, { [k]: v }); } });
      return h('article', { class: 'wd', data: { id: w.id } }, h('div', { class: 'wh' }, inp('f', '단어', true), go, ibtn('빼기', 'x', () => { drop(w.id); redo(); }, 'tiny')), (w.pr || w.ps) && h('p', { class: 'dim' }, [w.pr, w.ps].filter(Boolean).join(' · ')), inp('b', '뜻'),
        w.s && h('p', { class: 'ws1' }, w.s, w.sx && h('small', {}, w.sx)), w.e && h('p', { class: 'ws1' }, w.e, w.ex && h('small', {}, w.ex)), (w.k || w.tip) && h('p', { class: 'dim' }, [w.k, w.tip].filter(Boolean).join(' · ')));
    };
    draw();
  }
  function open() { const box = h('div', { class: 'words' }), m = modal('모은 단어', box); m.classList.add('tall'); view(box, null, (w, src) => { m.done(); App.open(src, { p: w.p, y: Math.max(0, (w.y || 0) - 90) }); }); }

  // ── 나의 단어장으로 보내기: 표를 복사해 붙여넣는다
  function send(list, after) {
    list = list.map(w => Store.items.get(w.id)).filter(w => w && !w.del); if (!list.length) return; let how = pref.get('deck', 'one'); const box = h('div', { class: 'steps' }), none = list.filter(w => !w.b).length;
    const deckOf = w => { const i = Store.items.get(w.i), by = i && !i.del && byOf(i); return how === 'one' || !w.src ? DECK : `${DECK}::${(by ? [by, i.bib?.year].filter(Boolean).join(' ') : w.src).replace(/::/g, ' ').slice(0, 50)}`; };
    const csv = () => toCsv(list, deckOf), sent = v => { list.forEach(w => upd(w.id, { sent: v })); after?.(); };
    const names = () => { const d = [...new Set(list.map(deckOf))]; return d[0].replace('::', ' › ') + (d.length > 1 ? ` 외 ${d.length - 1}개` : ''); };
    const first = () => fill(box, h('p', {}, `단어 ${list.length}개를 뜻, 예문, 출처와 함께 보냅니다.`), none > 0 && h('p', { class: 'dim' }, `뜻이 없는 단어가 ${none}개 있습니다. ${AI.on() ? '먼저 ‘AI로 뜻·예문 채우기’를 누르면 채워집니다.' : '뜻을 적은 뒤 보내는 편이 좋습니다.'}`),
      h('h3', {}, '넣을 단어장'), segs([['one', '한 단어장에'], ['each', '자료마다 따로']], how, v => { how = v; pref.set('deck', v); first(); }, '넣을 단어장'), h('p', { class: 'dim' }, names()),
      h('div', { class: 'link wacts' }, btn('단어 복사하기', copy, 'primary'), btn('CSV 파일로 저장', async () => { try { await Exp.save(`단어 ${today()}.csv`, '\uFEFF' + csv()); done(true); } catch { /* 안내는 위에서 했다 */ } })));
    const copy = async () => { let ok = true; try { await navigator.clipboard.writeText(csv()); } catch { ok = false; } done(false, ok); };
    const done = (file, ok = true) => { sent(Date.now()); fill(box, h('p', {}, h('b', {}, file ? '파일로 저장했습니다.' : ok ? '복사했습니다.' : '자동으로 복사하지 못했습니다. 아래 글을 모두 골라 복사하세요.')), !ok && h('textarea', { class: 'full', readOnly: true, rows: 6, value: csv(), onfocus: e => e.target.select() }),
      h('ol', {}, h('li', {}, '나의 단어장을 엽니다.'), h('li', {}, file ? '추가 → 파일 가져오기에서 방금 저장한 파일을 고릅니다.' : '추가 → 붙여넣기를 누르고, 빈 칸에 붙여넣은 뒤 ‘다음’을 누릅니다.'), h('li', {}, '미리 보기를 확인하고 ‘넣기’를 누릅니다. 이미 있는 카드는 알아서 빠집니다.')),
      h('div', { class: 'link wacts' }, h('a', { class: 'btn primary', href: APP, target: '_blank', rel: 'noopener' }, '나의 단어장 열기'), btn('보낼 단어로 되돌리기', () => { sent(0); m.done(); }))); };
    first(); const m = modal('단어장으로 보내기', box);
  }
  // 서재 위쪽의 한 줄. 단어가 있을 때만 보인다
  function bar() { const a = all(), n = a.filter(w => !w.sent).length; return a.length ? h('button', { type: 'button', class: 'wbar', onclick: open }, icon('words'), h('span', {}, '모은 단어', h('small', {}, n ? `보낼 단어 ${n}개` : `${a.length}개 모두 보냄`)), icon('chev')) : null; }
  return { add, can, mark, at, pop, view, open, bar, of, all };
})();
