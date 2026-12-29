'use strict';
// 카테고리: 켜고 끄기, 새로 만들기, 고치기, 지우기, 자료 옮기기.
// 만든 카테고리 하나가 저장소의 물건 하나(kind: 'cat')다. 자료의 kind에는 그 id가 들어간다.
const Cats = (() => {
  const FORMS = [['내용', '직접 만들기', 'folder', [['내용']], []],
    ['실험노트', '실험노트', 'flask', [['목적'], ['재료·시약', 'todo'], ['방법', 'num'], ['결과'], ['고찰과 다음 할 일']], [['실험 종류', 'DNA 추출, PCR, qPCR, 전기영동, 시퀀싱, NGS 라이브러리, 세포 배양, 단백질 분석, 데이터 분석', 'm'], ['프로젝트'], ['시료', '', 'm'], ['결과 판정', '성공, 부분 성공, 실패, 다시 할 것'], ['걸린 시간(분)', '', 'n']]],
    ['임상노트', '임상노트', 'clip', [['개요', '', '수술·시술명'], ['준비', 'todo'], ['과정', 'num'], ['소견·결과', '', '소견'], ['배운 점'], ['다음에 주의할 점', 'li']], [['종류', '수술·시술, 진료, 병동·간호, 검사, 실습·참관, 컨퍼런스'], ['과', '간담췌외과, 위장관외과, 대장항문외과, 유방·갑상선외과, 흉부외과, 혈관외과, 신경외과, 정형외과, 성형외과, 산부인과, 비뇨의학과, 이비인후과, 안과, 내과, 신경과, 소아청소년과, 응급의학과, 마취통증의학과'], ['수술·검사명', '', 'm'], ['교수'], ['걸린 시간(분)', '', 'n']]],
    ['업무일지', '업무일지', 'case', [['오늘 할 일', 'todo'], ['업무 흐름', 'work']], [['프로젝트'], ['일 종류', '회의, 문서, 분석, 연락, 교육', 'm']]],
    ['회의록', '회의록', 'people', [['회의 흐름', 'meet'], ['다음 회의']], [['참석자', '', 'm'], ['회의 종류'], ['프로젝트']]]];
  const HOW = [['', '하나'], ['m', '여러 개'], ['n', '숫자']], IS = [null, /실험|연구/, /수술|시술|진료|간호|의료|임상|병원/, /업무/, /회의/];
  // 이미 만든 카테고리에 틀의 고르는 칸이 빠져 있으면 알려 준다: [틀 번호, 빠진 칸 이름들]
  const lack = c => { if (!c || c.nop) return null; const i = FORMS.findIndex((x, i) => i && (IS[i].test(c.name) || x[3].length > 2 && x[3].filter(([n, , was]) => catF(c).some(y => y[1] === n || y[1] === was)).length > x[3].length / 2)); if (i < 1) return null; const l = FORMS[i][4].map(x => x[0]).filter(n => !(c.p || []).some(x => x[1] === n)); return l.length ? [i, l] : null; };
  const START = [['', '글'], ['todo', '체크리스트'], ['num', '번호'], ['li', '글머리'], ['meet', '회의 흐름'], ['work', '업무 흐름']], split = s => [...new Set(String(s || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean))];
  const PICK = 'folder flask dna scope pill syringe steth pulse drop tooth clip case cal pen book bulb code calc mic camera globe chat people church music leaf paw plane pin cup cook cart coin gym trophy mark flag key sun palette build law heart star'.split(' ');
  const count = s => Store.live().filter(i => spaceOf(i.kind) === s).length;
  const chips = (a, cur, f, label) => h('div', { class: 'chips', role: 'group', 'aria-label': label }, a.map(([v, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': v === cur, onclick: () => f(v) }, n)));
  // 고를 것이 많으면 한 줄에 넣지 않고 여러 줄로 놓는다
  const choose = (a, cur, f, label) => a.length > 4 ? chips(a, cur, f, label) : segs(a, cur, f, label);

  function settings() {
    const box = h('div', { class: 'cats' }), draw = () => { const on = shown(); fill(box,
      h('p', { class: 'dim' }, '켜 둔 것만 홈 화면에 보입니다. 꺼도 자료와 필기는 지워지지 않습니다.'),
      parts().map(s => { const y = on.includes(s), n = count(s); return h('div', { class: 'crow' }, toggle(SPACES[s].name, y, () => { Store.putItem({ ...Store.settings(), hide: parts().filter(x => x === s ? y : !on.includes(x)) }); draw(); Lib.render(); }, `자료 ${n}개${y ? '' : ' · 숨김'}`, y && on.length === 1), BASE_S[s] ? h('i') : ibtn(SPACES[s].name + ' 고치기', 'pen', () => edit(Store.items.get(s), draw), 'tiny')); }),
      h('div', { class: 'link' }, btn('새 카테고리 만들기', () => edit(null, () => m.done()), 'primary'))); };
    const m = modal('카테고리 편집', box); draw();
  }

  function edit(c, after, start) {
    let name = c?.name || '', ic = c?.ic || 'folder', f = c ? catF(c).map(x => [...x]) : [[uid(), '내용', '']], ps = (c?.p || []).map(([k, n, o, w]) => [k, n, (o || []).join(', '), w || '']), form = c ? -1 : 0; const box = h('div', { class: 'cats' });
    const row = x => h('div', { class: 'inline' }, h('input', { class: 'cf', value: x[1], maxLength: 20, placeholder: '칸 이름', 'aria-label': '칸 이름', oninput: e => { x[1] = e.target.value; } }), h('select', { 'aria-label': '쓰는 모양', onchange: e => { x[2] = e.target.value; } }, START.map(([v, n]) => h('option', { value: v, selected: v === (x[2] || '') }, n))), ibtn('칸 빼기', 'x', () => { f = f.filter(y => y !== x); draw(); }, 'tiny'));
    const prow = x => h('div', { class: 'inline' }, h('input', { class: 'cp', value: x[1], maxLength: 12, placeholder: '예: 교수', 'aria-label': '정보 이름', oninput: e => { x[1] = e.target.value; } }), h('input', { class: 'co', value: x[2], disabled: x[3] === 'n', placeholder: x[3] === 'n' ? '숫자를 적습니다' : '고를 값 (쉼표로 구분, 비워도 됩니다)', 'aria-label': (x[1] || '정보') + '에서 고를 값', oninput: e => { x[2] = e.target.value; } }), h('select', { 'aria-label': (x[1] || '정보') + ' 고르는 방법', onchange: e => { x[3] = e.target.value; draw(); } }, HOW.map(([v, n]) => h('option', { value: v, selected: v === (x[3] || '') }, n))), ibtn('정보 빼기', 'x', () => { ps = ps.filter(y => y !== x); draw(); }, 'tiny'));
    // 틀을 입힌다. 고칠 때는 이름이 같은 칸을 이어 써서 적어 둔 글이 그대로 남는다
    const wear = i => { const [n, , icn, fs, pp] = FORMS[i], old = c ? catF(c) : [], hit = new Set(); form = i; f = fs.map(([t, s, was]) => { const o = old.find(x => x[1] === t || x[1] === was); if (o) hit.add(o[0]); return [o ? o[0] : uid(), t, s || '']; }); if (c) f.push(...old.filter(x => !hit.has(x[0])).map(x => [...x])); const own = ps.filter(x => x[1].trim() && !pp.some(y => y[0] === x[1])); ps = pp.map(([t, o, how]) => { const w = (c?.p || []).find(x => x[1] === t); return [w ? w[0] : uid(), t, split([...(w?.[2] || []), o].join(',')).join(', '), w ? w[3] || '' : how || '']; }); if (c) ps.push(...own); if (!c || /^(수술|시술|진료|간호|의료|임상)/.test(name) && i === 2) nm.value = name = i ? n : ''; ic = icn; draw(); };
    const nm = h('input', { id: 'catname', value: name, maxLength: 10, placeholder: '예: 실험노트', 'aria-label': '이름', oninput: e => { name = e.target.value; } });
    const draw = () => fill(box, [h('h3', {}, c ? '틀 바꾸기' : '어떤 기록인가요?'), chips(FORMS.map((x, i) => [i, x[1]]).slice(c ? 1 : 0), form, wear, '틀')],
      h('h3', { class: 'lab' }, '이름'), nm, h('h3', { class: 'lab' }, '아이콘'), h('div', { class: 'icons', role: 'group', 'aria-label': '아이콘' }, PICK.map((k, i) => h('button', { type: 'button', 'aria-label': `아이콘 ${i + 1}`, 'aria-pressed': k === ic, onclick: () => { ic = k; draw(); } }, icon(k)))),
      h('h3', { class: 'lab' }, '정리 칸에 적을 것'), f.map(row), btn('칸 더하기', () => { f.push([uid(), '', '']); draw(); $$('.cf', box).at(-1).focus(); }), h('h3', { class: 'lab' }, '골라 넣을 정보. 자주 쓰는 답을 미리 적어 두고 고릅니다'), ps.map(prow), btn('정보 더하기', () => { ps.push([uid(), '', '', '']); draw(); $$('.cp', box).at(-1).focus(); }), form === 2 && h('p', { class: 'dim' }, '환자 이름, 등록번호처럼 누구인지 알 수 있는 내용은 적지 마세요.'), h('p', { class: 'dim' }, '이름은 언제든 바꿀 수 있고, 칸을 빼도 이미 적은 글은 자료에 남습니다.')); draw(); if (start) wear(start);
    const save = () => {
      name = name.trim(); f = f.map(([k, n, s]) => [k, n.trim(), s || '']).filter(x => x[1]); const p = ps.map(([k, n, o, w]) => [k, n.trim(), w === 'n' ? [] : split(o), ...(w ? [w] : [])]).filter(x => x[1]); if (!name) { toast('이름을 적어 주세요'); return nm.focus(); }
      if (parts().some(s => s !== c?.id && SPACES[s].name === name) || name === '전체') { toast('같은 이름의 카테고리가 있습니다'); return nm.focus(); } if (!f.length) f = [[uid(), '내용', '']];
      const id = c?.id || 'cat' + uid(); Store.putItem({ ...(c || { id, kind: 'cat', at: Date.now() }), name, ic, f, p, fn: { ...c?.fn, ...Object.fromEntries(c ? c.f : []), ...Object.fromEntries(f) } }); m.done(); after?.(); if (!c) { Lib.select(id); toast(`‘${name}’ 카테고리를 만들었습니다`); } else Lib.render();
    };
    const m = modal(c ? '카테고리 고치기' : '새 카테고리', box, [c && btn('지우기', () => remove(c, () => { m.done(); after?.(); })), btn(c ? '저장' : '만들기', save, 'primary')].filter(Boolean));
  }

  // 지워도 자료는 남긴다. 적은 글은 옮겨 간 곳의 정리 칸 아래에 그대로 보인다
  function remove(c, after) {
    const l = Store.live().filter(i => i.kind === c.id), to = kinds().filter(k => k !== c.id && shown().includes(spaceOf(k))); let k = to.includes('etc') ? 'etc' : to[0]; if (!k) k = 'etc'; const box = h('div');
    const draw = () => fill(box, h('p', {}, l.length ? `자료 ${l.length}개는 지워지지 않습니다. 옮길 곳을 고르세요.` : '이 카테고리에는 자료가 없습니다.'), l.length > 0 && chips(to.map(x => [x, TYPES[x].name]), k, v => { k = v; draw(); }, '옮길 곳')); draw();
    const m = modal(`‘${c.name}’ 지우기`, box, [btn('취소', () => m.done()), btn('지우기', () => { l.forEach(i => setKind(i, k)); Store.putItem({ ...c, off: 1 }); m.done(); after(); Lib.render(); toast('카테고리를 지웠습니다'); }, 'danger')]);
  }

  function move(a, after) {
    let k = a.every(i => i.kind === a[0].kind) ? a[0].kind : ''; const box = h('div'), draw = () => fill(box, chips(kinds().map(x => [x, TYPES[x].name]), k, v => { k = v; draw(); }, '카테고리')); draw();
    const m = modal('카테고리 옮기기', [box, h('p', { class: 'dim' }, 'PDF, 필기, 적은 글은 그대로 옮겨집니다.')], [btn('옮기기', () => { if (!k) return; a.forEach(i => i.kind !== k && setKind(i, k)); m.done(); after?.(); toast('옮겼습니다'); }, 'primary')]);
  }
  return { settings, edit, lack, move, choose, chips };
})();
