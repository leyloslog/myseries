'use strict';
// 프로토콜의 글을 읽는다: 걸리는 시간 찾기, 시료 수만큼 양 늘리기, 붙여넣은 글을 단계로 나누기
const Steps = (() => {
  const U = [[/^(?:시간|h|hrs?|hours?|時間|小时|小時)$/i, 3600], [/^(?:분|m|mins?|minutes?|分|分钟|分鐘)$/i, 60], [/^(?:초|s|secs?|seconds?|秒)$/i, 1]];
  const T = /(\d+(?:\.\d+)?)(?:\s*[-~–]\s*\d+(?:\.\d+)?)?\s*(시간|時間|小时|小時|分钟|分鐘|hours?|hrs?|h|minutes?|mins?|분(?!의|할|량|석)|分(?![之の])|초|秒|seconds?|secs?|s)(?![a-z])/gi;
  /** 글에 적힌 시간들: [{ t 적힌 그대로, s 초 }]. ‘1시간 30분’은 하나로 합치고, ‘5~10분’은 짧은 쪽으로 센다 */
  function times(text) {
    const out = []; let end = -9; for (const m of String(text || '').matchAll(T)) { const s = +m[1] * (U.find(([r]) => r.test(m[2]))?.[1] || 0), l = out.at(-1); if (!s) continue; if (l && m.index - end <= 1 && l.u > s / +m[1]) { l.s += s; l.t = text.slice(l.i, m.index + m[0].length); l.u = s / +m[1]; } else out.push({ i: m.index, t: m[0], s, u: s / +m[1] }); end = m.index + m[0].length; } return out.map(({ t, s }) => ({ t, s }));
  }
  const A = /(^|[^\d.\/])(\d+(?:\.\d+)?)(\s*)([μµu]L|mL|L|[nμµu]g|mg|kg|g|[pnμµu]?mol|units?|U|개|장|알|個|个|枚)(?![a-zA-Z\/]|\s*\/)/g, num = v => String(+(+v.toPrecision(4)).toFixed(3));
  /** 양만 k배로. ‘10 ng/μL’ 같은 농도와 ‘0.5 mL 튜브’의 이름은 농도만 가려낸다 */
  const scale = (text, k) => k === 1 ? text : String(text || '').replace(A, (m, a, v, sp, u) => `${a}${/[개장알個个枚]/.test(u) ? Math.ceil(v * k - 1e-9) : num(v * k)}${sp}${u}`), scales = text => new RegExp(A.source).test(text || '');
  const MARK = /^\s*(?:(?:step|단계|手順|步骤|步驟)\s*\d{1,2}\s*[:.)]?|\d{1,2}\s*단계\s*[:.)]?|\(?\d{1,2}[.)](?!\d)|[①-⑳]|[-•*·▪◦])\s*/i;
  /** 붙여넣은 글 → 단계들. 번호나 점이 있으면 그대로, 없으면 줄이나 문장으로 나눈다 */
  function split(text) {
    const l = String(text || '').replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean); if (!l.length) return []; const glue = (a, b) => /-$/.test(a) && /^[a-z]/.test(b) ? a.slice(0, -1) + b : a + ' ' + b;
    if (l.filter(x => MARK.test(x)).length > 1) { const o = []; for (const x of l) if (MARK.test(x)) o.push(x.replace(MARK, '')); else if (o.length) o[o.length - 1] = glue(o.at(-1), x); else o.push(x); return o.map(x => x.trim()).filter(Boolean); }
    const done = l.filter(x => /[.!?。]$|[다요음함]$/.test(x)).length; if (l.length > 1 && (done >= l.length * .7 || l.every(x => x.length < 45))) return l;
    return l.reduce(glue).split(/(?<=[^\d.\s][.!?。]|[)\d°C][.。])\s*(?<=[\s。])(?=[^\sa-z])/).reduce((o, x) => { x = x.trim(); if (!x) return o; if (o.length && /(?:^|[\s(])(?:approx|e\.g|i\.e|Fig|No|vs|ca|cat|vol|temp|Dr)\.$/i.test(o.at(-1))) o[o.length - 1] += ' ' + x; else o.push(x); return o; }, []);
  }
  return { times, scale, scales, split };
})();
if (typeof module !== 'undefined') module.exports = Steps;
