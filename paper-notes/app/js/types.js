'use strict';
// 쓰임새(SPACES)로 화면을 나누고, 자료 종류(TYPES)마다 칸과 도구를 정한다.
// 기본 종류는 여기에 있고, 사용자가 만든 카테고리(cats.js)는 저장소에서 읽어 같은 모양으로 보여 준다.
const RD = ['안 읽음', '읽는 중', '다 읽음', '다시 볼 것'];
const BASE_T = {
  paper: { name: '논문', st: RD, ml: 0, mr: 300, paper: 'line', cite: 1, tabs: ['info', 'quote', 'word', 'ref', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'journal', 'volume', 'issue', 'pages', 'doi', 'pmid'],
    f: [['motive', '학습동기', '이 논문을 읽는 이유, 이 연구가 시작된 까닭'], ['summary', '핵심 요약', '무엇을 물었고 무엇을 알아냈는지'], ['method', '연구방법', '시료, 설계, 분석 방법'], ['mine', '내 연구와 이어지는 점', '가져다 쓸 방법, 비교할 결과, 반박할 점']] },
  book: { name: '전공서적', st: RD, ml: 0, mr: 260, paper: 'line', cite: 1, tabs: ['info', 'toc', 'quote', 'word', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'edition', 'publisher'],
    f: [['unit', '단원 정리', '단원마다 핵심 내용'], ['terms', '중요 개념', '용어와 뜻'], ['unsure', '아직 모르는 것', '다시 찾아볼 내용']] },
  note: { name: '학습노트', st: ['정리 전', '정리 중', '정리 끝', '복습할 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'toc', 'word', 'memo', 'ai'], bib: ['title', 'subject', 'date'],
    f: [['summary', '핵심 정리', ''], ['body', '본문', ''], ['question', '질문', '수업이나 공부 중 생긴 질문']] },
  sem: { name: '세미나·학회', st: ['정리 전', '정리 중', '정리 끝', '다시 볼 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'toc', 'word', 'memo', 'ai'], bib: ['title', 'date'], p: [['spk', '발표자', []], ['host', '학회·모임', []]],
    f: [['core', '핵심 내용', '', 'li'], ['question', '질문', '물어볼 것, 나온 질문과 답'], ['mine', '내 연구에 쓸 점', ''], ['find', '찾아볼 논문', '', 'todo']] },
  etc: { name: '기타 자료', st: RD, ml: 0, mr: 220, paper: 'line', tabs: ['info', 'toc', 'quote', 'word', 'memo', 'ai'], bib: ['title', 'authors', 'date'], f: [['summary', '메모', '']] },
  exam: { name: '기출문제', st: ['안 풂', '푸는 중', '다 풂', '다시 풀 것'], ml: 0, mr: 0, paper: 'line', tabs: ['info', 'word', 'memo'], bib: ['title'],
    f: [['wrong', '오답 정리', '틀린 까닭과 다시 볼 개념']] },
  score: { name: '악보', st: ['연습 전', '연습 중', '완성'], ml: 0, mr: 0, paper: 'staff', turn: 1, hide: ['text', 'fold'], tabs: ['info', 'memo'], bib: ['title', 'authors'],
    f: [['spots', '연습할 곳', '마디 번호와 주의할 점']] },
};
const BASE_S = {
  all: { name: '전체', ic: 'home' },
  paper: { name: '논문', ic: 'file', kinds: ['paper'] },
  study: { name: '공부', ic: 'book', kinds: ['book', 'note', 'sem', 'etc'] },
  exam: { name: '기출', ic: 'omr', kinds: ['exam'] },
  score: { name: '악보', ic: 'music', kinds: ['score'] },
};
// 홈 화면에서 숨긴 쓰임새. 자료는 그대로 있고 서재에서만 보이지 않는다
const catOf = k => { const c = typeof k === 'string' ? Store.items.get(k) : null; return c?.kind === 'cat' ? c : null; }, made = new WeakMap();
const cats = () => [...Store.items.values()].filter(c => c.kind === 'cat' && !c.del && !c.off).sort((a, b) => a.at - b.at);
function catType(k) { const c = catOf(k); if (!c) return BASE_T.etc; if (!made.has(c)) made.set(c, { name: c.name, st: ['시작 전', '하는 중', '끝남'], ml: 0, mr: 220, paper: 'line', tabs: BASE_T.etc.tabs, bib: ['title', 'date'], p: c.p || [], f: c.f.map(([k, n, s]) => [k, n, '', s]) }); return made.get(c); }
// 모르는 종류(아직 덜 받아 온 카테고리 등)는 기타 자료로 보여 준다
const TYPES = new Proxy(BASE_T, { get: (o, k) => Object.hasOwn(o, k) ? o[k] : catType(k) });
const SPACES = new Proxy(BASE_S, { get: (o, k) => { if (Object.hasOwn(o, k)) return o[k]; const c = catOf(k); return c && !c.off && !c.del ? { name: c.name, ic: c.ic, kinds: [k] } : undefined; } });
const parts = () => [...Object.keys(BASE_S).filter(s => s !== 'all'), ...cats().map(c => c.id)], kinds = () => [...Object.keys(BASE_T), ...cats().map(c => c.id)];
const shown = () => { const off = Store.settings().hide || [], all = parts(), on = all.filter(s => !off.includes(s)); return on.length ? on : all; };
const kindsOf = s => s === 'all' ? shown().flatMap(x => SPACES[x].kinds) : SPACES[s].kinds;
// 메모 글자 크기(종이 위 포인트). 논문 본문이 보통 9~10.5pt라 그보다 조금 작게 둔다
const MEMO = { s: 6.5, m: 8, l: 10 }, memoPt = () => MEMO[Store.settings().memo] || MEMO.m;
const spaceOf = k => Object.keys(BASE_S).find(s => s !== 'all' && BASE_S[s].kinds.includes(k)) || (SPACES[k] ? k : 'study');
function setKind(it, k) { it.kind = k; if (!TYPES[k].st.includes(it.st)) it.st = TYPES[k].st[0]; it.turn = TYPES[k].turn || 0; if (k === 'exam') it.ex ||= { c: 5 }; Store.putItem(it); }
// 정리 칸: 지금 종류의 칸에, 다른 종류일 때 적어 둔 글이 있으면 뒤에 붙인다
// 실험노트에는 되풀이해서 쓰는 방법(프로토콜)을 함께 둔다. 같은 카테고리의 자료이고 pt가 붙는다. proto.js 참고
const PROTO_F = [['pm', '재료·시약', '', 'todo'], ['ps', '방법', '', 'num'], ['pc', '주의할 점', '', 'li'], ['pv', '이번 버전에서 바뀐 점', '']];
const labOf = k => { const c = catOf(k); return !!c && (/실험|연구/.test(c.name + (c.f || []).map(x => x[1]).join()) || c.ic === 'flask'); }, isPt = i => !!i?.pt && labOf(i.kind);
const fieldName = k => [...Object.values(BASE_T).flatMap(t => t.f), ...PROTO_F].find(x => x[0] === k)?.[1] || [...Store.items.values()].find(c => c.kind === 'cat' && c.fn?.[k])?.fn[k] || '메모';
const fieldsOf = i => { const f = isPt(i) ? PROTO_F : TYPES[i.kind].f; return [...f, ...Object.keys(i.f || {}).filter(k => i.f[k] && !f.some(x => x[0] === k)).map(k => [k, fieldName(k), ''])]; };
// 과·교수처럼 값을 골라 넣는 정보. 자료의 p에 들어간다
// 모양은 세 가지다: 하나 고르기(''), 여러 개 고르기('m'), 숫자('n')
const propsOf = i => { const p = TYPES[i.kind].p || []; return isPt(i) ? p.filter(x => /종류|프로젝트/.test(x[1])) : p; };
const pvals = (i, k) => [i.p?.[k] ?? ''].flat().filter(v => v !== ''), ptext = (i, k) => pvals(i, k).join(', ');
const TABS = { info: '정리', quote: '옮길 문장', word: '단어', ref: '참고문헌', memo: '메모', ai: '번역·요약', toc: '목차' };
const BIBN = { title: '제목', authors: '저자', year: '연도', journal: '학술지', volume: '권', issue: '호', pages: '쪽', doi: 'DOI', pmid: 'PMID', edition: '판', publisher: '출판사', key: '조성', subject: '과목', date: '날짜' };
const titleOf = i => i.bib?.title || i.title || '제목 없음';
const byOf = i => i.kind === 'paper' || i.kind === 'book' ? Bib.byline(i.bib) : (i.bib?.authors || []).join(', ');
function newItem(kind, bib = {}) {
  const T = TYPES[kind], my = pref.get('paper.' + kind, {}); // 마지막에 고른 노트 모양을 새 자료에도 쓴다
  return { id: uid(), kind, at: Date.now(), st: T.st[0], topics: [], f: {}, bib: { ...Bib.blank(), ...bib }, ml: T.ml, mr: T.mr, paper: my.paper || T.paper, gap: my.gap || 1, turn: T.turn || 0, first: kind === 'paper' ? firstPage(bib.pages) : '' };
}
const firstPage = p => (String(p || '').match(/^(\d{1,6})\s*[-–]/) || ['', ''])[1];
function setTopics(it, list) { it.topics = [...new Set(list.map(s => s.trim()).filter(Boolean))]; Store.putItem(it); }
const allTopics = () => [...new Set([...Store.settings().topics || [], ...Store.live().flatMap(i => i.topics || [])])].sort((a, b) => a.localeCompare(b, 'ko'));
