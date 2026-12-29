'use strict';
// 화면을 만드는 도우미. 값은 모두 글자로만 넣는다(HTML로 해석하지 않음).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('aria-') && v != null) { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k in e && !['list', 'type', 'form'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
function add(e, kids) {
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
function fill(e, ...kids) { e.textContent = ''; return add(e, kids); }

const ICONS = {
  back: 'M15 5l-7 7 7 7', hand: 'M8 12V6a1.5 1.5 0 013 0v5V4.5a1.5 1.5 0 013 0V11V6a1.5 1.5 0 013 0v8c0 4-2.5 6.500-6 6.500-3 0-4.500-1.500-6-4l-2-3.500c-.8-1.500 1-2.500 2-1.500z',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', marker: 'M9 14l-3 3v2h5l1.500-1.500M9 14l3.500 3.500L20 10l-3.500-3.500zM4 21h16',
  eraser: 'M8 19h12M4.500 14.500l9-9 6 6-7.500 7.500H8.500z M9 10l6 6', lasso: 'M12 5c5 0 8 2.200 8 5s-3 5-8 5-8-2.200-8-5 3-5 8-5zM8 14.500c-2 1-2 4 .5 4s2 2 0 2.500',
  text: 'M5 7V5h14v2M12 5v14M9 19h6', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 8h8M8 12h5', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',
  fold: 'M4 12h16M8.500 4.500L12 8l3.500-3.500M8.500 19.500L12 16l3.500 3.500', undo: 'M8.500 5l-4.500 4.500L8.500 14M4.500 9.500H15a5 5 0 010 10h-5', redo: 'M15.500 5l4.500 4.500L15.500 14M19.500 9.500H9a5 5 0 000 10h5',
  panel: 'M4 5h16v14H4zM14 5v14', more: 'M5.500 11.500a.5.5 0 100 1 .5.5 0 000-1zM12 11.500a.5.5 0 100 1 .5.5 0 000-1zM18.500 11.500a.5.5 0 100 1 .5.5 0 000-1z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4',
  left: 'M9 4h11v16H9zM9 4H4v16h5M4 9h5M4 13h5', right: 'M15 4H4v16h11zM15 4h5v16h-5M15 9h5M15 13h5', finger: 'M9 12V5a1.500 1.500 0 013 0v6l5 1.500c1.500.5 2 1.500 1.700 3L18 20H10l-4-5c-1-1.500.5-2.500 1.500-1.700z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 100 4 2 2 0 000-4zM9 14a2 2 0 100 4 2 2 0 000-4z',
  notes: 'M4 4h16v16H4zM9 4v16M9 8.500h11M9 12h11M9 15.500h11', home: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z', book: 'M4 4h4.500v16H4zM8.500 4H13v16H8.500zM14.500 5.300l3.900-.9 3.100 14.300-3.900.9z', music: 'M9 18V5l10-2v13M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', open: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  omr: 'M5 3.500h14v17H5zM9 8h.01M12 8h.01M15 8h.01M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', pipin: 'M4 5h16v14H4zM12.500 12.500H20V19h-7.500zM7 8l3 3M10 8v3H7',
  play: 'M8 5.500v13l11-6.500z', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01',
  bars: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  sum: 'M9 5H6v16h12V5h-3M9 3.500h6v3.500H9zM9 11.500h6M9 15h6M9 18h3',
  flask: 'M9.500 3.500h5M10.500 3.500v6L5 19a1 1 0 00.9 1.500h12.200A1 1 0 0019 19l-5.500-9.500v-6M7.500 15h9', clip: 'M9 5H6v16h12V5h-3M9 3.500h6v3.500H9zM12 10.500v6M9 13.500h6', heart: 'M12 20l-7.500-7.500a4.500 4.500 0 016.400-6.400L12 7.200l1.100-1.100a4.500 4.500 0 016.400 6.400z', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', case: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', folder: 'M4 6h6l2 2.500h8V19H4z', cal: 'M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8',
  words: 'M5 8h14v12H5zM8 4.500h8M9 12h6M9 15.500h4', chev: 'M9 5l7 7-7 7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', grip: 'M5 8h14M5 12h14M5 16h14',
  check: 'M5 5h14v14H5zM8.500 12l2.500 2.500 4.500-5', li: 'M5 7h.01M5 12h.01M5 17h.01M9 7h11M9 12h11M9 17h11', num: 'M4 6l1.500-1V10M4 14.500c.5-1.200 2.500-1 2.500.3 0 1-2.500 1.700-2.500 3.200h2.700M10 7.500h10M10 16.500h10', quote: 'M5 5v14M9.500 8H20M9.500 12H20M9.500 16h6',
  menu: 'M4 7h16M4 12h16M4 17h16', go: 'M7 17L17 7M9 7h8v8', trash: 'M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.500 10.500v6M13.500 10.500v6', page: 'M6 3h12v18H6zM12 9v6M9 12h6',
};
function icon(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONS[n] || ''); s.append(p);
  return s;
}
const btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, ic && icon(ic), h('span', {}, label));
const ibtn = (label, ic, onclick, cls = '') => h('button', { type: 'button', class: 'ib ' + cls, onclick, title: label, 'aria-label': label }, icon(ic));

