/* 셀코치 조각 모드: 모범 답안 수식을 자동으로 조각내고, 규칙으로 오답 조각을 섞는다.
   - 조각은 엔진의 토큰 분리(KHEngine.tokenize)를 그대로 써서, 조각을 순서대로 이으면 모범 답안과 같은 수식이 된다
   - 단위: 함수 이름+여는 괄호, 참조/범위, 상수, 연산자, 쉼표, 닫는 괄호 → 많으면 이웃끼리 묶어 14개 이하로
   - 오답 조각(2~4개): $ 고정/해제, 비슷한 함수, 옆 열 참조
   - 채점은 화면이 기존 엔진 채점에 그대로 넣는다 (여기서는 조각만 만든다) */
(function (root) {
  'use strict';
  const MAX = 14, MAX_LEN = 16, LIMIT = 20;
  const SIMILAR = {
    ROUND: ['ROUNDUP', 'ROUNDDOWN'], ROUNDUP: ['ROUND', 'ROUNDDOWN'], ROUNDDOWN: ['ROUND', 'ROUNDUP'],
    COUNTIF: ['COUNTIFS'], COUNTIFS: ['COUNTIF'], SUMIF: ['SUMIFS'], SUMIFS: ['SUMIF'], AVERAGEIF: ['AVERAGEIFS'], AVERAGEIFS: ['AVERAGEIF'],
    VLOOKUP: ['HLOOKUP'], HLOOKUP: ['VLOOKUP'], MAX: ['MIN'], MIN: ['MAX'], LARGE: ['SMALL'], SMALL: ['LARGE'],
    LEFT: ['RIGHT'], RIGHT: ['LEFT'], AND: ['OR'], OR: ['AND'], FIND: ['SEARCH'], SEARCH: ['FIND'], COUNT: ['COUNTA'], COUNTA: ['COUNT'],
    DCOUNT: ['DCOUNTA'], DCOUNTA: ['DCOUNT'], EDATE: ['EOMONTH'], EOMONTH: ['EDATE'], REPLACE: ['SUBSTITUTE'], SUBSTITUTE: ['REPLACE'],
    INT: ['TRUNC'], TRUNC: ['INT'], SUM: ['SUMPRODUCT'], AVERAGE: ['MEDIAN'], RANK: ['RANK.EQ'], 'RANK.EQ': ['RANK.AVG'],
    DAY: ['DAYS'], WEEKDAY: ['WEEKNUM'], MONTH: ['YEAR'], YEAR: ['MONTH'], MATCH: ['INDEX'], INDEX: ['MATCH'], DSUM: ['DAVERAGE'], DAVERAGE: ['DSUM']
  };
  const REF = /(\$?)([A-Z]{1,3})(\$?)(\d+)/;

  // 정해진 순서로 섞기 (같은 문제는 늘 같은 순서)
  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; }; }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // 토큰마다 원문 조각(공백 제외)과 종류
  function units(K, src) {
    const s = src.replace(/^\s*=/, '');
    const toks = K.tokenize(s), out = [];
    for (let i = 0; i < toks.length; i++) {
      const end = i + 1 < toks.length ? toks[i + 1].p : s.length;
      out.push({ text: s.slice(toks[i].p, end).trim(), t: toks[i].t, v: toks[i].v });
    }
    // 참조:참조 → 범위 하나
    const m = [];
    for (let i = 0; i < out.length; i++) {
      if (out[i].t === 'ref' && out[i + 1] && out[i + 1].v === ':' && out[i + 2] && out[i + 2].t === 'ref') { m.push({ text: out[i].text + ':' + out[i + 2].text, t: 'ref' }); i += 2; }
      else m.push(out[i]);
    }
    return m.map(u => ({ text: u.text, k: u.t === 'fn' ? 'fn' : ['ref', 'num', 'str', 'bool', 'name', 'err'].includes(u.t) ? 'val' : u.v === ',' ? 'comma' : u.v === ')' ? 'close' : u.v === '(' ? 'open' : 'op' }));
  }
  // 이웃끼리 묶을 때의 비용 (작을수록 먼저 묶음)
  function cost(a, b) {
    const len = a.text.length + b.text.length; let c;
    if (a.k === 'close' && (b.k === 'close' || b.k === 'comma')) c = 1;
    else if ((a.k === 'comma' || a.k === 'op') && b.k === 'val') c = 2;
    else if (a.k === 'val' && b.k === 'close') c = 3;
    else if (a.k === 'open' && b.k === 'val') c = 3;
    else if (a.k === 'fn' && b.k === 'val') c = 4;
    else c = 6;
    return c * 100 + len + (len > MAX_LEN ? 10000 : 0);
  }
  function group(list) {
    const g = list.map(u => ({ text: u.text, k: u.k, n: 1 }));
    while (g.length > MAX) {
      let best = -1, bc = Infinity;
      for (let i = 0; i < g.length - 1; i++) { const c = cost(g[i], g[i + 1]); if (c < bc) { bc = c; best = i; } }
      const a = g[best], b = g[best + 1];
      // 묶인 조각의 종류: 앞이 여는 쪽이면 앞, 아니면 뒤를 따른다
      g.splice(best, 2, { text: a.text + b.text, k: a.k === 'fn' || a.k === 'open' ? a.k : b.k === 'close' ? 'close' : b.k, n: a.n + b.n });
    }
    return g;
  }
  // 오답 조각 후보
  function decoys(pieces, rnd) {
    const have = new Set(pieces.map(p => p.text)), out = [];
    const add = t => { if (t && !have.has(t) && !out.includes(t)) out.push(t); };
    const fns = [], refs = [];
    pieces.forEach(p => { const f = /^([A-Z][A-Z0-9.]*)\(/.exec(p.text); if (f && SIMILAR[f[1]]) fns.push([p.text, f[1]]); if (REF.test(p.text)) refs.push(p.text); });
    // 비슷한 함수
    shuffle(fns, rnd).slice(0, 2).forEach(([t, f]) => { const alt = SIMILAR[f][Math.floor(rnd() * SIMILAR[f].length)]; add(t.replace(f + '(', alt + '(')); });
    // $ 고정/해제 (조각 안의 첫 참조)
    shuffle(refs.slice(), rnd).slice(0, 1).forEach(t => {
      const m = REF.exec(t); if (!m) return;
      const abs = m[1] || m[3];
      const flip = s => s.replace(new RegExp(REF.source, 'g'), (all, c1, col, r1, row) => abs ? col + row : '$' + col + '$' + row);
      add(flip(t));
    });
    // 옆 열 참조
    shuffle(refs.slice(), rnd).slice(0, 1).forEach(t => {
      add(t.replace(REF, (all, c1, col, r1, row) => {
        const n = col.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0); const nn = n > 1 && rnd() < 0.5 ? n - 1 : n + 1;
        let s = '', x = nn; while (x > 0) { const r = (x - 1) % 26; s = String.fromCharCode(65 + r) + s; x = Math.floor((x - 1) / 26); }
        return c1 + s + r1 + row;
      }));
    });
    // 2개가 안 되면: 비교 기호, 찾기 방식, 연산자 바꾸기
    if (out.length < 2) {
      const SWAP = [[/>=/, '>'], [/<=/, '<'], [/,0\)?$/, m => m.replace('0', '1')], [/FALSE/, 'TRUE'], [/^&$/, '+'], [/^\/$/, '*'], [/^\*$/, '+'], [/^-$/, '+']];
      for (const p of shuffle(pieces.slice(), rnd)) { for (const [re, to] of SWAP) { if (out.length >= 2) break; if (re.test(p.text)) add(p.text.replace(re, to)); } }
    }
    if (out.length < 2) refs.forEach(t => { if (out.length < 2) add(t.replace(new RegExp(REF.source, 'g'), (all, c1, col, r1, row) => col + '$' + row)); });
    return out.slice(0, 4);
  }
  // 문제 하나의 조각. 조각 모드가 안 되면 { off: 이유 }
  function make(K, p) {
    if (p.kind === 'cf' || p.kind === 'af') return { off: p.kind === 'cf' ? '조건부 서식' : '고급 필터' };
    let list;
    try { list = units(K, p.solution); } catch (e) { return { off: '수식을 조각낼 수 없음' }; }
    const g = group(list);
    if (g.length > LIMIT || g.some(x => x.text.length > MAX_LEN + 6)) return { off: '수식이 너무 김' };
    const answer = g.map(x => x.text), rnd = seeded(p.id);
    const wrong = decoys(g, rnd);
    const bank = shuffle(answer.map((t, i) => ({ t, ok: true, i })).concat(wrong.map(t => ({ t, ok: false }))), rnd);
    return { answer, wrong, bank, units: list.length };
  }
  const api = { make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KHPieces = api;
})(typeof window !== 'undefined' ? window : globalThis);
