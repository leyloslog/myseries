'use strict';
// 케이스: 임상노트의 기록 하나. 케이스마다 적는 순서가 달라서 틀(cs)을 고르면 정리 칸이 바뀐다.
// 임상노트의 칸과 이름이 같은 칸은 그 칸을 이어 쓰므로, 틀을 바꾸거나 되돌려도 적은 글이 남는다.
const CASE_F = {
  op: [['cop', $t('수술 전 상태'), $t('왜 이 수술을 하게 됐는지, 수술 전 검사')], ['cpr', $t('준비'), '', 'todo'], ['cps', $t('과정'), '', 'num'], ['cfi', $t('소견·결과'), ''], ['cpo', $t('수술 후 경과'), $t('회복, 합병증, 병리 결과'), 'li'], ['cle', $t('배운 점'), ''], ['cwa', $t('다음에 주의할 점'), '', 'li']],
  pt: [['ccc', $t('주호소'), $t('환자가 가장 불편해한 것과 기간')], ['chx', $t('병력'), $t('현병력, 과거력, 먹는 약, 알레르기')], ['cex', $t('진찰·검사 소견'), ''], ['cdx', $t('진단과 감별진단'), '', 'num'], ['ctx', $t('치료와 경과'), $t('날짜마다 한 일과 달라진 점'), 'li'], ['cds', $t('고찰'), $t('이 케이스가 다른 점, 다르게 할 수 있었던 것')], ['cle', $t('배운 점'), '']],
  nu: [['chx', $t('병력'), $t('현병력, 과거력, 먹는 약, 알레르기')], ['cas', $t('간호사정'), $t('환자가 말한 것과 직접 본 것')], ['cex', $t('검사와 투약'), ''], ['cnd', $t('간호진단'), '', 'num'], ['cnp', $t('간호계획'), $t('목표와 하려는 일')], ['cnd2', $t('간호수행'), '', 'todo'], ['cne', $t('간호평가'), $t('목표에 이르렀는지')], ['cle', $t('배운 점'), '']],
};
const CLIN = /수술|시술|진료|간호|의료|임상|병원|케이스|증례|clinic|surg|medical|nurs|hospital|\bcases?\b|臨床|手術|診療|看護|医療|病院|症例|临床|手术|诊疗|护理|医疗|医院|病例|醫院|護理|醫療/i, clinOf = k => { const c = catOf(k); return !!c && !labOf(k) && !flowOf(k) && CLIN.test(canon(c.name)); };
const Case = (() => {
  const NAME = { '': $t('기본'), op: $t('수술·시술'), pt: $t('환자'), nu: $t('간호') }, OPT = { op: /수술|surg|手術|手术/i, pt: /진료|outpat|clinic|外来|診療|诊|診/i, nu: /간호|nurs|ward|看護|护理|護理/i };
  const set = i => i?.cs && clinOf(i.kind) ? CASE_F[i.cs] : null, like = (a, b) => canon(a) === canon(b);
  /** 케이스의 칸. 임상노트에 이름이 같은 칸이 있으면 그 칸의 id를 쓴다 */
  function fields(i) { const s = set(i); if (!s) return null; const own = TYPES[i.kind].f; return s.map(([k, n, ph, st]) => { const o = own.find(x => like(x[1], n)); return [o ? o[0] : k, n, ph, st]; }); }
  /** 틀을 고른다. ‘종류’가 비어 있으면 함께 채워 통계에 바로 쓰이게 한다 */
  function wear(i, cs) {
    i.cs = cs; pref.set('cs', cs); const t = (TYPES[i.kind].p || []).find(x => like(x[1], $t('종류'))), v = t && OPT[cs] && t[2].find(o => OPT[cs].test(o)); if (v && (!ptext(i, t[0]) || Object.values(OPT).some(r => r.test(ptext(i, t[0]))))) (i.p ||= {})[t[0]] = v; Store.putItem(i);
  }
  const pick = (cur, f) => segs(['op', 'pt', 'nu', ''].map(k => [k, NAME[k]]), cur || '', f, $t('케이스 틀'));
  const row = (i, after) => clinOf(i.kind) ? h('div', { class: 'prow cse' }, h('span', {}, $t('케이스')), pick(i.cs, cs => { Doc.settle(); Panel.flush(); wear(i, cs); after(); })) : null;
  // 틀마다 먼저 보일 정보. 나머지는 ‘정보 더 적기’를 눌러 편다. 적어 둔 것은 늘 보인다
  const MAIN = { op: ['과', '수술·검사명', '진단명', '내 역할'], pt: ['과', '진단명', '나이대·성별'], nu: ['과', '진단명', '나이대·성별'] }, wide = new Set();
  function props(i) { const l = propsOf(i); if (!set(i) || wide.has(i.id)) return [l, set(i) ? 0 : -1]; const a = l.filter(x => canon(x[1]) !== '종류' && (MAIN[i.cs].includes(canon(x[1])) || ptext(i, x[0]))); return [a, l.length - a.length || -1]; }
  const more = (i, n, after) => n < 0 ? null : h('div', { class: 'prow' }, h('span'), h('button', { type: 'button', class: 'pval none pmore', onclick: () => { n ? wide.add(i.id) : wide.delete(i.id); after(); } }, n ? $t('정보 더 적기 {0}개', n) : $t('줄여 보기')));
  // 수술명이나 진단명이 같은 지난 케이스. 새로 시작하기 전에 그때 배운 점과 주의할 점을 먼저 본다
  function before(i) {
    if (!clinOf(i.kind)) return []; const ks = (TYPES[i.kind].p || []).filter(x => ['수술·검사명', '진단명'].includes(canon(x[1]))).map(x => x[0]), mine = ks.map(k => pvals(i, k).map(v => v.toLowerCase())), day = o => o.bib?.date || ''; if (!mine.flat().length) return [];
    return Store.live().filter(o => o.id !== i.id && o.kind === i.kind && ks.some((k, n) => pvals(o, k).some(v => mine[n].includes(v.toLowerCase())))).sort((a, b) => day(b).localeCompare(day(a)) || b.at - a.at).map(o => ({ o, l: fieldsOf(o).filter(([k, n]) => ['배운 점', '다음에 주의할 점'].includes(canon(n)) && o.f?.[k]).map(([k]) => o.f[k]) })).filter(x => x.l.length);
  }
  function past(i) {
    const l = before(i); return l.length ? h('section', { class: 'dsec cpast' }, h('h2', {}, $t('지난 케이스에서 배운 점')), h('div', { class: 'psides' }, l.slice(0, 3).map(({ o, l }) => h('div', { class: 'pside' }, h('button', { type: 'button', class: 'pt', onclick: () => App.open(o) }, titleOf(o), h('small', {}, o.bib?.date || '')), l.map(t => Blocks.view(t.replace(/^( *)- \[[ xX]?\] /gm, '$1- '))))))) : null;
  }
  return { props, more, fields, wear, pick, row, past, before, NAME };
})();
