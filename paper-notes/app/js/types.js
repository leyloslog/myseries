'use strict';
// 쓰임새(SPACES)로 화면을 나누고, 자료 종류(TYPES)마다 칸과 도구를 정한다.
// 새 종류는 TYPES에 한 줄 더하고 알맞은 쓰임새에 넣으면 된다.
const RD = ['안 읽음', '읽는 중', '다 읽음', '다시 볼 것'];
const TYPES = {
  paper: { name: '논문', st: RD, ml: 0, mr: 300, paper: 'line', cite: 1, tabs: ['info', 'quote', 'word', 'ref', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'journal', 'volume', 'issue', 'pages', 'doi', 'pmid'],
    f: [['motive', '학습동기', '이 논문을 읽는 이유, 이 연구가 시작된 까닭'], ['summary', '핵심 요약', '무엇을 물었고 무엇을 알아냈는지'], ['method', '연구방법', '시료, 설계, 분석 방법'], ['mine', '내 연구와 이어지는 점', '가져다 쓸 방법, 비교할 결과, 반박할 점']] },
  book: { name: '전공서적', st: RD, ml: 0, mr: 260, paper: 'line', cite: 1, tabs: ['info', 'toc', 'quote', 'word', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'edition', 'publisher'],
    f: [['unit', '단원 정리', '단원마다 핵심 내용'], ['terms', '중요 개념', '용어와 뜻'], ['unsure', '아직 모르는 것', '다시 찾아볼 내용']] },
  note: { name: '학습노트', st: ['정리 전', '정리 중', '정리 끝', '복습할 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'toc', 'word', 'memo', 'ai'], bib: ['title', 'subject', 'date'],
    f: [['summary', '핵심 정리', ''], ['question', '질문', '수업이나 공부 중 생긴 질문']] },
  etc: { name: '기타 자료', st: RD, ml: 0, mr: 220, paper: 'line', tabs: ['info', 'toc', 'quote', 'word', 'memo', 'ai'], bib: ['title', 'authors', 'date'], f: [['summary', '메모', '']] },
  exam: { name: '기출문제', st: ['안 풂', '푸는 중', '다 풂', '다시 풀 것'], ml: 0, mr: 0, paper: 'line', tabs: ['info', 'word', 'memo'], bib: ['title'],
    f: [['wrong', '오답 정리', '틀린 까닭과 다시 볼 개념']] },
  score: { name: '악보', st: ['연습 전', '연습 중', '완성'], ml: 0, mr: 0, paper: 'staff', turn: 1, hide: ['text', 'fold'], tabs: ['info', 'memo'], bib: ['title', 'authors', 'key'],
    f: [['spots', '연습할 곳', '마디 번호와 주의할 점']] },
};
const SPACES = {
  all: { name: '전체', ic: 'home' },
  paper: { name: '논문', ic: 'file', kinds: ['paper'] },
  study: { name: '공부', ic: 'book', kinds: ['book', 'note', 'etc'] },
  exam: { name: '기출', ic: 'omr', kinds: ['exam'] },
  score: { name: '악보', ic: 'music', kinds: ['score'] },
};
// 홈 화면에서 숨긴 쓰임새. 자료는 그대로 있고 서재에서만 보이지 않는다
const PARTS = Object.keys(SPACES).filter(s => s !== 'all');
const shown = () => { const off = Store.settings().hide || [], on = PARTS.filter(s => !off.includes(s)); return on.length ? on : PARTS; };
const kindsOf = s => s === 'all' ? shown().flatMap(x => SPACES[x].kinds) : SPACES[s].kinds;
// 메모 글자 크기(종이 위 포인트). 논문 본문이 보통 9~10.5pt라 그보다 조금 작게 둔다
const MEMO = { s: 6.5, m: 8, l: 10 }, memoPt = () => MEMO[Store.settings().memo] || MEMO.m;
const spaceOf = k => Object.keys(SPACES).find(s => s !== 'all' && SPACES[s].kinds.includes(k));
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
