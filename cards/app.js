(function () {
'use strict';
const C = Core, $ = s => document.querySelector(s), app = $('#app'), nav = $('#nav'), sheet = $('#sheet'), toastEl = $('#toast'), fileEl = $('#file');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('ko-KR');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LANGS = { 'en-US': '영어 (미국)', 'en-GB': '영어 (영국)', 'ja-JP': '일본어', 'zh-CN': '중국어 (간체)', 'zh-TW': '중국어 (번체)', 'es-ES': '스페인어', 'fr-FR': '프랑스어', 'de-DE': '독일어', 'it-IT': '이탈리아어', 'pt-BR': '포르투갈어', 'ru-RU': '러시아어', 'vi-VN': '베트남어', 'th-TH': '태국어', 'id-ID': '인도네시아어', 'ko-KR': '한국어' };
const P = {
  cards: 'M7 7.500h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM7.500 4h9', find: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20 20', stats: 'M5 20v-7M12 20V4M19 20v-11', plus: 'M12 5v14M5 12h14',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6 6 18', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H8',
  say: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M5 12.500l4.500 4.500L19 7.500', spark: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 16v4M16.500 18h4',
  file: 'M7 3.500h7l4 4v13H7zM14 3.500v4h4', paste: 'M8 5H6v15.500h12V5h-2M9 3.500h6v3H9zM9 11h6M9 15h4', pen: 'M4.500 19.500l1-4L16 5l3 3L8.500 18.500z', flag: 'M12 4l2.500 5.200 5.700.700-4.200 3.900 1.100 5.600L12 16.600l-5.100 2.800 1.100-5.600L3.800 9.900l5.700-.700z', trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13', pause: 'M9 6v12M15 6v12', move: 'M4 7h6l2 2h8v10H4zM10 14h5M13 12l2 2-2 2', copy: 'M9 9h11v11H9zM5 15V4h11',
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"${n === 'more' ? ' stroke-width="3"' : ''}/></svg>`;

/* ================= 저장 =================
   문서 단위로 이 기기(IndexedDB)에 먼저 쓰고, claude.ai에서 열었으면 내 계정에도 올린다.
   d-…: 단어장, k-…: 카드 묶음(60장), s-…: 기기별 하루 기록, set: 설정 */
const docs = new Map(), cards = new Map(), decks = new Map(), local = {};
let idb = null, cloud = null, cloudOk = false, cloudSay = '', dev = '';
const dirty = new Set(), pending = new Set();
const asked = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openLocal() {
  try {
    const r = indexedDB.open('cards', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('docs');
    idb = await Promise.race([asked(r), new Promise((_, no) => setTimeout(no, 4000))]);
    const st = idb.transaction('docs').objectStore('docs'), [keys, vals] = await Promise.all([asked(st.getAllKeys()), asked(st.getAll())]);
    keys.forEach((k, i) => k[0] === '_' ? local[k] = vals[i] : absorb(k, vals[i]));
  } catch (e) { idb = null; }
  dev = local._dev || uid().slice(-6);
  putLocal('_dev', dev);
}
function putLocal(k, v) {
  local[k] = v;
  if (idb) try { idb.transaction('docs', 'readwrite').objectStore('docs').put(v, k); } catch (e) { /* 메모리에는 남는다 */ }
}
function absorb(key, doc) {
  const old = docs.get(key), now = C.merge(key, old, doc);
  docs.set(key, now);
  if (key[0] === 'k') for (const id in now.cards) now.cards[id].del ? cards.delete(id) : cards.set(id, now.cards[id]);
  if (key[0] === 'd') now.del ? decks.delete(now.id) : decks.set(now.id, now);
  return now;
}
let flushing = null;
function save(key, doc) {
  if (doc) docs.set(key, doc);
  pending.add(key); dirty.add(key);
  flushing = flushing || Promise.resolve().then(flush);
}
function flush() {
  flushing = null;
  if (idb) try {
    const st = idb.transaction('docs', 'readwrite').objectStore('docs');
    for (const k of pending) st.put(docs.get(k), k);
  } catch (e) { /* 다음에 다시 */ }
  pending.clear();
  push();
}
let pushing = false, pushTimer = 0, wait = 1500;
function push() { if (cloudOk && !pushing && !pushTimer && dirty.size) pushTimer = setTimeout(pushNow, wait); }
async function pushNow() {
  pushTimer = 0; pushing = true;
  const keys = [...dirty];
  const work = async () => {
    for (let k; (k = keys.shift());) {
      dirty.delete(k);
      try { await cloud.doc(k).set(JSON.parse(JSON.stringify(docs.get(k)))); wait = 1500; cloudSay = ''; } catch (e) {
        if (['unavailable', 'resource_exhausted'].includes(e && e.code)) { dirty.add(k); wait = Math.min(6e4, wait * 2); keys.length = 0; } else {
          cloudSay = e && e.code === 'quota_exceeded' ? '저장 공간이 가득 차 새 카드는 이 기기에만 있습니다' : '계정에 저장할 수 없어 이 기기에만 저장합니다';
          if (!e || e.code !== 'quota_exceeded') { cloudOk = false; keys.length = 0; }
        }
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  pushing = false; push();
  if (V.n === 'settings') render();
}
async function openCloud() {
  if (!window.claude || !claude.use) return;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const me = db && user && await user.id();
  if (!me) { cloudSay = '로그인한 계정을 확인할 수 없어 이 기기에만 저장합니다'; return; }
  if (local._me && local._me !== me) {
    // 이 브라우저를 다른 계정이 썼다. 그 기록을 섞지 않는다.
    docs.clear(); cards.clear(); decks.clear(); dirty.clear(); pending.clear();
    if (idb) try { idb.transaction('docs', 'readwrite').objectStore('docs').clear(); } catch (e) { /* 그대로 둔다 */ }
    putLocal('_dev', dev = uid().slice(-6));
  }
  putLocal('_me', me);
  cloud = db.collection('data/users/' + me);
  const seen = new Map();
  let first = true;
  cloud.onSnapshot(snap => {
    let changed = false;
    for (const d of snap.docs) {
      if (seen.get(d.id) === d) continue;
      seen.set(d.id, d);
      const got = structuredClone(d.data()), before = JSON.stringify(docs.get(d.id)), now = JSON.stringify(absorb(d.id, got));
      if (now !== before) { changed = true; pending.add(d.id); }
      if (first && !snap.metadata.fromCache) { if (now !== JSON.stringify(got)) dirty.add(d.id); else dirty.delete(d.id); }
    }
    if (pending.size) flush();
    if (first && !snap.metadata.fromCache) {
      first = false; cloudOk = true;
      for (const k of docs.keys()) if (!seen.has(k)) dirty.add(k);
      push();
    }
    // 외우는 중이거나 글을 쓰는 중에는 화면을 건드리지 않는다.
    if (changed && ['home', 'find', 'stats', 'deck', 'settings'].includes(V.n) && !sheet.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render();
  }, () => { cloudOk = false; cloudSay = '계정과 연결이 끊겨 이 기기에만 저장합니다'; });
}

const DEF = { keep: .9, day: 20, auto: true, speed: 1, mode: 'flip', voices: {} };
const conf = () => ({ ...DEF, ...docs.get('set') });
const setConf = o => save('set', { ...docs.get('set'), ...o, m: Date.now() });
const saveDeck = d => { d.m = Date.now(); decks.set(d.id, d); save('d-' + d.id, d); return d; };
const chunkOf = id => 'k-' + id.split('.')[0];
let chunk = null;
function addCard(c) {
  const full = k => { const d = docs.get(k); return !d || Object.keys(d.cards).length >= 60 || JSON.stringify(d).length > 9e4; };
  if (!chunk || full(chunk)) {
    chunk = [...docs.keys()].find(k => k.startsWith('k-' + dev) && !full(k)) || 'k-' + dev + uid();
    if (!docs.has(chunk)) docs.set(chunk, { cards: {} });
  }
  c.id = chunk.slice(2) + '.' + uid();
  c.c = c.c || Date.now();
  return saveCard(c);
}
function saveCard(c) {
  c.m = Date.now();
  const k = chunkOf(c.id), d = docs.get(k) || { cards: {} };
  d.cards[c.id] = c;
  c.del ? cards.delete(c.id) : cards.set(c.id, c);
  save(k, d);
  return c;
}
/** 지우고, 되돌릴 수 있는 함수를 돌려준다. */
function removeCards(list) {
  const old = list.map(c => structuredClone(c));
  for (const c of list) saveCard({ id: c.id, del: 1 });
  return () => old.forEach(saveCard);
}

/* 하루 기록 */
function log(change, t = Date.now()) {
  const day = C.dayKey(t), key = 's-' + dev + '-' + day.slice(0, 7), d = docs.get(key) || { days: {} };
  const o = d.days[day] = d.days[day] || {};
  for (const k in change) o[k] = (o[k] || 0) + change[k];
  d.m = Date.now();
  save(key, d);
}
function days() {
  const out = {};
  for (const [k, d] of docs) if (k[0] === 's' && k !== 'set') for (const day in d.days) {
    const o = out[day] = out[day] || {};
    for (const f in d.days[day]) o[f] = (o[f] || 0) + d.days[day][f];
  }
  return out;
}

/* ================= 단어장 셈 ================= */
const deckOf = id => decks.get(id);
const sorted = () => [...decks.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
/** '토익::1일차'는 '토익'에 딸린다. */
const family = d => new Set([...decks.values()].filter(x => x === d || x.name.startsWith(d.name + '::')).map(x => x.id));
const inDeck = d => { const f = family(d); return [...cards.values()].filter(c => f.has(c.d)); };
function tally(list = [...cards.values()]) {
  const p = C.plan(list, deckOf, Date.now()), by = {};
  for (const k of ['learn', 'review', 'fresh']) for (const { c } of p[k]) { const o = by[c.d] = by[c.d] || { learn: 0, review: 0, fresh: 0 }; o[k]++; }
  return { p, by };
}
const sum = p => p.learn.length + p.review.length + p.fresh.length;

/* ================= 발음 ================= */
const synth = window.speechSynthesis;
let claudeTts = null, voices = [];
if (synth) { const load = () => { voices = synth.getVoices() || []; }; load(); synth.addEventListener ? synth.addEventListener('voiceschanged', load) : synth.onvoiceschanged = load; }
const tag = l => l.replace('_', '-').toLowerCase();
const voicesFor = lang => voices.filter(v => tag(v.lang).split('-')[0] === tag(lang).split('-')[0])
  .sort((a, b) => score(b, lang) - score(a, lang));
const score = (v, lang) => (tag(v.lang) === tag(lang) ? 4 : 0) + (/premium|enhanced|natural|neural|고품질|프리미엄|향상/i.test(v.name) ? 3 : 0) + (/google|siri/i.test(v.name) ? 1 : 0) - (/eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(v.name) ? 5 : 0);
const canSay = () => !!(synth || claudeTts);
let utter = null;
const readable = s => C.bare(s).replace(/\\\(.*?\\\)|\$\$.*?\$\$/g, '').replace(/\([^)]*\)/g, ' ').replace(/[~*_/]/g, ' ').trim();
function say(text, lang) {
  text = readable(text || '');
  if (!text) return;
  const cf = conf(), list = voicesFor(lang), pick = cf.voices[lang];
  const claude = () => claudeTts && claudeTts.speak(text.slice(0, 1900), { rate: Math.min(1.5, Math.max(.7, cf.speed)), language: lang.split('-')[0] }).catch(() => {});
  if (pick === 'claude' && claudeTts || !synth) return claude();
  synth.cancel();
  const u = utter = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = cf.speed;
  const v = list.find(v => v.voiceURI === pick) || list[0];
  if (v) u.voice = v;
  // 휴대폰에 그 말의 목소리가 없거나 소리가 시작되지 않으면 Claude 목소리로 읽는다.
  let begun = false;
  u.onstart = () => { begun = true; };
  if (claudeTts) setTimeout(() => { if (utter === u && !begun) { synth.cancel(); claude(); } }, 1800);
  synth.speak(u);
}
const hush = () => { utter = null; if (synth) synth.cancel(); if (claudeTts) try { claudeTts.stop(); } catch (e) { /* 이미 멈춤 */ } };
const langOf = (c, text) => { const d = decks.get(c.d); return d && d.lang || C.guessLang([text || c.f, c.p || '']); };

/* ================= 글 그리기 ================= */
const MATH = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g;
const rich = s => {
  let out = '', at = 0;
  const text = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  s = String(s || '');
  for (const m of s.matchAll(MATH)) { out += text(s.slice(at, m.index)) + `<span data-m="${esc(m[1] || m[2] || m[3])}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + text(s.slice(at));
};
function clozeHtml(s, u, show) {
  let out = '', at = 0;
  for (const m of s.matchAll(C.CLOZE)) {
    out += rich(s.slice(at, m.index)); at = m.index + m[0].length;
    out += 'c' + m[1] !== u ? rich(m[2]) : show ? `<span class="gapb">${rich(m[2])}</span>` : `<span class="blank">${esc(m[3] || ' ')}&nbsp;</span>`;
  }
  return out + rich(s.slice(at));
}
const scripts = {};
const loadJs = src => scripts[src] = scripts[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(new Error('필요한 파일을 받지 못했습니다. 인터넷 연결을 확인해 주세요.')); }; document.head.append(s); });
async function math() {
  const list = app.querySelectorAll('[data-m]');
  if (!list.length) return;
  const at = 'https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.';
  if (!$('#katex')) document.head.insertAdjacentHTML('beforeend', `<link id="katex" rel="stylesheet" href="${at}css">`);
  try { await loadJs(at + 'js'); list.forEach(e => e.isConnected && katex.render(e.dataset.m, e, { throwOnError: false })); } catch (e) { /* 적은 그대로 보인다 */ }
}
const pic = c => c.img ? `<img class="pic" alt="카드 사진" src="${esc(/^data:image\//.test(c.img) ? c.img : '/_blob/' + encodeURIComponent(c.img))}">` : '';
const lang2 = l => `lang="${esc(l.split('-')[0])}"`;

/* ================= 화면 ================= */
let V = { n: 'home' };
const stack = [];
const TABS = [['home', 'cards', '단어장'], ['find', 'find', '찾기'], ['stats', 'stats', '통계'], ['add', 'plus', '추가']];
const screens = {};
const calm = () => { if (!onUndo) toastEl.hidden = true; };
function go(n, o) { calm(); stack.push(V); V = { n, ...o }; render(true); }
function back() { V = stack.pop() || { n: 'home' }; if (V.id && V.n === 'deck' && !decks.has(V.id)) return back(); render(true, V.y); }
function tab(n) { calm(); stack.length = 0; V = { n }; render(true); }
function render(fresh, y) {
  const keep = fresh ? 0 : scrollY;
  app.innerHTML = screens[V.n]();
  nav.hidden = !TABS.some(t => t[0] === V.n) || !!V.sel;
  nav.innerHTML = TABS.map(([n, i, l]) => `<button data-a="tab" data-v="${n}"${V.n === n ? ' aria-current="page"' : ''}>${ic(i)}${l}</button>`).join('');
  scrollTo(0, y || keep);
  math();
}
addEventListener('scroll', () => { V.y = scrollY; }, { passive: true });
const head = (t, right = '') => `<div class="bar"><span><button class="ico" data-a="back" aria-label="뒤로">${ic('back')}</button></span><b>${esc(t)}</b><span>${right}</span></div>`;
const row = (a, t, o = {}) => `<li><button class="row ${o.cls || ''}" data-a="${a}" ${o.data || ''}${o.off ? ' disabled' : ''}${o.sw != null ? ` role="switch" aria-checked="${!!o.sw}"` : ''}>${o.lead || (o.icon ? ic(o.icon) : '')}<span class="in"><span class="t"><b>${t}</b>${o.note ? `<small>${o.note}</small>` : ''}</span>${o.sw != null ? '<i class="sw"></i>' : `<span class="v num">${o.v ?? ''}${o.next === false ? '' : ic('next')}</span>`}</span></button></li>`;
const list = rows => `<ul class="list">${rows.filter(Boolean).join('')}</ul>`;
const seg = (a, cur, opts, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v == cur}">${l}</button>`).join('')}</div>`;
const field = (k, label, o = {}) => `<label>${label}${o.area ? `<textarea data-k="${k}" id="k-${k}" rows="${o.area}" placeholder="${esc(o.ph || '')}">${esc(V[k])}</textarea>` : `<input data-k="${k}" id="k-${k}" value="${esc(V[k])}" placeholder="${esc(o.ph || '')}" ${o.at || ''}>`}</label>`;
const choose = (k, label, opts, at = '') => `<label>${label}<select data-k="${k}" id="k-${k}" ${at}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(V[k]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const langOpts = first => [['', first], ...Object.entries(LANGS)];

screens.home = () => {
  if (!decks.size) return `<div class="top"><h1>단어장</h1><button class="ico" data-a="settings" aria-label="설정" style="margin-right:-10px">${ic('gear')}</button></div>
  <div class="empty"><svg class="pic" viewBox="0 0 190 150" aria-hidden="true"><rect x="52" y="14" width="108" height="78" rx="12" transform="rotate(9 106 53)"/><rect x="36" y="30" width="116" height="84" rx="12" transform="rotate(-5 94 72)" fill="var(--bg)"/><path d="M66 66l56-5M74 82l38-3.400" stroke-width="3"/></svg>
  <h2>첫 단어장을 만들어 보세요</h2><p>외운 카드는 잊을 때쯤 다시 보여 드립니다.</p><div class="acts"><button class="go" data-a="ai">${ic('spark')}AI로 만들기</button><button class="go soft" data-a="pickFile">${ic('file')}파일 가져오기</button><button class="txt" data-a="sample">예시 단어장 넣어 보기</button></div></div>`;
  const { p, by } = tally(), n = sum(p), ds = days(), today = ds[C.dayKey(Date.now())] || {};
  const all = {};
  for (const c of cards.values()) all[c.d] = (all[c.d] || 0) + 1;
  const names = new Set([...decks.values()].map(d => d.name));
  return `<div class="top"><h1>단어장</h1><button class="ico" data-a="settings" aria-label="설정" style="margin-right:-10px">${ic('gear')}</button></div>
  <section class="today">${n ? `<p>오늘 외울 카드</p><strong class="num">${num(n)}</strong><p>새 카드 ${num(p.fresh.length)} · 복습 ${num(p.review.length + p.learn.length)}${today.n ? ` · 오늘 ${num(today.n)}번 외움` : ''}</p><button class="go" data-a="study">외우기</button>`
    : `<p>${cards.size ? '오늘 볼 카드를 다 봤어요' : '아직 카드가 없어요'}</p><p>${today.n ? `오늘 ${num(today.n)}번 외웠습니다. ` : ''}${cards.size ? nextDue() : '아래 추가에서 카드를 넣어 주세요.'}</p>`}</section>
  <h2>내 단어장</h2>${list(sorted().map(d => {
    let up = d.name.split('::').slice(0, -1);
    while (up.length && !names.has(up.join('::'))) up = up.slice(0, -1);
    const f = family(d); let a = 0, w = 0, t = 0;
    for (const id of f) { const o = by[id] || { fresh: 0, review: 0, learn: 0 }; a += o.fresh; w += o.review + o.learn; t += all[id] || 0; }
    return row('deck', esc(d.name.split('::').slice(up.length).join(' › ')), { cls: 'deck', data: `data-v="${d.id}" style="padding-left:${20 + up.length * 20}px"`, note: `${num(t)}장${a || w ? ` · 새 카드 ${num(a)} · 복습 ${num(w)}` : ''}`, v: a + w ? num(a + w) : '' });
  }))}`;
};
function nextDue() {
  let d = Infinity;
  for (const c of cards.values()) if (!c.z) for (const k in c.s || {}) d = Math.min(d, c.s[k].d);
  return d === Infinity ? '' : `다음 복습은 ${d - Date.now() < 6e4 ? '곧' : C.gap(d - Date.now()) + ' 뒤'}입니다.`;
}

const MODES = [['flip', '뒤집기'], ['type', '쓰기'], ['choice', '고르기'], ['listen', '듣기']];
const MODE_SAY = { flip: '단어를 보고 뜻을 떠올린 뒤 답을 확인합니다.', type: '뜻을 보고 단어를 직접 씁니다.', choice: '보기 네 개에서 답을 고릅니다.', listen: '발음만 듣고 단어와 뜻을 떠올립니다.' };
screens.deck = () => {
  const d = decks.get(V.id), mine = inDeck(d), { p } = tally(mine), n = sum(p), cf = conf(), leaf = d.name.split('::').pop();
  return head('', `<button class="ico" data-a="deckMenu" aria-label="단어장 설정">${ic('gear')}</button>`) + `<h1>${esc(leaf)}</h1><p class="note" style="margin-top:6px">${num(mine.length)}장${d.lang ? ' · ' + LANGS[d.lang] : ''}${d.rev ? ' · 뜻→단어도 묻기' : ''}</p>
  <div class="three num"><div><b>${num(p.fresh.length)}</b><span>새 카드</span></div><div><b>${num(p.learn.length)}</b><span>외우는 중</span></div><div><b>${num(p.review.length)}</b><span>복습</span></div></div>
  ${seg('mode', cf.mode, MODES, '외우는 방법')}<p class="note" style="margin:10px 0 18px">${MODE_SAY[cf.mode]}</p>
  ${n ? `<button class="go" data-a="study" data-v="${d.id}">외우기</button>` : `<button class="go" disabled>오늘은 다 봤어요</button>`}
  ${mine.length ? `<button class="txt" data-a="cram" data-v="${d.id}" style="display:block;margin:4px auto 0">일정과 상관없이 전체 다시 보기</button>` : ''}
  <h2>카드</h2>${list([row('newCard', '직접 쓰기', { icon: 'pen', data: `data-v="${d.id}"` }), row('ai', 'AI로 더 만들기', { icon: 'spark', data: `data-v="${d.id}"` }), row('findIn', '카드 모두 보기', { icon: 'find', data: `data-v="${d.id}"`, v: num(mine.length), off: !mine.length })])}
  ${mine.length ? list(mine.sort((a, b) => b.c - a.c).slice(0, 8).map(cardRow)) : ''}`;
};
function state(c) {
  if (c.z) return '쉬는 중';
  const s = Object.values(c.s || {});
  if (!s.length) return '새 카드';
  const d = Math.min(...s.map(x => x.d)) - Date.now();
  return d <= 0 ? '볼 차례' : C.gap(d) + ' 뒤';
}
const cardRow = c => row(V.sel ? 'pick' : 'card', `<span ${lang2(langOf(c))}>${esc(C.bare(c.f).slice(0, 90))}</span>`, { cls: c.z ? 'off' : '', data: `data-v="${c.id}"${V.sel ? ` aria-pressed="${V.sel.includes(c.id)}"` : ''}`, lead: V.sel ? `<span class="chk">${ic('check')}</span>` : '', note: esc(C.bare(c.b).slice(0, 90)), v: (c.fl ? '★ ' : '') + state(c), next: false });

/* ---------- 찾기 ---------- */
const FILTERS = [['', '전체'], ['due', '오늘 볼 것'], ['new', '새 카드'], ['hard', '자주 틀림'], ['fl', '별표'], ['z', '쉬는 중']];
function found() {
  const q = C.norm(V.q || ''), d = V.d && decks.get(V.d), f = d && family(d), end = C.dayStart() + C.DAY;
  return [...cards.values()].filter(c => {
    if (f && !f.has(c.d)) return false;
    if (V.tag && !(c.t || []).includes(V.tag)) return false;
    const s = Object.values(c.s || {});
    if (V.f === 'due' && (c.z || !s.some(x => x.d < end))) return false;
    if (V.f === 'new' && (c.z || s.length)) return false;
    if (V.f === 'hard' && !s.some(x => x.l >= 3)) return false;
    if (V.f === 'fl' && !c.fl) return false;
    if (V.f === 'z' && !c.z) return false;
    return !q || C.norm([c.f, c.b, c.p, c.e, c.x, c.n, ...(c.t || [])].join(' ')).includes(q);
  }).sort((a, b) => V.f === 'hard' ? laps(b) - laps(a) : b.c - a.c);
}
const laps = c => Math.max(0, ...Object.values(c.s || {}).map(s => s.l));
screens.find = () => {
  const tags = {};
  for (const c of cards.values()) for (const t of c.t || []) tags[t] = (tags[t] || 0) + 1;
  const top = Object.keys(tags).sort((a, b) => tags[b] - tags[a]).slice(0, 200);
  V.d = V.d && decks.has(V.d) ? V.d : '';
  return `<div class="top"><h1>찾기</h1><button class="txt" data-a="select" style="margin-right:-10px">${V.sel ? '완료' : '선택'}</button></div>
  <input type="search" data-k="q" id="k-q" value="${esc(V.q)}" placeholder="단어, 뜻, 예문, 태그" aria-label="카드 찾기" enterkeyhint="search">
  <div class="chips" role="group" aria-label="걸러 보기">${FILTERS.map(([v, l]) => `<button data-a="filter" data-v="${v}" aria-pressed="${(V.f || '') === v}">${l}</button>`).join('')}</div>
  <div class="two" style="margin-top:-10px">${choose('d', '단어장', [['', '모든 단어장'], ...sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r')}${choose('tag', '태그', [['', '모든 태그'], ...top.map(t => [t, t])], 'data-r')}</div>
  <div id="hits">${hits()}</div>${V.sel ? `<div class="pick"><button class="ico" data-a="bulk" data-v="all" aria-label="모두 선택">${ic('check')}</button><button class="ico" data-a="bulk" data-v="move" aria-label="다른 단어장으로 옮기기">${ic('move')}</button><button class="ico" data-a="bulk" data-v="fl" aria-label="별표">${ic('flag')}</button><button class="ico" data-a="bulk" data-v="z" aria-label="쉬게 하기 또는 다시 외우기">${ic('pause')}</button><button class="ico" data-a="bulk" data-v="del" aria-label="지우기">${ic('trash')}</button></div>` : ''}`;
};
function hits() {
  const all = found(), n = V.show || 100;
  return `<p class="note" style="margin:14px 0 4px">${V.sel ? `${num(V.sel.length)}장 선택함 · ` : ''}${num(all.length)}장</p>${list(all.slice(0, n).map(cardRow))}${all.length > n ? `<button class="go soft" data-a="showMore">더 보기</button>` : ''}`;
}

/* ---------- 카드 쓰기 ---------- */
screens.edit = () => {
  const photo = V.img ? `<img class="pic" alt="카드 사진" src="${esc(/^data:image\//.test(V.img) ? V.img : '/_blob/' + encodeURIComponent(V.img))}" style="margin:16px auto 0"><button class="txt" data-a="noPhoto">사진 빼기</button>` : photoOk() ? `<button class="go soft" data-a="photo" style="margin-top:16px">사진 넣기</button>` : '';
  return head(V.id ? '카드 고치기' : '새 카드', `<button class="txt" data-a="saveCard">저장</button>`) + choose('d', '단어장', sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')]))
  + field('f', '단어 (앞면)', { area: 2 }) + field('b', '뜻 (뒷면)', { area: 2 }) + field('p', '발음') + field('e', '예문', { area: 2 }) + field('x', '예문 뜻', { area: 2 }) + field('memo', '메모', { area: 2 }) + field('t', '태그 (띄어쓰기로 구분)') + photo
  + `<p class="note" style="margin-top:18px">앞면에 <b>{{c1::답}}</b>을 넣으면 그 자리가 빈칸이 됩니다. 수식은 <b>\\( x^2 \\)</b>처럼 적습니다.</p>`
  + (V.id ? `<h2>기록</h2><p class="note">${history(cards.get(V.id))}</p>${list([row('oneFlag', '별표', { sw: V.fl }), row('oneRest', '쉬게 하기', { sw: V.z, note: '켜 두면 외울 때 나오지 않습니다' }), row('oneReset', '처음부터 다시 외우기', { icon: 'undo' }), row('oneDel', '카드 지우기', { icon: 'trash' })])}` : '');
};
function history(c) {
  const s = Object.entries(c && c.s || {});
  return s.length ? s.map(([u, x]) => `${u === 'f' ? '단어→뜻' : u === 'r' ? '뜻→단어' : '빈칸 ' + u.slice(1)}: ${num(x.r)}번 봄, ${num(x.l)}번 잊음, ${x.d <= Date.now() ? '지금 볼 차례' : C.gap(x.d - Date.now()) + ' 뒤 다시 봄'}`).join('<br>') : '아직 외우지 않은 카드입니다.';
}
const photoOk = () => window.claude && claude.use ? !!assets : true;

/* ---------- 추가 ---------- */
screens.add = () => `<div class="top"><h1>추가</h1></div><div style="height:14px"></div>${list([
  row('ai', 'AI로 만들기', { icon: 'spark', note: '주제나 글을 주면 뜻, 발음, 예문까지 채웁니다' }),
  row('pickFile', '파일 가져오기', { icon: 'file', note: '엑셀, CSV, JSON, 글 파일, 안키(apkg)' }),
  row('paste', '붙여넣기', { icon: 'paste', note: 'ChatGPT 답변이나 표를 그대로' }),
  row('newCard', '직접 쓰기', { icon: 'pen' }), row('newDeck', '빈 단어장 만들기', { icon: 'cards' })])}
  <h2>파일은 이렇게 만들면 됩니다</h2><p class="note" style="font-size:15px">첫 줄에 <b>단어, 뜻, 발음, 예문, 예문뜻, 태그</b>를 적고 한 줄에 한 단어씩 넣습니다. 단어와 뜻만 있어도 됩니다. 칸 이름이 달라도 넣기 전에 맞출 수 있습니다.</p>
  <div class="acts"><button class="go soft" data-a="copyPrompt">${ic('copy')}다른 AI에 넣을 요청문 복사</button></div>`;
screens.paste = () => head('붙여넣기') + field('text', '표, 목록, AI 답변', { area: 12, ph: '단어,뜻,발음,예문,예문뜻\nresilient,회복력 있는,/rɪˈzɪliənt/,She is resilient.,그녀는 회복력이 있다.' }) + `<div class="acts"><button class="go" data-a="readPaste">다음</button></div>${V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : ''}`;

/* ---------- AI ---------- */
let sample = null, assets = null, downloads = null, aiStop = null;
const TOPICS = ['토익 빈출 동사', '공항·호텔에서 쓰는 영어', 'JLPT N3 형용사', '일본 여행 기본 표현', '통계학 기본 용어', '한국사 주요 사건'];
const wish = () => {
  const l = V.lang === 'none' ? '' : LANGS[V.lang] || '';
  return `${l ? `${l} 단어장` : '암기 카드'}을 만들어 줘. 카드 수: ${V.count || 20}장.${V.level ? ` 수준: ${V.level}.` : ''}
주제 또는 자료:
"""
${(V.topic || '').trim() || '(여기에 주제나 글을 적으세요)'}
"""
규칙:
- 자료가 긴 글이면 그 글에 나온 것 중 외울 가치가 있는 것만 고른다. 단어 목록이면 목록에 있는 것을 빠짐없이 쓴다.
- ${l ? '단어는 사전에 실린 기본형으로 쓰고, 뜻은 한국어로 짧고 정확하게 쓴다.' : '앞면은 용어나 질문, 뒷면은 답을 한두 문장으로 쓴다.'}
- 발음: ${/일본/.test(l) ? '한자가 있으면 히라가나' : /중국/.test(l) ? '성조를 표시한 병음' : l ? 'IPA 발음기호를 / / 사이에' : '비워 둔다'}.
- ${l ? '예문은 그 단어가 들어간 자연스럽고 짧은 문장으로, 예문뜻은 한국어로 쓴다.' : '예문에는 이해를 돕는 예를 쓰고 예문뜻은 비워 둔다.'}
- 같은 단어를 두 번 쓰지 않는다. 확실하지 않은 내용은 넣지 않는다.`;
};
const promptOut = () => wish() + '\n\n결과는 CSV 코드 블록 하나로만 답해 줘. 첫 줄은 반드시 다음과 같고, 쉼표나 줄바꿈이 들어간 칸은 큰따옴표로 감싸 줘. 파일로 줄 수 있으면 UTF-8 CSV 파일로도 줘.\n단어,뜻,발음,예문,예문뜻,태그';
screens.ai = () => head('AI로 만들기') + field('topic', '무엇을 외울까요?', { area: 6, ph: '주제를 적거나, 공부하는 글이나 단어 목록을 붙여넣으세요' })
  + `<div class="chips">${TOPICS.map(t => `<button data-a="topic" data-v="${t}">${t}</button>`).join('')}</div>`
  + choose('lang', '외울 말', [...Object.entries(LANGS).filter(l => l[0] !== 'ko-KR'), ['none', '언어 아님 (용어, 시험 내용)']])
  + `<div class="two">${choose('count', '카드 수', [10, 20, 30, 50].map(n => [n, n + '장']))}${field('level', '수준 (선택)', { ph: '토익 800, 초급…' })}</div>`
  + (V.busy ? `<div class="wait" role="status"><i></i><span id="ai-n">카드를 만들고 있어요</span></div><div class="acts"><button class="go soft" data-a="aiCancel">멈추기</button></div>`
    : `<div class="acts">${sample ? `<button class="go" data-a="aiMake">${ic('spark')}만들기</button>` : ''}<button class="go${sample ? ' soft' : ''}" data-a="copyPrompt" data-v="this">${ic('copy')}ChatGPT 등에 넣을 요청문 복사</button><button class="txt" data-a="paste">받은 답 붙여넣기</button></div>`)
  + (V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : '') + `<p class="note" style="margin-top:14px">AI가 만든 뜻과 발음에는 틀린 것이 섞일 수 있습니다. 넣기 전에 훑어보세요.</p>`;
async function aiMake() {
  if (!(V.topic || '').trim()) { V.err = '주제나 글을 먼저 적어 주세요.'; return render(); }
  const view = V;
  view.busy = 1; view.err = ''; render();
  aiStop = new AbortController();
  try {
    const { text, truncated } = await sample(wish() + '\n\n마크다운이나 설명 없이 JSON 배열만 답한다. 각 항목은 {"단어","뜻","발음","예문","예문뜻","태그"} 문자열 필드를 가진다. 태그는 띄어쓰기 없는 짧은 말 하나.', {
      cache: false, signal: aiStop.signal,
      onText: ({ text }) => { const e = $('#ai-n'), n = (text.match(/"단어"\s*:/g) || []).length; if (e && n) e.textContent = `${n}장째 쓰고 있어요`; },
    });
    let body = text.slice(text.indexOf('['));
    if (truncated || !/\]\s*(```)?\s*$/.test(body)) body = body.slice(0, body.lastIndexOf('}') + 1) + ']';
    const t = C.readJson(JSON.parse(body.replace(/```\s*$/, '')));
    if (!t.rows.length) throw 0;
    view.busy = 0;
    if (V === view) toImport(t, { name: view.topic.trim().split('\n')[0].slice(0, 24), to: view.d, lang: view.lang === 'none' ? 'ko-KR' : view.lang });
  } catch (e) {
    view.busy = 0;
    const code = e && e.code;
    if (code === 'not_granted') sample = null;
    view.err = aiStop.signal.aborted ? '' : code === 'rate_limited' ? '지금은 사용량이 많습니다. 잠시 뒤 다시 눌러 주세요.' : code === 'not_granted' ? 'AI 사용이 허락되지 않았습니다. 요청문을 복사해 다른 AI에 넣어 주세요.' : '카드를 만들지 못했습니다. 다시 눌러 주세요.';
    if (V === view) render();
  }
}

/* ---------- 가져오기 ---------- */
const PARTS = [['', '쓰지 않음'], ['f', '단어 (앞면)'], ['b', '뜻 (뒷면)'], ['p', '발음'], ['e', '예문'], ['x', '예문 뜻'], ['n', '메모'], ['t', '태그'], ['g', '단어장 이름']];
function toImport(t, o = {}) {
  const got = t.cards || C.toCards(t);
  if (!got.length) { const say = '넣을 카드를 찾지 못했습니다. 한 줄에 단어와 뜻이 있는지 확인해 주세요.'; if (V.n !== 'paste') return toast(say); V.err = say; return render(); }
  const d = o.to && decks.get(o.to), sum = got.slice(0, 80).flatMap(c => [c.f, c.p || '']);
  const next = { t, to: d ? d.id : got.some(c => c.g) ? '*' : '+', name: freeName(o.name || '새 단어장'), lang: d ? d.lang || '' : o.lang || C.guessLang(sum), media: t.media || 0 };
  V.err = ''; go('import', next);
}
const freeName = n => { n = n.replace(/\s+/g, ' ').trim() || '새 단어장'; const has = new Set([...decks.values()].map(d => d.name)); let k = n; for (let i = 2; has.has(k); i++) k = `${n} ${i}`; return k; };
const incoming = () => V.t.cards || C.toCards(V.t);
function fresh() {
  const have = {};
  for (const c of cards.values()) (have[c.d] = have[c.d] || new Set()).add(C.norm(C.bare(c.f)) + '|' + C.norm(c.b || ''));
  const byName = new Map([...decks.values()].map(d => [d.name, d.id])), seen = new Set();
  return incoming().filter(c => {
    const to = V.to === '*' ? c.g || V.name : V.to, k = C.norm(C.bare(c.f)) + '|' + C.norm(c.b || ''), id = V.to === '*' ? byName.get(to) : to;
    if (seen.has(to + k) || have[id] && have[id].has(k)) return false;
    seen.add(to + k); return true;
  });
}
screens.import = () => {
  const got = incoming(), ok = fresh(), named = got.some(c => c.g);
  const map = !V.t.cards && V.t.roles.length > 1, clear = map && V.t.head && V.t.roles.every(Boolean);
  const boxes = map ? `<div class="two">${V.t.roles.map((r, i) => `<label>${esc((V.t.head && V.t.head[i]) || (V.t.rows.find(x => x[i]) || [])[i] || i + 1 + '번째 칸').slice(0, 40)}<select data-role="${i}" id="k-role${i}">${PARTS.map(([v, l]) => `<option value="${v}"${v === r ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>` : '';
  return head('넣기 전에 확인') + `<h1 class="num">${num(ok.length)}장</h1><p class="note" style="margin-top:4px">${got.length - ok.length ? `이미 있거나 겹치는 ${num(got.length - ok.length)}장은 뺐습니다. ` : ''}${V.media ? `그림이나 소리가 든 카드가 ${num(V.media)}장 있습니다. 글만 가져오고 소리는 앱의 발음 듣기로 대신합니다.` : ''}</p>`
  + choose('to', '넣을 곳', [['+', '새 단어장'], ...(named ? [['*', '파일에 적힌 단어장 이름대로']] : []), ...sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r')
  + (V.to === '+' ? field('name', '단어장 이름', { at: 'maxlength="80"' }) : '') + (V.to === '+' || V.to === '*' ? choose('lang', '발음을 읽을 말', langOpts('카드마다 알아서')) : '')
  + (map && !clear ? `<h2>칸 맞추기</h2>${boxes}` : '')
  + `<h2>미리 보기</h2><ul class="prev">${ok.slice(0, 30).map(c => `<li><b>${esc(C.bare(c.f)).slice(0, 200)}</b> ${c.p ? `<span class="note">${esc(c.p)}</span>` : ''}<small>${esc(c.b || '').slice(0, 200)}</small>${c.e ? `<small>${esc(c.e).slice(0, 200)}</small>` : ''}</li>`).join('')}</ul>${ok.length > 30 ? `<p class="note" style="margin-top:10px">나머지 ${num(ok.length - 30)}장</p>` : ''}${clear ? `<details><summary>칸이 잘못 맞춰졌으면 고치기</summary>${boxes}</details>` : ''}
  <div class="acts" style="position:sticky;bottom:calc(14px + var(--bot))"><button class="go" data-a="doImport"${ok.length ? '' : ' disabled'}>${num(ok.length)}장 넣기</button></div>`;
};
function doImport() {
  const ok = fresh(), byName = new Map([...decks.values()].map(d => [d.name, d]));
  const deckFor = name => { let d = byName.get(name); if (!d) byName.set(name, d = saveDeck({ id: uid(), name, lang: V.lang, day: conf().day })); return d; };
  const solo = V.to === '+' ? saveDeck({ id: uid(), name: freeName(V.name), lang: V.lang, day: conf().day }) : V.to === '*' ? null : decks.get(V.to);
  let at = Date.now() - ok.length;
  let last;
  for (const c of ok) {
    last = solo || deckFor((c.g || V.name).trim());
    addCard({ d: last.id, f: c.f, b: c.b || '', p: c.p || '', e: c.e || '', x: c.x || '', n: c.n || '', t: tagsOf(c.t), c: at++ });
  }
  const multi = V.to === '*';
  stack.length = 0; V = { n: 'home' };
  if (multi) render(true); else go('deck', { id: last.id });
  toast(`${num(ok.length)}장을 넣었습니다`);
}
const tagsOf = t => [...new Set(String(t || '').split(/[\s,;#]+/).filter(Boolean))];
async function readFile(f) {
  try {
    toast('파일을 읽고 있습니다');
    const bytes = new Uint8Array(await f.arrayBuffer()), name = f.name.replace(/\.[^.]+$/, '');
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      await loadJs('vendor/fflate.js');
      const files = fflate.unzipSync(bytes, { filter: x => /^collection\.|^xl\/(sharedStrings|worksheets\/)|\.csv$/.test(x.name) });
      const col = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(n => files[n]);
      if (col) {
        await loadJs('vendor/sql-asm.js');
        let raw = files[col];
        if (col.endsWith('b')) { await loadJs('vendor/fzstd.js'); raw = fzstd.decompress(raw); }
        const SQL = await initSqlJs(), db = new SQL.Database(raw);
        const t = C.readAnki(db); db.close();
        return toImport(t, { name });
      }
      if (files['xl/workbook.xml'] || Object.keys(files).some(n => n.startsWith('xl/'))) return toImport(C.readXlsx(files), { name });
      const csv = Object.keys(files).find(n => n.endsWith('.csv'));
      if (csv) return toImport(C.readText(C.decode(files[csv])), { name });
      throw new Error('이 압축 파일에는 읽을 수 있는 표가 없습니다.');
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('옛 엑셀(xls) 파일입니다. xlsx나 CSV로 저장해서 넣어 주세요.');
    const text = C.decode(bytes);
    if (/^\s*\{/.test(text)) { let j = null; try { j = JSON.parse(text); } catch (e) { /* 표로 읽는다 */ } if (j && j.app === 'my-cards') return askRestore(j); }
    toImport(C.readText(text), { name });
  } catch (e) { toast(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '이 파일은 읽을 수 없습니다. 엑셀, CSV, JSON, 안키(apkg) 파일인지 확인해 주세요.'); }
}

/* ================= 외우기 ================= */
let S = null;
function startStudy(id, cram) {
  const d = id && decks.get(id), pool = d ? inDeck(d) : [...cards.values()], cf = conf();
  S = { id, cram, mode: cf.mode, undo: [], done: 0, ok: 0, all: 0, main: [], learn: [], t0: Date.now() };
  if (cram) S.main = shuffle(pool.filter(c => !c.z)).map(c => ({ c: c.id, u: C.unitsOf(c, decks.get(c.d))[0] }));
  else {
    const p = C.plan(pool, deckOf, Date.now()), q = x => ({ c: x.c.id, u: x.u, d: x.d });
    S.learn = p.learn.map(q);
    S.main = C.weave(shuffle(p.review.map(q)), p.fresh.map(q));
  }
  S.all = S.main.length + S.learn.length;
  take();
  go('study', { id });
  voiceIt();
}
function take() {
  S.shown = false; S.typed = ''; S.choice = null; S.opts = null; S.right = null; S.t0 = Date.now();
  S.learn = S.learn.filter(x => cards.has(x.c)).sort((a, b) => a.d - b.d); S.main = S.main.filter(x => cards.has(x.c) && !cards.get(x.c).z);
  const now = Date.now();
  if (S.learn.length && S.learn[0].d <= now) S.cur = S.learn.shift();
  else if (S.main.length) S.cur = S.main.shift();
  else if (S.learn.length && S.learn[0].d <= now + 20 * 6e4) S.cur = S.learn.shift();
  else S.cur = null;
  if (S.cur) S.how = how(cards.get(S.cur.c), S.cur.u);
}
/** 이 카드에 쓸 수 있는 방법. 재료가 모자라면 뒤집기로 바꾼다. */
function how(c, u) {
  const m = S.mode, cz = u[0] === 'c';
  if (m === 'type') return cz || c.b && c.f.length <= 60 ? 'type' : 'flip';
  if (m === 'listen') return canSay() && !cz ? 'listen' : 'flip';
  if (m === 'choice') {
    if (cz || !c.b) return 'flip';
    const side = u === 'r' ? 'f' : 'b', me = c[side];
    const others = [...new Set([...cards.values()].filter(x => x.d === c.d && x.id !== c.id && x[side] && C.norm(x[side]) !== C.norm(me) && C.norm(x.f) !== C.norm(c.f)).map(x => x[side]))];
    if (others.length < 3) return 'flip';
    S.opts = shuffle([me, ...shuffle(others).slice(0, 3)]);
    return 'choice';
  }
  return 'flip';
}
/** 화면이 바뀔 때 저절로 읽어 준다. 사용자가 누른 순간에 불러야 아이폰에서 소리가 난다. */
function voiceIt(after) {
  if (!S || !S.cur) return;
  const c = cards.get(S.cur.c), u = S.cur.u;
  if (S.how === 'listen' && !after) return say(c.f, langOf(c));
  if (!conf().auto) return;
  const asks = u === 'f' && S.how !== 'type';
  if (after ? !asks : asks) say(c.f, langOf(c));
}
const size = s => { const n = C.bare(s).length; return n > 90 ? ' long' : n > 28 ? ' mid' : ''; };
screens.study = () => {
  if (!S) { V = { n: 'home' }; return screens.home(); }
  if (!S.cur) {
    const later = S.learn.length;
    return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="닫기">${ic('x')}</button></span><b></b><span>${S.undo.length ? `<button class="ico" data-a="undo" aria-label="되돌리기">${ic('undo')}</button>` : ''}</span></div><div class="done"><p>${S.cram ? '다 봤어요' : '오늘 볼 카드를 다 봤어요'}</p><strong class="num">${num(S.done)}</strong><p class="note" style="font-size:15px">번 외움${S.done ? ` · 기억함 ${Math.round(S.ok / S.done * 100)}%` : ''}${later ? `<br>${num(later)}장은 ${C.gap(S.learn[0].d - Date.now())} 뒤에 다시 볼 수 있어요` : ''}</p></div><div class="foot"><button class="go" data-a="quit">마치기</button></div></div>`;
  }
  const c = cards.get(S.cur.c), u = S.cur.u, cz = u[0] === 'c', lang = langOf(c), L = lang2(lang), h = S.how, show = S.shown;
  const spk = big => canSay() ? `<button class="say${big ? ' big' : ''}" data-a="say" aria-label="발음 듣기">${ic('say')}</button>` : '';
  const word = `<div class="word${size(c.f)}" ${L}>${cz ? clozeHtml(c.f, u, true) : rich(c.f)}</div>${c.p ? `<p class="pron" ${/[\u3040-\u30ff]/.test(c.p) ? 'lang="ja"' : ''}>${esc(c.p)}</p>` : ''}`;
  const mean = c.b ? `<div class="mean${C.bare(c.b).length > 90 ? ' long' : ''}">${rich(c.b)}</div>` : '';
  const extra = (c.e ? `<div class="ex"><span ${L}>${rich(c.e)}</span>${canSay() ? ` <button data-a="sayEx" aria-label="예문 듣기">${ic('say')}</button>` : ''}${c.x ? `<small>${rich(c.x)}</small>` : ''}</div>` : '') + (c.n ? `<div class="memo">${rich(c.n)}</div>` : '');
  const askWord = u === 'r' || h === 'type' && !cz;
  let face;
  if (h === 'listen' && !show) face = `${spk(true)}<p class="pron">들리는 말을 떠올려 보세요</p>`;
  else if (askWord) face = pic(c) + (mean || '') + (show ? `<div class="ans">${word}${spk()}${extra}</div>` : '');
  else if (cz) face = pic(c) + `<div class="word${size(c.f)}" ${L}>${clozeHtml(c.f, u, show)}</div>` + (show ? `${spk()}${mean || extra ? `<div class="ans">${mean}${extra}</div>` : ''}` : '');
  else face = pic(c) + (show ? `${word}${spk()}<div class="ans">${mean}${extra}</div>` : `<div class="word${size(c.f)}" ${L}>${rich(c.f)}</div>${spk()}`);
  if (show && h === 'type') face += `<p class="wrote">${S.right ? '맞았어요' : S.typed ? `쓴 답 <s ${L}>${esc(S.typed)}</s>` : '쓰지 않고 넘김'}</p>`;
  let foot;
  if (!show && h === 'type') foot = `<form data-f="type" style="display:grid;gap:10px"><input id="k-typed" ${L} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${cz ? '빈칸에 들어갈 말' : '단어 쓰기'}" aria-label="답 쓰기" enterkeyhint="done" style="margin:0"><button class="go">확인</button></form>`;
  else if (h === 'choice') foot = `<div class="opts">${S.opts.map((o, i) => { const a = u === 'r' ? c.f : c.b; return `<button data-a="choose" data-v="${i}" class="${show ? o === a ? 'yes' : i === S.choice ? 'no' : '' : ''}"${show ? ' disabled' : ''}><span>${rich(o.length > 80 ? o.slice(0, 80) + '…' : o)}</span>${show && o === a ? ic('check') : ''}</button>`; }).join('')}</div>${show ? '<div style="height:10px"></div>' + grades(c, u) : ''}`;
  else foot = show ? grades(c, u) : `<button class="go" data-a="show">답 보기</button>`;
  const r = k => S.main.concat(S.learn, [S.cur]).filter(x => { const s = (cards.get(x.c).s || {})[x.u]; return (s ? s.st === 2 ? 'r' : 'l' : 'n') === k; }).length;
  const s = (c.s || {})[u], now = s ? s.st === 2 ? 'r' : 'l' : 'n', lab = (k, t) => { const n = num(r(k)); return `<span class="num">${now === k ? `<b>${t} ${n}</b>` : `${t} ${n}`}</span>`; };
  const left = S.main.length + S.learn.length + 1;
  return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="그만하기">${ic('x')}</button></span><b></b><span><button class="ico" data-a="undo" aria-label="되돌리기"${S.undo.length ? '' : ' style="visibility:hidden"'}>${ic('undo')}</button><button class="ico" data-a="studyMenu" aria-label="이 카드">${ic('more')}</button></span></div>
  <div class="prog"><i style="width:${Math.max(0, 100 - left / Math.max(S.all, left) * 100)}%"></i></div><div class="left">${S.cram ? `<span class="num">${num(left)}장 남음</span>` : lab('n', '새 카드') + lab('l', '외우는 중') + lab('r', '복습')}</div>
  <div class="face" id="face"><div>${face}</div></div><div class="foot">${foot}</div></div>`;
};
const GRADES = [[1, '다시'], [2, '어려움'], [3, '알맞음'], [4, '쉬움']];
function grades(c, u) {
  if (S.cram) return `<div class="grades g2"><button data-a="grade" data-v="1" class="${S.right === false ? 'hot' : ''}">다시</button><button data-a="grade" data-v="3" class="${S.right === false ? '' : 'hot'}">알아요</button></div>`;
  const now = Date.now();
  // 고른 답과 단추에 적힌 날짜가 같도록 한 번만 계산한다.
  S.next = S.next && S.next.k === c.id + u + c.m ? S.next : { k: c.id + u + c.m, v: C.preview((c.s || {})[u], conf().keep, now) };
  const hot = S.right === false ? 1 : 3;
  return `<div class="grades">${GRADES.map(([g, l]) => `<button data-a="grade" data-v="${g}" class="${g === hot ? 'hot' : ''}">${l}<small>${C.gap(S.next.v[g].d - now)}</small></button>`).join('')}</div>`;
}
function reveal() { S.shown = true; render(); voiceIt(true); }
function grade(g) {
  const cur = S.cur, c = cards.get(cur.c), u = cur.u, old = (c.s || {})[u], ms = Math.min(6e4, Date.now() - S.t0), t = Date.now();
  const snap = { cur, main: S.main.slice(), learn: S.learn.slice(), card: structuredClone(c), all: S.all, done: S.done, ok: S.ok, t };
  S.done++; if (g > 1) S.ok++;
  if (S.cram) { if (g === 1) S.main.splice(Math.min(S.main.length, 5), 0, cur); } else {
    const next = S.next.v[g];
    next.d += t - next.lr; next.lr = t; if (!old) next.f = t;
    saveCard({ ...c, s: { ...c.s, [u]: next } });
    if (next.st === 1 || next.st === 3) S.learn.push({ ...cur, d: next.d });
    snap.log = { n: 1, ms, [g > 1 ? 'ok' : 'no']: 1, ...(old ? {} : { fresh: 1 }), ...(old && old.st === 2 ? { rv: 1, rvok: g > 1 ? 1 : 0 } : {}) };
    log(snap.log);
  }
  S.next = null;
  S.undo.push(snap); if (S.undo.length > 50) S.undo.shift();
  hush(); take(); render(true); voiceIt();
  const i = $('#k-typed'); if (i) i.focus();
}
function undo() {
  const o = S.undo.pop();
  if (!o) return;
  if (o.log) { saveCard(o.card); log(Object.fromEntries(Object.entries(o.log).map(([k, v]) => [k, -v])), o.t); }
  Object.assign(S, { main: o.main, learn: o.learn, all: o.all, done: o.done, ok: o.ok, next: null });
  S.main = o.main.slice(); S.learn = o.learn.slice(); S.main.unshift(o.cur);
  const learn = S.learn; S.learn = []; take(); S.learn = learn;
  render(true);
}
/* 뒤집은 뒤 옆으로 밀기: 왼쪽은 다시, 오른쪽은 알맞음 */
let drag = null;
app.addEventListener('pointerdown', e => { const f = e.target.closest('#face'); if (f && !e.target.closest('button')) drag = { x: e.clientX, y: e.clientY, f, mouse: e.pointerType === 'mouse' }; });
app.addEventListener('pointermove', e => { if (!drag || drag.mouse || !S.shown) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > Math.abs(e.clientY - drag.y) && Math.abs(dx) > 12) { drag.on = true; drag.f.style.transform = `translateX(${dx * .6}px)`; drag.f.style.opacity = 1 - Math.min(.6, Math.abs(dx) / 400); } });
const drop = e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, on = drag.on, f = drag.f, still = Math.abs(dx) < 8 && Math.abs(e.clientY - drag.y) < 8;
  drag = null; f.style.transform = f.style.opacity = '';
  if (e.type === 'pointercancel') return;
  if (on && Math.abs(dx) > 90) grade(dx < 0 ? 1 : 3);
  else if (still && !S.shown && ['flip', 'listen'].includes(S.how)) reveal();
};
app.addEventListener('pointerup', drop); app.addEventListener('pointercancel', drop);
addEventListener('keydown', e => {
  if (V.n !== 'study' || !S || sheet.open || e.isComposing) return;
  const typing = e.target.tagName === 'INPUT';
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing) { e.preventDefault(); return undo(); }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || !S.cur) return;
  if (e.key === 'r') return act.say();
  if (!S.shown) {
    if (S.how === 'choice' && /^[1-4]$/.test(e.key)) act.choose(+e.key - 1);
    else if (['flip', 'listen'].includes(S.how) && [' ', 'Enter'].includes(e.key)) { e.preventDefault(); reveal(); }
  } else if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); grade(S.right === false ? 1 : 3); }
  else if (/^[1-4]$/.test(e.key)) grade(S.cram ? +e.key > 1 ? 3 : 1 : +e.key);
});

/* ================= 통계 ================= */
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const shift = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
const dayName = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}`; };
screens.stats = () => {
  const ds = days(), start = C.dayStart(), at = n => ds[C.dayKey(shift(start, n))] || {};
  const today = at(0); let run = today.n ? 1 : 0;
  while (at(-(run + (today.n ? 0 : 1))).n) run++;
  let rv = 0, ok = 0;
  for (let i = 0; i < 30; i++) { rv += at(-i).rv || 0; ok += at(-i).rvok || 0; }
  const due = Array(14).fill(0), kinds = [0, 0, 0, 0, 0];
  for (const c of cards.values()) {
    const s = Object.values(c.s || {});
    if (c.z) { kinds[4]++; continue; }
    if (!s.length) kinds[0]++; else { const w = Math.min(...s.map(x => x.st === 2 ? x.sd : 0)); kinds[w >= 21 ? 3 : w > 0 ? 2 : 1]++; }
    for (const x of s) { const i = x.d < start + C.DAY ? 0 : Math.floor((x.d - start) / C.DAY); if (i < 14) due[i]++; }
  }
  const top = Math.max(1, ...due), pickB = V.b ?? 0, wd = new Date(start).getDay(), cells = 15 * 7 - (6 - wd);
  const heat = Array.from({ length: cells }, (_, i) => cells - 1 - i), best = Math.max(20, ...heat.map(n => at(-n).n || 0)), pickH = V.h ?? 0;
  const KIND = [['새 카드', 'var(--card)'], ['외우는 중', 'color-mix(in srgb,var(--ink) 28%,var(--bg))'], ['복습 중 (3주 안)', 'color-mix(in srgb,var(--ink) 55%,var(--bg))'], ['오래 기억 (3주 넘게)', 'var(--ink)'], ['쉬는 중', 'var(--bg)']];
  const mins = Math.round((today.ms || 0) / 6e4);
  return `<div class="top"><h1>통계</h1></div>
  <div class="three num"><div><b>${num(run)}일</b><span>이어서 외움</span></div><div><b>${num(today.n || 0)}번</b><span>오늘${mins ? ` · ${mins}분` : ''}</span></div><div><b>${rv ? Math.round(ok / rv * 100) + '%' : '–'}</b><span>30일 기억률</span></div></div>
  <h2>외운 날</h2><div class="heat" role="group" aria-label="최근 15주 동안 외운 횟수">${heat.map(n => { const v = at(-n).n || 0; return `<button data-a="heat" data-v="${n}" class="${v ? 'l' + Math.max(1, Math.ceil(v / best * 4)) : ''}" aria-pressed="${n === pickH}" title="${dayName(shift(start, -n))} ${v}번" aria-label="${dayName(shift(start, -n))} ${v}번"></button>`; }).join('')}</div><p class="tellme num">${dayName(shift(start, -pickH))} · ${num(at(-pickH).n || 0)}번 외움${at(-pickH).fresh ? `, 새 카드 ${num(at(-pickH).fresh)}장` : ''}</p>
  <h2>앞으로 볼 카드</h2><div class="bars" role="group" aria-label="14일 동안 복습할 카드 수">${due.map((v, i) => `<button data-a="due" data-v="${i}" aria-pressed="${i === pickB}" title="${dayName(shift(start, i))} ${v}장" aria-label="${dayName(shift(start, i))} ${v}장"><i style="height:${v ? Math.max(3, v / top * 108) : 0}px"></i>${i ? WD[new Date(shift(start, i)).getDay()] : '오늘'}</button>`).join('')}</div><p class="tellme num">${dayName(shift(start, pickB))} · 복습 ${num(due[pickB])}장</p>
  <h2>카드 상태</h2>${cards.size ? `<div class="stack" aria-hidden="true">${kinds.map((n, i) => n ? `<i style="flex:${n};background:${KIND[i][1]}${i === 4 || i === 0 ? ';box-shadow:inset 0 0 0 1px var(--faint)' : ''}"></i>` : '').join('')}</div>` : ''}<ul class="list">${KIND.map(([l, c], i) => `<li><div class="row"><i class="key" style="background:${c}"></i><span class="in"><span class="t"><b>${l}</b></span><span class="v num">${num(kinds[i])}장</span></span></div></li>`).join('')}</ul>`;
};

/* ================= 설정 ================= */
screens.settings = () => {
  const cf = conf(), langs = [...new Set([...decks.values()].map(d => d.lang).filter(Boolean))];
  Object.assign(V, { keep: cf.keep, day: cf.day, speed: cf.speed });
  const where = cloudOk ? dirty.size ? '계정에 저장하고 있습니다' : '내 Claude 계정에 저장했습니다. 다른 기기에서 열어도 이어집니다.' : cloudSay || (window.claude && claude.use ? '계정에 연결하고 있습니다. 지금은 이 기기에 저장합니다.' : idb ? '이 브라우저에만 저장합니다. 가끔 백업해 주세요.' : '이 브라우저가 저장을 막고 있어 닫으면 사라집니다. 백업 파일을 저장해 주세요.');
  return head('설정') + `<h2 style="margin-top:14px">외우기</h2><div class="two">${choose('day', '하루 새 카드 (새 단어장)', [5, 10, 15, 20, 30, 50, 100].map(n => [n, n + '장']), 'data-c')}${choose('keep', '목표 기억률', [[.8, '80% (적게 보기)'], [.85, '85%'], [.9, '90% (보통)'], [.95, '95% (자주 보기)']], 'data-c')}</div>
  <h2>발음</h2>${list([row('auto', '저절로 읽어 주기', { sw: cf.auto })])}${choose('speed', '빠르기', [[.7, '느리게'], [.85, '조금 느리게'], [1, '보통'], [1.2, '빠르게']], 'data-c')}
  ${(langs.length ? langs : ['en-US']).map(l => { const vs = voicesFor(l); return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 52px;gap:8px;align-items:end"><label>${LANGS[l] || l} 목소리<select data-voice="${l}" id="k-v-${l}"><option value="">${vs.length ? '알아서 고르기' : '휴대폰 기본'}</option>${vs.map(v => `<option value="${esc(v.voiceURI)}"${cf.voices[l] === v.voiceURI ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}${claudeTts ? `<option value="claude"${cf.voices[l] === 'claude' ? ' selected' : ''}>Claude 목소리</option>` : ''}</select></label><button class="say" data-a="tryVoice" data-v="${l}" aria-label="들어 보기" style="margin:0 0 -2px">${ic('say')}</button></div>`; }).join('')}
  <h2>저장</h2><p class="note" style="margin-bottom:8px;font-size:15px">${where}</p>${list([row('backup', '백업 파일 저장', { icon: 'file', note: '카드와 외운 기록 모두. 카드 사진은 들어가지 않을 수 있습니다' }), row('csv', '카드를 CSV로 내보내기', { icon: 'copy', note: '엑셀이나 안키에서 열 수 있습니다', off: !cards.size }), row('pickFile', '백업 파일 불러오기', { icon: 'undo' })])}
  <h2>정보</h2><p class="note">복습 날짜는 FSRS로 계산합니다. 글꼴 Pretendard (SIL OFL 1.1), ts-fsrs · fflate · fzstd · sql.js · KaTeX (MIT).</p>`;
};
const VOICE_TRY = { en: 'Practice makes perfect.', ja: '毎日少しずつ覚えましょう。', zh: '每天学一点。', es: 'Poco a poco se llega lejos.', fr: 'Petit à petit, l’oiseau fait son nid.', de: 'Übung macht den Meister.', ko: '매일 조금씩 외워요.' };
async function download(filename, data, type) {
  if (window.claude && claude.use) {
    if (!downloads) return toast('여기서는 파일을 저장할 수 없습니다');
    try { await downloads.save({ filename, data }); toast('파일을 저장했습니다'); } catch (e) { toast('파일을 저장하지 않았습니다'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
function askRestore(j) {
  const n = Object.entries(j.docs || {}).reduce((a, [k, d]) => a + (k[0] === 'k' ? Object.values(d.cards).filter(c => !c.del).length : 0), 0);
  confirmSheet('백업을 불러올까요?', `카드 ${num(n)}장이 들어 있습니다. 지금 있는 카드와 합치고, 같은 카드는 나중에 고친 쪽을 남깁니다.`, '불러오기', () => {
    for (const k in j.docs) if (/^(d-|k-|s-|set$)/.test(k)) { absorb(k, j.docs[k]); save(k); }
    stack.length = 0; V = { n: 'home' }; render(true); toast('백업을 불러왔습니다');
  });
}

/* ================= 아래에서 올라오는 창, 알림 ================= */
let onYes = null, toastTimer = 0, onUndo = null;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
function confirmSheet(t, say, yes, f) { onYes = f; openSheet(`<h2>${esc(t)}</h2><p class="note" style="font-size:15px">${esc(say)}</p><div class="acts"><button class="go" data-a="yes">${esc(yes)}</button><button class="go soft" data-a="close">취소</button></div>`); }
function toast(t, undoIt) {
  onUndo = undoIt; toastEl.innerHTML = `<span>${esc(t)}</span>${undoIt ? '<button data-a="toastUndo">되돌리기</button>' : ''}`; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, undoIt ? 7000 : 3500);
}
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
function deckSheet(d) {
  const N = d || { name: '', lang: 'en-US', day: conf().day };
  openSheet(`<form data-f="deck"><h2>${d ? '단어장 설정' : '새 단어장'}</h2><label>이름<input name="name" id="k-dname" required maxlength="80" value="${esc(N.name)}" placeholder="토익 단어"></label>
  <label>발음을 읽을 말<select name="lang">${langOpts('카드마다 알아서').map(([v, l]) => `<option value="${v}"${(N.lang || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>하루 새 카드<select name="day">${[...new Set([0, 5, 10, 15, 20, 30, 50, 100, 9999, N.day ?? 20])].sort((a, b) => a - b).map(n => `<option value="${n}"${(N.day ?? 20) === n ? ' selected' : ''}>${n === 9999 ? '제한 없음' : n + '장'}</option>`).join('')}</select></label>
  <div style="margin:14px 0 0"><button type="button" class="row last" style="padding:0" role="switch" aria-checked="${!!N.rev}" data-a="flip" id="d-rev"><span class="in" style="padding-right:0"><span class="t"><b>뜻→단어도 묻기</b><small>카드 하나를 양쪽으로 외웁니다</small></span><i class="sw"></i></span></button></div>
  <p class="note">이름에 <b>토익::1일차</b>처럼 쓰면 토익 단어장 안에 들어갑니다.</p>
  <div class="acts"><button class="go">저장</button>${d ? `<button type="button" class="go soft" data-a="deckCsv">CSV로 내보내기</button><button type="button" class="txt" data-a="deckDel">단어장 지우기</button>` : '<button type="button" class="go soft" data-a="close">취소</button>'}</div></form>`);
}

/* ================= 누르기 ================= */
const act = {
  tab: v => tab(v), back, close: () => sheet.close(), yes: () => { sheet.close(); onYes(); }, flip: (v, b) => b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'),
  toastUndo: () => { toastEl.hidden = true; if (onUndo) onUndo(); render(); },
  settings: () => go('settings'), deck: v => go('deck', { id: v }), study: v => startStudy(v), cram: v => startStudy(v, true), mode: v => { setConf({ mode: v }); render(); },
  deckMenu: () => deckSheet(decks.get(V.id)), newDeck: () => deckSheet(),
  deckCsv: () => { const d = decks.get(V.id); sheet.close(); download(d.name.replace(/[\\/:*?"<>|]+/g, '-') + '.csv', C.toCsv(inDeck(d).sort((a, b) => a.c - b.c), c => decks.get(c.d).name), 'text/csv'); },
  deckDel: () => {
    const d = decks.get(V.id), mine = inDeck(d), ds = [...family(d)].map(i => structuredClone(decks.get(i)));
    confirmSheet('단어장을 지울까요?', `'${d.name}'의 카드 ${num(mine.length)}장과 외운 기록을 지웁니다.`, '지우기', () => {
      const undoCards = removeCards(mine);
      for (const x of ds) { save('d-' + x.id, { id: x.id, del: 1, m: Date.now() }); decks.delete(x.id); }
      stack.length = 0; V = { n: 'home' }; render(true);
      toast('단어장을 지웠습니다', () => { ds.forEach(saveDeck); undoCards(); });
    });
  },
  findIn: v => { stack.length = 0; V = { n: 'find', d: v }; render(true); },
  filter: v => { V.f = v; V.show = 0; render(); }, showMore: () => { V.show = (V.show || 100) + 200; render(); },
  select: () => { V.sel = V.sel ? null : []; render(); },
  pick: v => { V.sel = V.sel.includes(v) ? V.sel.filter(x => x !== v) : [...V.sel, v]; render(); },
  bulk: v => {
    if (v === 'all') { const all = found().map(c => c.id); V.sel = V.sel.length === all.length ? [] : all; return render(); }
    const L = V.sel.map(id => cards.get(id)).filter(Boolean);
    if (!L.length) return toast('카드를 먼저 골라 주세요');
    const old = L.map(c => structuredClone(c)), undoAll = () => old.forEach(saveCard);
    if (v === 'move') return openSheet(`<h2>어디로 옮길까요?</h2>${list(sorted().map(d => row('moveTo', esc(d.name.replace(/::/g, ' › ')), { data: `data-v="${d.id}"`, next: false })))}`);
    if (v === 'del') { const u = removeCards(L); V.sel = null; render(); return toast(`${num(L.length)}장을 지웠습니다`, u); }
    const on = !L.every(c => c[v]);
    for (const c of L) saveCard({ ...c, [v]: on ? 1 : 0 });
    V.sel = null; render();
    toast(v === 'fl' ? on ? `${num(L.length)}장에 별표를 달았습니다` : `${num(L.length)}장에서 별표를 뗐습니다` : on ? `${num(L.length)}장을 쉬게 했습니다` : `${num(L.length)}장을 다시 외웁니다`, undoAll);
  },
  moveTo: v => { const L = V.sel.map(id => cards.get(id)).filter(Boolean), old = L.map(c => structuredClone(c)); for (const c of L) saveCard({ ...c, d: v }); sheet.close(); V.sel = null; render(); toast(`${num(L.length)}장을 옮겼습니다`, () => old.forEach(saveCard)); },
  card: v => { const c = cards.get(v); go('edit', { ...EDIT(c), id: v }); },
  newCard: v => { if (!decks.size) return deckSheet(); go('edit', { ...EDIT({ d: v || local._last && decks.has(local._last) && local._last || sorted()[0].id }) }); },
  saveCard: () => {
    if (!(V.f || '').trim()) return toast('단어를 적어 주세요');
    const c = { d: V.d, f: V.f.trim(), b: (V.b || '').trim(), p: (V.p || '').trim(), e: (V.e || '').trim(), x: (V.x || '').trim(), n: (V.memo || '').trim(), t: tagsOf(V.t), img: V.img || '', fl: V.fl ? 1 : 0, z: V.z ? 1 : 0 };
    putLocal('_last', V.d);
    if (V.id) { saveCard({ ...cards.get(V.id), ...c }); back(); toast('저장했습니다'); if (V.n === 'study') { S.next = null; render(); } } else { addCard(c); const d = V.d; V = { n: 'edit', ...EDIT({ d }) }; render(true); $('#k-f').focus(); toast('카드를 넣었습니다. 이어서 쓸 수 있습니다'); }
  },
  oneFlag: () => { V.fl = !V.fl; render(); }, oneRest: () => { V.z = !V.z; render(); },
  oneReset: () => { const c = structuredClone(cards.get(V.id)); saveCard({ ...c, s: {} }); render(); toast('처음부터 다시 외웁니다', () => saveCard(c)); },
  oneDel: () => { const u = removeCards([cards.get(V.id)]); back(); if (V.n === 'study') { S.undo = []; take(); render(true); } toast('카드를 지웠습니다', u); },
  photo: () => pickFile('image/*', addPhoto), noPhoto: () => { V.img = ''; render(); },
  ai: v => go('ai', { d: v, topic: '', lang: v && decks.get(v).lang || local._ai || 'en-US', count: 20, level: '' }), topic: v => { V.topic = v; V.lang = /JLPT|일본/.test(v) ? 'ja-JP' : /용어|한국사/.test(v) ? 'none' : 'en-US'; render(); }, aiMake: () => { putLocal('_ai', V.lang); aiMake(); }, aiCancel: () => aiStop && aiStop.abort(),
  copyPrompt: async v => {
    if (v !== 'this') V = { ...V, lang: 'en-US', count: 20 };
    const text = promptOut();
    try { await navigator.clipboard.writeText(text); toast('요청문을 복사했습니다. AI에 붙여넣고, 받은 답을 여기 붙여넣으세요'); } catch (e) { openSheet(`<h2>요청문</h2><p class="note">길게 눌러 모두 복사하세요.</p><textarea rows="12" readonly>${esc(text)}</textarea><div class="acts"><button class="go" data-a="close">닫기</button></div>`); }
  },
  paste: () => go('paste', { text: '', d: V.d }), readPaste: () => { if (!(V.text || '').trim()) { V.err = '먼저 내용을 붙여넣어 주세요.'; return render(); } toImport(C.readText(V.text), { to: V.d }); },
  pickFile: () => pickFile('', readFile), doImport, sample: () => { toImport(C.readText(SAMPLE), { name: '예시: 여행 영어', lang: 'en-US' }); doImport(); },
  quit: () => { hush(); S = null; back(); }, show: reveal, grade: v => grade(+v), undo,
  choose: v => { if (S.shown) return; const c = cards.get(S.cur.c); S.choice = +v; S.right = S.opts[v] === (S.cur.u === 'r' ? c.f : c.b); reveal(); },
  say: () => { const c = cards.get(S.cur.c); if (S.cur.u === 'r' && !S.shown || S.cur.u[0] === 'c' && !S.shown) return; say(c.f, langOf(c)); }, sayEx: () => { const c = cards.get(S.cur.c); say(c.e, langOf(c, c.e)); },
  studyMenu: () => { const c = cards.get(S.cur.c); openSheet(`<h2>이 카드</h2>${list([row('stEdit', '고치기', { icon: 'pen' }), row('stFlag', c.fl ? '별표 떼기' : '별표 달기', { icon: 'flag', next: false }), row('stSkip', '오늘은 넘기기', { icon: 'next', next: false }), row('stRest', '이제 그만 외우기', { icon: 'pause', next: false, note: '찾기의 쉬는 중에서 되살릴 수 있습니다' })])}`); },
  stEdit: () => { sheet.close(); hush(); const c = cards.get(S.cur.c); go('edit', { ...EDIT(c), id: c.id }); },
  stFlag: () => { sheet.close(); const c = cards.get(S.cur.c); saveCard({ ...c, fl: c.fl ? 0 : 1 }); S.next = null; render(); toast(c.fl ? '별표를 뗐습니다' : '별표를 달았습니다'); },
  stSkip: () => { sheet.close(); take(); render(true); voiceIt(); }, stRest: () => { sheet.close(); saveCard({ ...cards.get(S.cur.c), z: 1 }); S.undo = []; take(); render(true); voiceIt(); toast('이 카드를 쉬게 했습니다'); },
  heat: v => { V.h = +v; render(); }, due: v => { V.b = +v; render(); },
  auto: () => { setConf({ auto: !conf().auto }); render(); }, tryVoice: l => say(VOICE_TRY[l.split('-')[0]] || 'Hello', l),
  backup: () => download(`단어장 백업 ${C.dayKey(Date.now())}.json`, JSON.stringify({ app: 'my-cards', v: 1, docs: Object.fromEntries(docs) }), 'application/json'),
  csv: () => download(`단어장 ${C.dayKey(Date.now())}.csv`, C.toCsv([...cards.values()].sort((a, b) => a.c - b.c), c => (decks.get(c.d) || { name: '' }).name), 'text/csv'),
};
const EDIT = c => ({ d: c.d, f: c.f || '', b: c.b || '', p: c.p || '', e: c.e || '', x: c.x || '', memo: c.n || '', t: (c.t || []).join(' '), img: c.img || '', fl: !!c.fl, z: !!c.z });
let onFile = null;
function pickFile(accept, f) { onFile = f; fileEl.accept = accept; fileEl.value = ''; fileEl.click(); }
fileEl.addEventListener('change', () => { if (fileEl.files[0]) onFile(fileEl.files[0]); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0] && V.n !== 'study') readFile(e.dataTransfer.files[0]); });
async function addPhoto(f) {
  const view = V;
  try {
    const img = new Image(), url = URL.createObjectURL(f); img.src = url; await img.decode();
    const k = Math.min(1, 1000 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = img.width * k; cv.height = img.height * k; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    view.img = assets ? (await assets.upload(await new Promise(r => cv.toBlob(r, 'image/jpeg', .82)))).id : cv.toDataURL('image/jpeg', .82);
    if (V === view) render();
  } catch (e) { toast('이 사진은 넣을 수 없습니다'); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'k-typed') return void (S.typed = t.value);
  if (t.dataset.k && t.tagName !== 'SELECT') { V[t.dataset.k] = t.value; if (V.n === 'find') { V.show = 0; $('#hits').innerHTML = hits(); } }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.role != null) { const i = +t.dataset.role; V.t.roles = V.t.roles.map((r, j) => j === i ? t.value : r === t.value ? '' : r); return render(); }
  if (t.dataset.voice) { setConf({ voices: { ...conf().voices, [t.dataset.voice]: t.value } }); return act.tryVoice(t.dataset.voice); }
  if (!t.dataset.k || t.tagName !== 'SELECT') return;
  V[t.dataset.k] = t.value;
  if (t.dataset.c != null) setConf({ [t.dataset.k]: +t.value });
  if (t.dataset.r != null) render();
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.f === 'type') { const c = cards.get(S.cur.c); S.typed = $('#k-typed').value.trim(); S.right = C.same(S.typed, c, S.cur.u); return reveal(); }
  if (f.dataset.f === 'deck') {
    const name = f.elements.name.value.trim().replace(/\s*::\s*/g, '::'), old = V.n === 'deck' && decks.get(V.id);
    if (!name) return;
    if ([...decks.values()].some(d => d.name === name && d !== old)) return toast('같은 이름의 단어장이 있습니다');
    const o = { name, lang: f.elements.lang.value, day: +f.elements.day.value, rev: $('#d-rev').getAttribute('aria-checked') === 'true' };
    if (old) { for (const id of family(old)) if (id !== old.id) { const k = decks.get(id); saveDeck({ ...k, name: name + k.name.slice(old.name.length) }); } }
    const d = saveDeck({ ...(old || { id: uid() }), ...o });
    sheet.close();
    if (old) render(); else go('deck', { id: d.id });
  }
});
addEventListener('visibilitychange', () => { if (document.hidden) { if (pushTimer) { clearTimeout(pushTimer); pushNow(); } hush(); } else if (['home', 'stats', 'deck'].includes(V.n)) render(); });

const SAMPLE = `단어,뜻,발음,예문,예문뜻,태그
boarding pass,탑승권,/ˈbɔːrdɪŋ pæs/,Please have your boarding pass ready.,탑승권을 준비해 주세요.,공항
layover,"경유, 잠깐 머무름",/ˈleɪoʊvər/,We have a three-hour layover in Tokyo.,도쿄에서 세 시간 경유한다.,공항
aisle seat,통로 쪽 자리,/ˈaɪl siːt/,"Could I get an aisle seat, please?",통로 쪽 자리로 주시겠어요?,공항
declare,"신고하다, 선언하다",/dɪˈkler/,Do you have anything to declare?,신고할 물건이 있습니까?,공항
itinerary,여행 일정,/aɪˈtɪnəreri/,Here is a copy of our itinerary.,여기 저희 일정표 사본이에요.,여행
vacancy,빈방,/ˈveɪkənsi/,Do you have any vacancies tonight?,오늘 밤 빈방이 있나요?,숙소
complimentary,무료로 제공되는,/ˌkɑːmplɪˈmentəri/,Breakfast is complimentary.,아침 식사는 무료입니다.,숙소
deposit,보증금,/dɪˈpɑːzɪt/,The deposit will be refunded at checkout.,보증금은 체크아웃할 때 돌려드립니다.,숙소
receipt,영수증,/rɪˈsiːt/,"Can I have a receipt, please?",영수증 주시겠어요?,쇼핑
refund,환불,/ˈriːfʌnd/,I would like a refund.,환불받고 싶어요.,쇼핑
allergic,알레르기가 있는,/əˈlɜːrdʒɪk/,I am allergic to peanuts.,저는 땅콩 알레르기가 있어요.,식당
fare,교통 요금,/fer/,How much is the bus fare?,버스 요금이 얼마예요?,교통`;

/* ================= 시작 ================= */
window.__cards = { docs, cards, decks, get V() { return V; }, get S() { return S; } };
async function boot(old) {
  await openLocal();
  if (old && old.V && screens[old.V.n] && old.V.n !== 'study') { V = { ...old.V, busy: 0 }; stack.push(...(old.stack || []).filter(v => v.n !== 'study')); if (V.n === 'deck' && !decks.has(V.id)) { V = { n: 'home' }; stack.length = 0; } }
  render(true);
  openCloud().catch(() => { cloudSay = '계정에 연결하지 못해 이 기기에만 저장합니다'; }).finally(() => { if (V.n === 'settings') render(); });
  if (window.claude && claude.use) {
    const use = (n, f) => claude.use(n).then(f, () => {});
    use('sample', x => { sample = x; if (V.n === 'ai' && !V.busy && x && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render(); });
    use('tts', x => { claudeTts = x; }); use('downloads', x => { downloads = x; }); use('assets', x => { assets = x; if (V.n === 'edit' && x && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render(); });
  }
}
const hot = window.claude && claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ V, stack }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