let toastT;
function toast(msg, action) {
  const t = $('#toast');
  fill(t, h('span', {}, msg), action && btn(action[0], () => { t.hidden = true; action[1](); }, 'small'));
  t.hidden = false; clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, action ? 9000 : 4200);
}

// 창(대화상자). 닫히면 onclose를 부른다.
function modal(title, body, actions = [], onclose) {
  const d = h('dialog', { class: 'modal', 'aria-label': title });
  const close = () => { if (d.open) d.close(); d.remove(); onclose?.(); };
  add(d, [h('header', {}, h('h2', {}, title), ibtn('닫기', 'x', close)), h('div', { class: 'mbody' }, body),
    actions.length ? h('footer', {}, actions) : null]);
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  document.body.append(d); d.showModal();
  d.done = close;
  return d;
}
function ask(title, msg, yes, danger) {
  return new Promise(res => {
    let ok = false;
    const m = modal(title, h('p', {}, msg), [btn('취소', () => m.done()), btn(yes, () => { ok = true; m.done(); }, danger ? 'danger' : 'primary')], () => res(ok));
  });
}
// 단추에 붙는 작은 창. 같은 단추를 다시 누르거나 바깥을 누르면 닫힌다.
let popAt = null, popEl = null;
function closeMenu() { popEl?.remove(); popAt?.setAttribute('aria-expanded', 'false'); popEl = popAt = null; }
// 목록이 새로 그려져 단추가 바뀌어도 이름(id)이 같으면 같은 단추로 본다
const isAt = e => popAt === e || popAt.contains(e) || !!popAt.id && !!e.closest?.('#' + popAt.id);
function popover(at, kids, role) {
  const same = popAt && isAt(at); closeMenu(); if (same) return null;
  popEl = h('div', { class: 'menu', role }, kids); popAt = at; at.setAttribute('aria-expanded', 'true'); document.body.append(popEl);
  const r = at.getBoundingClientRect(), H = popEl.offsetHeight, low = r.bottom + 6 + H > innerHeight - 8;
  popEl.style.left = clamp(r.left > innerWidth / 2 ? r.right - popEl.offsetWidth : r.left, 8, Math.max(8, innerWidth - popEl.offsetWidth - 8)) + 'px';
  popEl.style.top = Math.max(8, low && r.top - H - 8 > 0 ? r.top - H - 8 : Math.min(r.bottom + 6, innerHeight - H - 8)) + 'px';
  return popEl;
}
addEventListener('pointerdown', e => {
  if (!popEl || popEl.contains(e.target) || isAt(e.target)) return;
  closeMenu(); if (e.target.closest?.('#sc')) e.stopPropagation(); // 창을 닫으려고 누른 자리에 점이 찍히지 않게
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && popEl) { closeMenu(); e.stopPropagation(); } }, true);
addEventListener('resize', closeMenu);
const menu = (at, items) => popover(at, items.filter(Boolean).map(i => i === '-' ? h('hr') : i instanceof Node ? i :
  h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenu(); i.do(); } }, i.on != null ? h('b', { class: 'tick' }, i.on ? '✓' : '') : null, i.label)), 'menu');
