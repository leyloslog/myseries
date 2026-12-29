'use strict';
// 논문 창: 노트를 보면서 서재의 논문을 작은 창으로 띄워 둔다. 글을 발췌하거나 그림을 캡처해 노트에 넣고,
// 넣은 것(물건 t:'i', k:'r')을 누르면 그 자리가 다시 열린다. src = { i 자료, p 쪽, x, y, r: [x, y, 너비, 높이] }
const Cite = (() => {
  const CAP = 17, K = 3, NAR = () => innerWidth <= 640; let el = null, it = null, pdf = null, docs = null, pages = [], z = 1, mode = '', got = null, hit = null, tok = null, big = false, geo = pref.get('cite', null), pinch = null;
  const $c = s => $(s, el), body = () => $c('.cv'), F = (s, b = 400) => `${b} ${s}px "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif`;
  const label = (i, p) => { const b = i.bib || {}, n = +p.slice(1), f = +(i.first || 0); return [[Bib.byline(b) || titleOf(i).slice(0, 30), b.year].filter(Boolean).join(', '), (f ? f + n - 1 : n) + '쪽'].join(' · '); };

  // ───────── 노트에 놓인 발췌 카드. 화면과 PDF가 같은 그림이다
  const mc = document.createElement('canvas').getContext('2d'), arts = new Map();
  function wrap(t, w) { mc.font = F(10.5); const out = []; let l = ''; for (const ch of t.replace(/\s+/g, ' ')) { if (mc.measureText(l + ch).width > w && l) { const k = l.lastIndexOf(' '); if (k > l.length * .5 && ch !== ' ') { out.push(l.slice(0, k)); l = l.slice(k + 1) + ch; } else { out.push(l); l = ch === ' ' ? '' : ch; } } else l += ch; } if (l) out.push(l); return out; }
  const tall = (o, w) => o.q ? Math.round(wrap(o.q, w - 24).length * 16 + CAP + 14) : 34;
  function paint(g, o, w, H, img) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, H); g.strokeStyle = '#c7c7cc'; g.lineWidth = .7; g.strokeRect(.35, .35, w - .7, H - .7); g.textBaseline = 'middle';
    if (img) g.drawImage(img, 1, 1, w - 2, H - CAP - 1); else if (o.q) { g.fillStyle = '#000'; g.fillRect(9, 9, 1.6, H - CAP - 14); g.font = F(10.5); g.fillStyle = '#1b1b1f'; wrap(o.q, w - 24).forEach((l, i) => g.fillText(l, 16, 9 + i * 16 + 8)); }
    g.font = F(o.q || img ? 8.5 : 11, o.q || img ? 500 : 600); g.fillStyle = o.q || img ? '#6c6c70' : '#000'; g.fillText((o.q || img ? '' : '논문  ') + o.v, 9, H - (o.q || img ? CAP / 2 + 1 : H / 2), w - 18);
  }
  const draw = (o, img) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(o.w * K); c.height = Math.round(o.h * K); g.scale(K, K); paint(g, o, o.w, o.h, img); return c.toDataURL(img ? 'image/jpeg' : 'image/png', .9); };
  const card = async o => draw(o, o.im ? await Media.load(Media.src(o.im)) : null);
  function fillCard(e, o, u) {
    if (o.im) return fill(e, u ? h('img', { src: u, alt: '논문 캡처' }) : h('span', {}, '캡처를 받는 중'), h('small', {}, o.v)); const k = [o.q, o.v, Math.round(o.w)].join('|'); let a = arts.get(k); if (!a) { a = draw(o); if (document.fonts?.status === 'loaded') arts.set(k, a); } fill(e, h('img', { src: a, alt: o.q || o.v }));
  }

  // ───────── 논문 고르기
  function choose() {
    const q = h('input', { type: 'search', id: 'cq', placeholder: '제목, 저자로 찾기' }), box = h('div', { class: 'clist' }), l = Store.live().filter(i => ['paper', 'book'].includes(i.kind)).sort((a, b) => (b.op || b.at) - (a.op || a.at));
    const draw = () => { const w = q.value.trim().toLowerCase().split(/\s+/), a = l.filter(i => w.every(x => [titleOf(i), ...(i.bib?.authors || []), i.bib?.year].join(' ').toLowerCase().includes(x))); fill(box, !a.length && h('p', { class: 'empty' }, l.length ? '맞는 논문이 없습니다' : '서재에 논문이 없습니다. 홈의 추가에서 PDF를 먼저 넣어 주세요.'), a.slice(0, 60).map(i => h('button', { type: 'button', class: 'orow', disabled: !i.hasPdf, onclick: () => { m.done(); open(i.id); } }, h('span', {}, h('b', {}, titleOf(i)), h('small', {}, [Bib.byline(i.bib), i.bib?.year, i.bib?.journal, !i.hasPdf && 'PDF 없음'].filter(Boolean).join(' · '))), icon('chev')))); };
    q.oninput = draw; const m = modal('어느 논문에서 가져올까요?', [q, box]); m.classList.add('tall'); draw();
  }

  // ───────── 창
  const tb = (ic, n, f, id) => h('button', { type: 'button', class: 'tool', data: { k: id || n }, onclick: f }, icon(ic), h('span', {}, n));
  function shell() {
    if (el) return; el = h('section', { id: 'cite', 'aria-label': '논문 창' }, h('header', {}, h('b', {}), ibtn('크게', 'big', () => { big = !big; place(); }, 'tiny cbig'), ibtn('논문 창 닫기', 'x', close, 'tiny')), h('div', { class: 'cv' }, h('div', { class: 'cpp' })), h('footer', {}), h('i', { class: 'crs', 'aria-label': '크기 바꾸기' })); $('#reader').append(el);
    const grab = (e, f) => { if (e.button > 0 || e.target.closest('button') || big) return; e.preventDefault(); const t = e.currentTarget, r = el.getBoundingClientRect(), x = e.clientX, y = e.clientY; t.setPointerCapture(e.pointerId); const mv = q => { geo = f(r, q.clientX - x, q.clientY - y); place(); }, up = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up); pref.set('cite', geo); }; t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up); };
    $c('header').addEventListener('pointerdown', e => grab(e, (r, dx, dy) => [r.left + dx, r.top + dy, r.width, r.height])); $c('.crs').addEventListener('pointerdown', e => grab(e, (r, dx, dy) => [r.left, r.top, r.width + dx, r.height + dy]));
    const b = body(); b.addEventListener('scroll', () => { view(); foot(true); }, { passive: true }); b.addEventListener('pointerdown', down); b.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, up);
    b.addEventListener('touchstart', e => { if (e.touches.length === 2) { G = null; const [p, q] = e.touches; pinch = { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY), z }; } if (mode || pinch) e.preventDefault(); }, { passive: false }); b.addEventListener('touchmove', e => { if (mode || pinch) e.preventDefault(); if (pinch && e.touches.length > 1) { const [p, q] = e.touches; pinch.n = clamp(pinch.z * Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) / pinch.d, 1, 5); $c('.cpp').style.transform = `scale(${pinch.n / pinch.z})`; } }, { passive: false }); b.addEventListener('touchend', e => { if (pinch && !e.touches.length) { const n = pinch.n; pinch = null; $c('.cpp').style.transform = ''; if (n) zoom(n); } });
    let w = 0, t; new ResizeObserver(() => { if (Math.abs(b.clientWidth - w) < 2) return view(); w = b.clientWidth; clearTimeout(t); t = setTimeout(() => el && layout(true), 120); }).observe(b); addEventListener('resize', place);
  }
  // 작은 창은 끌어서 옮기고 크기를 바꾼다. 크게 보기는 휴대폰에서는 화면 아래 대부분을, 넓은 화면에서는 오른쪽 절반을 쓴다
  function place() {
    if (!el) return; const W = innerWidth, H = innerHeight, top = $('#vwrap').getBoundingClientRect().top || 100; let g; if (big) g = NAR() ? [0, top, W, H - top] : [Math.round(W / 2), top, Math.floor(W / 2), H - top]; else { const d = NAR() ? [W - Math.min(W - 24, 330) - 12, H - Math.round(H * .46) - 24, Math.min(W - 24, 330), Math.round(H * .46)] : [W - 440, H - 540, 420, 520]; const [x, y, w, q] = geo || d; const cw = clamp(w, 250, W - 8), ch = clamp(q, 220, H - 8); g = [clamp(x, 4 - cw + 90, W - 90), clamp(y, 0, H - 60), cw, ch]; }
    el.classList.toggle('wide', big); Object.assign(el.style, { left: g[0] + 'px', top: g[1] + 'px', width: g[2] + 'px', height: g[3] + 'px' }); const b = $c('.cbig'); b.title = big ? '작게' : '크게'; b.setAttribute('aria-label', b.title);
  }
  async function open(id, to) {
    const i = Store.items.get(id); if (!i || i.del) return toast('이 논문은 서재에서 지워졌습니다'); if (!i.hasPdf) return toast('이 문헌에는 PDF가 없습니다'); shell(); place(); set(''); if (it?.id === id && pdf) return to ? go(to) : 0;
    const my = tok = {}; drop(); it = i; $c('header b').textContent = titleOf(i); fill($c('.cpp'), h('p', { class: 'dim' }, '여는 중')); foot();
    try { const buf = await Store.getPDF(i); if (tok !== my) return; if (!buf) throw new Error('원본 PDF가 이 기기에 없습니다'); const d = await V.loadPDF(buf), a = await Store.readAnn(id); if (tok !== my) return d.destroy(); pdf = d; docs = a; pages = []; for (let n = 1; n <= d.numPages; n++) { const v = (await d.getPage(n)).getViewport({ scale: 1 }); if (tok !== my) return; pages.push({ n, key: 'p' + n, w: v.width, h: v.height, objs: new Map() }); }
      for (const [k, q] of a) { const [t, p] = k.split('~'), g = t === 'a' && pages.find(x => x.key === p); if (g) for (const o of q.o || []) o.x === 1 ? g.objs.delete(o.id) : g.objs.set(o.id, o); }
      fill($c('.cpp'), pages.map(p => p.el = h('div', { class: 'cp', data: { n: p.n } }))); z = 1; layout(); if (to) go(to); foot(); } catch (e) { if (tok === my) { fill($c('.cpp'), h('p', { class: 'dim' }, e?.message || '열지 못했습니다')); it = null; } }
  }
  const drop = () => { pdf?.destroy(); pdf = null; pages = []; hit = got = null; };
  function close() { tok = null; drop(); el?.remove(); el = it = null; big = false; removeEventListener('resize', place); }
  const S = () => (body().clientWidth - 12) / Math.max(...pages.map(p => p.w), 1) * z;
  function layout(stay) {
    if (!pages.length) return; const b = body(), at = stay && spot(), s = S(); let y = 6; for (const p of pages) { p.top = y; Object.assign(p.el.style, { top: y + 'px', left: '6px', width: p.w * s + 'px', height: p.h * s + 'px' }); y += p.h * s + 8; if (p.s !== s) p.s = 0; } Object.assign($c('.cpp').style, { height: y + 'px', width: Math.max(...pages.map(p => p.w)) * s + 12 + 'px' }); if (at) { b.scrollTop = at.p.top + at.y * s; b.scrollLeft = at.x * s; } marks(); view();
  }
  const spot = () => { const b = body(), p = [...pages].reverse().find(p => p.top <= b.scrollTop + 8) || pages[0], w = p.el.offsetWidth / p.w || 1; return { p, y: Math.max(0, (b.scrollTop - p.top) / w), x: b.scrollLeft / w }; };
  const zoom = n => { z = clamp(n, 1, 5); layout(true); };
  let vt; function view() { clearTimeout(vt); vt = setTimeout(() => { if (!el || !pdf) return; const b = body(), a = b.scrollTop - 300, c = b.scrollTop + b.clientHeight + 300; for (const p of pages) { const on = p.top + p.h * S() > a && p.top < c; if (on && !p.s) render(p); else if (!on && p.cv) { p.cv.width = 0; p.cv.remove(); p.cv = null; p.s = 0; } } }, 30); }
  async function render(p) {
    const s = p.s = S(), d = pdf, k = Math.min(s * Math.min(devicePixelRatio || 1, 2.5), Math.sqrt(8e6 / (p.w * p.h))), c = document.createElement('canvas'); c.width = Math.round(p.w * k); c.height = Math.round(p.h * k); const g = c.getContext('2d'); try { const pg = await d.getPage(p.n); await pg.render({ canvasContext: g, viewport: pg.getViewport({ scale: k }) }).promise; } catch { return; } if (pdf !== d || p.s !== s) { c.width = 0; return; }
    g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'multiply'; V.marks(g, p, true); p.cv?.remove(); p.cv = c; p.el.prepend(c);
  }
  /** 연결해 둔 자리로 간다. 좁은 창에서는 그 부분의 너비에 맞춰 키운다 */
  function go(to) {
    const p = pages.find(x => x.key === to.p); if (!p) return; const r = to.r; hit = r ? { p: p.key, r } : null; const W = body().clientWidth - 12, base = W / Math.max(...pages.map(q => q.w)); z = r ? clamp((W - 16) / (r[2] * base), 1, NAR() && !big ? 2.4 : 1.8) : 1; layout(); const s = S(), b = body(); b.scrollTop = p.top + (r ? Math.max(0, r[1] - 26) : 0) * s; b.scrollLeft = r ? (r[0] - 6) * s : 0; view(); foot();
  }
  function marks() {
    $$('.cmk', el).forEach(e => e.remove()); const put = (k, rs, c) => { const p = pages.find(q => q.key === k), s = S(); rs.forEach(r => p?.el.append(h('i', { class: 'cmk ' + c, style: `left:${r[0] * s}px;top:${r[1] * s}px;width:${r[2] * s}px;height:${r[3] * s}px` }))); };
    if (hit) put(hit.p, [hit.r], 'src'); if (got) put(got.p.key, got.rs || [got.r], got.q ? 'txt' : 'box');
  }

  // ───────── 발췌와 캡처
  let G = null; const set = m => { mode = m; got = null; if (el) { body().classList.toggle('pick', !!m); marks(); foot(); } };
  const loc = (e, p) => { const r = p.el.getBoundingClientRect(), s = r.width / p.w; return [clamp((e.clientX - r.left) / s, 0, p.w), clamp((e.clientY - r.top) / s, 0, p.h)]; };
  function down(e) {
    const t = e.target.closest('.cp'); if (!mode || !t || e.button > 0 || pinch) return; e.preventDefault(); const p = pages[t.dataset.n - 1]; body().setPointerCapture(e.pointerId); G = { p, a: loc(e, p), id: e.pointerId }; got = null; hit = null; marks();
    if (mode === 'text' && !p.runs) { const my = pdf; my.getPage(p.n).then(async pg => { const R = await V.runs(pg); if (pdf === my) p.runs = R; await V.exact(pg, R).catch(() => {}); }).catch(() => {}); }
  }
  function move(e) {
    if (!G || e.pointerId !== G.id) return; const { p, a } = G, b = loc(e, p); G.b = b;
    if (mode === 'text') { const s = p.runs && V.span(p.runs, a, b); if (s?.r.length) { const x0 = Math.min(...s.r.map(q => q[0])), y0 = Math.min(...s.r.map(q => q[1])); got = { p, q: s.x, rs: s.r, r: [x0, y0, Math.max(...s.r.map(q => q[0] + q[2])) - x0, Math.max(...s.r.map(q => q[1] + q[3])) - y0] }; } }
    else got = { p, r: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])] }; marks();
  }
  function up(e) { if (!G || e.pointerId !== G.id) return; const g = G; G = null; if (mode === 'text' && g.b) { G = g; move(e); G = null; } if (got && (got.q ? !got.q.trim() : got.r[2] < 12 || got.r[3] < 12)) got = null; if (mode === 'text' && g.b && !got && g.p.runs && !g.p.runs.some(r => r.s.trim())) toast('이 쪽에는 고를 수 있는 글자가 없습니다. 캡처로 가져와 주세요.'); marks(); foot(); }
  async function take() {
    const g = got, i = it, d = pdf; if (!g || !V.it) return; if (V.it.id === i.id) return toast('다른 노트를 열고 넣어 주세요'); const n = V.it, src = { i: i.id, p: g.p.key, x: +g.r[0].toFixed(1), y: +g.r[1].toFixed(1), r: g.r.map(v => +v.toFixed(1)) }, v = label(i, g.p.key); let c = null;
    if (!g.q) { const k = Math.min(3, 1800 / Math.max(g.r[2], g.r[3])), pg = await d.getPage(g.p.n); c = document.createElement('canvas'); c.width = Math.round(g.r[2] * k); c.height = Math.round(g.r[3] * k); const x = c.getContext('2d'); await pg.render({ canvasContext: x, viewport: pg.getViewport({ scale: k, offsetX: -g.r[0] * k, offsetY: -g.r[1] * k }) }).promise; x.setTransform(k, 0, 0, k, -g.r[0] * k, -g.r[1] * k); x.globalCompositeOperation = 'multiply'; V.marks(x, g.p, true); }
    if (V.it !== n) return; set(''); if (big && NAR()) { big = false; place(); } Media.cite({ src, v, ...(g.q && { q: g.q.slice(0, 1500) }) }, c);
  }
  const whole = () => { if (!V.it || V.it.id === it.id) return toast('다른 노트를 열고 넣어 주세요'); const p = spot().p; Media.cite({ src: { i: it.id, p: p.key, x: 0, y: 0 }, v: label(it, p.key) + (it.bib?.authors?.length ? ' · ' + titleOf(it) : '') }); };
  function foot(num) {
    const f = $c('footer'); if (!f) return; if (num) { const n = $('.cn', f); if (n && pages.length) n.textContent = `${spot().p.n}/${pages.length}`; return; }
    if (got) return fill(f, btn('취소', () => set(mode)), btn('노트에 넣기', take, 'primary')); if (mode) return fill(f, h('span', { class: 'dim' }, mode === 'text' ? '가져올 문장을 끌어서 고르세요' : '가져올 부분을 네모로 끄세요'), btn('취소', () => set('')));
    fill(f, tb('quote', '발췌', () => set('text')), tb('crop', '캡처', () => set('cap')), tb('link', '쪽 연결', whole), h('i', { class: 'tgap' }), tb('minus', '작게', () => zoom(z / 1.35), 'out'), tb('plus', '크게', () => zoom(z * 1.35), 'in'), h('small', { class: 'cn' }, pages.length ? `${spot().p.n}/${pages.length}` : ''));
  }
  /** 이 노트에 가져온 것들. 정리 페이지에 모아 보여 준다 */
  const all = () => V.all('i').filter(x => x.o.k === 'r');
  return { CAP, choose, open, close, tall, card, fill: fillCard, all, label, get on() { return !!el; }, get item() { return it; } };
})();
