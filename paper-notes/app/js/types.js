'use strict';
// 자료 종류마다 다른 칸과 기능. 새 종류는 여기에 한 줄 더하면 된다.
const RD = ['안 읽음', '읽는 중', '다 읽음', '다시 볼 것'];
const TYPES = {
  paper: { name: '논문', c: '#2b3a9b', st: RD, ml: 0, mr: 300, paper: 'line', tabs: ['info', 'quote', 'ref', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'journal', 'volume', 'issue', 'pages', 'doi', 'pmid'],
    f: [['motive', '학습동기', '이 논문을 읽는 이유, 이 연구가 시작된 까닭'], ['summary', '핵심 요약', '무엇을 물었고 무엇을 알아냈는지'], ['method', '연구방법', '시료, 설계, 분석 방법'], ['mine', '내 연구와 이어지는 점', '가져다 쓸 방법, 비교할 결과, 반박할 점']] },
  book: { name: '전공서적', c: '#1f7a6b', st: RD, ml: 0, mr: 260, paper: 'line', tabs: ['info', 'toc', 'quote', 'memo', 'ai'], bib: ['title', 'authors', 'year', 'edition', 'publisher'],
    f: [['unit', '단원 정리', '단원마다 핵심 내용'], ['terms', '중요 개념', '용어와 뜻'], ['unsure', '아직 모르는 것', '다시 찾아볼 내용']] },
  score: { name: '악보', c: '#b0305c', st: ['연습 전', '연습 중', '완성'], ml: 0, mr: 0, paper: 'staff', turn: 1, tabs: ['info', 'memo'], bib: ['title', 'authors', 'key'],
    f: [['spots', '연습할 곳', '마디 번호와 주의할 점']] },
  note: { name: '학습노트', c: '#c06a00', st: ['정리 전', '정리 중', '정리 끝', '복습할 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'toc', 'memo', 'ai'], bib: ['title', 'subject', 'date'],
    f: [['summary', '핵심 정리', ''], ['question', '질문', '수업이나 공부 중 생긴 질문']] },
  etc: { name: '기타 자료', c: '#5b5b66', st: RD, ml: 0, mr: 220, paper: 'line', tabs: ['info', 'toc', 'quote', 'memo', 'ai'], bib: ['title', 'authors', 'date'], f: [['summary', '메모', '']] },
};
const TABS = { info: '정리', quote: '옮길 문장', ref: '참고문헌', memo: '메모', ai: '번역·요약', toc: '목차' };
const BIBN = { title: '제목', authors: '저자', year: '연도', journal: '학술지', volume: '권', issue: '호', pages: '쪽', doi: 'DOI', pmid: 'PMID', edition: '판', publisher: '출판사', key: '조성', subject: '과목', date: '날짜' };
const titleOf = i => i.bib?.title || i.title || '제목 없음';
const byOf = i => i.kind === 'paper' || i.kind === 'book' ? Bib.byline(i.bib) : (i.bib?.authors || []).join(', ');
function newItem(kind, bib = {}) {
  const T = TYPES[kind];
  return { id: uid(), kind, at: Date.now(), st: T.st[0], topics: [], f: {}, bib: { ...Bib.blank(), ...bib }, ml: T.ml, mr: T.mr, paper: T.paper, turn: T.turn || 0, first: kind === 'paper' ? firstPage(bib.pages) : '' };
}
const firstPage = p => (String(p || '').match(/^(\d{1,6})\s*[-–]/) || ['', ''])[1];
function setTopics(it, list) { it.topics = [...new Set(list.map(s => s.trim()).filter(Boolean))]; Store.putItem(it); }
const allTopics = () => [...new Set([...Store.settings().topics || [], ...Store.live().flatMap(i => i.topics || [])])].sort((a, b) => a.localeCompare(b, 'ko'));