const toggle = (label, on, f, sub, off) => h('button', { type: 'button', class: 'swrow', role: 'switch', 'aria-checked': on, disabled: off, onclick: f }, h('span', {}, label, sub && h('small', {}, sub)), h('i', { class: 'switch' }));
const segs = (a, cur, f, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, a.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': v === cur, onclick: () => f(v) }, n)));

// 브라우저가 화면 전체를 확대하거나 밀어 올려 도구바가 사라지는 일을 막는다
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
const settle = () => { if (scrollX || scrollY) scrollTo(0, 0); for (const e of [document.documentElement, document.body, $('#vwrap'), $('#reader')]) if (e && (e.scrollTop || e.scrollLeft)) e.scrollTop = e.scrollLeft = 0; };
document.addEventListener('focusout', () => setTimeout(() => { if (!/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) settle(); }, 60));

// 글에 맞춰 칸 높이를 늘인다
function grow(e) { if (!e) return; const k = +e.dataset.k || 1; e.style.height = 'auto'; if (e.scrollHeight) { e.style.height = e.scrollHeight + 'px'; if (k < 1) e.style.marginBottom = e.offsetHeight * (k - 1) + 'px'; } }
// 아이폰은 16px보다 작은 칸을 누르면 화면을 확대한다. 쓰는 동안 16px로 두되 그만큼 줄여 그려, 보이는 크기와 자리는 그대로다
document.addEventListener('focusin', e => fit16(e.target));
function fit16(e) {
  const R = document.documentElement; if (!R.classList.contains('ios') || !e.matches('input,textarea') || e.dataset.k || e.closest('.memo,.tx,.tbox')) return;
  const old = e.style.cssText, tall = e.tagName === 'TEXTAREA' && e.style.height; R.classList.remove('ios'); if (tall) grow(e); const c = getComputedStyle(e), k = parseFloat(c.fontSize) / 16, W = e.offsetWidth, H = e.offsetHeight, px = n => parseFloat(c[n]) || 0, s = { fontSize: '16px', transform: `scale(${k})`, transformOrigin: '0 0', maxWidth: 'none', width: W / k + 'px', height: H / k + 'px', marginRight: px('marginRight') + W - W / k + 'px', marginBottom: px('marginBottom') + H - H / k + 'px' };
  for (const n of ['minHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']) s[n] = px(n) / k + 'px';
  if (W) { Object.assign(e.style, k < 1 ? s : { fontSize: k * 16 + 'px' }); e.dataset.k = Math.min(k, 1); if (tall) grow(e); const un = () => { e.removeEventListener('focusout', un); delete e.refit; e.style.cssText = old; delete e.dataset.k; if (tall) grow(e); }; e.addEventListener('focusout', un); e.refit = () => { un(); fit16(e); }; } R.classList.add('ios');
}

if (self !== top && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) document.documentElement.classList.add('ios');

const pref = {
  get(k, d) { try { const v = localStorage.getItem('yb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('yb.' + k, JSON.stringify(v)); } catch { /* 저장소가 막힌 브라우저 */ } },
};
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('복사했습니다'); }
  catch { modal('직접 복사하기', h('textarea', { class: 'full', readOnly: true, rows: 10, value: t, onfocus: e => e.target.select() })); }
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
