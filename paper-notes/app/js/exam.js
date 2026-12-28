'use strict';
// 기출문제: 시험 정보, 디데이, 제한 시간, OMR 답안지, 채점.
// OMR은 큰 창과 작은 창(PiP) 가운데 하나로만 보인다. 시험지를 누르면 작은 창이 된다.
const Exam = (() => {
  const int = v => Math.max(0, parseInt(v, 10) || 0), pad = n => String(n).padStart(2, '0');

  // ── 계산 (화면 없이 검사할 수 있다)
  function dleft(date, now = new Date()) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date || ''); return m ? Math.round((Date.UTC(m[1], m[2] - 1, m[3]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) : null; }
  const dday = (date, now) => { const n = dleft(date, now); return n == null ? '' : n > 0 ? 'D-' + n : n === 0 ? 'D-DAY' : 'D+' + -n; };
  const clock = ms => { const s = Math.floor(Math.abs(ms) / 1000), H = Math.floor(s / 3600); return (H ? H + ':' + pad(Math.floor(s / 60) % 60) : pad(Math.floor(s / 60))) + ':' + pad(s % 60); };
  // '16-22, 29'처럼 적은 문항 번호를 풀어 준다
  function numbers(s, max = 300) { const o = new Set(); for (const m of String(s || '').matchAll(/(\d+)(?:\s*[-~–]\s*(\d+))?/g)) for (let i = +m[1]; i <= Math.min(max, +(m[2] || m[1])); i++) if (i) o.add(i); return o; }
  const norm = v => String(v ?? '').replace(/\s+/g, '').toLowerCase();
  // 번호 묶음을 '16-22, 29'로 줄여 적는다
  function pack(set) { const l = [...set].sort((a, b) => a - b), o = []; for (let i = 0; i < l.length; i++) { let j = i; while (l[j + 1] === l[j] + 1) j++; o.push(j > i ? l[i] + '-' + l[j] : '' + l[i]); i = j; } return o.join(', '); }
  // 배점: 문항마다 적은 점수가 먼저고, 없으면 모든 문항 배점(pt)을 쓴다. 아무것도 없으면 null
  const dec = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return x >= 0 ? Math.round(x * 100) / 100 : null; }, r2 = x => Math.round(x * 100) / 100;
  const ptOf = (ex, i) => dec(ex?.pts?.[i]) ?? dec(ex?.pt);
  function total(ex, n) { const r = { sum: 0, none: 0 }; for (let i = 1; i <= n; i++) { const p = ptOf(ex, i); p == null ? r.none++ : r.sum += p; } r.sum = r2(r.sum); r.used = r.none < n; return r; }
  // 정답을 넣은 문항만 센다. 모두 고르기는 고른 것이 정답과 똑같아야 맞음. 배점이 있으면 점수의 합, 없으면 100점으로 바꾼 값
  function grade(n, a = {}, key = {}, ex) { const r = { ok: 0, of: 0, wrong: [] }, use = total(ex, n).used; let got = 0, tot = 0; for (let i = 1; i <= n; i++) { if (!norm(key[i])) continue; const p = ptOf(ex, i) || 0; r.of++; tot += p; if (norm(a[i]) === norm(key[i])) { r.ok++; got += p; } else r.wrong.push(i); } r.pt = use ? r2(got) : r.of ? Math.round(r.ok / r.of * 100) : 0; if (use) r.tot = r2(tot); return r; }
  const ptText = t => t.tot != null && t.tot !== 100 ? `${t.pt}/${t.tot}점` : t.pt + '점', picks = v => norm(v).split(',').filter(Boolean);
  const spent = (r, now = Date.now()) => r ? (r.el || 0) + (r.at ? Math.max(0, now - r.at) : 0) : 0;
  if (typeof module !== 'undefined') return { dleft, dday, clock, numbers, pack, total, grade, spent, ptText };

  // ── 시험 정보
  const day = d => { const [, m, x] = d.split('-'); return `${+m}월 ${+x}일`; };
  const all = () => Store.live().filter(i => i.kind === 'exam'), names = () => [...new Set(all().map(i => i.ex?.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const SAME = ['date', 'min', 'n', 'c', 'pass', 'w'];
  // 시험 날짜는 시험의 것이라, 같은 시험의 기출에는 함께 적용한다
  function share(ex, me) { if (!ex.name || !ex.date) return; const o = all().filter(i => i !== me && i.ex?.name === ex.name && i.ex.date !== ex.date); o.forEach(i => { i.ex.date = ex.date; Store.putItem(i); }); if (o.length) toast(`‘${ex.name}’ 기출 ${o.length}개에도 시험일을 적용했습니다`); }
  function form(ex, on, me) {
    const box = h('div', { class: 'exf' }), row = (n, el) => h('label', { class: 'bl' }, h('span', {}, n), el);
    const inp = (k, ph, o = {}) => h('input', { id: 'x-' + k, value: ex[k] || '', placeholder: ph, ...o, oninput: e => { ex[k] = o.inputMode ? int(e.target.value) || '' : e.target.value.trim(); on(); }, onchange: o.onchange });
    const draw = () => fill(box,
      row('시험 종류', inp('name', '예: 정보처리기사 필기', { list: 'exams', onchange: () => { const p = all().filter(i => i !== me && i.ex?.name === ex.name).sort((a, b) => b.at - a.at)[0]; if (!p) return; let ch = 0; for (const k of SAME) if (!ex[k] && p.ex[k]) { ex[k] = p.ex[k]; ch = 1; } if (ch) { on(); draw(); } } })),
      row('연도·회차', inp('round', '예: 2025년 1회')), row('과목', inp('subj', '없으면 비워 두세요')),
      row('시험 볼 날', inp('date', '', { type: 'date', onchange: () => me && share(ex, me) })),
      row('제한 시간', h('div', { class: 'unit' }, inp('min', '예: 150', { inputMode: 'numeric' }), '분')),
      row('문항 수', h('div', { class: 'unit' }, inp('n', '예: 100', { inputMode: 'numeric' }), '문항')),
      row('보기 수', segs([3, 4, 5].map(c => [c, c + '개']), ex.c || 5, c => { ex.c = c; on(); draw(); }, '보기 수')),
      row('모두 고르기', inp('m', '예: 3, 7-9')), row('주관식', inp('w', '예: 16-22, 29')), row('합격 점수', h('div', { class: 'unit' }, inp('pass', '예: 60', { inputMode: 'numeric' }), '점')));
    draw(); let dl = $('#exams'); if (!dl) document.body.append(dl = h('datalist', { id: 'exams' })); fill(dl, names().map(n => h('option', { value: n }))); return box;
  }
  const exOf = i => i.ex ||= { c: 5 }, count = i => Math.min(300, int(i.ex?.n));

  // ── 답안지와 시간
  let big = false, mode = 'me', tick = null, last = null, pos = pref.get('pip', null); const box = () => $('#omr'), pip = () => $('#pip');
  const on = () => V.it?.kind === 'exam', run = () => V.it.run ||= { a: {}, q: {}, el: 0 }, save = () => Store.putItem(V.it);
  const left = () => { const m = int(V.it.ex?.min) * 6e4; return m ? m - spent(V.it.run) : null; };
  function paint() {
    if (!on()) return; const l = left(), r = V.it.run, over = l != null && l < 0, t = r?.end ? clock(spent(r)) : l == null ? clock(spent(r)) : (over ? '+' : '') + clock(over ? l : Math.ceil(l / 1000) * 1000);
    for (const e of $$('.xt')) { if (e.textContent !== t) e.textContent = t; e.classList.toggle('over', over && !r?.end); } const s = r?.end ? '걸린 시간' : over ? '시간 초과' : l == null ? '걸린 시간' : '남은 시간'; for (const e of $$('.xl')) if (e.textContent !== s) e.textContent = s;
    if (!r?.at) return; pref.set('beat', { i: V.it.id, t: Date.now() });
    if (l != null && last != null) { if (last > 0 && l <= 0) toast('제한 시간이 끝났습니다. 넘긴 시간은 +로 보입니다.'); else if (last > 3e5 && l <= 3e5) toast('5분 남았습니다'); } last = l;
  }
  function start() { const r = run(); if (r.end) return; r.at = Date.now(); last = left(); if (V.it.st === TYPES.exam.st[0]) V.it.st = TYPES.exam.st[1]; save(); draw(); }
  function pause(quiet) { const r = V.it?.run; if (!r?.at) return; r.el = spent(r); r.at = 0; save(); if (!quiet) draw(); }
  async function finish() {
    const r = run(), n = count(V.it), miss = n - done(); if (!await ask('풀이를 끝낼까요?', miss ? `아직 답하지 않은 문항이 ${miss}개 있습니다. 시간이 멈추고 채점할 수 있습니다.` : '시간이 멈추고 채점할 수 있습니다.', '끝내기') || !on()) return;
    pause(true); r.end = Date.now(); (V.it.tries ||= []).unshift({ d: today(), ms: r.el || 0 }); V.it.st = TYPES.exam.st[2]; score(); mode = Object.keys(V.it.key || {}).length ? 'me' : 'key'; save(); draw(); Panel.show();
  }
  async function again() { if (!await ask('다시 풀까요?', '표시한 답과 시간이 지워집니다. 정답과 지난 기록, 시험지의 필기는 남습니다.', '다시 풀기')) return; V.it.run = { a: {}, q: {}, el: 0 }; mode = 'me'; V.it.st = TYPES.exam.st[1]; save(); draw(); }
  function score() { const t = V.it.tries?.[0]; if (!V.it.run?.end || !t) return null; const g = grade(count(V.it), V.it.run.a, V.it.key, V.it.ex); delete t.tot; Object.assign(t, g); return g; }
  const answered = (r, i) => norm(r?.a?.[i]) !== '', done = () => { let k = 0; for (let i = 1; i <= count(V.it); i++) k += answered(V.it.run, i); return k; };

  const kinds = ex => { const w = numbers(ex.w), m = numbers(ex.m); return i => w.has(i) ? 'w' : m.has(i) ? 'm' : 'o'; };
  // 문항 설정: 배점과 고르는 방식
  function setrow(i, kd) {
    const ex = V.it.ex, e = h('div', { class: 'or os', data: { i } }, h('b', { class: 'onum' }, i),
      h('input', { class: 'ow', inputMode: 'decimal', enterKeyHint: 'next', autocomplete: 'off', 'aria-label': `${i}번 배점`, value: ex.pts?.[i] ?? '', placeholder: dec(ex.pt) ?? '배점', oninput: x => { const v = dec(x.target.value); ex.pts ||= {}; if (v == null) delete ex.pts[i]; else ex.pts[i] = v; if (V.it.run?.end) score(); save(); foot(); }, onkeydown: x => { if (x.key === 'Enter') { const q = e.nextElementSibling?.querySelector('.ow'); q ? (q.focus(), q.select()) : x.target.blur(); } } }),
      segs([['o', '하나'], ['m', '모두'], ['w', '주관식']], kd(i), k => { const w = numbers(ex.w), m = numbers(ex.m); w.delete(i); m.delete(i); if (k === 'w') w.add(i); if (k === 'm') m.add(i); ex.w = pack(w); ex.m = pack(m); if (V.it.run?.end) score(); save(); e.replaceWith(setrow(i, kinds(ex))); }, `${i}번 고르는 방식`));
    return e;
  }
  const setall = ex => h('label', { class: 'oall' }, h('span', {}, '모든 문항 배점', h('small', {}, '다른 문항만 아래에 따로 적으세요')), h('input', { id: 'x-pt', inputMode: 'decimal', autocomplete: 'off', value: ex.pt ?? '', placeholder: '예: 2', oninput: e => { const v = dec(e.target.value); if (v == null) delete ex.pt; else ex.pt = v; if (V.it.run?.end) score(); save(); foot(); for (const o of $$('.os .ow', box())) o.placeholder = v ?? '배점'; } }));

  function row(i, kd) {
    if (mode === 'set') return setrow(i, kd);
    const k = kd(i), pt = ptOf(V.it.ex, i), it = V.it, r = run(), key = it.key || {}, C = it.ex.c || 5, K = mode === 'key', src = K ? key : r.a, fin = !!r.end, graded = fin && !K && norm(key[i]), ok = graded && norm(r.a[i]) === norm(key[i]);
    const put = (v, re) => { const o = K ? it.key ||= {} : r.a; if (v === '') delete o[i]; else o[i] = v; if (fin) score(); save(); foot(); mini(); if (re) { const n = row(i, kd); e.replaceWith(n); n.querySelector(`[data-c="${re}"]`)?.focus({ preventScroll: true }); } };
    const mine = picks(src[i]), right = graded ? picks(key[i]) : [], tap = c => { if (k !== 'm') return put(mine.length === 1 && mine[0] === c ? '' : c, c); const s = new Set(mine); s.has(c) ? s.delete(c) : s.add(c); put([...s].sort().join(','), c); };
    const e = h('div', { class: 'or' + (r.q[i] && !K ? ' chk' : '') + (graded ? ok ? ' ok' : ' no' : ''), data: { i } },
      h('button', { type: 'button', class: 'onum', 'aria-label': `${i}번 다시 볼 문제`, 'aria-pressed': !!r.q[i], disabled: K, onclick: () => { r.q[i] ? delete r.q[i] : r.q[i] = 1; save(); e.replaceWith(row(i, kd)); mini(); } }, i, (k === 'm' || pt != null) && h('small', {}, [k === 'm' && '모두', pt != null && pt + '점'].filter(Boolean).join('·'))),
      k === 'w' ? h('input', { class: 'ow', 'aria-label': `${i}번 답`, value: src[i] || '', placeholder: K ? '정답' : '답', disabled: fin && !K, autocomplete: 'off', oninput: x => put(x.target.value.trim()) })
        : h('div', { class: 'ob', role: 'group', 'aria-label': i + '번' + (k === 'm' ? ' 모두 고르기' : '') }, Array.from({ length: C }, (_, c) => String(c + 1)).map(c => h('button', { type: 'button', data: { c }, class: right.includes(c) ? 'key' : '', 'aria-pressed': mine.includes(c), disabled: fin && !K, onclick: () => tap(c) }, c))),
      graded && !ok && k === 'w' ? h('small', {}, key[i]) : null);
    return e;
  }
  const play = () => { const r = V.it.run; return r?.end ? null : ibtn(r?.at ? '시간 멈춤' : '시간 시작', r?.at ? 'pause' : 'play', () => r?.at ? pause() : start(), 'xp'); };
  const badge = () => { const d = V.it.ex?.date; return d ? h('b', { class: 'dd' }, dday(d)) : null; };
  function foot() {
    const f = $('.ofoot', box()); if (!f || !big) return; const r = run(), n = count(V.it), g = r.end && score(), pass = int(V.it.ex.pass), T = total(V.it.ex, n);
    if (mode === 'set') return fill(f, h('div', { class: 'osc' }, T.used ? [h('b', {}, `합계 ${T.sum}점`), T.none ? h('span', {}, `배점 없는 문항 ${T.none}개는 0점으로 셉니다`) : null] : h('span', {}, '배점을 비워 두면 100점으로 환산합니다')), btn('완료', () => { mode = 'me'; draw(); }, 'primary small'));
    fill(f, r.end ? [h('div', { class: 'osc' }, g.of ? [h('b', {}, ptText(g)), h('span', {}, `${g.of}문항 중 ${g.ok}개 맞음${pass && g.of === n ? g.pt >= pass ? ' · 합격 점수 이상' : ` · 합격까지 ${r2(pass - g.pt)}점` : ''}${g.of < n ? ` · 정답 ${n - g.of}개 미입력` : ''}`)] : h('span', {}, '정답을 넣으면 바로 채점됩니다')), btn('다시 풀기', again, 'small')]
      : [h('div', { class: 'osc' }, h('span', {}, `${n}문항 중 `, h('b', { class: 'cnt' }, done()), '개 답함')), btn('끝내기', finish, 'primary small')]);
  }
  function draw() {
    const o = box(), p = pip(); if (!on()) { o.hidden = p.hidden = true; big = false; return; }
    const it = V.it, ex = exOf(it), r = run(), n = count(it), kd = kinds(ex); o.hidden = !big; p.hidden = big; $('#vwrap').classList.toggle('omron', big); $('#bomr').classList.toggle('on', big);
    if (big) {
      const y = $('.olist', o)?.scrollTop || 0;
      fill(o, h('header', {}, h('div', { class: 'oh' }, badge(), h('span', {}, [ex.name || titleOf(it), ex.round].filter(Boolean).join(' ')), ibtn('작은 창으로', 'pipin', small, 'tiny')), h('div', { class: 'ot' }, h('div', {}, h('small', { class: 'xl' }), h('b', { class: 'xt' })), play()),
        n ? segs(r.end ? [['me', '내 답'], ['key', '정답 넣기'], ['set', '문항 설정']] : [['me', '답 표시'], ['set', '문항 설정']], mode, m => { mode = m; draw(); }, '답안지') : null),
        n ? h('div', { class: 'olist' }, mode === 'set' && setall(ex), Array.from({ length: n }, (_, i) => row(i + 1, kd))) : h('div', { class: 'olist' }, h('p', { class: 'dim' }, '문항 수를 적으면 답안지가 만들어집니다.'), form(ex, () => { save(); }, it), btn('답안지 만들기', () => { if (!count(it)) return $('#omr #x-n').focus(); draw(); Panel.show(); }, 'primary')),
        n ? h('footer', { class: 'ofoot' }) : null); foot(); if (y && $('.olist', o)) $('.olist', o).scrollTop = y;
    } else {
      const m = h('button', { type: 'button', class: 'pm', 'aria-label': 'OMR 열기' }, h('span', { class: 'ph1' }, badge(), h('small', { class: 'xl' })), h('b', { class: 'xt' }), h('span', { class: 'mini' })); fill(p, m, play()); m.onclick = () => { if (!p.dragged) open(); }; mini(); place();
    }
    clearInterval(tick); tick = r.at ? setInterval(paint, 500) : null; paint();
  }
  // 작은 창 안의 작은 답안지: 답한 문항은 채워진 점
  function mini() { const m = $('.mini', pip()); if (!m || big) return; const r = run(), n = count(V.it), g = r.end && score(); fill(m, n ? [n > 60 ? h('i', { class: 'pbar' }, h('i', { style: `width:${done() / n * 100}%` })) : h('i', { class: 'dots' }, Array.from({ length: n }, (_, i) => h('i', { class: (answered(r, i + 1) ? 'f' : '') + (r.q[i + 1] ? ' chk' : '') }))), h('small', {}, g?.of ? `${ptText(g)} · ${g.ok}/${g.of}` : `${done()}/${n}`)] : h('small', {}, '눌러서 답안지 만들기')); }
  function place() { const p = pip(), w = $('#vwrap'); if (p.hidden || !w.clientWidth) return; const x = pos ? pos[0] : 1, y = pos ? pos[1] : 0; p.style.left = 10 + clamp(x, 0, 1) * Math.max(0, w.clientWidth - p.offsetWidth - 20) + 'px'; p.style.top = 60 + clamp(y, 0, 1) * Math.max(0, w.clientHeight - p.offsetHeight - 130) + 'px'; }
  function open() { if (!on()) return; closeMenu(); Panel.toggle(false, true); V.hidePop(); big = true; draw(); const n = count(V.it), r = run(); if (n && !r.end) { let i = 1; while (i < n && answered(r, i)) i++; if (i > 3) $(`.or[data-i="${i}"]`, box())?.scrollIntoView({ block: 'center' }); } }
  function small() { if (!big) return; if (box().contains(document.activeElement)) document.activeElement.blur(); big = false; if (mode === 'set') mode = 'me'; draw(); }
  // 자료를 열 때. 지난번에 앱이 꺼져 시간이 멈추지 않았으면, 마지막으로 켜져 있던 때까지만 센다
  function enter() { big = false; mode = 'me'; const r = on() && V.it.run; if (r?.at) { const b = pref.get('beat', null); r.el = (r.el || 0) + Math.max(0, (b?.i === V.it.id && b.t >= r.at ? b.t : Math.max(r.at, V.it.u || 0)) - r.at); r.at = 0; save(); } draw(); }
  function sync() { $('#bomr').hidden = !on(); if (on()) return big || draw(); if (!pip().hidden || big) draw(); }
  const leave = () => { if (on()) pause(true); clearInterval(tick); tick = null; big = false; box().hidden = pip().hidden = true; $('#vwrap').classList.remove('omron'); };

  // ── 정리 칸
  function panel(it, later) {
    const ex = exOf(it), tr = it.tries || [], redo = () => { later(); if (V.it === it) draw(); };
    return [h('section', {}, h('h3', {}, '시험 정보', ex.date ? h('small', {}, ` ${dday(ex.date)} · ${day(ex.date)}`) : null), form(ex, redo, it)),
      h('section', {}, h('h3', {}, '푼 기록'), tr.length ? tr.map((t, i) => h('div', { class: 'tryl' }, h('span', {}, t.d.slice(5).replace('-', '/')), h('b', {}, t.of ? ptText(t) : '채점 전'), h('span', {}, clock(t.ms) + (t.of ? ` · ${t.ok}/${t.of}` : '')), ibtn('기록 지우기', 'x', () => { if (i === 0 && it.run?.end) return toast('지금 답안지의 기록입니다. 다시 풀기를 누르면 지울 수 있습니다.'); tr.splice(i, 1); Store.putItem(it); Panel.show(); }, 'tiny'), t.wrong?.length ? h('p', { class: 'dim' }, '틀린 문항 ' + t.wrong.join(', ')) : null)) : h('p', { class: 'dim' }, 'OMR에서 ‘끝내기’를 누르면 걸린 시간과 점수가 남습니다.'))];
  }
  function init() {
    const p = pip(); let d = null;
    p.addEventListener('pointerdown', e => { p.dragged = false; if (e.target.closest('.xp')) return; const r = p.getBoundingClientRect(); d = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, id: e.pointerId }; });
    addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!p.dragged && Math.hypot(dx, dy) < 7) return; p.dragged = true; const w = $('#vwrap').getBoundingClientRect(); pos = [clamp((d.l + dx - w.left - 10) / Math.max(1, w.width - p.offsetWidth - 20), 0, 1), clamp((d.t + dy - w.top - 60) / Math.max(1, w.height - p.offsetHeight - 130), 0, 1)]; place(); });
    const end = e => { if (d && e.pointerId === d.id) { d = null; if (p.dragged) pref.set('pip', pos); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
    // 시험지를 누르면 작은 창으로. 닫으려고 누른 자리에 필기가 남지 않게 한다
    $('#sc').addEventListener('pointerdown', e => { if (big) { small(); e.stopImmediatePropagation(); } }, true);
    new ResizeObserver(place).observe($('#vwrap')); addEventListener('pagehide', () => { if (on()) pause(true); }); addEventListener('pageshow', e => { if (e.persisted) draw(); });
    $('#bomr').onclick = () => big ? small() : open();
  }
  const text = i => { const x = i.ex || {}, L = [['시험', [x.name, x.round, x.subj].filter(Boolean).join(' ')], ['시험일', x.date && `${x.date} (${dday(x.date)})`], ['제한 시간', x.min && x.min + '분'], ['문항', x.n && x.n + '문항'], ['배점 합계', total(x, int(x.n)).used && total(x, int(x.n)).sum + '점'], ['합격 점수', x.pass && x.pass + '점']].filter(l => l[1]).map(([a, b]) => `- ${a}: ${b}`); if (i.tries?.length) L.push('', '## 푼 기록', '', ...i.tries.map(t => `- ${t.d} · ${clock(t.ms)}${t.of ? ` · ${ptText(t)} (${t.ok}/${t.of})${t.wrong?.length ? ' · 틀린 문항 ' + t.wrong.join(', ') : ''}` : ''}`)); return L.length ? [...L, ''] : []; };
  return { dleft, dday, day, form, share, open, small, enter, leave, sync, panel, init, text, start, pause, ptText };
})();
if (typeof module !== 'undefined') module.exports = Exam;
