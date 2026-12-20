/* 셀코치 조각 모드: 모범 답안 수식을 자동으로 조각내고, 규칙으로 오답 조각을 섞는다.
   - 조각은 엔진의 토큰 분리(KHEngine.tokenize)를 그대로 써서, 조각을 순서대로 이으면 모범 답안과 같은 수식이 된다
   - 단위: 함수 이름+여는 괄호, 참조/범위, 상수, 연산자, 쉼표, 닫는 괄호 → 많으면 이웃끼리 묶어 14개 이하로
   - 오답 조각(2~4개): $ 고정/해제, 비슷한 함수, 옆 열 참조
   - 오답 조각이 하나라도 들어가면 화면이 값과 상관없이 정답으로 치지 않는다 (값이 같은 함정도 '지정 함수' 연습용으로 둔다)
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
  const QUOTE_REF = new Set(['countif-concat', 'above-avg', 'rank-group']); // 68, 22, 44번
  const EXACT = new Set(['bonus', 'top-name', 'hlookup', 'index-match2', 'vlookup-pay', 'vlookup-iferror', 'index-2d']); // 10, 13, 23, 41, 46, 47, 51번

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
  // 오답 조각 후보: [{ t, why }]
  function decoys(pieces, rnd) {
    const have = new Set(pieces.map(p => p.text)), main = [];
    const add = (t, w) => { if (t && !have.has(t) && !main.some(d => d.t === t)) main.push({ t, why: w }); };
    const fns = [], refs = [];
    pieces.forEach(p => { const f = /^([A-Z][A-Z0-9.]*)\(/.exec(p.text); if (f && SIMILAR[f[1]]) fns.push([p.text, f[1]]); if (REF.test(p.text)) refs.push(p.text); });
    const flip = t => { const m = REF.exec(t), abs = m[1] || m[3]; return [t.replace(new RegExp(REF.source, 'g'), (all, c1, col, r1, row) => abs ? col + row : '$' + col + '$' + row), abs ? '아래로 복사하면 범위가 한 칸씩 밀려요. $로 고정해야 해요.' : '$로 고정하면 아래로 복사해도 늘 같은 칸만 봐요. 이 주소는 고정하지 않아야 해요.']; };
    const COLWHY = '엉뚱한 열을 가리켜요. 표의 열 이름(1행)을 다시 보세요.';
    // 열 옮기기: 조각 안의 모든 참조(범위면 양쪽 끝)를 같은 방향으로 한 칸
    const shift = (t, d) => { const cols = [...t.matchAll(new RegExp(REF.source, 'g'))].map(m => colNum(m[2])); if (d < 0 && cols.some(n => n <= 1)) return null; return t.replace(new RegExp(REF.source, 'g'), (all, c1, col, r1, row) => c1 + colName(colNum(col) + d) + r1 + row); };
    // 비슷한 함수
    shuffle(fns, rnd).slice(0, 2).forEach(([t, f]) => { const alt = SIMILAR[f][Math.floor(rnd() * SIMILAR[f].length)]; add(t.replace(f + '(', alt + '('), fnWhy(alt, f)); });
    // $ 고정/해제 (조각 하나)
    shuffle(refs.slice(), rnd).slice(0, 1).forEach(t => { const [x, w] = flip(t); add(x, w); });
    // 옆 열 참조 (조각 하나)
    shuffle(refs.slice(), rnd).slice(0, 1).forEach(t => { const n = colNum(REF.exec(t)[2]); const d = n > 1 && rnd() < 0.5 ? -1 : 1; add(shift(t, d) || shift(t, 1), COLWHY); });
    // 비교 기호, 찾기 방식, 연산자 바꾸기
    const SWAP = [[/>=/, '>', '이상(>=)과 초과(>)는 달라요. 문제 문장을 다시 보세요.'], [/<=/, '<', '이하(<=)와 미만(<)은 달라요. 문제 문장을 다시 보세요.'], [/,0\)?$/, m => m.replace('0', '1'), '정확히 일치하는 값을 찾을 때는 0(FALSE), 구간으로 찾을 때는 1(TRUE)이에요.'], [/FALSE/, 'TRUE', '정확히 일치하는 값을 찾을 때는 FALSE(0), 구간으로 찾을 때는 TRUE(1)예요.'], [/^&$/, '+', '글자를 이어 붙일 때는 &를 써요. +는 숫자 더하기예요.'], [/^\/$/, '*', '계산 기호가 달라요. 나누기(/)가 맞아요.'], [/^\*$/, '+', '계산 기호가 달라요. 곱하기(*)가 맞아요.'], [/^-$/, '+', '계산 기호가 달라요. 빼기(-)가 맞아요.']];
    if (main.length < 2) for (const i of shuffle(pieces.map((_, k) => k), rnd)) for (const [re, to, w] of SWAP) if (main.length < 2 && re.test(pieces[i].text)) add(pieces[i].text.replace(re, to), w);
    const mixed = t => [t.replace(new RegExp(REF.source, 'g'), (all, c1, col, r1, row) => col + '$' + row), '$ 위치가 달라요. 열 앞의 $는 열을, 행 앞의 $는 행을 고정해요.'];
    if (main.length < 2) refs.forEach(r => { if (main.length < 2) add(...mixed(r)); });
    return main.slice(0, 4);
  }
  function colNum(col) { return col.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0); }
  function colName(n) { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
  // 비슷한 함수를 골랐을 때의 이유
  function fnWhy(alt, f) {
    const pair = { 'COUNTIF>COUNTIFS': '조건이 1개면 COUNTIF예요. COUNTIFS는 조건이 2개 이상일 때 써요.', 'COUNTIFS>COUNTIF': '조건이 2개 이상이면 COUNTIFS예요. COUNTIF는 조건을 1개만 넣어요.',
      'SUMIF>SUMIFS': '조건이 1개면 SUMIF예요. SUMIFS는 조건이 2개 이상일 때 써요.', 'SUMIFS>SUMIF': '조건이 2개 이상이면 SUMIFS예요. SUMIF는 조건을 1개만 넣어요.',
      'AVERAGEIF>AVERAGEIFS': '조건이 1개면 AVERAGEIF예요. AVERAGEIFS는 조건이 2개 이상일 때 써요.', 'AVERAGEIFS>AVERAGEIF': '조건이 2개 이상이면 AVERAGEIFS예요. AVERAGEIF는 조건을 1개만 넣어요.',
      'VLOOKUP>HLOOKUP': '찾을 값이 표의 첫 열(세로)에 있으면 VLOOKUP이에요. HLOOKUP은 첫 행(가로)에서 찾아요.', 'HLOOKUP>VLOOKUP': '찾을 값이 표의 첫 행(가로)에 있으면 HLOOKUP이에요. VLOOKUP은 첫 열(세로)에서 찾아요.' };
    const fam = { ROUND: '반올림', ROUNDUP: '올림', ROUNDDOWN: '내림', MAX: '가장 큰 값', MIN: '가장 작은 값', LARGE: 'k번째로 큰 값', SMALL: 'k번째로 작은 값', LEFT: '왼쪽부터 글자', RIGHT: '오른쪽부터 글자', AND: '조건이 모두 참일 때 참', OR: '조건 중 하나만 참이어도 참', COUNT: '숫자만 세기', COUNTA: '비어 있지 않은 칸 세기', DCOUNT: '숫자만 세기', DCOUNTA: '비어 있지 않은 칸 세기', EDATE: '몇 달 뒤 같은 날', EOMONTH: '몇 달 뒤 그 달의 마지막 날', INT: '작거나 같은 정수로 내림', TRUNC: '소수점 아래 버림', FIND: '대소문자를 구분해 찾기', SEARCH: '대소문자 구분 없이 찾기', REPLACE: '위치로 바꾸기', SUBSTITUTE: '글자를 찾아 바꾸기' };
    if (pair[f + '>' + alt]) return pair[f + '>' + alt];
    if (fam[f] && fam[alt]) return `${alt}: ${fam[alt]}, ${f}: ${fam[f]}. 여기에는 ${f} 함수를 써요.`;
    return `${alt} 말고 ${f} 함수를 써요.`;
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
    // 흔한 실수 조각 (정한 문제에만, 예시 표에서 값이 달라지는 것을 확인함)
    const common = c => { if (answer.includes(c.t)) return; const k = wrong.findIndex(w => w.t === c.t); if (k >= 0) wrong.splice(k, 1); wrong.unshift(c); if (wrong.length > 4) wrong.pop(); };
    // ① 비교 기호와 셀(또는 계산)을 따옴표 안에 같이 넣기: ">="&D2 → ">=D2"
    if (QUOTE_REF.has(p.id)) for (let i = 0; i + 2 < answer.length; i++) {
      const op = /^"([<>=]{1,2})"$/.exec(answer[i]);
      if (!op || answer[i + 1] !== '&') continue;
      let inner = answer[i + 2], j = i + 2;
      if (/\($/.test(inner)) { let d = 1; while (d > 0 && ++j < answer.length) { inner += answer[j]; d += (answer[j].match(/\(/g) || []).length - (answer[j].match(/\)/g) || []).length; } if (d !== 0) break; }
      else if (!new RegExp('^' + REF.source + '$').test(inner)) break;
      const shown = inner.replace(/\$/g, ''), fn = /^([A-Z]+)\(/.exec(answer[0]);
      const what = /\($/.test(answer[i + 2]) ? `${shown}는 계산되지 않고 글자 그대로예요. 그 글자와 비교하게 돼서` : `${shown}는 셀이 아니라 글자예요. '${shown}'라는 글자와 비교하게 돼서`;
      common({ t: '"' + op[1] + inner + '"', why: `따옴표 안의 ${what} ${fn && /^COUNT/.test(fn[1]) ? '세는 개수가 0이 돼요' : '원하는 결과가 나오지 않아요'}. 비교 기호만 따옴표에 넣고 &로 이어 붙여요.` });
      break;
    }
    // ② 찾기 방식: 정확히 일치(0, FALSE) 대신 1, TRUE (생략해도 1, TRUE로 쳐요)
    if (EXACT.has(p.id)) {
      const k = answer.findIndex(t => /(^|,)(0|FALSE)\)*$/.test(t));
      if (k >= 0) common({ t: answer[k].replace(/(^|,)(0|FALSE)(\)*)$/, (m, a, b, c) => a + (b === '0' ? '1' : 'TRUE') + c), why: `여기는 정확히 일치하는 값을 찾아서 ${/FALSE/.test(answer[k]) ? 'FALSE를' : '0을'} 넣어요. 1(TRUE)이나 생략은 구간으로 찾기라서, ${/^[VH]LOOKUP/.test(answer[0]) || /^[VH]LOOKUP/.test(answer[1] || '') ? '표의 첫 ' + (/HLOOKUP/.test(answer.join('')) ? '행이' : '열이') : '찾는 범위가'} 오름차순이 아니면 엉뚱한 값이나 #N/A가 나와요.` });
    }
    const bank = shuffle(answer.map((t, i) => ({ t, ok: true, i })).concat(wrong.map(w => ({ t: w.t, ok: false, why: w.why }))), rnd);
    return { answer, wrong: wrong.map(w => w.t), bank, units: list.length };
  }
  const api = { make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KHPieces = api;
})(typeof window !== 'undefined' ? window : globalThis);
