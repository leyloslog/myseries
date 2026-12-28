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
  fold: 'M4 4h16M4 20h16M12 3v6M9 7l3 3 3-3M12 21v-6M9 17l3-3 3 3M4 12h16', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-4', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 000 10h4',
  panel: 'M4 5h16v14H4zM14 5v14', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4',
  left: 'M9 4h11v16H9zM9 4H4v16h5M4 9h5M4 13h5', right: 'M15 4H4v16h11zM15 4h5v16h-5M15 9h5M15 13h5', finger: 'M9 12V5a1.500 1.500 0 013 0v6l5 1.500c1.500.5 2 1.500 1.700 3L18 20H10l-4-5c-1-1.500.5-2.500 1.500-1.700z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2 2M16.400 16.400l2 2M18.400 5.600l-2 2M7.600 16.400l-2 2',
  menu: 'M4 7h16M4 12h16M4 17h16', go: 'M7 17L17 7M9 7h8v8', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', page: 'M6 3h12v18H6zM12 9v6M9 12h6',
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
function menu(at, items) {
  $('.menu')?.remove();
  const m = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map(i => i === '-' ? h('hr') :
    h('button', { type: 'button', role: 'menuitem', class: i.danger ? 'dangertext' : '', onclick: () => { m.remove(); i.do(); } }, i.on != null ? h('b', { class: 'tick' }, i.on ? '✓' : '') : null, i.label)));
  document.body.append(m);
  const r = at.getBoundingClientRect();
  m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = clamp(r.bottom + 6, 8, innerHeight - m.offsetHeight - 8) + 'px';
  setTimeout(() => addEventListener('pointerdown', function f(e) { if (!m.contains(e.target)) m.remove(); if (!m.isConnected) removeEventListener('pointerdown', f, true); }, true));
}
const pref = {
  get(k, d) { try { const v = localStorage.getItem('yb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('yb.' + k, JSON.stringify(v)); } catch { /* 저장소가 막힌 브라우저 */ } },
};
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('복사했습니다'); }
  catch { modal('직접 복사하기', h('textarea', { class: 'full', readOnly: true, rows: 10, value: t, onfocus: e => e.target.select() })); }
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
