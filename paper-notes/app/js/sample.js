'use strict';
// 연습용 예시: 기기 안에서 PDF를 만들고, 접기·메모·연결을 미리 넣어 둔다.
const Sample = (() => {
  const T = {
    title: 'Reading with margins: a practice document', by: 'My Notes sample, not a published article',
    body: [['Abstract', 'This document is a practice sheet for the reading app. It is laid out like a two-column paper so that you can try highlighting, folding and margin notes before opening your own files. Nothing in it is a research result.'],
      ['1 Why margins matter', 'A printed page leaves little room for thinking. When notes sit far from the sentence that prompted them, the link between the two is soon lost. Keeping the notebook attached to the page lets a question stay beside its source, and lets a line run from one to the other.', 'Try this: choose the pen and draw a line that starts on this sentence and ends in the ruled space on the right. The page and the notebook are one sheet, so the stroke is not cut at the edge.'],
      ['2 Methods', 'Select a sentence with the text tool and choose where it goes. A highlight stays on the page, a note opens a card in the margin, and a quotation is collected with its page number.', 'The paragraph below is long on purpose. It holds details that a reader might skip on a second reading, such as buffer volumes, instrument settings and catalogue numbers. Choose the fold tool, drag from the top of this paragraph to its end, and it closes into a thin band.', 'A fold does not delete anything. Press the band to open it again, and press the small mark at its side to close it. Folding also works across pages, which is useful for long reference lists and appendices.'],
      ['3 Results', 'There are no results here. In a real paper this is where a table would be, and a link from the claim in the abstract to that table saves many page turns. Choose the link tool, press here, and then press the abstract on the first page.', 'After a jump, the button at the lower left returns to the place you came from. Links can also lead to another document in the library.'],
      ['4 Discussion', 'Write in your own words what the paper adds to your research while it is still open. The panel on the right keeps the summary, the methods and the connection to your own work in separate fields, and sends them to the reference manager with the citation.']],
    refs: ['Ahn SJ, Kim HJ, Lee A, Min SS, Kim E, Kim S. Discrimination of three Angelica herbs using LC-QTOF/MS combined with multivariate analysis. Food Addit Contam Part A. 2022;39(7):1195-1205. doi:10.1080/19440049.2022.2069291', 'Kim SS, Eun JW, Cho HJ, et al. Microbiome as a potential diagnostic and predictive biomarker in severe alcoholic hepatitis. Aliment Pharmacol Ther. 2021;53(4):540-551. doi:10.1111/apt.16200'],
  };
  async function make() {
    const { PDFDocument, StandardFonts, rgb } = PDFLib, d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.TimesRoman), B = await d.embedFont(StandardFonts.TimesRomanBold), ink = rgb(.1, .1, .12); let pg, x, y, col = 0, bot = 60;
    const page = () => { pg = d.addPage([595, 842]); col = 0; x = 52; y = 780; }, next = () => { if (col) page(); else { col = 1; x = 306; y = pg === first ? 660 : 780; } }; page(); const first = pg;
    const put = (t, f, s, w, lead, ind = 0) => { let l = ''; const out = () => { if (y < bot) next(); pg.drawText(l, { x: x + ind, y, size: s, font: f, color: ink }); y -= lead; l = ''; }; for (const q of t.split(' ')) { if (f.widthOfTextAtSize(l + q, s) > w - ind) out(); l += (l ? ' ' : '') + q; } if (l) out(); };
    put(T.title, B, 21, 490, 26); y -= 4; put(T.by, R, 11, 490, 14); y = 660; for (const [hd, ...ps] of T.body) { if (y < 120) next(); y -= 6; put(hd, B, 12, 237, 17); for (const p of ps) { put(p, R, 10.5, 237, 14.2); y -= 7; } }
    if (y < 180) next(); y -= 6; put('References', B, 12, 237, 17); T.refs.forEach((r, i) => { pg.drawText(`${i + 1}.`, { x, y, size: 9, font: R }); put(r, R, 9, 237, 11.5, 14); y -= 4; }); d.setTitle(T.title); return (await d.save()).buffer;
  }
  async function open() {
    const old = Store.live().find(i => i.sample === 1); if (old) return App.open(old);
    const it = newItem('paper', { title: $t('{0} 연습 문서', APPNAME) }); it.sample = 1; it.first = ''; it.topics = [$t('연습')]; it.f = { motive: $t('앱에 익숙해지기 위한 연습 문서입니다. 자유롭게 써 보고 지워도 됩니다.') }; await Store.putPDF(it, await make()); await App.open(it);
    const p = V.pages[0], runs = await V.text(1), line = s => runs.filter(r => r.s.includes(s))[0], sel = (a, b) => { const i = runs.findIndex(r => r.s.includes(a)), j = runs.findIndex((r, k) => k >= i && r.s.includes(b)); const q = runs.slice(i, j + 1).filter(r => r.s.trim()); return { r: q.map(r => [r.x, r.y, r.w, r.h].map(v => +v.toFixed(1))), x: Bib.joinLines(q.map(r => r.s)) }; };
    const s1 = sel('notes sit far', 'soon lost'); if (s1.r.length) { V.add(p, { t: 'm', k: 'h', c: HILITES[0], ...s1 }, false); V.memoAt(p, 0, s1.r[0][1], { a: V.mid(s1), q: s1.x.slice(0, 90), v: $t('메모와 원문이 선으로 이어집니다. 위쪽 띠를 끌어 옮겨 보세요.') }, false); }
    const a = line('The paragraph below'), b = line('closes into'); if (a && b && b.y > a.y) V.add(p, { t: 'f', y0: a.y + 14, y1: b.y - 2, o: 1 }, false); V.undoS = [];
  }
  /** 사용법에서 쓰는 다섯 문항짜리 시험지 */
  async function exam() {
    const { PDFDocument, StandardFonts } = PDFLib, d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.TimesRoman), B = await d.embedFont(StandardFonts.TimesRomanBold), pg = d.addPage([595, 842]); pg.drawText('Practice test', { x: 52, y: 776, size: 20, font: B });
    [['3 + 4 =', [5, 6, 7, 8, 9]], ['12 - 5 =', [4, 5, 6, 7, 8]], ['6 x 3 =', [12, 15, 18, 21, 24]], ['20 / 4 =', [2, 3, 4, 5, 6]], ['9 + 8 =', [15, 16, 17, 18, 19]]].forEach(([q, l], i) => { const y = 720 - i * 120; pg.drawText(`${i + 1}. ${q}`, { x: 52, y, size: 13, font: R }); l.forEach((v, k) => pg.drawText(`(${k + 1}) ${v}`, { x: 70 + k * 90, y: y - 28, size: 12, font: R })); }); return (await d.save()).buffer;
  }
  return { open, make, exam };
})();
