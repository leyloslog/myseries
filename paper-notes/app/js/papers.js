'use strict';
// 논문 비교표와, 주제별로 모은 옮길 문장
const Papers = (() => {
  const topics = l => [...new Set(l.flatMap(i => i.topics || []))].sort((a, b) => a.localeCompare(b, 'ko')), src = i => [Bib.byline(i.bib), i.bib?.year].filter(Boolean).join(', ') || titleOf(i);
  const pickT = (l, cur, f) => { const T = topics(l); return T.length > 0 && h('div', { class: 'chips ptop' }, [['', '모두'], ...T.map(t => [t, t])].map(([v, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': v === cur, onclick: () => f(v) }, n))); };

  // ───────── 비교표: 논문이 줄, 정리 칸이 열이다. 칸을 누르면 그 자리에서 고친다
  function table(list, topic = '') {
    const F = TYPES.paper.f.map(([k, n]) => [k, n]); let off = pref.get('cmpoff', []), out = new Set(); const box = h('div', { class: 'cmp' });
    const cols = () => F.filter(([k]) => !off.includes(k)), show = () => list.filter(i => !out.has(i.id) && (!topic || i.topics?.includes(topic)));
    function edit(i, [k, n]) {
      let v = i.f?.[k] || ''; const host = h('div', { class: 'cmpe' }), write = () => fill(host, Blocks.edit({ value: v, ph: '글을 쓰세요', on: x => { v = x; d.touch(); } })), ex = h('div', { class: 'exl' }), b = h('button', { type: 'button', class: 'chip', 'aria-expanded': 'false', onclick: () => { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); on ? excerpts(i, ex, s => { document.activeElement?.blur?.(); v = v.trim() ? v + '\n' + s : s; write(); d.touch(); }) : fill(ex); } }, icon('quote'), '발췌 불러오기');
      write(); const d = editDlg(n, [h('p', { class: 'dim' }, titleOf(i)), host, h('div', { class: 'exb' }, b), ex], () => { (i.f ||= {})[k] = v; Store.putItem(i); draw(); });
    }
    const draw = () => { const l = show(), C = cols(); fill(box, pickT(list, topic, t => { topic = t; draw(); }), h('div', { class: 'chips ccol', role: 'group', 'aria-label': '보일 칸' }, F.map(([k, n]) => h('button', { type: 'button', class: 'chip ck2', 'aria-pressed': !off.includes(k), onclick: () => { off = off.includes(k) ? off.filter(x => x !== k) : off.length < F.length - 1 ? [...off, k] : off; pref.set('cmpoff', off); draw(); } }, n))),
      !l.length ? h('p', { class: 'empty' }, '비교할 논문이 없습니다.') : h('div', { class: 'cmpw' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '논문'), C.map(([, n]) => h('th', {}, n)))), h('tbody', {}, l.map(i => h('tr', {}, h('th', {}, h('button', { type: 'button', class: 'cmpt', onclick: () => { m.done(); App.open(i); } }, h('b', {}, titleOf(i)), h('small', {}, [Bib.byline(i.bib), i.bib?.year].filter(Boolean).join(', '))), ibtn('표에서 빼기', 'x', () => { out.add(i.id); draw(); }, 'tiny')), C.map(c => h('td', {}, h('button', { type: 'button', 'aria-label': `${titleOf(i)} ${c[1]} 고치기`, onclick: () => edit(i, c) }, i.f?.[c[0]] ? Blocks.view(i.f[c[0]]) : h('span', { class: 'dim' }, '비어 있음')))))))))); };
    // 워드에 붙이면 표로 들어가도록, 화면 밖에 보통 표를 만들어 복사한다
    function copy() {
      const l = show(), C = cols(), S = 'border:1px solid #000;padding:6px;vertical-align:top;font-size:10pt', cell = s => Blocks.clean(s).split('\n').map((x, k) => [k > 0 && h('br'), x]), T = h('table', { style: 'border-collapse:collapse;color:#000;background:#fff' }, h('tr', {}, ['논문', ...C.map(c => c[1])].map(n => h('th', { style: S }, n))), l.map(i => h('tr', {}, h('td', { style: S }, h('b', {}, src(i)), h('br'), titleOf(i)), C.map(([k]) => h('td', { style: S }, cell(i.f?.[k] || ''))))));
      const q = s => '"' + s.replace(/"/g, '""') + '"', plain = [['논문', ...C.map(c => c[1])], ...l.map(i => [`${src(i)}\n${titleOf(i)}`, ...C.map(([k]) => Blocks.clean(i.f?.[k] || ''))])].map(r => r.map(q).join('\t')).join('\n'); let ok = false;
      const on = e => { e.preventDefault(); e.clipboardData.setData('text/html', T.outerHTML); e.clipboardData.setData('text/plain', plain); ok = true; }; document.addEventListener('copy', on, true); try { document.execCommand('copy'); } catch { /* 아래에서 글로 복사 */ } document.removeEventListener('copy', on, true); ok ? toast('표를 복사했습니다. 워드나 엑셀에 붙여넣으세요.') : copyText(plain);
    }
    const m = modal('논문 비교표', box, [btn('동시에 보기', () => two(show(), () => m.done())), btn('표 복사', copy, 'primary')], () => Lib.render()); m.classList.add('tall', 'wide'); draw();
  }

  // 두 편 고르기. 두 편뿐이면 바로 연다
  function two(l, go) {
    const ok = l.filter(i => i.hasPdf), run = a => { go(); Cite.pair(...a); }; if (ok.length < 2) return toast('PDF가 있는 논문이 두 편 있어야 합니다'); if (ok.length === 2) return run(ok);
    let on = []; const box = h('div', { class: 'clist' }), draw = () => fill(box, ok.map(i => { const k = on.indexOf(i); return h('button', { type: 'button', class: 'orow', 'aria-pressed': k >= 0, onclick: () => { on = k >= 0 ? on.filter(x => x !== i) : [...on.slice(-1), i]; draw(); } }, h('small', { class: 'num' }, k >= 0 ? k + 1 : ''), h('span', {}, h('b', {}, titleOf(i)), h('small', {}, src(i)))); }));
    draw(); const m = modal('같이 볼 논문 두 편', box, [btn('동시에 보기', () => { if (on.length < 2) return toast('두 편을 골라 주세요'); m.done(); run(on); }, 'primary')]); m.classList.add('tall');
  }

  // ───────── 칸에 불러올 발췌: 옮길 문장, 형광펜과 밑줄을 그은 글, 다른 노트에 발췌해 둔 문장
  async function excerpts(i, box, put) {
    const G = [['옮길 문장', []], ['표시한 문장', []], ['노트에 발췌한 문장', []]], used = new Set(); let wait = true;
    const has = x => G.some(g => g[1].some(q => q.x === x)), one = s => s.replace(/\s+/g, ' ').trim(), push = (n, l) => l.sort((a, b) => +a.p.slice(1) - +b.p.slice(1) || a.y - b.y).forEach(q => { q.x = one(q.x); if (q.x && !has(q.x)) G[n][1].push(q); });
    const draw = () => fill(box, G.map(([n, l]) => l.length > 0 && h('section', {}, h('h3', {}, n), l.map(q => h('button', { type: 'button', class: 'orow', 'aria-pressed': used.has(q), onclick: () => { used.add(q); put(`"${q.x}" (${label(i, q.p)}쪽)`); draw(); } }, h('span', {}, h('b', {}, q.x), h('small', {}, [label(i, q.p) + '쪽', q.v].filter(Boolean).join(' · '))), icon(used.has(q) ? 'check2' : 'plus'))))), wait ? h('p', { class: 'dim' }, '찾는 중') : !G.some(g => g[1].length) && h('p', { class: 'empty' }, '이 논문에서 고른 문장이 없습니다. 논문을 열고 글자 도구로 문장을 끌어 ‘옮길 문장’을 누르면 여기에 나옵니다.')); draw();
    const objs = async (n, f) => { const l = []; for (const [k, d] of await Store.readAnn(n.id).catch(() => [])) if (k.startsWith('a~')) for (const o of d.o || []) { const r = o.x !== 1 && f(o, k.split('~')[1]); if (r) l.push(r); } return l; };
    const mine = await objs(i, (o, p) => 'qm'.includes(o.t) && o.r?.length && typeof o.x === 'string' && { t: o.t, p, y: o.r[0][1], x: o.x, v: o.t === 'q' ? o.v : '' }); push(0, mine.filter(q => q.t === 'q')); push(1, mine.filter(q => q.t === 'm')); draw();
    const rest = Store.live().filter(n => n.id !== i.id && (n.op || n.hasPdf)); for (let k = 0; k < rest.length; k += 8) { const got = await Promise.all(rest.slice(k, k + 8).map(n => objs(n, o => o.t === 'i' && o.k === 'r' && o.q && o.src?.i === i.id && { p: o.src.p, y: o.src.y || 0, x: o.q, v: titleOf(n) }))); if (!box.isConnected) return; if (got.flat().length) { push(2, got.flat()); draw(); } }
    wait = false; if (box.isConnected && box.childElementCount) draw();
  }

  // ───────── 옮길 문장. 필기와 함께 저장되어 있어 논문마다 읽어 온다
  const label = (i, key) => i.first ? +i.first + +key.slice(1) - 1 : key.slice(1), cited = q => `"${q.x}" (${[Bib.byline(q.i.bib), q.i.bib?.year, `${label(q.i, q.p)}쪽`].filter(Boolean).join(', ')})`;
  /** 문장 뒤에 EndNote의 인용 표시를 붙여 복사한다 */
  function endnote(x, bib) { const t = Bib.temp(bib); if (!t) return toast('저자와 연도가 있어야 합니다. 정리 칸에서 채워 주세요.'); copyText(`${x} ${t}`); }
  const acts = (x, bib, plain) => h('div', { class: 'acts qa' }, h('button', { type: 'button', onclick: () => copyText(plain) }, '인용으로 복사'), h('button', { type: 'button', onclick: () => endnote(x, bib) }, 'EndNote용 복사'));
  async function read(i) { const l = []; for (const [k, d] of await Store.readAnn(i.id)) if (k.startsWith('a~')) for (const o of d.o || []) if (o.t === 'q' && !o.x1 && o.r) l.push({ i, p: k.split('~')[1], y: o.r[0][1], x: o.x, v: o.v || '', id: o.id }); return l.sort((a, b) => +a.p.slice(1) - +b.p.slice(1) || a.y - b.y); }
  async function quotes(topic = '') {
    const list = Store.live().filter(i => i.kind === 'paper' && i.hasPdf), all = [], box = h('div', { class: 'qall' }); let q = '', wait = list.length;
    const inp = h('input', { type: 'search', id: 'qq', placeholder: '문장, 메모, 저자에서 찾기', oninput: () => { q = inp.value.trim().toLowerCase(); draw(); } }), tops = h('div'), out = h('div');
    const draw = () => {
      const have = [...new Set(all.map(x => x.i))]; if (topic && !wait && !have.some(i => i.topics?.includes(topic))) topic = ''; fill(tops, pickT(have, topic, t => { topic = t; draw(); }));
      const l = all.filter(x => (!topic || x.i.topics?.includes(topic)) && (!q || [x.x, x.v, titleOf(x.i), ...(x.i.bib?.authors || [])].join(' ').toLowerCase().includes(q))), T = topic ? [topic] : [...topics(l.map(x => x.i)), ''];
      fill(out, T.map(t => { const a = l.filter(x => t ? x.i.topics?.includes(t) : !x.i.topics?.length); return a.length > 0 && h('section', {}, h('h2', { class: 'gh' }, t || '주제 없음', h('small', {}, a.length)), a.map(x => h('article', { class: 'q' }, h('blockquote', {}, x.x), x.v && h('p', { class: 'qv' }, x.v), h('button', { type: 'button', class: 'at', onclick: () => { m.done(); App.open(x.i, { p: x.p, y: Math.max(0, x.y - 60) }); } }, `${src(x.i)} · ${label(x.i, x.p)}쪽`), acts(x.x, x.i.bib, cited(x))))); }),
        wait > 0 ? h('p', { class: 'dim' }, `논문을 읽는 중 (${list.length - wait}/${list.length})`) : !l.length && h('p', { class: 'empty' }, q ? '맞는 문장이 없습니다.' : '논문에서 글자 도구로 문장을 끌어 고른 뒤 ‘옮길 문장’을 누르면 여기에 모입니다.'));
    };
    add(box, [inp, tops, out]); const m = modal('옮길 문장 모음', box, [btn('보이는 문장 모두 복사', () => { const l = all.filter(x => (!topic || x.i.topics?.includes(topic)) && (!q || [x.x, x.v, titleOf(x.i), ...(x.i.bib?.authors || [])].join(' ').toLowerCase().includes(q))); l.length ? copyText(l.map(x => cited(x) + (x.v ? '\n→ ' + x.v : '')).join('\n\n')) : toast('복사할 문장이 없습니다'); })]); m.classList.add('tall'); draw();
    for (let k = 0; k < list.length; k += 8) { const got = await Promise.all(list.slice(k, k + 8).map(i => read(i).catch(() => []))); if (!box.isConnected) return; all.push(...got.flat()); wait = Math.max(0, list.length - k - 8); draw(); }
  }
  return { table, two, quotes, acts, cited };
})();
