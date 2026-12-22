/* 모범 답안을 한 단계씩 풀어 읽는 해설 생성기.
   첫 칸(고급 필터는 첫 데이터 행) 기준으로 안쪽 계산부터 차례로, 무엇을 하는지 말로 풀고 실제 값을 넣어 보여준다. */
(function (root) {
  'use strict';
  const K = root.KHEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);

  function cellOf(a1) { const m = /([A-Z]+)(\d+)/.exec(a1); return { r: +m[2] - 1, c: K.colToNum(m[1]) }; }
  function rangeOf(t) { const [a, b] = t.split(':'); const A = cellOf(a), B = b ? cellOf(b) : A; return { r1: A.r, c1: A.c, r2: B.r, c2: B.c }; }
  function headRowFor(data, r) {
    let h = 0;
    for (let i = 1; i < r; i++) if (!data[i] || !data[i].length) h = i + 1;
    return h;
  }
  function show(v, fmt) {
    if (v && v.all) {
      const flat = [].concat(...v.all).map(x => x === null || x === undefined ? '' : K.display(x));
      return '{' + (flat.length > 10 ? flat.slice(0, 10).join(', ') + ', …' : flat.join(', ')) + '}';
    }
    const s = K.display(v.value, fmt);
    return s === '' ? '(빈칸)' : typeof v.value === 'string' ? '"' + s + '"' : s;
  }
  let OFF = { dr: 0, dc: 0 };
  function unparse(n) {
    if (!n) return '';
    switch (n.k) {
      case 'num': return String(n.v);
      case 'str': return '"' + n.v + '"';
      case 'bool': return n.v ? 'TRUE' : 'FALSE';
      case 'err': return String(n.v);
      case 'ref': return K.toA1(n.absR ? n.row : n.row + OFF.dr, n.absC ? n.col : n.col + OFF.dc, n.absR, n.absC);
      case 'range': return unparse(n.a) + ':' + unparse(n.b);
      case 'name': return n.v;
      case 'empty': return '';
      case 'neg': return '-' + unparse(n.a);
      case 'pct': return unparse(n.a) + '%';
      case 'paren': return '(' + unparse(n.a) + ')';
      case 'bin': return unparse(n.a) + n.op + unparse(n.b);
      case 'fn': return n.name + '(' + n.args.map(unparse).join(',') + ')';
      default: return '';
    }
  }
  const ORD = ['', '첫째', '둘째', '셋째', '넷째'];
  // "을(를)" 같은 겹조사를 앞 글자 받침에 맞춰 하나로 고른다
  const NUMB = { '0': 1, '1': 1, '2': 0, '3': 1, '4': 0, '5': 0, '6': 1, '7': 1, '8': 1, '9': 0 };
  const CIRB = { '①': 1, '②': 0, '③': 1, '④': 0, '⑤': 0, '⑥': 1, '⑦': 1, '⑧': 1, '⑨': 0, '⑩': 1, '⑪': 1, '⑫': 0 };
  function batchim(ch) {
    if (/[가-힣]/.test(ch)) return (ch.charCodeAt(0) - 0xAC00) % 28 !== 0;
    if (ch in NUMB) return !!NUMB[ch];
    if (ch in CIRB) return !!CIRB[ch];
    if (/[LMNR]/i.test(ch)) return true;
    return false;
  }
  function josa(s) {
    return s.replace(/(을\(를\)|이\(가\)|와\(과\)|은\(는\)|\(으\)로)/g, (m, j, off) => {
      let i = off - 1;
      // 괄호 안 주소 "필기(D2)"는 괄호 앞 이름으로 읽는다
      if (s[i] === ')') { let d = 0; for (; i >= 0; i--) { if (s[i] === ')') d++; else if (s[i] === '(') { d--; if (d === 0) { i--; break; } } } }
      while (i >= 0 && /["'\s]/.test(s[i])) i--;
      const b = i >= 0 && batchim(s[i]);
      const ch = s[i];
      if (j === '(으)로') return b && !(ch && /[가-힣]/.test(ch) && (ch.charCodeAt(0) - 0xAC00) % 28 === 8) ? '으로' : '로';
      return { '을(를)': b ? '을' : '를', '이(가)': b ? '이' : '가', '와(과)': b ? '과' : '와', '은(는)': b ? '은' : '는' }[j];
    });
  }
  const DIG = n => n > 0 ? `소수 ${ORD[n] || n + '째'} 자리까지` : n === 0 ? '정수로' : `${['', '십', '백', '천', '만'][-n] || 10 ** -n}의 자리까지`;
  const CMP = { '>=': ' 이상인가', '>': '보다 큰가', '<=': ' 이하인가', '<': '보다 작은가', '=': '와(과) 같은가', '<>': '와(과) 다른가' };
  // 비교 결과를 말로: [TRUE일 때, FALSE일 때]
  const CMPW = { '>=': [' 이상', ' 미만'], '>': '보다 큼|이하'.split('|').map((s, i) => i ? ' ' + s : s), '<=': [' 이하', '보다 큼'], '<': [' 미만', ' 이상'], '=': ['와(과) 같음', '와(과) 다름'], '<>': ['와(과) 다름', '와(과) 같음'] };
  const ARRW = { '>=': ' 이상인', '>': '보다 큰', '<=': ' 이하인', '<': ' 미만인', '=': '와(과) 같은', '<>': '와(과) 다른' };
  const ARI = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' };

  // a: 인수를 사람이 읽는 말로, n: 인수 노드, v: 인수 값(첫 칸 기준)
  const DESC = {
    ROUND: (a, n, v) => `${a[0]}을(를) ${DIG(v[1])} 반올림`,
    ROUNDUP: (a, n, v) => `${a[0]}을(를) ${DIG(v[1])} 올림`,
    ROUNDDOWN: (a, n, v) => `${a[0]}을(를) ${DIG(v[1])} 내림`,
    INT: a => `${a[0]}의 소수점 아래를 버림`,
    ABS: a => `${a[0]}의 부호를 떼어 양수로 만듦`,
    MOD: a => `${a[0]}을(를) ${a[1]}(으)로 나눈 나머지`,
    SUM: a => `${a.join(', ')}의 합계`,
    AVERAGE: a => `${a.join(', ')}의 평균`,
    MAX: a => `${a.join(', ')} 중 가장 큰 값`,
    MIN: a => `${a.join(', ')} 중 가장 작은 값`,
    LARGE: a => `${a[0]}에서 ${a[1]}번째로 큰 값`,
    IF: a => a.length < 2 ? '참일 때 값이 빠졌어요' : `${a[0]}이(가) 참(TRUE)이면 ${a[1]}, 거짓이면 ${a[2] || 'FALSE'}`,
    IFERROR: a => `${a[0]}이(가) 오류이면 ${a[1]}, 아니면 그 값을 그대로 씀`,
    IFS: a => { const out = []; for (let i = 0; i + 1 < a.length; i += 2) out.push(`${a[i]} → ${a[i + 1]}`); return `앞에서부터 확인해 처음 참인 조건의 값을 고름: ${out.join(' / ')}`; },
    SWITCH: a => { const out = []; for (let i = 1; i + 1 < a.length; i += 2) out.push(`${a[i]} → ${a[i + 1]}`); return `${a[0]}의 값에 따라 고름: ${out.join(' / ')}${a.length % 2 === 0 ? ' / 그 밖 → ' + a[a.length - 1] : ''}`; },
    AND: a => `${a.join(', ')}이(가) 모두 참인가`,
    OR: a => `${a.join(', ')} 중 하나라도 참인가`,
    COUNTIF: a => `${a[0]}에서 ${a[1]} 조건에 맞는 칸의 개수`,
    COUNTIFS: a => { const c = []; for (let i = 0; i + 1 < a.length; i += 2) c.push(`${a[i]}이(가) ${a[i + 1]}`); return `${c.join(' 그리고 ')}인 행의 개수`; },
    AVERAGEIF: a => `${a[0]}이(가) ${a[1]}인 행의 ${a[2]} 평균`,
    SUMIF: a => `${a[0]}이(가) ${a[1]}인 행의 ${a[2]} 합계`,
    SUMIFS: a => { const c = []; for (let i = 1; i + 1 < a.length; i += 2) c.push(`${a[i]}이(가) ${a[i + 1]}`); return `${c.join(' 그리고 ')}인 행의 ${a[0]} 합계`; },
    AVERAGEIFS: a => { const c = []; for (let i = 1; i + 1 < a.length; i += 2) c.push(`${a[i]}이(가) ${a[i + 1]}`); return `${c.join(' 그리고 ')}인 행의 ${a[0]} 평균`; },
    SUMPRODUCT: a => `${a.join(', ')}을(를) 같은 자리끼리 곱해서 모두 더함`,
    VLOOKUP: (a, n, v) => `${a[0]}을(를) ${a[1]}의 첫 열에서 ${v[3] === 0 || v[3] === false ? '정확히 같은 값으로' : '구간(근사값)으로'} 찾아, 그 행의 ${a[2]}번째 열 값을 가져옴`,
    HLOOKUP: (a, n, v) => `${a[0]}을(를) ${a[1]}의 첫 행에서 ${v[3] === 0 || v[3] === false ? '정확히 같은 값으로' : '구간(근사값)으로'} 찾아, 그 열의 ${a[2]}번째 행 값을 가져옴`,
    INDEX: a => `${a[0]}에서 ${a[1]}번째 행${a[2] ? `, ${a[2]}번째 열` : ''}의 값을 꺼냄`,
    MATCH: (a, n, v) => `${a[0]}이(가) ${a[1]}에서 몇 번째에 있는지 (${v[2] === 0 ? '정확히 일치' : '근사값'})`,
    'RANK.EQ': (a, n, v) => `${a[0]}이(가) ${a[1]} 안에서 ${v[2] ? '작은 값부터' : '큰 값부터'} 몇 등인지`,
    CHOOSE: a => `${a[0]}번째 값을 고름 (${a.slice(1).map((x, i) => `${i + 1}→${x}`).join(', ')})`,
    WEEKDAY: a => `${a[0]}의 요일 번호 (일요일=1, 월요일=2, … 토요일=7)`,
    DATE: a => `${a[0]}년 ${a[1]}월 ${a[2]}일 날짜를 만듦`,
    YEAR: a => `${a[0]}의 연도`,
    MONTH: a => `${a[0]}의 월`,
    DAY: a => `${a[0]}의 일`,
    TEXT: a => `${a[0]}을(를) ${a[1]} 모양의 글자로 바꿈`,
    COUNT: a => `${a.join(', ')}에서 숫자인 칸의 개수`,
    EOMONTH: a => `${a[0]}에서 ${a[1]}개월 뒤 달의 마지막 날`,
    WORKDAY: a => `${a[0]}에서 주말을 빼고 ${a[1]}일(근무일) 뒤의 날짜`,
    LEFT: a => `${a[0]}의 왼쪽 ${a[1] || 1}글자`,
    RIGHT: a => `${a[0]}의 오른쪽 ${a[1] || 1}글자`,
    MID: a => `${a[0]}의 ${a[1]}번째 글자부터 ${a[2]}글자`,
    VALUE: a => `글자 ${a[0]}을(를) 숫자로 바꿈`,
    REPT: a => `${a[0]}을(를) ${a[1]}번 반복 (소수점은 버림)`,
    REPLACE: a => `${a[0]}의 ${a[1]}번째 글자부터 ${a[2]}글자를 ${a[3]}(으)로 바꿈`,
    ROW: a => a.length && a[0] ? `${a[0]}의 행 번호` : '이 수식이 있는 칸의 행 번호',
    FV: a => `월 이율 ${a[0]}, ${a[1]}개월 동안 매달 ${a[2]}씩 낼 때의 만기 금액`,
    PMT: a => `월 이율 ${a[0]}, ${a[1]}개월 동안 ${a[3] ? `목표 금액 ${a[3]}을(를) 모으려면` : `${a[2]}을(를) 갚으려면`} 매달 낼 금액`,
    DAVERAGE: a => `표 ${a[0]}에서 조건 ${a[2]}에 맞는 행의 ${a[1]} 평균`,
    DCOUNTA: a => `표 ${a[0]}에서 조건 ${a[2]}에 맞는 행 중 ${a[1]}이(가) 비어 있지 않은 개수`
  };

  function walk(p, src, at) {
    const ast = K.parse(src || p.solution), t = rangeOf(p.target), data = p.data;
    OFF = { dr: at ? at.dr : 0, dc: p.kind === 'af' ? 0 : at ? at.dc : 0 };
    const o = { row: t.r1, col: t.c1, dr: OFF.dr, dc: OFF.dc };
    const R = n => n.absR ? n.row : n.row + OFF.dr, C = n => n.absC ? n.col : n.col + OFF.dc;
    const steps = [], memo = new Map();
    const ev = n => { const r = K.evaluate(n, data, o); return { value: r.value, all: r.spilled ? r.all : null }; };
    const cellVal = (r, c) => { const v = data[r] && data[r][c]; return v === undefined || v === null ? '(빈칸)' : K.display(v, p.fmt && p.fmt[c]); };
    const CIR = no => '①②③④⑤⑥⑦⑧⑨⑩⑪⑫'[no - 1] || '(' + no + ')';
    // 뜻풀이용 이름: 값 없이 열 이름과 주소만
    function label(n) {
      if (n.k === 'paren') return label(n.a);
      if (memo.has(n)) return CIR(memo.get(n).no);
      if (n.k === 'ref') {
        const hr = headRowFor(data, R(n)), head = data[hr] && data[hr][C(n)];
        return head && hr !== R(n) ? `${head}(${unparse(n)})` : unparse(n);
      }
      if (n.k === 'range') {
        const hr = headRowFor(data, R(n.a)), h1 = data[hr] && data[hr][C(n.a)], h2 = data[hr] && data[hr][C(n.b)];
        const nm = C(n.a) === C(n.b) ? (h1 ? h1 + ' 열' : '') : (h1 && h2 && R(n.a) > hr ? `${h1}~${h2}` : '');
        return nm ? `${nm}(${unparse(n)})` : unparse(n);
      }
      if (n.k === 'empty') return '';
      return unparse(n);
    }
    // 계산 줄: 셀과 앞 단계 결과를 실제 값으로 바꿔 넣은 식
    function calc(n) {
      if (!n) return '';
      if (memo.has(n)) { const s = memo.get(n); return s.val.startsWith('{') ? CIR(s.no) : s.val; }
      switch (n.k) {
        case 'paren': return '(' + calc(n.a) + ')';
        case 'ref': { const v = data[R(n)] && data[R(n)][C(n)]; return v === undefined || v === null ? '(빈칸)' : typeof v === 'string' ? '"' + v + '"' : K.display(v, p.fmt && p.fmt[C(n)]); }
        case 'range': return unparse(n);
        case 'fn': return n.name + '(' + n.args.map(calc).join(', ') + ')';
        case 'bin': return calc(n.a) + ' ' + (ARI[n.op] || n.op) + ' ' + calc(n.b);
        case 'neg': return '−' + calc(n.a);
        default: return unparse(n);
      }
    }
    function numOf(n) { try { const v = ev(n).value; return typeof v === 'number' ? v : v === true ? 1 : v === false ? 0 : v; } catch (e) { return null; } }
    function visit(n, top) {
      if (!n || typeof n !== 'object') return;
      if (n.k === 'paren') { visit(n.a, top); if (memo.has(n.a)) memo.set(n, memo.get(n.a)); return; }
      ['a', 'b'].forEach(k => { if (n.k !== 'range') visit(n[k]); });
      (n.args || []).forEach(x => visit(x));
      if (n.k === 'pct') return;
      if (!(n.k === 'fn' || n.k === 'bin' || n.k === 'neg')) return;
      if (n.k === 'bin' && ARI[n.op]) { const constOnly = x => x.k === 'num' || (x.k === 'paren' && constOnly(x.a)); if (constOnly(n.a) && constOnly(n.b)) return; }
      let val; try { val = show(ev(n), top ? p.tfmt : undefined); } catch (e) { return; }
      const isArr = val.startsWith('{');
      // 값까지 붙인 이름: 필기(D2) 78, ③ 71.5
      const vl = x => {
        const y = x.k === 'paren' ? x.a : x;
        if (y.k === 'num' || y.k === 'str' || y.k === 'bool') return unparse(y);
        if (y.k === 'range') return label(y);
        const c = calc(y);
        return c === label(y) || c.startsWith('{') || /^[①-⑫]$/.test(c) ? label(y) : `${label(y)} ${c}`;
      };
      let desc = null;
      if (n.k === 'fn' && (n.name === 'AND' || n.name === 'OR') && !isArr) {
        const a = n.args.map(label).join(', ');
        const T = val === 'TRUE';
        const er = K.isErr(ev(n).value);
        desc = er ? '계산할 수 없는 값이 섞여 오류' : n.name === 'AND' ? (T ? `${a}이(가) 모두 TRUE` : `${a} 중 FALSE가 있음`) : (T ? `${a} 중 TRUE가 있음` : `${a}이(가) 모두 FALSE`);
      } else if (n.k === 'fn' && n.name === 'IF' && !isArr && n.args.length >= 2) {
        const c = calc(n.args[0]), T = numOf(n.args[0]);
        const tv = !(T === false || T === 0 || T === null);
        desc = `${label(n.args[0])}이(가) ${tv ? 'TRUE' : 'FALSE'}라서 ${tv ? '두 번째' : '세 번째'} 값 ${tv ? calc(n.args[1]) : (n.args[2] ? calc(n.args[2]) : 'FALSE')}을(를) 고름`;
      } else if (n.k === 'fn' && n.name === 'IF' && isArr) {
        desc = `${label(n.args[0])}에서 TRUE(1)인 자리만 ${label(n.args[1])} 값을 남기고, 나머지 자리는 ${n.args[2] ? label(n.args[2]) : 'FALSE'}`;
      } else if (n.k === 'fn' && ['AVERAGE', 'SUM', 'MAX', 'MIN', 'LARGE'].includes(n.name) && n.args[0] && memo.has(n.args[0]) && memo.get(n.args[0]).val.startsWith('{')) {
        const a = n.args.map(label);
        desc = DESC[n.name](a, n.args, []) + ' (FALSE는 빼고 숫자만 계산)';
      } else if (n.k === 'fn' && n.name === 'IFERROR' && !isArr) {
        const r0 = ev(n.args[0]).value;
        desc = K.isErr(r0) ? `${label(n.args[0])}이(가) 오류(${r0.code})라서 대신 ${calc(n.args[1])}을(를) 씀` : `${label(n.args[0])}은(는) 오류가 아니라서 그대로 씀`;
      } else if (n.k === 'fn' && n.name === 'IFS' && !isArr) {
        let k = -1; for (let i = 0; i + 1 < n.args.length; i += 2) { const t = numOf(n.args[i]); if (!(t === false || t === 0 || t === null)) { k = i; break; } }
        desc = k < 0 ? '참인 조건이 없음' : `앞에서부터 보면 처음 TRUE인 조건은 ${k / 2 + 1}번째(${label(n.args[k])}) → ${calc(n.args[k + 1])}`;
      } else if (n.k === 'fn') {
        const a = n.args.map(label), v = n.args.map(x => (x.k === 'empty' ? null : numOf(x)));
        desc = DESC[n.name] ? DESC[n.name](a, n.args, v) : n.name;
      } else if (n.k === 'bin' && CMP[n.op]) {
        if (isArr) desc = `${label(n.a)}의 각 칸이 ${vl(n.b)}${ARRW[n.op]}지 TRUE/FALSE로 표시`;
        else { const T = val === 'TRUE'; desc = `${vl(n.a)}은(는) ${vl(n.b)}${CMPW[n.op][T ? 0 : 1]}`; }
      }
      else if (n.k === 'bin' && n.op === '&') desc = `${label(n.a)}와(과) ${label(n.b)}을(를) 이어 붙임`;
      else if (n.k === 'bin' && ARI[n.op]) desc = `${label(n.a)} ${ARI[n.op]} ${label(n.b)}`;
      else if (n.k === 'neg') desc = `${label(n.a)}에 −를 붙임`;
      else return;
      const s = { no: steps.length + 1, src: unparse(n), calc: calc(n), desc: josa(desc), val };
      steps.push(s); memo.set(n, s);
    }
    visit(ast, true);
    if (!steps.length) {
      const root = ast.k === 'paren' ? ast.a : ast;
      let val; try { val = show({ value: ev(root).value }, p.tfmt); } catch (e) { val = ''; }
      const desc = root.k === 'range' ? `${label(root)} 범위를 계산 없이 그대로 씀. 이러면 함수로 처리되지 않고 칸 값만 들어가요` : root.k === 'ref' ? `${label(root)} 칸 값을 그대로 가져옴` : `${label(root)}을(를) 그대로 씀`;
      steps.push({ no: 1, src: unparse(root), calc: unparse(root), desc: josa(desc), val });
    }
    const where = p.kind === 'af' ? `${t.r1 + OFF.dr + 1}행` : K.toA1(t.r1 + OFF.dr, t.c1 + OFF.dc);
    const final = steps.length ? steps[steps.length - 1].val : '';
    const multi = p.target.includes(':');
    let end;
    const jv = v => josa(v + '이(가)');
    if (p.kind === 'cf') end = `결과가 ${final}이므로 ${where} 칸은 ${final === 'TRUE' ? '서식이 적용돼요' : '서식이 적용되지 않아요'}. 범위의 다른 칸도 같은 규칙으로 판단해요.`;
    else if (p.kind === 'af') end = `결과가 ${final}이므로 ${where}은(는) ${final === 'TRUE' ? '추출돼요' : '추출되지 않아요'}. 엑셀이 이 조건을 아래 행마다 한 칸씩 옮겨 가며 확인해요.`;
    else end = `그래서 ${where}의 결과는 ${final}.` + (multi ? ` 나머지 칸도 수식을 채우면 같은 순서로 계산돼요.` : '');
    return { where, steps, final, end };
  }
  const api = { walk, unparse, josa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KHWalk = api;
})(typeof window !== 'undefined' ? window : globalThis);
