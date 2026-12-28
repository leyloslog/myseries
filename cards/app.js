(function () {
'use strict';
const C = Core, $ = s => document.querySelector(s), app = $('#app'), nav = $('#nav'), sheet = $('#sheet'), toastEl = $('#toast'), fileEl = $('#file');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('ko-KR');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LANGS = { 'en-US': '영어 (미국)', 'en-GB': '영어 (영국)', 'ja-JP': '일본어', 'zh-CN': '중국어 (간체)', 'zh-TW': '중국어 (번체)', 'es-ES': '스페인어', 'fr-FR': '프랑스어', 'de-DE': '독일어', 'it-IT': '이탈리아어', 'pt-BR': '포르투갈어', 'ru-RU': '러시아어', 'vi-VN': '베트남어', 'th-TH': '태국어', 'id-ID': '인도네시아어', 'ko-KR': '한국어' };
const USES = { exam: '시험', travel: '여행', talk: '회화', work: '업무', study: '학교·전공', hobby: '취미·교양' };
const P = {
  mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 10l5 5M21 10l-5 5',
  cards: 'M5 8h14v12H5zM8 4.500h8', find: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4', stats: 'M6 20v-7M12 20V4M18 20v-10', plus: 'M12 5v14M5 12h14',
  gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 100 4 2 2 0 000-4zM9 14a2 2 0 100 4 2 2 0 000-4z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6 6 18', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H8',
  say: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', more: 'M5 11.500a.500.500 0 100 1 .500.500 0 000-1zM12 11.500a.500.500 0 100 1 .500.500 0 000-1zM19 11.500a.500.500 0 100 1 .500.500 0 000-1z', check: 'M5 12.500l4.500 4.500L19 7.500', spark: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 16v4M16.500 18h4',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', file: 'M7 3.500h7l4 4v13H7zM14 3.500v4h4', paste: 'M8 5H6v15.500h12V5h-2M9 3.500h6v3H9zM9 11h6M9 15h4', pen: 'M4.500 19.500l1-4L16 5l3 3L8.500 18.500z', flag: 'M12 4l2.500 5.200 5.700.700-4.200 3.900 1.100 5.600L12 16.600l-5.100 2.800 1.100-5.600L3.800 9.900l5.700-.700z', trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13', pause: 'M9 6v12M15 6v12', move: 'M4 7h6l2 2h8v10H4zM10 14h5M13 12l2 2-2 2', copy: 'M9 9h11v11H9zM5 15V4h11',
};
const ic = n => `<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ================= 저장 =================
   문서 단위로 이 기기(IndexedDB)에 먼저 쓰고, claude.ai에서 열었으면 내 계정에도 올린다.
   d-…: 단어장, k-…: 카드 묶음(60장), s-…: 기기별 하루 기록, set: 설정 */
const docs = new Map(), cards = new Map(), decks = new Map(), local = {};
let idb = null, cloud = null, cloudOk = false, cloudSay = '', dev = '';
const dirty = new Set(), pending = new Set();
const asked = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openLocal() {
  try {
    const r = indexedDB.open('cards', 2);
    r.onupgradeneeded = () => { for (const n of ['docs', 'media']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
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
    docs.clear(); cards.clear(); decks.clear(); dirty.clear(); pending.clear(); media.clear(); putLocal('_send', []);
    if (idb) try { idb.transaction('docs', 'readwrite').objectStore('docs').clear(); idb.transaction('media', 'readwrite').objectStore('media').clear(); } catch (e) { /* 그대로 둔다 */ }
    putLocal('_dev', dev = uid().slice(-6));
  }
  putLocal('_me', me);
  cloud = db.collection('data/users/' + me); cloudMedia = db.collection('data/users/' + me + '/lists/media');
  sendMedia();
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
    if (changed && ['home', 'find', 'stats', 'deck', 'group', 'settings'].includes(V.n) && !sheet.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render();
  }, () => { cloudOk = false; cloudSay = '계정과 연결이 끊겨 이 기기에만 저장합니다'; });
}

/* 그림과 소리. claude.ai에서 그림은 파일 저장소(assets)에, 소리와 다른 곳에서 넣은 그림은 'm:번호'로 따로 둔다. */
let cloudMedia = null;
const media = new Map();
const dataUrl = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
async function getMedia(ref) {
  if (media.has(ref)) return media.get(ref);
  let v = null;
  if (idb) try { v = await asked(idb.transaction('media').objectStore('media').get(ref)); } catch (e) { /* 계정에서 찾는다 */ }
  if (!v && cloudMedia) try { const d = await cloudMedia.doc(ref.slice(2)).get(); if (d.exists) { v = d.data().d; keepMedia(ref, v); } } catch (e) { /* 다음에 다시 */ }
  if (v) media.set(ref, v);
  return v;
}
function keepMedia(ref, v) { media.set(ref, v); if (idb) try { idb.transaction('media', 'readwrite').objectStore('media').put(v, ref); } catch (e) { /* 메모리에는 남는다 */ } }
async function putMedia(blob) {
  const d = await dataUrl(blob);
  if (d.length > 24e4) throw new Error('소리 파일이 너무 큽니다. 180KB보다 작은 파일을 넣어 주세요.');
  const ref = 'm:' + dev + uid();
  keepMedia(ref, d); putLocal('_send', [...(local._send || []), ref]); await sendMedia();
  return ref;
}
let sending = null;
const sendMedia = () => sending = sending || (async () => {
  try { while (cloudMedia && (local._send || []).length) { const ref = local._send[0], d = await getMedia(ref); if (d) await cloudMedia.doc(ref.slice(2)).set({ d }); putLocal('_send', local._send.filter(x => x !== ref)); } } catch (e) { /* 다음에 열 때 다시 올린다 */ }
  sending = null;
})();
async function shrink(blob, max = 1000) {
  const img = new Image(), url = URL.createObjectURL(blob);
  try {
    img.src = url; await img.decode();
    const w = img.naturalWidth || 600, h = img.naturalHeight || 600, cv = document.createElement('canvas');
    for (let m = max, q = .82; ; m *= .75, q -= .06) {
      const k = Math.min(1, m / Math.max(w, h)), c = cv.getContext('2d');
      cv.width = Math.max(1, w * k); cv.height = Math.max(1, h * k); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
      const out = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));
      if (out.size < 17e4 || m < 300) return out;
    }
  } finally { URL.revokeObjectURL(url); }
}
const putImage = async blob => { const small = await shrink(blob); return assets ? (await assets.upload(small)).id : putMedia(small); };
const imgTag = (ref, cls = 'pic') => !ref ? '' : /^m:/.test(ref) ? `<img class="${cls}" alt="카드 그림" data-mid="${esc(ref)}"${media.has(ref) ? ` src="${esc(media.get(ref))}"` : ''}>` : `<img class="${cls}" alt="카드 그림" src="${esc(/^data:image\//.test(ref) ? ref : '/_blob/' + encodeURIComponent(ref))}">`;
const fillPics = () => app.querySelectorAll('[data-mid]:not([src])').forEach(async e => { const v = await getMedia(e.dataset.mid); if (v) e.src = v; });

const DEF = { keep: .9, day: 20, speed: 1, view: 'all', mode: 'flip', voices: {} };
const conf = () => ({ ...DEF, ...docs.get('set') });
/** 발음을 들려줄 때. now: 단어가 나오자마자, answer: 답을 볼 때, tap: 누를 때만 */
const when = () => { const c = conf(); return c.voice || (c.auto === false ? 'tap' : 'now'); };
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
const mainLang = l => (l || '').split('-')[0];
const LNAME = l => l === 'ko' ? '한국어·용어' : l ? (LANGS[Object.keys(LANGS).find(k => mainLang(k) === l)] || l).replace(/ \(.*/, '') : '정하지 않음';
const useOf = d => d.use || C.guessUse(d.name);
/** 화면(V)이 보여 주는 카드: 단어장 하나, 또는 언어·목적·분류로 모은 것 */
function pool(v = V) {
  if (v.n === 'deck') return inDeck(decks.get(v.id));
  const home = v.id && decks.has(v.id) ? family(decks.get(v.id)) : null, by = v.by;
  if (!by) return [...cards.values()];
  return [...cards.values()].filter(c => { const d = decks.get(c.d); return d && (!home || home.has(c.d)) && (by === 'lang' ? mainLang(d.lang) === v.v : by === 'use' ? useOf(d) === v.v : v.v ? (c.t || []).includes(v.v) : !(c.t || []).length); });
}
const groupName = (by, v) => by === 'lang' ? LNAME(v) : by === 'use' ? USES[v] || '정하지 않음' : v || '분류 없음';
function tagCount(list) { const o = {}; for (const c of list) for (const t of c.t || []) o[t] = (o[t] || 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')); }
function tally(list = [...cards.values()]) {
  const p = C.plan(list, deckOf, Date.now(), [...cards.values()]), by = {};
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
const player = new Audio();
/** 카드에 넣은 소리가 있으면 그것을, 없으면 글을 읽는다. */
function sayCard(c) {
  if (!c.snd) return say(c.f, langOf(c));
  hush();
  const mine = utter = {};
  const play = v => {
    if (utter !== mine) return;
    if (!v) return say(c.f, langOf(c));
    player.src = v; player.playbackRate = conf().speed;
    player.play().catch(() => { if (utter === mine) say(c.f, langOf(c)); });
  };
  media.has(c.snd) ? play(media.get(c.snd)) : getMedia(c.snd).then(play);
}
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
const hush = () => { utter = null; player.pause(); if (synth) synth.cancel(); if (claudeTts) try { claudeTts.stop(); } catch (e) { /* 이미 멈춤 */ } };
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
  nav.innerHTML = TABS.map(([n, i, l]) => `<button type="button" data-a="tab" data-v="${n}" aria-pressed="${V.n === n}"${n === 'add' ? ' class="add"' : ''}>${ic(i)}${l}</button>`).join('');
  scrollTo(0, y || keep);
  math(); fillPics();
}
addEventListener('scroll', () => { V.y = scrollY; }, { passive: true });
const head = (t, right = '') => `<div class="bar"><span><button class="ico" data-a="back" aria-label="뒤로">${ic('back')}</button></span><b>${esc(t)}</b><span>${right}</span></div>`;
const row = (a, t, o = {}) => `<li><button class="row ${o.cls || ''}${o.sw != null || o.icon && V.n !== 'add' ? ' cmd' : ''}" data-a="${a}" ${o.data || ''}${o.off ? ' disabled' : ''}${o.sw != null ? ` role="switch" aria-checked="${!!o.sw}"` : ''}>${o.lead || (o.icon ? ic(o.icon) : '')}<span class="in"><span class="t"><b>${t}</b>${o.note ? `<small>${o.note}</small>` : ''}</span>${o.sw != null ? '<i class="sw"></i>' : `<span class="v num">${o.v ?? ''}${o.next === false ? '' : ic('next')}</span>`}</span></button></li>`;
const list = rows => `<ul class="list">${rows.filter(Boolean).join('')}</ul>`;
const seg = (a, cur, opts, label) => `<div class="ui-seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v == cur}">${l}</button>`).join('')}</div>`;
const field = (k, label, o = {}) => `<label class="ui-label">${label}${o.area ? `<textarea class="ui-input" data-k="${k}" id="k-${k}" rows="${o.area}" placeholder="${esc(o.ph || '')}">${esc(V[k])}</textarea>` : `<input class="ui-input" data-k="${k}" id="k-${k}" value="${esc(V[k])}" placeholder="${esc(o.ph || '')}" ${o.at || ''}>`}</label>`;
const choose = (k, label, opts, at = '') => `<label class="ui-label">${label}<select class="ui-input" data-k="${k}" id="k-${k}" ${at}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(V[k]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const useOpts = first => [['', first], ...Object.entries(USES)];
const langOpts = first => [['', first], ...Object.entries(LANGS)];

const SETS = [['study', '외우기'], ['part', '답에 보여 줄 것'], ['voice', '발음'], ['keep', '저장']];
const homeTop = () => `<div class="ui-top"><h1 class="ui-title">단어장</h1><button type="button" class="ui-set" id="ui-set" data-a="setMenu" aria-haspopup="true" aria-expanded="false">${ic('gear')}설정</button><div class="ui-menu" id="ui-menu" hidden>${SETS.map(([v, l]) => `<button type="button" data-a="settings" data-v="${v}">${l}</button>`).join('')}</div></div>`;
function setMenu(on) { const m = $('#ui-menu'), b = $('#ui-set'); if (m) { m.hidden = !on; b.setAttribute('aria-expanded', on); } }
addEventListener('pointerdown', e => { if (!e.target.closest('#ui-menu,#ui-set')) setMenu(false); });
addEventListener('keydown', e => { const m = $('#ui-menu'); if (e.key === 'Escape' && m && !m.hidden) { setMenu(false); $('#ui-set').focus(); } });
screens.home = () => {
  if (!decks.size) return `${homeTop()}
  <div class="empty"><svg class="pic" viewBox="0 0 190 150" aria-hidden="true"><rect x="52" y="14" width="108" height="78" rx="12" transform="rotate(9 106 53)"/><rect x="36" y="30" width="116" height="84" rx="12" transform="rotate(-5 94 72)" fill="var(--bg)"/><path d="M66 66l56-5M74 82l38-3.400"/></svg>
  <h2>첫 단어장을 만들어 보세요</h2><p>외운 카드는 잊을 때쯤 다시 보여 드립니다.</p><div class="acts"><button class="ui-main" data-a="ai">${ic('spark')}AI로 만들기</button><button class="ui-soft" data-a="pickFile">${ic('file')}파일 가져오기</button><button class="ui-link" data-a="sample">예시 단어장 넣어 보기</button></div></div>`;
  const { p } = tally(), n = sum(p), ds = days(), today = ds[C.dayKey(Date.now())] || {}, cf = conf();
  return `${homeTop()}
  <section class="today">${n ? `<p>오늘 외울 카드</p><strong class="num">${num(n)}</strong><p>새 카드 ${num(p.fresh.length)} · 복습 ${num(p.review.length + p.learn.length)}${today.n ? ` · 오늘 ${num(today.n)}번 외움` : ''}</p><button class="ui-main" data-a="study">외우기</button>`
    : `<p>${cards.size ? '오늘 볼 카드를 다 봤어요' : '아직 카드가 없어요'}</p><p>${today.n ? `오늘 ${num(today.n)}번 외웠습니다. ` : ''}${cards.size ? nextDue() : '아래 추가에서 카드를 넣어 주세요.'}</p>`}</section>
  <h2>내 단어장</h2>${seg('view', cf.view, [['all', '전체'], ['lang', '언어별'], ['use', '목적별'], ['tag', '분류별']], '나눠 보기')}<div class="view ${cf.view}">${sections()}</div>`;
};
/** 단어장마다 {t: 모두, a: 새 카드, w: 복습}. 딸린 단어장까지 더한다. */
function counts() {
  const { by } = tally(), all = {};
  for (const c of cards.values()) all[c.d] = (all[c.d] || 0) + 1;
  return d => { const o = { t: 0, a: 0, w: 0 }; for (const id of family(d)) { const x = by[id] || { fresh: 0, review: 0, learn: 0 }; o.a += x.fresh; o.w += x.review + x.learn; o.t += all[id] || 0; } return o; };
}
const amount = o => `${num(o.t)}장${o.a ? ` · 새 카드 ${num(o.a)}` : ''}${o.w ? ` · 복습 ${num(o.w)}` : ''}`;
function deckRows(ds, tree) {
  const of = counts(), names = new Set(ds.map(d => d.name));
  return list(ds.map(d => {
    let up = d.name.split('::').slice(0, -1);
    while (up.length && !names.has(up.join('::'))) up = up.slice(0, -1);
    const o = of(d), about = [LNAME(mainLang(d.lang)), USES[useOf(d)]].filter(x => x && x !== '정하지 않음').join(' · ');
    return row('deck', esc(d.name.split('::').slice(up.length).join(' › ')), { cls: 'deck', data: `data-v="${d.id}" style="padding-left:${20 + up.length * 20}px"`, note: (tree && about ? about + ' · ' : '') + amount(o), v: o.a + o.w ? num(o.a + o.w) : '' });
  }));
}
function sections() {
  const by = conf().view, ds = sorted();
  if (by === 'all') return deckRows(ds, true);
  if (by === 'tag') {
    const tags = tagCount(cards.values()), none = [...cards.values()].filter(c => !(c.t || []).length).length;
    return list([...tags.map(([t, n]) => row('group', esc(t), { data: `data-by="tag" data-v="${esc(t)}"`, v: num(n) + '장' })), none ? row('group', '분류 없음', { data: 'data-by="tag" data-v=""', v: num(none) + '장' }) : '']);
  }
  const key = d => by === 'lang' ? mainLang(d.lang) : useOf(d), order = by === 'use' ? Object.keys(USES) : [...new Set(ds.map(key))].filter(Boolean).sort((a, b) => LNAME(a).localeCompare(LNAME(b), 'ko'));
  return [...order, ''].map(k => {
    const mine = ds.filter(d => key(d) === k);
    return mine.length ? `<button class="sec" data-a="group" data-by="${by}" data-v="${k}"><h3>${groupName(by, k)}</h3><span class="num">${num(pool({ by, v: k }).length)}장 모아 보기${ic('next')}</span></button>${deckRows(mine)}` : '';
  }).join('');
}
function nextDue() {
  let d = Infinity;
  for (const c of cards.values()) if (!c.z) for (const k in c.s || {}) d = Math.min(d, c.s[k].d);
  return d === Infinity ? '' : `다음 복습은 ${d - Date.now() < 6e4 ? '곧' : C.gap(d - Date.now()) + ' 뒤'}입니다.`;
}

const MODES = [['flip', '뒤집기'], ['type', '쓰기'], ['choice', '고르기'], ['listen', '듣기']];
const MODE_SAY = { flip: '단어를 보고 뜻을 떠올린 뒤 답을 확인합니다.', type: '뜻을 보고 단어를 직접 씁니다.', choice: '보기 네 개에서 답을 고릅니다.', listen: '발음만 듣고 단어와 뜻을 떠올립니다.' };
const WHEN = [['now', '나오자마자'], ['answer', '답 볼 때'], ['tap', '누를 때만']];
function studyBox(mine) {
  const { p } = tally(mine), n = sum(p), cf = conf();
  return `<div class="three num"><div><b>${num(p.fresh.length)}</b><span>새 카드</span></div><div><b>${num(p.learn.length)}</b><span>외우는 중</span></div><div><b>${num(p.review.length)}</b><span>복습</span></div></div>
  ${seg('mode', cf.mode, MODES, '외우는 방법')}<p class="note" style="margin-top:6px">${MODE_SAY[cf.mode]}</p>
  <div class="acts">${V.n === 'deck' && mine.some(noMean) ? `<button class="ui-main" data-a="fill" data-v="${V.id}">${ic('spark')}뜻 없는 ${num(mine.filter(noMean).length)}장 AI로 채우기</button>` : ''}${n ? `<button class="${V.n === 'deck' && mine.some(noMean) ? 'ui-soft pill' : 'ui-main'}" data-a="study">외우기</button>` : `<button class="ui-main" disabled>오늘은 다 봤어요</button>`}${mine.some(c => C.forms(c).length) ? `<button class="ui-soft" data-a="drill">활용형 연습</button>` : ''}${mine.length ? `<button class="ui-link" data-a="cram">일정과 상관없이 전체 다시 보기</button>` : ''}</div>`;
}
screens.deck = () => {
  const d = decks.get(V.id), mine = pool(), tags = tagCount(mine);
  return head('', `<button class="ui-set" data-a="deckMenu" aria-label="단어장 설정">${ic('gear')}설정</button>`) + `<h1 class="ui-title">${esc(d.name.split('::').pop())}</h1><p class="ui-sub num">${[num(mine.length) + '장', LANGS[d.lang], USES[useOf(d)], d.rev ? '뜻→단어도 묻기' : ''].filter(Boolean).join(' · ')}</p>${studyBox(mine)}
  ${tags.length ? `<h2>분류</h2><div class="chips wrap">${tags.slice(0, 24).map(([t, n]) => `<button data-a="group" data-by="tag" data-v="${esc(t)}" data-id="${d.id}">${esc(t)} <span class="num">${num(n)}</span></button>`).join('')}</div>` : ''}
  <h2>카드</h2>${list([row('newCard', '직접 쓰기', { icon: 'pen', data: `data-v="${d.id}"` }), row('ai', 'AI로 더 만들기', { icon: 'spark', data: `data-v="${d.id}"` }), lacking(mine).length && !mine.some(noMean) ? row('fill', '빠진 내용 AI로 채우기', { icon: 'check', data: `data-v="${d.id}"`, note: `${num(lacking(mine).length)}장에 쓰는 상황, 활용형, 예문을 더합니다` }) : '', row('findIn', '카드 모두 보기', { icon: 'find', data: `data-v="${d.id}"`, v: num(mine.length), off: !mine.length })])}
  ${mine.length ? list(mine.sort((a, b) => b.c - a.c).slice(0, 8).map(cardRow)) : ''}`;
};
screens.group = () => {
  const mine = pool().sort((a, b) => b.c - a.c), d = V.id && decks.get(V.id), n = V.show || 50;
  const where = V.by === 'tag' && !d ? [...new Set(mine.map(c => c.d))].map(id => decks.get(id).name.split('::').pop()).slice(0, 4).join(', ') : d ? d.name.split('::').pop() : '';
  return head('') + `<h1 class="ui-title">${esc(groupName(V.by, V.v))}</h1><p class="ui-sub num">${num(mine.length)}장${where ? ' · ' + esc(where) : ''}</p>${studyBox(mine)}<h2>카드</h2>${list(mine.slice(0, n).map(cardRow))}${mine.length > n ? '<button class="ui-soft" data-a="showMore">더 보기</button>' : ''}`;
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
    if (V.lang && mainLang(decks.get(c.d)?.lang) !== V.lang || V.use && useOf(decks.get(c.d) || { name: '' }) !== V.use) return false;
    const s = Object.values(c.s || {});
    if (V.f === 'due' && (c.z || !s.some(x => x.d < end))) return false;
    if (V.f === 'new' && (c.z || s.length)) return false;
    if (V.f === 'hard' && !s.some(x => x.l >= 3)) return false;
    if (V.f === 'fl' && !c.fl) return false;
    if (V.f === 'z' && !c.z) return false;
    return !q || C.norm([c.f, c.b, c.p, c.e, c.x, c.n, c.k, c.y, c.h, c.w, c.v, ...(c.t || [])].join(' ')).includes(q);
  }).sort((a, b) => V.f === 'hard' ? laps(b) - laps(a) : b.c - a.c);
}
const laps = c => Math.max(0, ...Object.values(c.s || {}).map(s => s.l));
screens.find = () => {
  const top = tagCount(cards.values()).slice(0, 200).map(t => t[0]), langs = [...new Set([...decks.values()].map(d => mainLang(d.lang)).filter(Boolean))];
  V.d = V.d && decks.has(V.d) ? V.d : '';
  return `<div class="ui-top"><h1 class="ui-title">찾기</h1><button class="text" data-a="select">${V.sel ? '완료' : '선택'}</button></div>
  <input class="ui-input" type="search" data-k="q" id="k-q" value="${esc(V.q)}" placeholder="단어, 뜻, 예문, 분류" aria-label="카드 찾기" enterkeyhint="search">
  <div class="tabs" role="group" aria-label="걸러 보기">${FILTERS.map(([v, l]) => `<button data-a="filter" data-v="${v}" aria-pressed="${(V.f || '') === v}">${l}</button>`).join('')}</div>
  <div class="two">${choose('d', '단어장', [['', '모든 단어장'], ...sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r')}${choose('tag', '분류', [['', '모든 분류'], ...top.map(t => [t, t])], 'data-r')}${choose('lang', '언어', [['', '모든 언어'], ...langs.map(l => [l, LNAME(l)])], 'data-r')}${choose('use', '목적', useOpts('모든 목적'), 'data-r')}</div>
  <div id="hits">${hits()}</div>${V.sel ? `<div class="pick"><button class="ico" data-a="bulk" data-v="all" aria-label="모두 선택">${ic('check')}</button><button class="ico" data-a="bulk" data-v="move" aria-label="다른 단어장으로 옮기기">${ic('move')}</button><button class="ico" data-a="bulk" data-v="fl" aria-label="별표">${ic('flag')}</button><button class="ico" data-a="bulk" data-v="z" aria-label="쉬게 하기 또는 다시 외우기">${ic('pause')}</button><button class="ico" data-a="bulk" data-v="del" aria-label="지우기">${ic('trash')}</button></div>` : ''}`;
};
function hits() {
  const all = found(), n = V.show || 100;
  return `<p class="note" style="margin:14px 0 4px">${V.sel ? `${num(V.sel.length)}장 선택함 · ` : ''}${num(all.length)}장</p>${V.f === 'hard' && !all.length ? '<p class="note">외운 카드를 다음 복습 때 모두 세 번 ‘몰라요’로 답하면 여기에 모입니다. 처음 외우는 중에 누른 것은 세지 않습니다.</p>' : ''}${list(all.slice(0, n).map(cardRow))}${all.length > n ? `<button class="ui-soft" data-a="showMore">더 보기</button>` : ''}`;
}

/* ---------- 카드 쓰기 ---------- */
screens.edit = () => {
  const more = V.more || ['o', 'wh', 'fm', 'k', 'syn', 'h', 'memo'].some(k => V[k]);
  const image = V.img ? `${imgTag(V.img)}<div class="two"><button class="ui-soft" data-a="photo">그림 바꾸기</button><button class="ui-soft" data-a="noPhoto">그림 빼기</button></div>` : `<button class="ui-soft" data-a="photo">${ic('image')}그림 넣기</button>`;
  return head(V.id ? '카드 고치기' : '새 카드', `<button class="ui-main" data-a="saveCard">저장</button>`) + choose('d', '단어장', sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')]))
  + field('f', '단어 (앞면)', { area: 2 }) + field('b', '뜻 (뒷면)', { area: 2 }) + field('p', '발음') + field('e', '예문 (한 줄에 하나씩)', { area: 3 }) + field('x', '예문 뜻 (예문과 같은 순서로)', { area: 3 }) + field('t', '분류 (띄어쓰기로 구분)', { ph: '동사 회의' })
  + (more ? field('o', '품사') + field('wh', '쓰는 상황', { area: 2 }) + field('fm', '활용형', { area: 2, ph: '과거형: ran | 과거분사: run | 진행형: running' }) + field('k', '함께 쓰는 말', { area: 2 }) + field('syn', '비슷한 말·반대말', { area: 2 }) + field('h', '도움말 (외우는 법, 헷갈리는 점)', { area: 2 }) + field('memo', '메모', { area: 2 }) : `<button class="ui-link" data-a="moreFields" style="margin-top:8px">품사, 쓰는 상황, 활용형, 도움말도 적기</button>`)
  + `<h2>그림과 소리</h2>${canPic() ? image : ''}${V.img ? `<ul class="list" style="margin-top:8px">${row('imgFront', '앞면에도 보이기', { sw: V.imf, note: '끄면 답을 볼 때만 나옵니다' })}</ul>` : ''}
  <div style="height:10px"></div>${V.snd ? `<div class="two"><button class="ui-soft" data-a="playSnd">${ic('say')}들어 보기</button><button class="ui-soft" data-a="noSound">소리 빼기</button></div>` : `<button class="ui-soft" data-a="sound">${ic('say')}소리 파일 넣기</button>`}${field('em', '그림문자', { ph: '✈️', at: 'maxlength="16"' })}
  <p class="note" style="margin-top:12px">복사한 그림을 이 화면에 붙여넣어도 됩니다. 소리 파일이 없으면 휴대폰 목소리로 읽습니다.</p><p class="note" style="margin-top:12px">앞면에 <b>{{c1::답}}</b>을 넣으면 그 자리가 빈칸이 됩니다. 수식은 <b>\\( x^2 \\)</b>처럼 적습니다.</p>`
  + (V.id ? `<h2>기록</h2><p class="note">${history(cards.get(V.id))}</p>${list([row('oneFlag', '별표', { sw: V.fl }), row('oneRest', '쉬게 하기', { sw: V.z, note: '켜 두면 외울 때 나오지 않습니다' }), row('oneReset', '처음부터 다시 외우기', { icon: 'undo' }), row('oneDel', '카드 지우기', { icon: 'trash' })])}` : '');
};
const canPic = () => window.claude && claude.use ? !!assets : true;
function history(c) {
  const s = Object.entries(c && c.s || {});
  return s.length ? s.map(([u, x]) => `${u === 'f' ? '단어→뜻' : u === 'r' ? '뜻→단어' : '빈칸 ' + u.slice(1)}: ${num(x.r)}번 봄, ${num(x.l)}번 잊음, ${x.d <= Date.now() ? '지금 볼 차례' : C.gap(x.d - Date.now()) + ' 뒤 다시 봄'}`).join('<br>') : '아직 외우지 않은 카드입니다.';
}

/* ---------- 추가 ---------- */
screens.add = () => `<div class="ui-top"><h1 class="ui-title">추가</h1></div>${list([
  row('ai', 'AI로 만들기', { icon: 'spark', note: '뜻, 발음, 예문까지 채웁니다. 다른 AI에 넣을 요청문도 여기서' }),
  row('pickFile', '파일 가져오기', { icon: 'file', note: '엑셀, CSV, JSON, zip, 안키 덱(apkg)' }),
  row('paste', '붙여넣기', { icon: 'paste', note: '여백에서 모은 단어, AI가 준 답, 표를 그대로' }),
  row('newCard', '직접 쓰기', { icon: 'pen' }), row('newDeck', '빈 단어장 만들기', { icon: 'cards' })])}
  <h2>파일은 이렇게 만들면 됩니다</h2><div class="ui-box"><p class="note">첫 줄에 <b>단어, 뜻, 발음, 예문, 예문뜻, 분류</b>를 적고 한 줄에 한 단어씩 넣습니다. 단어와 뜻만 있어도 됩니다. 칸 이름이 달라도 넣기 전에 맞출 수 있습니다.</p>
  <p class="note" style="margin-top:6px">그림과 소리도 넣으려면 <b>그림</b>, <b>소리</b> 칸에 파일 이름(cat.jpg, cat.mp3)을 적고, 표와 그 파일들을 한꺼번에 고르거나 zip 하나로 묶어 넣으세요.</p></div>`;
const TOPICS = [['토익 빈출 동사', 'en-US', 'exam'], ['공항·호텔에서 쓰는 영어', 'en-US', 'travel'], ['영어 회의 표현', 'en-US', 'work'], ['JLPT N3 형용사', 'ja-JP', 'exam'], ['일본 여행 기본 표현', 'ja-JP', 'travel'], ['통계학 기본 용어', 'none', 'study'], ['한국사 주요 사건', 'none', 'exam']];
const AIM = {
  exam: '시험에서 실제로 자주 묻는 뜻과 문맥을 먼저 다룬다. 예문은 그 시험 지문에 나올 법한 상황으로 쓴다(토익이면 업무 메일, 공지, 회의, 주문). 도움말에는 시험에서 헷갈리기 쉬운 짝이나 함정을 적는다.',
  travel: '여행지에서 바로 말하거나 듣거나 읽게 되는 것을 고른다. 예문은 직원에게 그대로 말할 수 있거나 직원에게 들을 문장으로 쓴다.',
  talk: '일상 대화에서 자주 쓰는 것을 고른다. 예문은 실제로 말하듯 짧게 쓰고, 격식체인지 편한 말인지가 중요하면 도움말에 적는다.',
  work: '메일, 회의, 보고에서 쓰는 것을 고른다. 예문은 그대로 옮겨 써도 되는 업무 문장으로 쓰고, 정중함의 차이가 있으면 도움말에 적는다.',
  study: '그 분야의 기초부터 차례로 고른다. 정의는 정확하게 쓰고, 비슷한 개념과의 차이를 도움말에 적는다.',
  hobby: '처음 배우는 사람이 흥미를 느낄 만한 것부터 고른다. 배경 이야기는 도움말에 짧게 적는다.',
};
const COLS = ['단어', '뜻', '품사', '발음', '예문1', '예문뜻1', '예문2', '예문뜻2', '예문3', '예문뜻3', '쓰는 상황', '활용형', '함께 쓰는 말', '비슷한 말', '도움말', '그림', '분류'];
function wish(count = V.count || 20, had = [], v = V) {
  const word = v.lang !== 'none', l = word ? (LANGS[v.lang] || '').replace(' (미국)', '(미국식)').replace(' (영국)', '(영국식)') || '외국어' : '', use = v.use || C.guessUse(v.topic || ''), cats = [...new Set(had.map(c => c.t).filter(Boolean))];
  const read = /일본/.test(l) ? '전체를 히라가나로' : /중국/.test(l) ? '성조 부호를 붙인 병음으로' : /외국어/.test(l) ? '영어는 IPA 발음기호, 일본어는 히라가나, 중국어는 병음으로' : 'IPA 발음기호를 / / 사이에. 강세 표시를 넣는다';
  const FORMS = /일본/.test(l) ? '동사는 ます형, て형, ない형, 과거형, 가능형, 의지형. い형용사와 な형용사는 부정형, 과거형, て형, 부사형. 예: ます형: 食べます | て형: 食べて | ない형: 食べない | 과거형: 食べた'
    : /중국/.test(l) ? '글자가 바뀌지 않는 말이므로, 동사는 완료(了), 경험(过), 부정, 가능(会·能)을 붙인 꼴을 적는다. 예: 완료: 吃了 | 경험: 吃过 | 부정: 不吃'
    : /외국어|영어/.test(l) ? '동사는 3인칭 단수, 과거형, 과거분사, 진행형, 미래형과 파생된 명사·형용사. 명사는 복수형과 파생된 동사·형용사. 형용사는 비교급, 최상급과 파생된 부사·명사. 파생어에는 뜻을 괄호로 붙인다. 예: 3인칭 단수: hires | 과거형: hired | 과거분사: hired | 진행형: hiring | 미래형: will hire | 명사: hiring(채용)'
    : '동사는 현재형(1·2·3인칭 단수), 과거형, 미래형, 과거분사. 명사는 복수형과 성. 형용사는 여성형과 복수형. 파생어에는 뜻을 괄호로 붙인다. 이름: 꼴 | 이름: 꼴 모양으로 적는다';
  return `너는 한국인 학습자를 위한 ${word ? l + ' 어휘' : '암기'} 교재를 만드는 편집자다. 아래 조건으로 암기 카드 ${count}장을 만들어 줘.

[조건]
- 목적: ${USES[use] || '주제에 맞게 판단'}
- 수준: ${(v.level || '').trim() || '주제에 맞게 판단'}
${(v.want || '').trim() ? `- 쓸 상황과 바라는 점 (가장 먼저 지킨다): ${v.want.trim()}\n` : ''}- 주제 또는 자료:
"""
${(v.topic || '').trim()}
"""

[고르는 기준]
- ${AIM[use] || '주제와 직접 관련되고 자주 쓰는 것부터 고른다.'}
${v.fill ? `- 자료는 이미 외우고 있는 '단어: 뜻' 목록이다. 목록에 있는 것만, 하나도 빠짐없이 쓴다.
- 단어 칸에는 목록의 철자를 그대로 옮기고, 나머지 칸은 적힌 뜻에 맞춰 채운다.
- '뜻 없음'이라고 적힌 것은 뜻도 채운다. 읽은 문장이 있으면 그 문장에서 쓰인 뜻을 맨 앞에 쓰고, 예문1에는 읽은 문장을 한 글자도 바꾸지 말고 그대로, 예문뜻1에는 그 번역을 쓴다. 전문 용어이면 그 분야에서 쓰는 우리말 용어를 쓴다.` : `- 자료가 긴 글이면 그 글에 나온 것 중 수준에 맞고 외울 가치가 있는 것만 고른다. 단어 목록이면 목록에 있는 것을 빠짐없이 쓴다.
- 이 수준의 학습자가 이미 알 만한 쉬운 것과, 거의 쓰이지 않는 것은 뺀다. 가장 중요한 것부터 쓴다.
- 같은 것을 두 번 쓰지 않는다. 파생어끼리는 대표 하나만 카드로 만들고 나머지는 ${word ? '활용형 칸' : '도움말'}에 적는다.`}${had.length ? `\n- 이미 만든 카드이니 다시 쓰지 않는다: ${had.map(c => c.f).join(', ')}` : ''}

[칸마다 쓰는 법]
${word ? `- 단어: 사전에 실린 기본형. 표현이면 표현 그대로.
- 뜻: 한국어로 짧게. 이 목적에서 가장 많이 쓰는 뜻을 먼저, 많아도 세 개까지.
- 품사: 동사, 명사, 형용사, 표현처럼 한국어로.
- 발음: ${read}.
- 예문1·2·3: 그 단어가 꼭 들어간 자연스러운 문장 세 개. 서로 다른 상황으로 쓰고, 동사는 시제나 꼴도 서로 다르게 쓴다. 단어의 뜻이 문맥에서 드러나고 너무 길지 않게(15단어 안팎).
- 예문뜻1·2·3: 같은 번호 예문의 자연스러운 한국어 번역.
- 쓰는 상황: 누가 어디서 언제 주로 쓰는지, 말투가 격식 있는지 편한지 한두 문장으로. 예: 회사 메일과 공지에서 자주 쓰는 격식 있는 말. 친구 사이에는 get을 더 쓴다.
- 활용형: '이름: 꼴'을 | 로 이어서 한 칸에 쓴다. ${FORMS}. 활용이 없는 말이나 표현이면 비운다.
- 함께 쓰는 말: 실제로 자주 붙어 다니는 말 2~3개를 뜻과 함께. 예: submit a report 보고서를 제출하다
- 비슷한 말: 비슷한 말과 반대말을 1~2개씩. 예: 비슷 hand in / 반대 withdraw. 마땅한 것이 없으면 비운다.
- 도움말: 외우는 데 정말 도움이 되는 것 한 가지만 한 문장으로. 어원, 헷갈리는 단어와의 차이, 문법상 주의할 점 중에서 고른다.` : `- 단어: 용어 또는 질문. 답이 하나로 정해지게 쓴다.
- 뜻: 답을 한두 문장으로. 핵심어를 앞에 둔다.
- 품사, 발음: 비운다.
- 예문1·2·3: 이해를 돕는 구체적인 예를 서로 다르게 세 개까지.
- 예문뜻1·2·3: 비운다.
- 쓰는 상황: 이 용어가 주로 어디에 나오거나 언제 쓰이는지 한 문장.
- 활용형: 비운다.
- 함께 쓰는 말: 같이 외워야 할 관련 용어 2~3개.
- 비슷한 말: 헷갈리기 쉬운 개념과 그 차이. 없으면 비운다.
- 도움말: 외우는 요령이나 자주 틀리는 점 한 문장.`}
- 그림: 뜻이 바로 떠오르는 그림문자(이모지) 하나. 딱 맞는 것이 없으면 비운다.
- 분류: 전체 카드를 소주제 3~6개로 나누고, 카드마다 하나씩 붙인다. 띄어쓰기 없는 짧은 한국어로 쓴다. 예: 회의, 인사, 계약${cats.length ? `\n  지금까지 쓴 분류: ${cats.join(', ')}. 맞는 것이 있으면 같은 이름을 쓴다.` : ''}

[내기 전에 확인]
- 발음, 뜻, 예문${word ? ', 활용형' : ''}이 서로 맞는지 하나씩 다시 본다.
- 확실하지 않은 내용은 지어내지 말고 그 칸을 비운다. 기출 연도나 출처를 꾸며 내지 않는다.`;
}
const promptOut = () => wish() + `\n\n[답하는 형식]\n설명 없이 CSV 코드 블록 하나로만 답해 줘. 첫 줄은 아래와 똑같이 쓰고, 쉼표나 줄바꿈이 들어간 칸은 큰따옴표로 감싸 줘. 파일을 만들 수 있으면 같은 내용을 UTF-8 CSV 파일로도 줘.\n${COLS.join(',')}`;
screens.paste = () => head('붙여넣기') + field('text', '여백에서 모은 단어, 표, 목록, AI 답변', { area: 12, ph: '단어,뜻,발음,예문,예문뜻\nresilient,회복력 있는,/rɪˈzɪliənt/,She is resilient.,그녀는 회복력이 있다.' }) + `<div class="acts"><button class="ui-main" data-a="readPaste">다음</button></div>${V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : ''}`;

/* ---------- AI ---------- */
let sample = null, assets = null, downloads = null, aiStop = null;
screens.ai = () => head(V.fill ? '빠진 내용 채우기' : 'AI로 만들기') + field('topic', V.fill ? '채울 카드' : '무엇을 외울까요?', { area: V.fill ? 8 : 4, ph: '주제를 적거나, 공부하는 글이나 단어 목록을 붙여넣으세요' })
  + (V.fill ? '' : `<div class="chips">${TOPICS.map(([t]) => `<button data-a="topic" data-v="${t}">${t}</button>`).join('')}</div>`) + field('want', '어떤 상황에서 쓸 건가요? 바라는 점도 좋아요 (선택)', { area: 2, ph: '회사 메일과 회의에서 쓸 말 위주로, 예문은 짧고 격식 있게' })
  + `<div class="two">${choose('lang', '외울 말', [...Object.entries(LANGS).filter(l => l[0] !== 'ko-KR'), ['none', '언어 아님 (용어 등)']])}${choose('use', '목적', useOpts('알아서'))}${choose('count', '카드 수', [...new Set([10, 20, 30, 50, +V.count])].sort((a, b) => a - b).map(n => [n, n + '장']))}${field('level', '수준 (선택)', { ph: '토익 800, 초급…' })}</div><p class="note" style="margin-top:12px">위에 적은 대로 요청문을 만듭니다. 예문 3개, 쓰는 상황, 활용형(과거형·명사형 등), 함께 쓰는 말, 비슷한 말, 도움말은 언제나 함께 받고, 무엇을 보여 줄지는 설정에서 고릅니다.</p>`
  + (V.busy ? `<div class="wait" role="status"><i></i><span id="ai-n">카드를 만들고 있어요</span></div><div class="acts"><button class="ui-soft pill" data-a="aiCancel">멈추기</button></div>`
    : `<div class="acts">${sample ? `<button class="ui-main" data-a="aiMake">${ic('spark')}Claude로 바로 만들기</button><p class="note">로그인한 내 Claude 계정으로 만듭니다. 따로 연결할 것은 없고, 내 Claude 사용량에서 쓰입니다.</p>` : ''}<button class="${sample ? 'ui-soft' : 'ui-main'}" data-a="copyPrompt">${ic('copy')}요청문 만들어 복사하기</button><button class="ui-soft" data-a="paste">받은 답 붙여넣기</button></div>`)
  + (V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : '') + `<p class="tail" style="margin-top:14px">AI가 만든 뜻과 발음에는 틀린 것이 섞일 수 있습니다. 넣기 전에 훑어보세요.</p>`;
function readAi(text, cutOff) {
  let body = text.slice(text.indexOf('[')).replace(/```\s*$/, '');
  if (cutOff || !/\]\s*$/.test(body)) body = body.slice(0, body.lastIndexOf('}') + 1) + ']';
  return C.toCards(C.readJson(JSON.parse(body)));
}
const noTopic = () => { if ((V.topic || '').trim()) { putLocal('_wish', { level: V.level, want: V.want, count: V.fill ? 20 : +V.count }); putLocal('_ai', V.lang); return false; } toast('무엇을 외울지 맨 위 칸에 먼저 적어 주세요'); $('#k-topic').focus(); return true; };
/** 한 번에 많이 시키면 뒤로 갈수록 내용이 얇아져서 10장씩 나눠 만든다. */
async function aiMake() {
  if (noTopic()) return;
  const view = V, want = +V.count, got = [];
  view.busy = 1; view.err = ''; render();
  aiStop = new AbortController();
  let bad = null;
  try {
    for (let round = 0; got.length < want && round < Math.ceil(want / 10) + 1; round++) {
      const n = Math.min(10, want - got.length);
      if (V !== view) return;
      const { text, truncated } = await sample(wish(n, got, view) + `\n\n[답하는 형식]\n마크다운이나 설명 없이 JSON 배열만 답한다. 각 항목은 ${COLS.map(c => `"${c}"`).join(', ')} 문자열 필드를 가진다.`, {
        cache: false, signal: aiStop.signal,
        onText: ({ text }) => { const e = $('#ai-n'), k = (text.match(/"단어"\s*:/g) || []).length; if (e && got.length + k) e.textContent = `${want}장 가운데 ${Math.min(want, got.length + k)}장째 쓰고 있어요`; },
      });
      const has = new Set(got.map(c => C.norm(c.f))), more = readAi(text, truncated).filter(c => !has.has(C.norm(c.f)) && has.add(C.norm(c.f)));
      if (!more.length) break;
      got.push(...more);
    }
    if (!got.length) throw 0;
  } catch (e) { bad = e; }
  view.busy = 0;
  if (V !== view) return;
  const stopped = aiStop.signal.aborted, code = bad && bad.code;
  if (got.length) {
    if (bad) toast(stopped ? '멈췄습니다. 그때까지 만든 카드입니다' : '만들다가 끊겨 그때까지 만든 카드만 보여 드립니다');
    const t = { cards: got.slice(0, want) };
    return toImport(t, { fill: view.fill, name: view.topic.trim().split('\n')[0].slice(0, 24), to: view.d, use: view.use || C.guessUse(view.topic), lang: view.lang === 'none' ? 'ko-KR' : view.lang });
  }
  if (code === 'not_granted') sample = null;
  view.err = stopped ? '' : code === 'rate_limited' ? '지금은 사용량이 많습니다. 잠시 뒤 다시 눌러 주세요.' : code === 'not_granted' ? 'Claude 사용이 허락되지 않았습니다. 아래의 요청문 만들어 복사하기를 써 주세요.' : '카드를 만들지 못했습니다. 다시 눌러 주세요.';
  render();
}

/* ---------- 가져오기 ---------- */
const PARTS = [['', '쓰지 않음'], ['f', '단어 (앞면)'], ['b', '뜻 (뒷면)'], ['p', '발음'], ['e', '예문'], ['x', '예문 뜻'], ['o', '품사'], ['k', '함께 쓰는 말'], ['y', '비슷한 말·반대말'], ['h', '도움말'], ['w', '쓰는 상황'], ['v', '활용형'], ['i', '그림'], ['a', '소리'], ['n', '메모'], ['t', '분류'], ['g', '단어장 이름']];
/** 이번에 고른 파일에 든 그림과 소리: 이름 → 바이트 */
let bag = new Map();
const base = n => String(n).split(/[\\/]/).pop().normalize('NFC').toLowerCase();
const PIC = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', heic: 'image/heic' }, SND = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg' };
const ext = n => base(n).split('.').pop(), inBag = n => !!n && bag.has(base(n));
function toImport(t, o = {}) {
  if (!o.bag) bag = new Map();
  const got = t.cards || C.toCards(t);
  if (!got.length) { const say = '넣을 카드를 찾지 못했습니다. 한 줄에 단어와 뜻이 있는지 확인해 주세요.'; if (V.n !== 'paste') return toast(say); V.err = say; return render(); }
  const d = o.to && decks.get(o.to), sum = got.slice(0, 80).flatMap(c => [c.f, c.p || '']);
  const next = { t, fill: d && o.fill, to: d ? d.id : got.some(c => c.g) ? '*' : '+', name: freeName(o.name || '새 단어장'), lang: d ? d.lang || '' : o.lang || C.guessLang(sum), use: d ? '' : o.use || C.guessUse(o.name || '') };
  V.err = ''; go('import', next);
}
const freeName = n => { n = n.replace(/\s+/g, ' ').trim() || '새 단어장'; const has = new Set([...decks.values()].map(d => d.name)); let k = n; for (let i = 2; has.has(k); i++) k = `${n} ${i}`; return k; };
const incoming = () => V.t.cards || C.toCards(V.t);
function fresh() {
  const have = {};
  for (const c of cards.values()) { const h = have[c.d] = have[c.d] || new Set(), f = C.norm(C.bare(c.f)); h.add(f + '|' + C.norm(c.b || '')).add(f + '|'); }
  const byName = new Map([...decks.values()].map(d => [d.name, d.id])), seen = new Set(), un = blanks();
  return incoming().filter(c => {
    const to = V.to === '*' ? c.g || V.name : V.to, k = C.norm(C.bare(c.f)) + '|' + C.norm(c.b || ''), id = V.to === '*' ? byName.get(to) : to;
    if (seen.has(to + k) || have[id] && have[id].has(k) || un.has(id + '|' + C.norm(C.bare(c.f))) && c.b) return false;
    seen.add(to + k).add(to + C.norm(C.bare(c.f)) + '|'); return true;
  });
}
/** 새 내용이 하나라도 빠진 카드 */
const noMean = c => !c.b && !c.img && !/\{\{c\d+::/.test(c.f);
const lacking = list => list.filter(c => (!c.w || noMean(c)) && !/\{\{c\d+::/.test(c.f)).sort((a, b) => noMean(b) - noMean(a));
/** 뜻 없이 넣어 둔 카드. 같은 단어가 뜻과 함께 들어오면 새로 만들지 않고 이 카드를 채운다. */
const blanks = () => new Map([...cards.values()].filter(noMean).map(c => [c.d + '|' + C.norm(C.bare(c.f)), c]));
function mends() {
  if (V.fill || V.to === '+') return [];
  const byName = new Map([...decks.values()].map(d => [d.name, d.id])), un = blanks(), out = new Map();
  for (const n of incoming()) { const c = un.get((V.to === '*' ? byName.get(n.g || V.name) : V.to) + '|' + C.norm(C.bare(n.f))); if (c && n.b && !out.has(c.id)) out.set(c.id, [c, n, patch(c, n)]); }
  return [...out.values()];
}
/** 이미 있는 카드의 빈 칸에 넣을 것: [카드, 들어온 것, 바뀔 칸] */
function fills() {
  const d = V.fill && decks.get(V.to);
  if (!d) return [];
  const by = new Map(incoming().map(c => [C.norm(C.bare(c.f)), c])), out = [];
  for (const c of inDeck(d)) {
    const n = by.get(C.norm(C.bare(c.f))), p = n && patch(c, n);
    if (p && Object.keys(p).length) out.push([c, n, p]);
  }
  return out;
}
function patch(c, n) {
  const p = {};
  for (const k of 'bopkyhwv') if (!c[k] && n[k]) p[k] = n[k];
  if (!c.em && C.isEmoji(n.i)) p.em = n.i;
  const its = C.examples(n), old = C.examples(c), had = old.map(h => [h[0], h[1] || (its.find(e => C.norm(e[0]) === C.norm(h[0])) || [])[1] || '']), more = its.filter(e => !had.some(h => C.norm(h[0]) === C.norm(e[0])));
  const all = had.length < 3 ? [...had, ...more].slice(0, 3) : had;
  if (all.length > old.length || had.some((h, i) => h[1] !== old[i][1])) Object.assign(p, C.joinEx(all));
  return p;
}
screens.import = () => {
  const got = incoming(), fl = fills(), fix = mends(), ok = V.fill ? fl.map(x => x[1]) : [...fix.map(x => x[1]), ...fresh()], named = got.some(c => c.g);
  const map = !V.t.cards && V.t.roles.length > 1, clear = map && V.t.head && V.t.roles.every(Boolean);
  const boxes = map ? `<div class="two">${V.t.roles.map((r, i) => `<label class="ui-label">${esc((V.t.head && V.t.head[i]) || (V.t.rows.find(x => x[i]) || [])[i] || i + 1 + '번째 칸').slice(0, 40)}<select class="ui-input" data-role="${i}" id="k-role${i}">${PARTS.map(([v, l]) => `<option value="${v}"${v === r ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>` : '';
  const pics = ok.filter(c => inBag(c.i)).length, snds = ok.filter(c => inBag(c.a)).length, lost = ok.filter(c => c.i && !inBag(c.i) && !C.isEmoji(c.i) || c.a && !inBag(c.a)).length;
  return head('넣기 전에 확인') + `<h1 class="ui-title num">${num(ok.length)}장</h1><p class="note" style="margin-top:4px">${V.fill ? '이미 있는 카드의 빈 칸만 채웁니다. 적어 둔 내용과 외운 기록은 그대로 둡니다. ' : (fix.length ? `뜻 없이 넣어 둔 ${num(fix.length)}장은 그 카드에 뜻을 채웁니다. ` : '') + (got.length - ok.length ? `이미 있거나 겹치는 ${num(got.length - ok.length)}장은 뺐습니다. ` : '')}${pics || snds ? `그림 ${num(pics)}개, 소리 ${num(snds)}개도 함께 넣습니다. ` : ''}${!V.fill && ok.some(c => !c.b && !/\{\{c\d+::/.test(c.f)) ? `뜻이 없는 ${num(ok.filter(c => !c.b).length)}장은 넣은 다음 AI로 채울 수 있습니다. ` : ''}${lost ? `${num(lost)}장은 그림이나 소리 파일이 없거나 너무 커서 빼고 넣습니다.` : ''}</p>`
  + (V.fill ? '' : choose('to', '넣을 곳', [['+', '새 단어장'], ...(named ? [['*', '파일에 적힌 단어장 이름대로']] : []), ...sorted().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r'))
  + (V.to === '+' ? field('name', '단어장 이름', { at: 'maxlength="80"' }) : '') + (V.to === '+' || V.to === '*' ? `<div class="two">${choose('lang', '언어', langOpts('카드마다 알아서'))}${choose('use', '목적', useOpts('정하지 않음'))}</div>` : '')
  + (map && !clear ? `<h2>칸 맞추기</h2>${boxes}` : '')
  + `<h2>미리 보기</h2><ul class="prev">${ok.slice(0, 30).map(c => `<li><b>${C.isEmoji(c.i) ? esc(c.i) + ' ' : ''}${esc(C.bare(c.f)).slice(0, 200)}</b> ${c.p ? `<span class="note">${esc(c.p)}</span>` : ''}<small>${esc(c.b || '').slice(0, 200)}</small>${C.examples(c).slice(0, 1).map(e => `<small>${esc(e[0]).slice(0, 200)}${C.examples(c).length > 1 ? ` <span class="num">외 예문 ${C.examples(c).length - 1}개</span>` : ''}</small>`).join('')}${C.forms(c).length ? `<small>${esc(C.forms(c).map(f => f[1]).join(', ')).slice(0, 200)}</small>` : ''}${c.t ? `<small>#${esc(c.t)}</small>` : ''}</li>`).join('')}</ul>${ok.length > 30 ? `<p class="note" style="margin-top:10px">나머지 ${num(ok.length - 30)}장</p>` : ''}${clear ? `<details><summary>칸이 잘못 맞춰졌으면 고치기</summary>${boxes}</details>` : ''}
  <div class="acts float"><button class="ui-main" data-a="doImport"${ok.length ? '' : ' disabled'}>${num(ok.length)}장 ${V.fill ? '채우기' : '넣기'}</button></div>`;
};
function doImport() {
  if (V.fill) {
    const L = fills(), id = V.to, old = L.map(x => structuredClone(x[0]));
    for (const [c, , p] of L) saveCard({ ...c, ...p });
    stack.length = 0; V = { n: 'home' }; go('deck', { id });
    return toast(`${num(L.length)}장을 채웠습니다`, () => old.forEach(saveCard));
  }
  const fix = mends(), ok = fresh(), byName = new Map([...decks.values()].map(d => [d.name, d]));
  for (const [c, , p] of fix) saveCard({ ...c, ...p });
  const deckFor = name => { let d = byName.get(name); if (!d) byName.set(name, d = saveDeck({ id: uid(), name, lang: V.lang, use: V.use, day: conf().day })); return d; };
  const solo = V.to === '+' ? saveDeck({ id: uid(), name: freeName(V.name), lang: V.lang, use: V.use, day: conf().day }) : V.to === '*' ? null : decks.get(V.to);
  let at = Date.now() - ok.length;
  let last = fix.length ? decks.get(fix[0][0].d) : null;
  const work = [], into = new Set(fix.map(x => x[0].d));
  for (const c of ok) {
    last = solo || deckFor((c.g || V.name).trim()); into.add(last.id);
    const o = { d: last.id, f: c.f, t: tagsOf(c.t), c: at++ };
    for (const k of 'bpexnokyhwv') o[k] = c[k] || '';
    if (C.isEmoji(c.i)) o.em = c.i;
    if (c.front) o.imf = 1;
    const id = addCard(o).id;
    if (inBag(c.i) || inBag(c.a)) work.push([id, inBag(c.i) && base(c.i), inBag(c.a) && base(c.a)]);
  }
  const multi = into.size > 1;
  stack.length = 0; V = { n: 'home' };
  if (multi) render(true); else go('deck', { id: last.id });
  toast([ok.length && `${num(ok.length)}장을 넣었습니다`, fix.length && `${num(fix.length)}장에 뜻을 채웠습니다`].filter(Boolean).join(', '));
  if (work.length) addMedia(work, bag);
}
/** 카드를 먼저 넣고, 그림과 소리는 뒤에서 이어 넣는다. */
async function addMedia(work, files) {
  const done = new Map(); let n = 0, bad = 0;
  const put = (name, f) => { if (!done.has(name)) done.set(name, f(new Blob([files.get(name)], { type: PIC[ext(name)] || SND[ext(name)] })).catch(() => '')); return done.get(name); };
  const run = async () => {
    for (let w; (w = work.shift());) {
      const img = w[1] && canPic() ? await put(w[1], putImage) : '', snd = w[2] ? await put(w[2], putMedia) : '', c = cards.get(w[0]);
      if (w[1] && !img || w[2] && !snd) bad++;
      if (c && (img || snd)) saveCard({ ...c, ...(img ? { img } : {}), ...(snd ? { snd } : {}) });
      if (++n % 10 === 0 && work.length) toast(`그림과 소리를 넣고 있습니다. ${num(work.length)}장 남았습니다`);
    }
  };
  await Promise.all([run(), run(), run()]);
  toast(bad ? `그림과 소리를 넣었습니다. ${num(bad)}장은 넣지 못했습니다` : '그림과 소리를 모두 넣었습니다');
  if (['deck', 'group'].includes(V.n)) render();
}
const tagsOf = t => [...new Set(String(t || '').split(/[\s,;#]+/).filter(Boolean))];
async function readFiles(list) {
  const isMedia = f => PIC[ext(f.name)] || SND[ext(f.name)], main = list.find(f => !isMedia(f));
  try {
    if (!main) throw new Error('그림이나 소리만 고르셨습니다. 단어를 적은 표 파일도 함께 골라 주세요.');
    toast('파일을 읽고 있습니다');
    const extra = new Map();
    for (const f of list) if (isMedia(f)) extra.set(base(f.name), new Uint8Array(await f.arrayBuffer()));
    const bytes = new Uint8Array(await main.arrayBuffer()), name = main.name.replace(/\.[^.]+$/, '');
    const open = (t, more) => { bag = more || extra; toImport(t, { name, bag: true, ...(V.n === 'ai' ? { to: V.d, fill: V.fill, use: V.use } : {}) }); };
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      await loadJs('vendor/fflate.js');
      const names = [], pickOut = f => fflate.unzipSync(bytes, { filter: x => { names.push(x.name); return f(x.name); } });
      const files = pickOut(n => /^collection\.|^media$|^xl\/(sharedStrings|worksheets\/)/.test(n));
      const col = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(n => files[n]);
      if (col) {
        await loadJs('vendor/sql-asm.js');
        let raw = files[col], un = x => x, list = {};
        if (col.endsWith('b')) { await loadJs('vendor/fzstd.js'); un = x => x[0] === 0x28 && x[1] === 0xb5 ? fzstd.decompress(x) : x; raw = un(raw); }
        const SQL = await initSqlJs(), db = new SQL.Database(raw), t = C.readAnki(db); db.close();
        try { list = C.ankiMedia(un(files.media)); } catch (e) { /* 그림과 소리 없이 */ }
        // 카드에 쓰인 것만, 그림 40MB, 소리 20MB까지 꺼낸다.
        const need = new Set(t.cards.flatMap(c => [c.i, c.a]).filter(Boolean).map(base)), take = {}, more = new Map();
        for (const k in list) if (need.has(base(list[k])) && isMedia({ name: list[k] })) take[k] = base(list[k]);
        let pics = 4e7, snds = 2e7; // 계정 저장 공간은 모두 100MB
        const got = fflate.unzipSync(bytes, { filter: x => take[x.name] && (PIC[ext(take[x.name])] ? (pics -= x.originalSize) : (snds -= x.originalSize)) > 0 });
        for (const k in got) more.set(take[k], un(got[k]));
        return open(t, more);
      }
      if (names.some(n => n.startsWith('xl/'))) return open(C.readXlsx(files));
      const ok = n => !/^__MACOSX|\/\./.test(n), csv = names.find(n => ok(n) && /\.(csv|tsv|txt|json)$/i.test(n)), book = names.find(n => ok(n) && /\.xlsx$/i.test(n));
      if (csv || book) {
        const all = pickOut(n => ok(n) && (n === csv || n === book || isMedia({ name: n }))), more = new Map(extra);
        for (const n in all) if (n !== csv && n !== book) more.set(base(n), all[n]);
        return open(csv ? C.readText(C.decode(all[csv])) : C.readXlsx(fflate.unzipSync(all[book], { filter: x => /^xl\/(sharedStrings|worksheets\/)/.test(x.name) })), more);
      }
      throw new Error('이 압축 파일에는 읽을 수 있는 표가 없습니다.');
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('옛 엑셀(xls) 파일입니다. xlsx나 CSV로 저장해서 넣어 주세요.');
    const text = C.decode(bytes);
    if (/^\s*\{/.test(text)) { let j = null; try { j = JSON.parse(text); } catch (e) { /* 표로 읽는다 */ } if (j && j.app === 'my-cards') return askRestore(j); }
    open(C.readText(text));
  } catch (e) { toast(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '이 파일은 읽을 수 없습니다. 엑셀, CSV, JSON, 안키 덱(apkg) 파일인지 확인해 주세요.'); }
}

/* ================= 외우기 ================= */
let S = null;
function startStudy(cram, only) {
  const mine = pool(), cf = conf();
  S = { cram, drill: cram === 'drill', mode: cf.mode, undo: [], done: 0, ok: 0, all: 0, main: [], learn: [], t0: Date.now() };
  if (S.drill) S.main = shuffle(mine.filter(c => !c.z && C.forms(c).length)).flatMap(c => shuffle(C.forms(c).map((f, i) => ({ c: c.id, u: 'v' + i }))).slice(0, 2)).slice(0, 30);
  else if (cram) S.main = shuffle(only || mine.filter(c => !c.z)).map(c => ({ c: c.id, u: C.unitsOf(c, decks.get(c.d))[0] }));
  else {
    const p = C.plan(mine, deckOf, Date.now(), [...cards.values()]), q = x => ({ c: x.c.id, u: x.u, d: x.d });
    S.learn = p.learn.map(q);
    S.main = C.weave(shuffle(p.review.map(q)), p.fresh.map(q));
  }
  S.all = S.main.length + S.learn.length;
  take();
  go('study');
  voiceIt();
}
function take() {
  S.shown = false; S.ex = Math.random(); S.exi = 0; S.typed = ''; S.choice = null; S.opts = null; S.right = null; S.t0 = Date.now();
  S.learn = S.learn.filter(x => cards.has(x.c)).sort((a, b) => a.d - b.d); S.main = S.main.filter(x => cards.has(x.c) && !cards.get(x.c).z);
  const now = Date.now();
  if (S.learn.length && S.learn[0].d <= now) S.cur = S.learn.shift();
  else if (S.main.length) S.cur = S.main.shift();
  else if (S.learn.length && S.learn[0].d <= now + 20 * 6e4) S.cur = S.learn.shift();
  else S.cur = null;
  if (S.cur) S.how = how(cards.get(S.cur.c), S.cur.u);
  // 다음에 나올 그림과 소리를 미리 꺼내 둔다.
  for (const x of [S.cur, S.main[0], S.learn[0]]) { const c = x && cards.get(x.c); if (c) for (const m of [c.snd, c.img]) if (/^m:/.test(m || '')) getMedia(m); }
}
const formOf = (c, u) => C.forms(c)[u.slice(1)] || ['', ''];
const noGloss = f => f.replace(/\s*\([^)]*\)/g, '') || f;
/** 고르기에서 맞는 답 */
const rightOf = (c, u) => u[0] === 'v' ? noGloss(formOf(c, u)[1]) : u === 'r' ? c.f : c.b;
/** 이 카드에 쓸 수 있는 방법. 재료가 모자라면 뒤집기로 바꾼다. */
function how(c, u) {
  if (u[0] === 'v') {
    const F = C.forms(c), a = rightOf(c, u);
    if (S.mode === 'type') return 'type';
    if (S.mode !== 'choice') return 'flip';
    const near = [c.f, ...F.map(f => f[1])], far = shuffle([...cards.values()].filter(x => x.d === c.d && x.id !== c.id)).flatMap(x => C.forms(x).map(f => f[1])).slice(0, 20);
    const others = [...new Set([...shuffle(near), ...far].map(noGloss))].filter(x => C.norm(x) !== C.norm(a)).slice(0, 3);
    if (others.length < 3) return 'flip';
    S.opts = shuffle([a, ...others]);
    return 'choice';
  }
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
  if (u[0] === 'v') { if (when() !== 'tap') after ? say(formOf(c, u)[1], langOf(c)) : when() === 'now' && sayCard(c); return; }
  if (S.how === 'listen' && !after) return sayCard(c);
  if (S.how === 'listen' || when() === 'tap') return;
  const asks = when() === 'now' && u === 'f' && S.how !== 'type';
  if (after ? !asks : asks) sayCard(c);
}
const size = s => { const n = C.bare(s).length; return n > 90 ? ' long' : n > 28 ? ' mid' : ''; };
screens.study = () => {
  if (!S) { V = { n: 'home' }; return screens.home(); }
  if (!S.cur) {
    const later = S.learn.length;
    return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="닫기">${ic('x')}</button></span><b></b><span>${S.undo.length ? `<button class="ico" data-a="undo" aria-label="되돌리기">${ic('undo')}</button>` : ''}</span></div><div class="done"><p>${S.cram ? '다 봤어요' : '오늘 볼 카드를 다 봤어요'}</p><strong class="num">${num(S.done)}</strong><p class="note">번 외움${S.done ? ` · 기억함 ${Math.round(S.ok / S.done * 100)}%` : ''}${later ? `<br>${num(later)}장은 ${C.gap(S.learn[0].d - Date.now())} 뒤에 다시 볼 수 있어요` : ''}</p>${S.cram ? '' : goalBar()}</div><div class="foot"><button class="ui-main answer" data-a="quit">마치기</button></div></div>`;
  }
  const c = cards.get(S.cur.c), u = S.cur.u, cz = u[0] === 'c', lang = langOf(c), L = lang2(lang), h = S.how, show = S.shown;
  const spk = big => canSay() ? `<button class="say${big ? ' big' : ''}" data-a="say" aria-label="발음 듣기">${ic('say')}</button>` : '';
  const word = `<div class="word${size(c.f)}" ${L}>${cz ? clozeHtml(c.f, u, true) : rich(c.f)}</div>${c.p ? `<p class="pron" ${/[\u3040-\u30ff]/.test(c.p) ? 'lang="ja"' : ''}>${esc(c.p)}</p>` : ''}`;
  const mean = c.b ? `${c.em && !(conf().hide || {}).em ? `<div class="emo" aria-hidden="true">${esc(c.em)}</div>` : ''}<div class="mean${C.bare(c.b).length > 90 ? ' long' : ''}">${c.o ? `<small class="pos">${esc(c.o)}</small>` : ''}${rich(c.b)}</div>` : '';
  const cf = conf(), hide = cf.hide || {}, EX = cf.ex === 'none' ? [] : C.examples(c), at = EX.length ? (Math.floor(S.ex * EX.length) + S.exi) % EX.length : 0;
  const exs = EX.map((e, i) => [e, i]).filter(x => cf.ex === 'all' || x[1] === at).map(([[e, x], i]) => `<div class="ex"><span ${L}>${rich(e)}</span>${canSay() ? ` <button data-a="sayEx" data-v="${i}" aria-label="예문 듣기">${ic('say')}</button>` : ''}${x ? `<small>${rich(x)}</small>` : ''}</div>`).join('') + (cf.ex !== 'all' && EX.length > 1 ? `<button class="nextex num" data-a="nextEx">다른 예문 ${at + 1}/${EX.length}</button>` : '');
  const F = hide.v ? [] : C.forms(c), table = F.length ? `<div><dt>활용형</dt><dd class="forms">${F.map(([n, f], i) => `<span class="${u === 'v' + i ? 'on' : ''}"><small>${esc(n)}</small><b ${L}>${esc(f)}</b></span>`).join('')}</dd></div>` : '';
  const more = [['w', '쓰는 상황', c.w], ['v'], ['k', '함께 쓰는 말', c.k], ['y', '비슷한 말·반대말', c.y], ['h', '도움말', c.h], ['n', '메모', c.n]].map(([k, t, v]) => k === 'v' ? table || (c.v && !hide.v && !F.length ? `<div><dt>활용형</dt><dd>${rich(c.v)}</dd></div>` : '') : v && !hide[k] ? `<div><dt>${t}</dt><dd>${rich(v)}</dd></div>` : '').join('');
  const extra = exs + (more ? `<dl class="more">${more}</dl>` : '');
  const vf = u[0] === 'v', askWord = u === 'r' || h === 'type' && !cz && !vf;
  const pf = c.img && (c.imf || askWord || cz && !c.b) ? imgTag(c.img) : '', pb = show && c.img && !pf ? imgTag(c.img) : '';
  let face;
  if (h === 'listen' && !show) face = `${spk(true)}<p class="pron">들리는 말을 떠올려 보세요</p>`;
  else if (vf) face = `<div class="word${size(c.f)}" ${L}>${rich(c.f)}</div><p class="pron">${esc((c.b || '').split('\n')[0])}</p><div><p class="askf">${esc(formOf(c, u)[0])}</p></div>${show ? `<div class="ans"><div class="word" ${L}>${esc(rightOf(c, u))}</div>${(formOf(c, u)[1].match(/\(([^)]*)\)/) || [])[1] ? `<p class="pron">${esc(formOf(c, u)[1].match(/\(([^)]*)\)/)[1])}</p>` : ''}${spk()}${extra}</div>` : spk()}`;
  else if (askWord) face = pf + (mean || '') + (show ? `<div class="ans">${word}${spk()}${extra}</div>` : '');
  else if (cz) face = pf + `<div class="word${size(c.f)}" ${L}>${clozeHtml(c.f, u, show)}</div>` + (show ? `${spk()}${mean || extra || pb ? `<div class="ans">${pb}${mean}${extra}</div>` : ''}` : '');
  else face = pf + (show ? `${word}${spk()}<div class="ans">${pb}${mean}${extra}</div>` : `<div class="word${size(c.f)}" ${L}>${rich(c.f)}</div>${spk()}`);
  if (show && h === 'type') face += `<p class="wrote">${S.right ? '맞았어요' : S.typed ? `쓴 답 <s ${L}>${esc(S.typed)}</s>` : '쓰지 않고 넘김'}</p>`;
  let foot;
  if (!show && h === 'type') foot = `<form data-f="type" style="display:grid;gap:8px"><input class="ui-input" id="k-typed" ${L} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${cz ? '빈칸에 들어갈 말' : vf ? esc(formOf(c, u)[0]) + ' 쓰기' : '단어 쓰기'}" aria-label="답 쓰기" enterkeyhint="done"><button class="ui-main answer">확인</button></form>`;
  else if (h === 'choice') foot = `<div class="opts">${S.opts.map((o, i) => { const a = rightOf(c, u); return `<button data-a="choose" data-v="${i}" class="${show ? o === a ? 'yes' : i === S.choice ? 'no' : '' : ''}"${show ? ' disabled' : ''}><span>${rich(o.length > 80 ? o.slice(0, 80) + '…' : o)}</span>${show && o === a ? ic('check') : ''}</button>`; }).join('')}</div>${show ? '<div style="height:8px"></div>' + grades(c, u) : ''}`;
  else foot = show ? grades(c, u) : `<button class="ui-main answer" data-a="show">답 보기</button>`;
  const r = k => S.main.concat(S.learn, [S.cur]).filter(x => { const s = (cards.get(x.c).s || {})[x.u]; return (s ? s.st === 2 ? 'r' : 'l' : 'n') === k; }).length;
  const s = (c.s || {})[u], now = s ? s.st === 2 ? 'r' : 'l' : 'n', lab = (k, t) => { const n = num(r(k)); return `<span class="num">${now === k ? `<b>${t} ${n}</b>` : `${t} ${n}`}</span>`; };
  const left = S.main.length + S.learn.length + 1;
  return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="그만하기">${ic('x')}</button><button class="ico" data-a="soundMenu" aria-label="발음을 들려줄 때 고르기">${ic(when() === 'tap' ? 'mute' : 'say')}</button></span><b></b><span><button class="ico" data-a="undo" aria-label="되돌리기"${S.undo.length ? '' : ' style="visibility:hidden"'}>${ic('undo')}</button><button class="ico" data-a="studyMenu" aria-label="이 카드">${ic('more')}</button></span></div>
  <div class="prog"><i style="width:${Math.max(0, 100 - left / Math.max(S.all, left) * 100)}%"></i></div><div class="left">${S.cram ? `<span class="num">${num(left)}${S.drill ? '문제' : '장'} 남음</span>` : lab('n', '새 카드') + lab('l', '외우는 중') + lab('r', '복습')}</div>
  <div class="deckbox${left > 1 ? ' two2' : ''}${left > 2 ? ' three3' : ''}"><div class="face${S.turn ? ' turn' : ''}" id="face"><div>${face}</div></div></div><div class="foot">${foot}</div></div>`;
};
const GRADES = [[1, '몰라요'], [2, '헷갈려요'], [3, '알아요'], [4, '쉬워요']];
function grades(c, u) {
  if (S.cram) return `<div class="grades g2"><button data-a="grade" data-v="1" class="${S.right === false ? 'hot' : ''}">몰라요</button><button data-a="grade" data-v="3" class="${S.right === false ? '' : 'hot'}">알아요</button></div>`;
  const now = Date.now();
  // 고른 답과 단추에 적힌 날짜가 같도록 한 번만 계산한다.
  S.next = S.next && S.next.k === c.id + u + c.m ? S.next : { k: c.id + u + c.m, v: C.preview((c.s || {})[u], conf().keep, now) };
  const hot = S.right === false ? 1 : 3;
  return `<div class="grades">${GRADES.map(([g, l]) => `<button data-a="grade" data-v="${g}" class="${g === hot ? 'hot' : ''}">${l}<small>${C.gap(S.next.v[g].d - now)}</small></button>`).join('')}</div>`;
}
function reveal() { S.shown = true; S.turn = true; render(); S.turn = false; voiceIt(true); }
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
/* 뒤집은 뒤 옆으로 밀기: 왼쪽은 몰라요, 오른쪽은 알아요 */
let drag = null;
app.addEventListener('pointerdown', e => { const f = e.target.closest('#face'); if (f && !e.target.closest('button')) drag = { x: e.clientX, y: e.clientY, f, mouse: e.pointerType === 'mouse' }; });
app.addEventListener('pointermove', e => { if (!drag || drag.mouse || !S.shown) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > Math.abs(e.clientY - drag.y) && Math.abs(dx) > 12) { drag.on = true; drag.f.style.transform = `translateX(${dx * .6}px)`; drag.f.style.opacity = 1 - Math.min(.6, Math.abs(dx) / 400); } });
const drop = e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, on = drag.on, f = drag.f, still = Math.abs(dx) < 8 && Math.abs(e.clientY - drag.y) < 8;
  drag = null; f.classList.remove('turn'); f.style.transform = f.style.opacity = '';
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
const goalOf = () => conf().goal || 20;
/** 이어서 외운 날, 가장 길었던 기록, 하루 최고 */
function record(ds = days()) {
  const start = C.dayStart(), n = i => (ds[C.dayKey(shift(start, -i))] || {}).n || 0;
  let run = 0; for (let i = n(0) > 0 ? 0 : 1; n(i) > 0; i++) run++;
  const on = Object.keys(ds).filter(k => ds[k].n > 0).sort();
  let best = 0, len = 0, prev = '';
  for (const k of on) { len = prev && C.dayKey(shift(new Date(prev + 'T12:00').getTime(), 1)) === k ? len + 1 : 1; best = Math.max(best, len); prev = k; }
  return { run, best: Math.max(best, run), top: Math.max(0, ...on.map(k => ds[k].n)), today: n(0), n };
}
function goalBar(R = record()) {
  const g = goalOf(), left = g - R.today;
  const say = !R.today ? R.run ? `오늘 외우면 ${R.run + 1}일째 이어집니다` : '오늘 한 장부터 시작해 보세요' : left > 0 ? `${left}번만 더 하면 오늘 목표를 채워요` : R.run > 1 ? `목표를 채웠어요. ${R.run}일째 이어가는 중` : '오늘 목표를 채웠어요';
  return `<button class="goal num" data-a="goalMenu"><b>${say}</b><span class="meter"><i style="width:${Math.min(100, R.today / g * 100)}%"></i></span><span>오늘 ${num(R.today)}번 <em>목표 ${num(g)}번</em></span></button>`;
}
/** 자주 잊은 카드. 잊은 횟수가 많고 어려운 것부터 */
const weakCards = () => [...cards.values()].filter(c => !c.z).map(c => [c, Object.values(c.s || {}).reduce((a, s) => a + s.l * 10 + (s.r > 2 && s.i > 7 ? s.i : 0), 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
const STEP = { run: [3, 7, 14, 30, 50, 100, 200, 365], met: [10, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 1e4], long: [5, 10, 30, 50, 100, 200, 500, 1000, 2000, 5000] };
function weekBox(R, start) {
  const wd = new Date(start).getDay(), week = o => Array.from({ length: wd + 1 }, (_, i) => R.n(o + i)), now = week(0), last = week(7), add = a => a.reduce((x, y) => x + y, 0), d = add(now) - add(last);
  return `<h2>이번 주</h2><div class="week" role="img" aria-label="이번 주에 외운 날 ${now.filter(Boolean).length}일">${Array.from({ length: 7 }, (_, i) => { const n = i > wd ? 0 : R.n(wd - i); return `<span class="${n >= goalOf() ? 'full' : n ? 'some' : ''}${i === wd ? ' now' : ''}"><i>${n >= goalOf() ? ic('check') : n ? num(n) : ''}</i>${WD[i]}</span>`; }).join('')}</div>
  <p class="note" style="margin-top:10px">${add(now) ? `${now.filter(Boolean).length}일 동안 ${num(add(now))}번 외웠습니다.` : '이번 주는 아직 외운 날이 없습니다.'}${add(last) ? ` 지난주 이맘때보다 ${d ? `${num(Math.abs(d))}번 ${d > 0 ? '많습니다' : '적습니다'}` : '똑같이 외웠습니다'}.` : ''}</p>`;
}
function nextBox(R, met, long) {
  return `<h2>다음 기록까지</h2><ul class="next">${[['run', '이어서 외우기', R.run, '일'], ['met', '만난 카드', met, '장'], ['long', '오래 기억하는 카드', long, '장']].map(([k, l, v, u]) => { const to = STEP[k].find(x => x > v) || v; return `<li><span><b>${l}</b><em class="num">${num(v)} / ${num(to)}${u}</em></span><span class="meter"><i style="width:${v / (to || 1) * 100}%"></i></span></li>`; }).join('')}</ul>
  <p class="note num" style="margin-top:10px">최고 기록: ${num(R.best)}일 연속, 하루 ${num(R.top)}번</p>`;
}
screens.stats = () => {
  const ds = days(), start = C.dayStart(), at = n => ds[C.dayKey(shift(start, n))] || {};
  const today = at(0), R = record(ds), run = R.run, weak = weakCards();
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
  return `<div class="ui-top"><h1 class="ui-title">통계</h1></div>
  ${goalBar(R)}
  <div class="three num"><div><b>${num(run)}일</b><span>이어서 외움</span></div><div><b>${num(today.n || 0)}번</b><span>오늘${mins ? ` · ${mins}분` : ''}</span></div><div><b>${rv ? Math.round(ok / rv * 100) + '%' : '–'}</b><span>30일 기억률</span></div></div>${today.n && !rv ? '<p class="note">기억률은 하루 넘게 지난 카드를 다시 볼 때부터 나옵니다.</p>' : ''}
  ${weekBox(R, start)}
  <h2>외운 날</h2><div class="heat" role="group" aria-label="최근 15주 동안 외운 횟수">${heat.map(n => { const v = at(-n).n || 0; return `<button data-a="heat" data-v="${n}" class="${v ? 'l' + Math.max(1, Math.ceil(v / best * 4)) : ''}" aria-pressed="${n === pickH}" title="${dayName(shift(start, -n))} ${v}번" aria-label="${dayName(shift(start, -n))} ${v}번"></button>`; }).join('')}</div><p class="tellme num">${dayName(shift(start, -pickH))} · ${num(at(-pickH).n || 0)}번 외움${at(-pickH).fresh ? `, 새 카드 ${num(at(-pickH).fresh)}장` : ''}</p>
  ${nextBox(R, kinds[1] + kinds[2] + kinds[3], kinds[3])}
  ${weak.length ? `<h2>자주 헷갈리는 카드</h2>${list(weak.slice(0, 5).map(cardRow))}<button class="ui-soft" data-a="weak" style="margin-top:10px">이 카드들만 다시 보기</button>` : ''}
  <h2>앞으로 볼 카드</h2><div class="bars" role="group" aria-label="14일 동안 복습할 카드 수">${due.map((v, i) => `<button data-a="due" data-v="${i}" aria-pressed="${i === pickB}" title="${dayName(shift(start, i))} ${v}장" aria-label="${dayName(shift(start, i))} ${v}장"><i style="height:${v ? Math.max(3, v / top * 108) : 0}px"></i>${i ? WD[new Date(shift(start, i)).getDay()] : '오늘'}</button>`).join('')}</div><p class="tellme num">${dayName(shift(start, pickB))} · 복습 ${num(due[pickB])}장</p>
  <h2>카드 상태</h2>${cards.size ? `<div class="stack" aria-hidden="true">${kinds.map((n, i) => n ? `<i style="flex:${n};background:${KIND[i][1]}${i === 4 || i === 0 ? ';box-shadow:inset 0 0 0 1px var(--faint)' : ''}"></i>` : '').join('')}</div>` : ''}<ul class="list">${KIND.map(([l, c], i) => `<li><div class="row"><i class="key" style="background:${c}"></i><span class="in"><span class="t"><b>${l}</b></span><span class="v num">${num(kinds[i])}장</span></span></div></li>`).join('')}</ul>`;
};

/* ================= 설정 ================= */
const partBox = () => { const cf = conf(), h = cf.hide || {}; return `<p class="note" style="margin:10px 0 8px">예문</p>${seg('exMode', cf.ex || 'one', [['one', '하나씩 무작위'], ['all', '모두'], ['none', '안 보기']], '예문 보기')}<div style="height:6px"></div>${list([['w', '쓰는 상황'], ['v', '활용형 (과거형, 명사형 등)'], ['k', '함께 쓰는 말'], ['y', '비슷한 말·반대말'], ['h', '도움말'], ['em', '그림문자']].map(([k, l]) => row('part', l, { sw: !h[k], data: `data-v="${k}"` })))}`; };
const again = () => { render(); if (sheet.open) act.partMenu(); };
screens.settings = () => {
  const cf = conf(), langs = [...new Set([...decks.values()].map(d => d.lang).filter(Boolean))];
  Object.assign(V, { keep: cf.keep, day: cf.day, speed: cf.speed });
  const where = cloudOk ? dirty.size ? '계정에 저장하고 있습니다' : '내 Claude 계정에 저장했습니다. 다른 기기에서 열어도 이어집니다.' : cloudSay || (window.claude && claude.use ? '계정에 연결하고 있습니다. 지금은 이 기기에 저장합니다.' : idb ? '이 브라우저에만 저장합니다. 가끔 백업해 주세요.' : '이 브라우저가 저장을 막고 있어 닫으면 사라집니다. 백업 파일을 저장해 주세요.');
  return head('설정') + `<h2 id="set-study" style="margin-top:8px">외우기</h2><div class="two">${choose('day', '하루 새 카드 (새 단어장)', [5, 10, 15, 20, 30, 50, 100].map(n => [n, n + '장']), 'data-c')}${choose('keep', '목표 기억률', [[.8, '80% (적게 보기)'], [.85, '85%'], [.9, '90% (보통)'], [.95, '95% (자주 보기)']], 'data-c')}</div>
  <h2 id="set-part">답에 보여 줄 것</h2>${partBox()}
  <h2 id="set-voice">발음</h2><p class="note" style="margin:0 0 8px">단어 발음을 들려줄 때</p>${seg('when', when(), WHEN, '발음을 들려줄 때')}<p class="note" style="margin-top:8px">듣기 방법으로 외울 때는 언제나 먼저 들려줍니다.</p>${choose('speed', '빠르기', [[.7, '느리게'], [.85, '조금 느리게'], [1, '보통'], [1.2, '빠르게']], 'data-c')}
  ${(langs.length ? langs : ['en-US']).map(l => { const vs = voicesFor(l); return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:8px;align-items:end"><label class="ui-label">${LANGS[l] || l} 목소리<select class="ui-input" data-voice="${l}" id="k-v-${l}"><option value="">${vs.length ? '알아서 고르기' : '휴대폰 기본'}</option>${vs.map(v => `<option value="${esc(v.voiceURI)}"${cf.voices[l] === v.voiceURI ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}${claudeTts ? `<option value="claude"${cf.voices[l] === 'claude' ? ' selected' : ''}>Claude 목소리</option>` : ''}</select></label><button class="ico" data-a="tryVoice" data-v="${l}" aria-label="들어 보기" >${ic('say')}</button></div>`; }).join('')}
  <h2 id="set-keep">저장</h2><p class="note" style="margin-bottom:8px">${where}</p>${list([row('backup', '백업 파일 저장', { icon: 'file', note: '카드와 외운 기록 모두. 그림과 소리는 들어가지 않습니다' }), row('csv', '카드를 CSV로 내보내기', { icon: 'copy', note: '엑셀이나 안키에서 열 수 있습니다', off: !cards.size }), row('pickFile', '백업 파일 불러오기', { icon: 'undo' })])}
  <h2>정보</h2><p class="tail">복습 날짜는 FSRS로 계산합니다. 글꼴 Pretendard (SIL OFL 1.1), ts-fsrs · fflate · fzstd · sql.js · KaTeX (MIT).</p>`;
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
function confirmSheet(t, say, yes, f) { onYes = f; openSheet(`<h2>${esc(t)}</h2><p class="note">${esc(say)}</p><div class="ui-acts"><button class="ui-main" data-a="yes">${esc(yes)}</button><button class="ui-soft" data-a="close">취소</button></div>`); }
function toast(t, undoIt) {
  onUndo = undoIt; toastEl.innerHTML = `<span>${esc(t)}</span>${undoIt ? '<button data-a="toastUndo">되돌리기</button>' : ''}`; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, undoIt ? 7000 : 3500);
}
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
function deckSheet(d) {
  const mineToo = d ? family(d) : new Set(), up = d ? d.name.split('::').slice(0, -1).join('::') : '', ups = sorted().filter(x => !mineToo.has(x.id));
  const N = d || { name: '', lang: 'en-US', day: conf().day };
  openSheet(`<form data-f="deck"><h2>${d ? '단어장 설정' : '새 단어장'}</h2><label class="ui-label">이름<input class="ui-input" name="name" id="k-dname" required maxlength="80" value="${esc(N.name.split('::').pop())}" placeholder="토익 단어"></label>
  <div class="two"><label class="ui-label">언어<select class="ui-input" name="lang">${langOpts('카드마다 알아서').map(([v, l]) => `<option value="${v}"${(N.lang || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ui-label">목적<select class="ui-input" name="use">${useOpts('정하지 않음').map(([v, l]) => `<option value="${v}"${useOf(N) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
  ${ups.length ? `<label class="ui-label">어느 단어장 안에 넣을까요?<select class="ui-input" name="up"><option value="">따로 두기</option>${up && !ups.some(x => x.name === up) ? `<option selected>${esc(up)}</option>` : ''}${ups.map(x => `<option value="${esc(x.name)}"${x.name === up ? ' selected' : ''}>${esc(x.name.replace(/::/g, ' › '))}</option>`).join('')}</select></label>` : ''}
  <label class="ui-label">하루 새 카드<select class="ui-input" name="day">${[...new Set([0, 5, 10, 15, 20, 30, 50, 100, 9999, N.day ?? 20])].sort((a, b) => a - b).map(n => `<option value="${n}"${(N.day ?? 20) === n ? ' selected' : ''}>${n === 9999 ? '제한 없음' : n + '장'}</option>`).join('')}</select></label>
  <div style="margin-top:8px"><button type="button" class="row last cmd" style="padding:0" role="switch" aria-checked="${!!N.rev}" data-a="flip" id="d-rev"><span class="in" style="padding-right:0"><span class="t"><b>뜻→단어도 묻기</b><small>카드 하나를 양쪽으로 외웁니다</small></span><i class="sw"></i></span></button></div>
  ${d ? `<div class="texts"><button type="button" class="text" data-a="deckCsv">CSV로 내보내기</button><button type="button" class="text" data-a="deckDel">단어장 지우기</button></div>` : ''}<div class="ui-acts"><button class="ui-main">저장</button><button type="button" class="ui-soft" data-a="close">취소</button></div></form>`);
}

/* ================= 누르기 ================= */
const act = {
  tab: v => tab(v), back, close: () => sheet.close(), yes: () => { sheet.close(); onYes(); }, flip: (v, b) => b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'),
  toastUndo: () => { toastEl.hidden = true; if (onUndo) onUndo(); render(); },
  setMenu: () => setMenu($('#ui-menu').hidden), settings: v => { go('settings'); const h = $('#set-' + v); if (h && v !== 'study') h.scrollIntoView(); }, deck: v => go('deck', { id: v }), study: () => startStudy(), cram: () => startStudy(true), view: v => { setConf({ view: v }); render(); }, when: v => { setConf({ voice: v }); if (sheet.open) act.soundMenu(); render(); },
  group: (v, b) => go('group', { by: b.dataset.by, v, id: b.dataset.id }),
  soundMenu: () => openSheet(`<h2>발음을 언제 들려줄까요?</h2>${seg('when', when(), WHEN, '발음을 들려줄 때')}<p class="note" style="margin-top:12px">${{ now: '단어가 나오는 순간 읽어 줍니다.', answer: '답을 볼 때 읽어 줍니다.', tap: '스피커를 누를 때만 읽어 줍니다.' }[when()]}</p><div class="ui-acts"><button class="ui-main" data-a="close">확인</button></div>`), mode: v => { setConf({ mode: v }); render(); },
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
    const c = { d: V.d, f: V.f.trim(), b: (V.b || '').trim(), p: (V.p || '').trim(), e: '', x: '', ...exIn(V.e || '', V.x || ''), w: (V.wh || '').trim(), v: (V.fm || '').trim(), n: (V.memo || '').trim(), t: tagsOf(V.t), img: V.img || '', imf: V.imf ? 1 : 0, snd: V.snd || '', em: (V.em || '').trim(), o: (V.o || '').trim(), k: (V.k || '').trim(), y: (V.syn || '').trim(), h: (V.h || '').trim(), fl: V.fl ? 1 : 0, z: V.z ? 1 : 0 };
    putLocal('_last', V.d);
    if (V.id) { saveCard({ ...cards.get(V.id), ...c }); back(); toast('저장했습니다'); if (V.n === 'study') { S.next = null; render(); } } else { addCard(c); const d = V.d; V = { n: 'edit', ...EDIT({ d }) }; render(true); $('#k-f').focus(); toast('카드를 넣었습니다. 이어서 쓸 수 있습니다'); }
  },
  oneFlag: () => { V.fl = !V.fl; render(); }, oneRest: () => { V.z = !V.z; render(); },
  oneReset: () => { const c = structuredClone(cards.get(V.id)); saveCard({ ...c, s: {} }); render(); toast('처음부터 다시 외웁니다', () => saveCard(c)); },
  oneDel: () => { const u = removeCards([cards.get(V.id)]); back(); if (V.n === 'study') { S.undo = []; take(); render(true); } toast('카드를 지웠습니다', u); },
  photo: () => pickFile('image/*', l => addPhoto(l[0])), noPhoto: () => { V.img = ''; render(); }, imgFront: () => { V.imf = !V.imf; render(); }, moreFields: () => { V.more = 1; render(); },
  sound: () => pickFile('audio/*,.mp3,.m4a,.wav', l => addSound(l[0])), noSound: () => { V.snd = ''; render(); }, playSnd: () => sayCard({ d: V.d, f: V.f, snd: V.snd }),
  ai: v => go('ai', { d: v, topic: '', lang: v && decks.get(v).lang || local._ai || 'en-US', count: 20, level: '', want: '', ...local._wish, use: v && useOf(decks.get(v)) || '' }),
  fill: v => { const d = decks.get(v), L = lacking(inDeck(d)).slice(0, 30); go('ai', { d: v, fill: 1, topic: L.map(c => C.bare(c.f) + ': ' + (c.b ? c.b.replace(/\n/g, ', ') : '뜻 없음' + (c.e ? ` / 읽은 문장: ${C.examples(c)[0][0].replace(/\s+/g, ' ').slice(0, 400)}` : ''))).join('\n'), lang: !d.lang ? 'en-US' : d.lang === 'ko-KR' ? 'none' : d.lang, level: '', want: '', ...local._wish, count: L.length, use: useOf(d) }); }, topic: v => { const t = TOPICS.find(x => x[0] === v); V.topic = v; V.lang = t[1]; V.use = t[2]; render(); }, aiMake, aiCancel: () => aiStop && aiStop.abort(),
  copyPrompt: async () => {
    if (noTopic()) return;
    const text = promptOut();
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
    openSheet(`<h2>${ok ? '요청문을 복사했습니다' : '요청문을 길게 눌러 복사하세요'}</h2><p class="note">쓰는 AI에 붙여넣고, 받은 답이나 파일을 여기로 가져오세요. 어떤 AI든 됩니다.</p>${ok ? `<details><summary>요청문 보기</summary><textarea class="ui-input" rows="8" readonly>${esc(text)}</textarea></details>` : `<textarea class="ui-input" rows="8" readonly>${esc(text)}</textarea>`}
    <div class="chips wrap">${[['ChatGPT', 'chatgpt.com'], ['Gemini', 'gemini.google.com'], ['Claude', 'claude.ai/new'], ['Perplexity', 'www.perplexity.ai'], ['Copilot', 'copilot.microsoft.com']].map(([n, u]) => `<a href="https://${u}" target="_blank" rel="noopener">${n} 열기</a>`).join('')}</div>
    <div class="ui-acts"><button class="ui-main" data-a="paste">받은 답 붙여넣기</button><button class="ui-soft" data-a="pickFile">받은 파일 가져오기</button><button class="ui-soft" data-a="close">닫기</button></div>`);
  },
  paste: () => { if (sheet.open) sheet.close(); go('paste', { text: '', d: V.d, topic: V.topic, use: V.use, lang: V.n === 'ai' ? V.lang : '', fill: V.fill }); }, readPaste: () => { if (!(V.text || '').trim()) { V.err = '먼저 내용을 붙여넣어 주세요.'; return render(); } toImport(C.readText(V.text), { to: V.d, fill: V.fill, lang: V.lang === 'none' ? 'ko-KR' : V.lang, name: (V.topic || '').trim().split('\n')[0].slice(0, 24), use: V.use }); },
  pickFile: () => { if (sheet.open) sheet.close(); pickFile('', readFiles, true); }, doImport, sample: () => { toImport(C.readText(SAMPLE), { name: '예시: 여행 영어', lang: 'en-US', use: 'travel' }); doImport(); },
  quit: () => { hush(); S = null; back(); }, show: reveal, grade: v => grade(+v), undo,
  choose: v => { if (S.shown) return; const c = cards.get(S.cur.c); S.choice = +v; S.right = S.opts[v] === rightOf(c, S.cur.u); reveal(); },
  say: () => { const c = cards.get(S.cur.c); if (S.cur.u === 'r' && !S.shown || S.cur.u[0] === 'c' && !S.shown) return; if (S.cur.u[0] === 'v' && S.shown) return say(formOf(c, S.cur.u)[1], langOf(c)); sayCard(c); }, sayEx: v => { const c = cards.get(S.cur.c), e = (C.examples(c)[v] || [''])[0]; say(e, langOf(c, e)); }, nextEx: () => { S.exi++; const f = $('#face').scrollTop; render(); $('#face').scrollTop = f; },
  drill: () => startStudy('drill'), weak: () => startStudy('weak', weakCards().slice(0, 20)), goal: v => { setConf({ goal: +v }); sheet.close(); render(); },
  goalMenu: () => openSheet(`<h2>하루 목표</h2><p class="note">답을 누른 횟수로 셉니다.</p>${seg('goal', goalOf(), [10, 20, 30, 50, 100].map(n => [n, n + '번']), '하루 목표')}<div class="ui-acts"><button class="ui-soft" data-a="close">닫기</button></div>`),
  exMode: v => { setConf({ ex: v }); again(); }, part: v => { const h = { ...conf().hide }; h[v] = h[v] ? 0 : 1; setConf({ hide: h }); again(); }, partMenu: () => openSheet(`<h2>답에 보여 줄 것</h2>${partBox()}<div class="ui-acts"><button class="ui-main" data-a="close">확인</button></div>`),
  studyMenu: () => { const c = cards.get(S.cur.c); openSheet(`<h2>이 카드</h2>${list([row('partMenu', '답에 보여 줄 것 고르기', { icon: 'gear' }), row('stEdit', '고치기', { icon: 'pen' }), row('stFlag', c.fl ? '별표 떼기' : '별표 달기', { icon: 'flag', next: false }), row('stSkip', '오늘은 넘기기', { icon: 'next', next: false }), row('stRest', '이제 그만 외우기', { icon: 'pause', next: false, note: '찾기의 쉬는 중에서 되살릴 수 있습니다' })])}`); },
  stEdit: () => { sheet.close(); hush(); const c = cards.get(S.cur.c); go('edit', { ...EDIT(c), id: c.id }); },
  stFlag: () => { sheet.close(); const c = cards.get(S.cur.c); saveCard({ ...c, fl: c.fl ? 0 : 1 }); S.next = null; render(); toast(c.fl ? '별표를 뗐습니다' : '별표를 달았습니다'); },
  stSkip: () => { sheet.close(); take(); render(true); voiceIt(); }, stRest: () => { sheet.close(); saveCard({ ...cards.get(S.cur.c), z: 1 }); S.undo = []; take(); render(true); voiceIt(); toast('이 카드를 쉬게 했습니다'); },
  heat: v => { V.h = +v; render(); }, due: v => { V.b = +v; render(); },
  tryVoice: l => say(VOICE_TRY[l.split('-')[0]] || 'Hello', l),
  backup: () => download(`단어장 백업 ${C.dayKey(Date.now())}.json`, JSON.stringify({ app: 'my-cards', v: 1, docs: Object.fromEntries(docs) }), 'application/json'),
  csv: () => download(`단어장 ${C.dayKey(Date.now())}.csv`, C.toCsv([...cards.values()].sort((a, b) => a.c - b.c), c => (decks.get(c.d) || { name: '' }).name), 'text/csv'),
};
/** 쓰기 화면의 예문 칸: 한 줄에 하나씩, 뜻은 같은 줄끼리 */
function exIn(e, x) {
  const E = e.trim().split('\n'), X = x.replace(/\s+$/, '').split('\n');
  return E.length < 2 || X.length > E.length ? { e: e.trim(), x: x.trim() } : C.joinEx(E.map((v, i) => [v.trim(), (X[i] || '').trim()]));
}
const EDIT = c => ({ wh: c.w || '', fm: c.v || '', d: c.d, f: c.f || '', b: c.b || '', p: c.p || '', e: c.e || '', x: c.x || '', memo: c.n || '', t: (c.t || []).join(' '), img: c.img || '', imf: !!c.imf, snd: c.snd || '', em: c.em || '', o: c.o || '', k: c.k || '', syn: c.y || '', h: c.h || '', fl: !!c.fl, z: !!c.z });
let onFile = null;
function pickFile(accept, f, many) { onFile = f; fileEl.multiple = !!many; fileEl.accept = accept; fileEl.value = ''; fileEl.click(); }
fileEl.addEventListener('change', () => { if (fileEl.files[0]) onFile([...fileEl.files]); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0] && V.n !== 'study') readFiles([...e.dataTransfer.files]); });
async function addPhoto(f) {
  const view = V;
  try { view.img = await putImage(f); if (V === view) render(); } catch (e) { toast('이 그림은 넣을 수 없습니다'); }
}
async function addSound(f) {
  const view = V;
  try { view.snd = await putMedia(SND[ext(f.name)] && !/^audio/.test(f.type) ? new Blob([f], { type: SND[ext(f.name)] }) : f); if (V === view) render(); } catch (e) { toast(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '이 소리는 넣을 수 없습니다'); }
}
addEventListener('paste', e => { const f = V.n === 'edit' && canPic() && [...(e.clipboardData ? e.clipboardData.files : [])].find(f => /^image/.test(f.type)); if (f) { e.preventDefault(); addPhoto(f); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'k-typed') return void (S.typed = t.value);
  if (t.dataset.k && t.tagName !== 'SELECT') { V[t.dataset.k] = t.value; if (V.n === 'find') { V.show = 0; $('#hits').innerHTML = hits(); } }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.role != null) { const i = +t.dataset.role; V.t.roles = V.t.roles.map((r, j) => j === i ? t.value : r === t.value && 'fbpoig'.includes(r) ? '' : r); return render(); }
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
    const leaf = f.elements.name.value.trim().replace(/\s*::\s*/g, '::'), name = leaf && [f.elements.up && f.elements.up.value, leaf].filter(Boolean).join('::'), old = V.n === 'deck' && decks.get(V.id);
    if (!name) return;
    if ([...decks.values()].some(d => d.name === name && d !== old)) return toast('같은 이름의 단어장이 있습니다');
    const o = { name, lang: f.elements.lang.value, use: f.elements.use.value, day: +f.elements.day.value, rev: $('#d-rev').getAttribute('aria-checked') === 'true' };
    if (old) { for (const id of family(old)) if (id !== old.id) { const k = decks.get(id); saveDeck({ ...k, name: name + k.name.slice(old.name.length) }); } }
    const d = saveDeck({ ...(old || { id: uid() }), ...o });
    sheet.close();
    if (old) render(); else go('deck', { id: d.id });
  }
});
addEventListener('visibilitychange', () => { if (document.hidden) { if (pushTimer) { clearTimeout(pushTimer); pushNow(); } hush(); } else if (['home', 'stats', 'deck'].includes(V.n)) render(); });

const SAMPLE = `단어,뜻,품사,발음,예문1,예문뜻1,예문2,예문뜻2,예문3,예문뜻3,쓰는 상황,활용형,함께 쓰는 말,비슷한 말,도움말,그림,분류
boarding pass,탑승권,명사,/ˈbɔːrdɪŋ pæs/,Please have your boarding pass ready.,탑승권을 준비해 주세요.,I lost my boarding pass at the gate.,게이트에서 탑승권을 잃어버렸어요.,Did you print the boarding passes?,탑승권을 출력했나요?,"공항에서 체크인, 보안 검색, 탑승할 때 듣고 말하는 말.",복수형: boarding passes,print a boarding pass 탑승권을 출력하다,,board는 '타다'라는 뜻이라 '타는 데 필요한 표'입니다.,🎫,공항
layover,"경유, 잠깐 머무름",명사,/ˈleɪoʊvər/,We have a three-hour layover in Tokyo.,도쿄에서 세 시간 경유한다.,Our layover was longer than the flight.,경유 시간이 비행시간보다 길었다.,I will have a layover in Dubai next week.,다음 주에 두바이에서 경유할 거예요.,비행기를 갈아탈 때. 항공권을 살 때도 자주 보인다.,복수형: layovers | 동사: lay over(경유하다),a long layover 긴 경유,비슷 stopover,보통 24시간이 안 되면 layover라고 합니다.,⏳,공항
aisle seat,통로 쪽 자리,명사,/ˈaɪl siːt/,"Could I get an aisle seat, please?",통로 쪽 자리로 주시겠어요?,I always choose an aisle seat.,저는 언제나 통로 쪽 자리를 골라요.,The aisle seats were all taken.,통로 쪽 자리는 모두 찼어요.,항공권을 예약하거나 체크인하면서 자리를 고를 때.,복수형: aisle seats,,반대 window seat,aisle의 s는 소리 내지 않습니다.,💺,공항
declare,"신고하다, 선언하다",동사,/dɪˈkler/,Do you have anything to declare?,신고할 물건이 있습니까?,She declared two bottles of wine.,그녀는 와인 두 병을 신고했다.,He is declaring the camera at customs.,그는 세관에서 카메라를 신고하고 있다.,"세관에서는 물건을 신고할 때, 뉴스에서는 공식적으로 선언할 때 쓰는 격식 있는 말.","3인칭 단수: declares | 과거형: declared | 과거분사: declared | 진행형: declaring | 미래형: will declare | 명사: declaration(신고서, 선언)",declare goods 물품을 신고하다,,세관에서 듣는 질문입니다. 없으면 Nothing to declare.,🛃,공항
itinerary,여행 일정,명사,/aɪˈtɪnəreri/,Here is a copy of our itinerary.,여기 저희 일정표 사본이에요.,The itinerary changed at the last minute.,일정이 막판에 바뀌었다.,I will email you the itinerary tonight.,오늘 밤 일정표를 메일로 보내 드릴게요.,"여행사, 출장 메일, 입국 심사에서 쓴다. 편한 말로는 plan을 쓴다.",복수형: itineraries,a travel itinerary 여행 일정표,비슷 schedule,,🗓️,여행준비
vacancy,빈방,명사,/ˈveɪkənsi/,Do you have any vacancies tonight?,오늘 밤 빈방이 있나요?,The sign said no vacancy.,간판에 빈방 없음이라고 적혀 있었다.,There were no vacancies in the whole town.,온 동네에 빈방이 하나도 없었다.,숙소에서 빈방을 물을 때. 회사에서는 빈 일자리를 뜻한다.,복수형: vacancies | 형용사: vacant(비어 있는),,반대 no vacancy 빈방 없음,'비어 있는'이라는 뜻의 vacant에서 온 말입니다.,🛏️,숙소
complimentary,무료로 제공되는,형용사,/ˌkɑːmplɪˈmentəri/,Breakfast is complimentary.,아침 식사는 무료입니다.,We offer complimentary shuttle service.,저희는 무료 셔틀을 운행합니다.,The drinks were complimentary.,음료는 무료였다.,호텔과 항공사 안내문에서 쓰는 격식 있는 말. 일상에서는 free라고 한다.,명사: compliment(칭찬),complimentary breakfast 무료 아침 식사,비슷 free,complementary(서로 보완하는)와 철자가 다릅니다.,🎁,숙소
deposit,보증금,명사,/dɪˈpɑːzɪt/,The deposit will be refunded at checkout.,보증금은 체크아웃할 때 돌려드립니다.,We paid a deposit last week.,지난주에 보증금을 냈다.,You will lose your deposit if you cancel.,취소하면 보증금을 돌려받지 못합니다.,"호텔 체크인, 렌터카, 집을 빌릴 때. 은행에서는 입금을 뜻한다.",복수형: deposits | 동사 과거형: deposited(입금했다),pay a deposit 보증금을 내다,,,💰,숙소
receipt,영수증,명사,/rɪˈsiːt/,"Can I have a receipt, please?",영수증 주시겠어요?,She kept all the receipts.,그녀는 영수증을 모두 보관했다.,I will send the receipt by email.,영수증을 메일로 보내 드리겠습니다.,"가게에서 계산할 때, 회사에서 비용을 처리할 때.",복수형: receipts | 동사: receive(받다),keep the receipt 영수증을 보관하다,,p는 소리 내지 않습니다.,🧾,쇼핑
refund,환불,명사,/ˈriːfʌnd/,I would like a refund.,환불받고 싶어요.,They refunded my ticket yesterday.,어제 표를 환불받았다.,The store will refund the full amount.,가게에서 전액을 환불해 줄 것이다.,물건을 돌려주거나 예약을 취소할 때.,복수형: refunds | 동사 과거형: refunded | 형용사: refundable(환불되는),get a refund 환불받다,,물건을 바꾸는 것은 exchange입니다.,💸,쇼핑
allergic,알레르기가 있는,형용사,/əˈlɜːrdʒɪk/,I am allergic to peanuts.,저는 땅콩 알레르기가 있어요.,He was allergic to the cat.,그는 고양이 알레르기가 있었다.,Are you allergic to any food?,알레르기가 있는 음식이 있나요?,식당에서 주문하거나 병원에서 말할 때.,명사: allergy(알레르기),be allergic to ~에 알레르기가 있다,,뒤에 to를 씁니다.,🥜,식당
fare,교통 요금,명사,/fer/,How much is the bus fare?,버스 요금이 얼마예요?,Bus fares went up last month.,지난달에 버스 요금이 올랐다.,The taxi fare will be about ten dollars.,택시 요금은 10달러쯤 나올 거예요.,"버스, 택시, 비행기처럼 탈것에 내는 돈을 말할 때.",복수형: fares,bus fare 버스 요금,,fee는 서비스나 입장에 내는 돈입니다.,🚌,교통`;

/* ================= 시작 ================= */
// 입력 칸 글자가 16px보다 작으면 아이폰이 화면을 확대한다. 그것을 막는다.
if (/iPhone|iPad|iPod/.test(navigator.userAgent)) { const v = $('meta[name=viewport]'); if (v && !/maximum-scale/.test(v.content)) v.content += ',maximum-scale=1'; }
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
