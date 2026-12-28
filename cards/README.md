# 나의 단어장

잊을 때쯤 다시 보여 주는 카드 암기 앱. 설치나 빌드 없이 `index.html`을 웹 서버로 열면 된다.
claude.ai 아티팩트로 열면 카드와 기록이 내 계정에 저장되고, 앱 안에서 AI로 단어장을 만든다. 다른 곳에서 열면 그 브라우저에만 저장된다.

| 파일 | 내용 |
|---|---|
| `core.js` | 표·엑셀·안키 읽기, 복습 날짜(FSRS), 두 기기의 기록 합치기. 화면과 무관 |
| `app.js`, `app.css` | 화면, 발음, 저장 |
| `vendor/` | ts-fsrs 5.4.2, fflate 0.8.2, fzstd 0.1.1, sql.js 1.13.0 (`LICENSES.txt`) |

## 가져오는 파일

첫 줄에 칸 이름을 적은 CSV·TSV·엑셀(xlsx)·JSON, 마크다운 표, 안키(apkg). 단어와 뜻만 있어도 된다.

```
단어,뜻,품사,발음,예문1,예문뜻1,예문2,예문뜻2,예문3,예문뜻3,쓰는 상황,활용형,함께 쓰는 말,비슷한 말,도움말,그림,소리,분류,메모,단어장
```

활용형은 `과거형: ran | 진행형: running`처럼 적는다. 예문은 하나만 있어도 된다.
그림 칸에는 그림문자(🎫)나 파일 이름(cat.jpg)을, 소리 칸에는 파일 이름(cat.mp3)을 적는다. 파일은 표와 함께 고르거나 zip 하나로 묶는다.

안키 파일은 글, 카드마다 그림 하나와 소리 하나를 가져온다(한 번에 그림 40MB, 소리 20MB까지). 외운 기록은 가져오지 않는다.

## 검사

```
node --test test/core.test.js
PART=1 node test/app.test.js & PART=2 node test/app.test.js & PART=3 node test/app.test.js & wait   # playwright 필요
```
