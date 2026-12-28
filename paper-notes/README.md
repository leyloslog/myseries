# 나의 노트

PDF를 읽으며 필기하고 정리하는 앱. 굿노트(필기)와 리퀴드텍스트(여백·접기·연결)를 한 화면에 두고, 논문에는 서지와 참고문헌을 붙였다. 저장소 바깥쪽의 사진정리 앱과는 상관이 없다.

Claude 아티팩트로 올려 쓴다. 빌드 과정은 없고 `app/`이 그대로 올라간다.

| 파일 | 내용 |
|---|---|
| `app/js/types.js` | 기본 카테고리(논문·공부·기출·악보)와, 자료 종류마다 다른 칸·탭·도구 |
| `app/style.css` | 흑백, Pretendard. 나의 책장·나의 단어장과 같은 색 이름과 알약 메뉴 |
| `app/js/cats.js` | 사용자가 만드는 카테고리: 켜고 끄기, 만들기, 고치기, 지우기, 자료 옮기기 |
| `app/js/viewer.js` | PDF 그리기, 좌우 여백, 접기, 메모, 연결, 펜·손가락 입력 |
| `app/js/ink.js` | 획 압축, 보정, 필압, 지우개·올가미 계산 |
| `app/js/bib.js` | RIS·ENW·NBIB·EndNote XML·BibTeX 읽기, RIS·BibTeX 쓰기, 참고문헌 뽑기 |
| `app/js/exam.js` | 기출문제: 시험 정보, 디데이, 타이머, OMR(큰 창·작은 창), 채점 |
| `app/js/words.js` | 모르는 단어 담기, 아무 AI에나 붙여넣을 요청문과 답 읽기, 나의 단어장(별개 아티팩트)에 붙여넣을 CSV |
| `app/js/store.js` | 이 기기(IndexedDB)와 계정 저장소를 맞추기, 두 기기 필기 합치기 |
| `app/js/services.js` | PubMed 커넥터, Claude 번역·요약 |
| `app/js/panel.js` `library.js` `export.js` `sample.js` `main.js` | 정리 칸, 서재, 내보내기, 연습 문서, 화면 틀 |
| `app/vendor` | pdf.js 3.11.174, pdf-lib 1.17.1, 한국어 CMap |

아티팩트 권한 선언: `db`, `user`, `assets`, `downloads`, `mcp`(PubMed의 `search_articles`, `get_article_metadata`), `sample`(images), `ui`(claims all).

## 저장

- 서지·정리·필기는 `data/users/<내 id>/` 아래에 있어 다른 사람은 읽지 못한다. PDF 원본은 아티팩트 파일 보관함에 있다(편집 권한자는 목록을 볼 수 있다).
- 원본은 32MB까지만 계정에 올라간다. 더 크면 불러온 기기에만 남고, 필기는 똑같이 맞춰진다.
- 필기는 획·메모마다 시각이 있어, 두 기기에서 같은 쪽에 써도 합쳐진다.

## 검증

```
node test/unit.js     # 서지·참고문헌·필기 계산
node test/exam.js     # 기출: OMR, 작은 창, 타이머, 채점
node test/words.js    # 단어: 담기, 채우기, 보내기
node test/design.js   # 디자인: 디자인-지침.md의 크기·자리·색을 다섯 화면에서 잰다
node test/e2e.js      # 실제 브라우저에서 펜·손가락 입력까지 (playwright 필요)
```

`test/mock.js`는 계정 저장소·PubMed·Claude의 대역이다.

## 정리 페이지와 글쓰기 (`app/js/doc.js`)

- `Blocks`: 한 줄이 한 덩이인 글쓰기 칸. 자료의 `f`에 마크다운 글자(`- [ ] `, `- `, `1. `, `# `, `> `, `---`)로 저장한다. 정리 칸과 정리 페이지가 함께 쓴다.
- `Doc`: 노트 맨 위의 정리 페이지. 만든 카테고리와 학습노트는 켜져 있고, 자료의 `doc`(1/0)으로 바꾼다. 내보낸 PDF의 맨 앞에도 들어간다.
- 과·교수처럼 고르는 정보: 카테고리의 `p`(`[id, 이름, 고를 값[]]`)와 자료의 `p`.
- 검사: `node test/notes.js`
