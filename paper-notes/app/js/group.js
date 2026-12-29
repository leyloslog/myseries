'use strict';
// 묶음: 여러 번 다시 한 실험(1차, 2차 …)이나 단계로 나눈 기록을 한 줄로 묶는다.
// 묶음 하나가 저장소의 물건 하나다: { kind: 'grp', t 이름, m: 'try'|'step', l: [자료 id 순서대로] }
const Grp = (() => {
  const all = () => [...Store.items.values()].filter(g => g.kind === 'grp' && !g.del), mem = g => g.l.map(i => Store.items.get(i)).filter(i => i && !i.del), of = id => all().find(g => g.l.includes(id) && mem(g).length > 1);
  const nth = (g, k) => g.m === 'step' ? `${k + 1}단계` : `${k + 1}차`, tag = i => { const g = of(i.id); return g ? nth(g, mem(g).indexOf(i)) : ''; }, open = new Set(pref.get('grps', []));
  const put = g => Store.putItem(g), leave = ids => all().forEach(g => { if (g.l.some(i => ids.includes(i))) { const l = g.l.filter(i => !ids.includes(i)); l.length > 1 ? put({ ...g, l }) : put({ id: g.id, del: 1, u: g.u }); } });
  /** 같은 틀로 다음 기록을 만든다. 다시 시도면 계획은 그대로 가져오고 결과만 비운다 */
  function next(it, m) {
    let g = of(it.id); if (!g) g = { id: uid(), kind: 'grp', at: Date.now(), t: titleOf(it), m, l: [it.id] }; const n = newItem(it.kind, { title: titleOf(it) }), T = TYPES[it.kind], late = /결과|고찰|소견|배운|판정|다음|시간/; n.bib.date = today(); Object.assign(n, { paper: it.paper, gap: it.gap, ml: it.hasPdf ? 0 : it.ml, mr: it.hasPdf ? 0 : it.mr, topics: [...it.topics || []], ...(it.doc != null && { doc: it.doc }) });
    n.p = Object.fromEntries((T.p || []).filter(([k, name, , how]) => it.p?.[k] != null && how !== 'n' && !late.test(name)).map(([k]) => [k, structuredClone(it.p[k])])); if (m === 'try') for (const [k, name] of T.f) if (it.f?.[k] && !late.test(name)) n.f[k] = it.f[k].replace(/^( *- \[)[xX]\]/gm, '$1 ]');
    const b = (it.blanks || [])[0]; n.blanks = [{ id: uid(), after: '', w: b?.w || 595, h: b?.k === 'text' ? Math.round(b.w * 842 / 595) : b?.h || 842, ...(b?.k && { k: b.k }) }]; Store.putItem(n); put({ ...g, l: [...g.l, n.id] }); return n;
  }
  const go = n => { App.open(n); toast(`${tag(n)} 기록을 만들었습니다${of(n.id)?.m === 'try' ? '. 계획은 이어서 가져오고 결과는 비워 두었습니다.' : '.'}`); };
  // 정리 페이지 맨 위: 묶인 기록을 오가고 다음 것을 만든다
  function strip(it) {
    const g = of(it.id), c = catOf(it.kind); if (!g && !(c && /실험|연구/.test(c.name + (c.f || []).map(x => x[1]).join()) || c?.ic === 'flask')) return null;
    return h('div', { class: 'gstrip', role: 'group', 'aria-label': '묶음' }, g && mem(g).map((i, k) => h('button', { type: 'button', class: 'chip', 'aria-pressed': i.id === it.id, onclick: () => i.id !== it.id && App.open(i) }, nth(g, k))), (g ? [g.m] : ['try', 'step']).map(m => h('button', { type: 'button', class: 'chip plus', onclick: () => go(next(it, m)) }, icon('plus'), m === 'try' ? '다시 시도' : '다음 단계')));
  }
  const sub = (i, pick) => { const g = of(i.id); return [(!g || g.m === 'try') && { label: '다시 시도 만들기', do: () => go(next(i, 'try')) }, (!g || g.m === 'step') && { label: '다음 단계 만들기', do: () => go(next(i, 'step')) }, { label: '다른 기록과 묶기', do: pick }, g && { label: '묶음에서 빼기', do: () => { leave([i.id]); Lib.render(); } }]; };
  function make(a, after) {
    a = [...a].sort((x, y) => (x.bib?.date || '').localeCompare(y.bib?.date || '') || x.at - y.at); const had = of(a[0].id); let m = had?.m || 'try'; const t = h('input', { id: 'gname', value: had?.t || titleOf(a[0]), 'aria-label': '묶음 이름' }), box = h('div'), draw = () => fill(box, segs([['try', '여러 번 시도'], ['step', '단계별']], m, v => { m = v; draw(); }, '묶는 방법'), h('p', { class: 'dim' }, a.map((i, k) => nth({ m }, k) + ' ' + titleOf(i)).join(', '))); draw();
    const d = modal(`기록 ${a.length}개 묶기`, [t, box], [btn('묶기', () => { const ids = a.map(i => i.id); leave(ids); put({ id: uid(), kind: 'grp', at: Date.now(), t: t.value.trim() || titleOf(a[0]), m, l: ids }); d.done(); after?.(); toast('묶었습니다'); }, 'primary')]);
  }
  function menuOf(at, g) {
    menu(at, [{ label: '이름 바꾸기', do: () => { const i = h('input', { id: 'gname', value: g.t }), d = modal('묶음 이름', i, [btn('저장', () => { if (i.value.trim()) put({ ...g, t: i.value.trim() }); d.done(); Lib.render(); }, 'primary')]); i.focus(); } }, { label: g.m === 'try' ? '단계별로 바꾸기' : '여러 번 시도로 바꾸기', do: () => { put({ ...g, m: g.m === 'try' ? 'step' : 'try' }); Lib.render(); } }, mem(g).length > 1 && { label: '순서 바꾸기', do: () => order(g) }, '-', { label: '묶음 풀기', do: () => { put({ id: g.id, del: 1, u: g.u }); Lib.render(); toast('묶음을 풀었습니다. 기록은 그대로 있습니다.', ['되돌리기', () => { put({ ...g, u: Date.now() }); Lib.render(); }]); } }]);
  }
  function order(g) { let l = mem(g); const box = h('div', { class: 'olist2' }), draw = () => fill(box, l.map((i, k) => h('div', { class: 'cr2' }, h('button', { type: 'button', class: 'ib grip', 'aria-label': '끌어서 옮기기' }, icon('grip')), h('b', {}, nth(g, k)), h('span', {}, titleOf(i), h('small', {}, i.bib?.date || ''))))); draw(); dragSort(box, (a, b) => { l.splice(b, 0, ...l.splice(a, 1)); draw(); }); const m = modal('묶음 순서', box, [btn('끝내기', () => m.done(), 'primary')], () => { put({ ...g, l: l.map(i => i.id) }); Lib.render(); }); }
  /** 목록에서 같은 묶음의 기록을 한 줄 아래로 모은다 */
  function rows(a, row, flat) {
    if (flat) return a.map(i => row(i, tag(i))); const done = new Set(), map = new Map(); for (const g of all()) if (mem(g).length > 1) g.l.forEach(i => map.set(i, g));
    return a.map(i => { const g = map.get(i.id); if (!g) return row(i); if (done.has(g.id)) return null; done.add(g.id); const l = mem(g).filter(x => a.includes(x)), M = mem(g), on = open.has(g.id), res = M.map(x => propsOf(x).filter(p => /판정|결과/.test(p[1])).map(p => ptext(x, p[0]))[0]), sum = Object.entries(res.filter(Boolean).reduce((o, r) => (o[r] = (o[r] || 0) + 1, o), {})).map(([k, n]) => `${k} ${n}`).join(', ');
      return h('div', { class: 'grp' + (on ? ' on' : '') }, h('div', { class: 'grow' }, h('button', { type: 'button', class: 'ghead', 'aria-expanded': on, onclick: () => { on ? open.delete(g.id) : open.add(g.id); pref.set('grps', [...open]); Lib.render(); } }, icon('group'), h('span', {}, h('strong', {}, g.t), h('small', {}, [g.m === 'step' ? `${M.length}단계` : `${M.length}번 시도`, sum, M.map(x => x.bib?.date).filter(Boolean).sort().at(-1)].filter(Boolean).join(' · '))), icon('chev')), ibtn('묶음 더 보기', 'more', e => menuOf(e.currentTarget, g), 'tiny')), on && l.map(x => row(x, nth(g, M.indexOf(x))))); });
  }
  return { of, tag, strip, sub, make, next, rows, all };
})();
