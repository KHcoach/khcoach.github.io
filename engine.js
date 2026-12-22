/* 컴활 실기 코치 - 수식 엔진
   엑셀 수식을 파싱하고, 시트 데이터 위에서 계산한다.
   - 상대/절대/혼합 참조와 채우기(행·열 이동) 지원
   - 배열 수식(SUM(IF(...)) 등) 지원: 연산자와 단일값 함수는 원소별로 계산
   - 컴활 1급 계산작업 출제 범위 함수 위주로 구현 */
(function (root) {
  'use strict';

  class XErr { constructor(code) { this.code = code; } toString() { return this.code; } }
  const E = {
    NA: new XErr('#N/A'), VALUE: new XErr('#VALUE!'), DIV0: new XErr('#DIV/0!'), REF: new XErr('#REF!'),
    NAME: new XErr('#NAME?'), NUM: new XErr('#NUM!'), NULL: new XErr('#NULL!')
  };
  const ERR_BY_CODE = {};
  Object.values(E).forEach(e => { ERR_BY_CODE[e.code] = e; });
  const isErr = v => v instanceof XErr;

  // 행렬 값(범위나 배열). ref가 있으면 시트의 실제 범위(0부터 시작하는 좌표)
  class M {
    constructor(v, ref) { this.v = v; this.ref = ref || null; }
    get h() { return this.v.length; }
    get w() { return this.v.length ? this.v[0].length : 0; }
  }
  const isM = v => v instanceof M;

  class FormulaSyntaxError extends Error {}

  // ---------- 좌표 ----------
  function colToNum(s) { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
  function numToCol(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function toA1(row, col, absR, absC) { return (absC ? '$' : '') + numToCol(col) + (absR ? '$' : '') + (row + 1); }

  // ---------- 토큰화 ----------
  const REF_RE = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)/;
  function tokenize(src) {
    const s = String(src);
    const out = [];
    let i = 0;
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s[i] === '=') i++;
    while (i < s.length) {
      const ch = s[i];
      const rest = s.slice(i);
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') {
        let j = i + 1, str = '';
        for (;;) {
          if (j >= s.length) throw new FormulaSyntaxError('큰따옴표(")가 닫히지 않았어요.');
          if (s[j] === '"') { if (s[j + 1] === '"') { str += '"'; j += 2; continue; } break; }
          str += s[j++];
        }
        out.push({ t: 'str', v: str, p: i }); i = j + 1; continue;
      }
      if (/[0-9.]/.test(ch)) {
        const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest);
        if (!m) throw new FormulaSyntaxError('숫자를 읽을 수 없어요: ' + rest.slice(0, 6));
        out.push({ t: 'num', v: parseFloat(m[0]), p: i }); i += m[0].length; continue;
      }
      if (ch === '#') {
        const m = /^#(N\/A|VALUE!|DIV\/0!|REF!|NAME\?|NUM!|NULL!)/i.exec(rest);
        if (!m) throw new FormulaSyntaxError('# 뒤의 오류값을 읽을 수 없어요.');
        out.push({ t: 'err', v: m[0].toUpperCase(), p: i }); i += m[0].length; continue;
      }
      if (ch === '$' || /[A-Za-z_]/.test(ch)) {
        const rm = REF_RE.exec(rest);
        if (rm) {
          const after = rest[rm[0].length];
          let k = i + rm[0].length; while (k < s.length && /\s/.test(s[k])) k++;
          if (!(after && /[A-Za-z0-9_.]/.test(after)) && s[k] !== '(') {
            out.push({ t: 'ref', absC: !!rm[1], col: colToNum(rm[2]), absR: !!rm[3], row: parseInt(rm[4], 10) - 1, p: i });
            i += rm[0].length; continue;
          }
        }
        let im = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
        // 사용자 정의 함수 이름(예: fn성과급)은 한글이 섞일 수 있다. 바로 뒤에 괄호가 올 때만 한글 포함 이름으로 읽는다
        const km = /^[A-Za-z_][A-Za-z0-9_.가-힣]*/.exec(rest);
        if (km && km[0] !== (im && im[0]) && /^\s*\(/.test(rest.slice(km[0].length))) im = km;
        if (!im) throw new FormulaSyntaxError('$ 다음에는 셀 주소가 와야 해요.');
        const name = im[0];
        let k = i + name.length; while (k < s.length && /\s/.test(s[k])) k++;
        if (s[k] === '(') { out.push({ t: 'fn', v: name.toUpperCase(), p: i }); i = k + 1; continue; }
        const up = name.toUpperCase();
        if (up === 'TRUE' || up === 'FALSE') { out.push({ t: 'bool', v: up === 'TRUE', p: i }); i += name.length; continue; }
        out.push({ t: 'name', v: name, p: i }); i += name.length; continue;
      }
      const two = s.substr(i, 2);
      if (two === '<=' || two === '>=' || two === '<>') { out.push({ t: 'op', v: two, p: i }); i += 2; continue; }
      if ('+-*/^&=<>%(),:{};'.includes(ch)) { out.push({ t: 'op', v: ch, p: i }); i++; continue; }
      if (/[가-힣]/.test(ch)) { const w = (/^[가-힣A-Za-z0-9]+/.exec(rest) || [rest.slice(0, 3)])[0]; throw new FormulaSyntaxError('글자 ' + w + '는 큰따옴표로 감싸야 해요. 예: "' + w + '"'); }
      throw new FormulaSyntaxError('알 수 없는 기호예요: ' + ch);
    }
    return out;
  }

  // ---------- 파서 ----------
  function parse(src) {
    const toks = tokenize(src);
    if (!toks.length) throw new FormulaSyntaxError('수식이 비어 있어요.');
    let pos = 0;
    const peek = () => toks[pos];
    const isOp = (v) => toks[pos] && toks[pos].t === 'op' && toks[pos].v === v;
    const expect = (v, msg) => { if (!isOp(v)) throw new FormulaSyntaxError(msg); pos++; };

    function pCompare() {
      let l = pConcat();
      while (peek() && peek().t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) {
        const op = toks[pos++].v; l = { k: 'bin', op, a: l, b: pConcat() };
      }
      return l;
    }
    function pConcat() { let l = pAdd(); while (isOp('&')) { pos++; l = { k: 'bin', op: '&', a: l, b: pAdd() }; } return l; }
    function pAdd() { let l = pMul(); while (isOp('+') || isOp('-')) { const op = toks[pos++].v; l = { k: 'bin', op, a: l, b: pMul() }; } return l; }
    function pMul() { let l = pPow(); while (isOp('*') || isOp('/')) { const op = toks[pos++].v; l = { k: 'bin', op, a: l, b: pPow() }; } return l; }
    function pPow() { let l = pPct(); while (isOp('^')) { pos++; l = { k: 'bin', op: '^', a: l, b: pPct() }; } return l; }
    function pPct() { let l = pUnary(); while (isOp('%')) { pos++; l = { k: 'pct', a: l }; } return l; }
    function pUnary() {
      if (isOp('-')) { pos++; return { k: 'neg', a: pUnary() }; }
      if (isOp('+')) { pos++; return pUnary(); }
      return pRange();
    }
    function pRange() {
      let l = pPrimary();
      while (isOp(':')) {
        pos++;
        const r = pPrimary();
        if (l.k !== 'ref' || r.k !== 'ref') throw new FormulaSyntaxError('콜론(:)은 A1:B5처럼 두 셀 주소 사이에만 쓸 수 있어요.');
        l = { k: 'range', a: l, b: r };
      }
      return l;
    }
    function pArray() {
      const rows = [[]];
      for (;;) {
        let neg = false;
        if (isOp('-')) { pos++; neg = true; }
        const t = toks[pos++];
        if (!t) throw new FormulaSyntaxError('중괄호 { } 가 닫히지 않았어요.');
        let v;
        if (t.t === 'num') v = neg ? -t.v : t.v;
        else if (t.t === 'str') v = t.v;
        else if (t.t === 'bool') v = t.v;
        else throw new FormulaSyntaxError('배열 상수 { } 안에는 숫자·문자·TRUE/FALSE만 쓸 수 있어요.');
        rows[rows.length - 1].push(v);
        if (isOp(',')) { pos++; continue; }
        if (isOp(';')) { pos++; rows.push([]); continue; }
        expect('}', '배열 상수 { } 가 올바르게 닫히지 않았어요.');
        break;
      }
      const w = rows[0].length;
      if (rows.some(r => r.length !== w)) throw new FormulaSyntaxError('배열 상수의 각 행 길이가 같아야 해요.');
      return { k: 'arr', v: rows };
    }
    function pPrimary() {
      const t = toks[pos];
      if (!t) throw new FormulaSyntaxError('수식이 중간에 끝났어요. 빠진 값이나 괄호가 있는지 확인하세요.');
      pos++;
      switch (t.t) {
        case 'num': return { k: 'num', v: t.v };
        case 'str': return { k: 'str', v: t.v };
        case 'bool': return { k: 'bool', v: t.v };
        case 'err': return { k: 'err', v: t.v };
        case 'ref': return { k: 'ref', row: t.row, col: t.col, absR: t.absR, absC: t.absC };
        case 'name': return { k: 'name', v: t.v };
        case 'fn': {
          const args = [];
          if (isOp(')')) { pos++; return { k: 'fn', name: t.v, args }; }
          for (;;) {
            if (isOp(',') || isOp(')')) args.push({ k: 'empty' });
            else args.push(pCompare());
            if (isOp(',')) { pos++; continue; }
            expect(')', t.v + ' 함수의 괄호가 닫히지 않았어요.');
            break;
          }
          return { k: 'fn', name: t.v, args };
        }
        case 'op':
          if (t.v === '(') { const e = pCompare(); expect(')', '괄호 ( ) 의 짝이 맞지 않아요.'); return { k: 'paren', a: e }; }
          if (t.v === '{') return pArray();
          throw new FormulaSyntaxError('"' + t.v + '" 앞에 값이 빠졌어요.');
        default: throw new FormulaSyntaxError('수식을 읽을 수 없어요.');
      }
    }
    const ast = pCompare();
    if (pos < toks.length) {
      const t = toks[pos];
      if (t.t === 'op' && t.v === ')') throw new FormulaSyntaxError('닫는 괄호 ) 가 하나 더 많아요.');
      if (t.t === 'op' && t.v === ',') throw new FormulaSyntaxError('함수 밖에 쉼표(,)가 있어요. 괄호 위치를 확인하세요.');
      throw new FormulaSyntaxError('수식 끝부분을 읽을 수 없어요. 연산자나 괄호가 빠졌는지 확인하세요.');
    }
    return ast;
  }

  // ---------- 형 변환 ----------
  function first(v) { if (isM(v)) return v.h && v.w ? v.v[0][0] : null; return v; }
  function toNum(v) {
    v = first(v);
    if (isErr(v)) return v;
    if (typeof v === 'number') return v;
    if (v === null || v === undefined) return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const s = String(v).trim().replace(/,/g, '');
    if (s === '') return E.VALUE;
    if (/^-?\d+(\.\d+)?%$/.test(s)) return parseFloat(s) / 100;
    const n = Number(s);
    return isNaN(n) ? E.VALUE : n;
  }
  function fmtGeneral(n) {
    if (!isFinite(n)) return E.NUM.code;
    if (Number.isInteger(n)) return String(n);
    return String(parseFloat(n.toPrecision(11)));
  }
  function toStr(v) {
    v = first(v);
    if (isErr(v)) return v;
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (typeof v === 'number') return fmtGeneral(v);
    return String(v);
  }
  function toBool(v) {
    v = first(v);
    if (isErr(v)) return v;
    if (typeof v === 'boolean') return v;
    if (v === null || v === undefined) return false;
    if (typeof v === 'number') return v !== 0;
    const u = String(v).toUpperCase();
    if (u === 'TRUE') return true;
    if (u === 'FALSE') return false;
    return E.VALUE;
  }
  function typeRank(v) { return typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2; }
  function cmp(a, b) {
    if (a === null || a === undefined) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
    if (b === null || b === undefined) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    const ta = typeRank(a), tb = typeRank(b);
    if (ta !== tb) return ta < tb ? -1 : 1;
    if (ta === 1) { a = a.toLowerCase(); b = b.toLowerCase(); }
    if (ta === 2) { a = a ? 1 : 0; b = b ? 1 : 0; }
    return a < b ? -1 : a > b ? 1 : 0;
  }
  const fix = x => Number(Math.abs(x).toPrecision(15));
  function roundHalf(x, d) { const p = Math.pow(10, d); return Math.sign(x) * Math.round(fix(x * p)) / p; }

  // ---------- 배열 브로드캐스트 ----------
  function asM(v) { return isM(v) ? v : new M([[v]]); }
  function getAt(m, i, j) {
    const ii = m.h === 1 ? 0 : i, jj = m.w === 1 ? 0 : j;
    if (ii >= m.h || jj >= m.w) return E.NA;
    return m.v[ii][jj];
  }
  function broadcast(args, f) {
    const ms = args.map(a => (isM(a) && (a.h > 1 || a.w > 1)) ? a : null);
    if (!ms.some(Boolean)) return f(...args.map(first));
    const H = Math.max(...args.map(a => isM(a) ? a.h : 1));
    const W = Math.max(...args.map(a => isM(a) ? a.w : 1));
    const out = [];
    for (let i = 0; i < H; i++) {
      const row = [];
      for (let j = 0; j < W; j++) row.push(f(...args.map(a => isM(a) ? getAt(a, i, j) : a)));
      out.push(row);
    }
    return new M(out);
  }

  // ---------- 평가 ----------
  function resolveRef(n, ctx) {
    const row = n.absR ? n.row : n.row + (ctx.dr || 0);
    const col = n.absC ? n.col : n.col + (ctx.dc || 0);
    return { row, col };
  }
  function rangeM(r1, c1, r2, c2, ctx) {
    if (r1 > r2) [r1, r2] = [r2, r1];
    if (c1 > c2) [c1, c2] = [c2, c1];
    if (r1 < 0 || c1 < 0) return E.REF;
    const v = [];
    for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(ctx.get(r, c)); v.push(row); }
    return new M(v, { r1, c1, r2, c2 });
  }

  function ev(n, ctx) {
    switch (n.k) {
      case 'num': case 'str': case 'bool': return n.v;
      case 'err': return ERR_BY_CODE[n.v] || E.VALUE;
      case 'empty': return null;
      case 'name': ctx.unknownNames.push(n.v); return E.NAME;
      case 'paren': return ev(n.a, ctx);
      case 'ref': { const p = resolveRef(n, ctx); return rangeM(p.row, p.col, p.row, p.col, ctx); }
      case 'range': {
        const a = resolveRef(n.a, ctx), b = resolveRef(n.b, ctx);
        return rangeM(a.row, a.col, b.row, b.col, ctx);
      }
      case 'arr': return new M(n.v.map(r => r.slice()));
      case 'neg': return broadcast([ev(n.a, ctx)], x => { x = toNum(x); return isErr(x) ? x : -x; });
      case 'pct': return broadcast([ev(n.a, ctx)], x => { x = toNum(x); return isErr(x) ? x : x / 100; });
      case 'bin': return broadcast([ev(n.a, ctx), ev(n.b, ctx)], (x, y) => binop(n.op, x, y));
      case 'fn': {
        ctx.usedFns.add(n.name);
        const f = FN[n.name];
        if (!f && ctx.udf && ctx.udf[n.name]) { // 채점 화면이 넘겨준 사용자 정의 함수
          const args = n.args.map(a => { const v = ev(a, ctx); return isM(v) ? (v.h && v.w ? v.v[0][0] : null) : v; });
          try { const r = ctx.udf[n.name](args); return r === null || r === undefined ? 0 : r; } catch (e) { ctx.udfErrors.push(e); return E.VALUE; }
        }
        if (!f) { ctx.unknownFns.push(n.name); return E.NAME; }
        if (n.args.length < f.min || n.args.length > f.max) { ctx.argIssues.push({ name: n.name, min: f.min, max: f.max, got: n.args.length }); return E.VALUE; }
        if (f.lazy) return f.fn(n.args, ctx);
        return f.fn(n.args.map(a => a.k === 'empty' ? undefined : ev(a, ctx)), ctx);
      }
    }
    return E.VALUE;
  }
  function binop(op, x, y) {
    if (op === '&') { const a = toStr(x), b = toStr(y); if (isErr(a)) return a; if (isErr(b)) return b; return a + b; }
    if (['=', '<>', '<', '>', '<=', '>='].includes(op)) {
      if (isErr(x)) return x; if (isErr(y)) return y;
      const c = cmp(x, y);
      return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0;
    }
    const a = toNum(x), b = toNum(y);
    if (isErr(a)) return a; if (isErr(b)) return b;
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? E.DIV0 : a / b;
      case '^': { const r = Math.pow(a, b); return isFinite(r) && !isNaN(r) ? r : E.NUM; }
    }
    return E.VALUE;
  }

  // ---------- 함수 도우미 ----------
  const FN = {};
  function def(names, min, max, fn, lazy) { names.split(' ').forEach(nm => { FN[nm] = { min, max, fn, lazy: !!lazy }; }); }
  // 단일값 함수: 배열이 들어오면 원소별 계산, 오류 인수는 그대로 반환
  function S(names, min, max, fn) {
    def(names, min, max, (args, ctx) => broadcast(args, (...xs) => {
      for (const x of xs) if (isErr(x)) return x;
      return fn(xs, ctx);
    }));
  }
  function num(x, dflt) { if (x === undefined) return dflt; return toNum(x); }
  // 집계용 숫자 모으기: 범위·배열 안의 문자/논리값/빈칸은 무시, 직접 입력한 값은 변환
  function nums(args, opts = {}) {
    const out = [];
    for (const a of args) {
      if (a === undefined) continue;
      if (isM(a)) {
        for (const r of a.v) for (const v of r) {
          if (isErr(v)) return v;
          if (typeof v === 'number') out.push(v);
          else if (opts.countA && v !== null && v !== '') out.push(v);
        }
      } else {
        if (isErr(a)) return a;
        if (opts.countA) { if (a !== null) out.push(a); continue; }
        const n = toNum(a);
        if (isErr(n)) { if (opts.skipBad) continue; return n; }
        out.push(n);
      }
    }
    return out;
  }
  function flatVals(m) { const out = []; for (const r of asM(m).v) for (const v of r) out.push(v); return out; }

  function wildRe(s) {
    let re = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '~' && (s[i + 1] === '*' || s[i + 1] === '?')) { re += '\\' + s[++i]; continue; }
      if (c === '*') re += '.*'; else if (c === '?') re += '.'; else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp('^' + re + '$', 'i');
  }
  function crit(c) {
    c = first(c);
    if (c === null || c === undefined) c = 0;
    if (typeof c === 'number') return v => (typeof v === 'number' && v === c) || (typeof v === 'string' && v.trim() !== '' && Number(v) === c);
    if (typeof c === 'boolean') return v => v === c;
    if (isErr(c)) return v => isErr(v) && v.code === c.code;
    const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(String(c));
    const op = m[1] || '=', rest = m[2];
    const isNumRest = rest.trim() !== '' && !isNaN(Number(rest));
    if (isNumRest) {
      const n = Number(rest);
      return v => {
        const isNum = typeof v === 'number';
        if (op === '=') return isNum && v === n;
        if (op === '<>') return !(isNum && v === n);
        if (!isNum) return false;
        return op === '<' ? v < n : op === '>' ? v > n : op === '<=' ? v <= n : v >= n;
      };
    }
    const up = rest.toUpperCase();
    if (up === 'TRUE' || up === 'FALSE') { const b = up === 'TRUE'; return v => op === '<>' ? v !== b : op === '=' ? v === b : false; }
    if (op === '=' || op === '<>') {
      if (rest === '') return op === '=' ? (v => v === null || v === '') : (v => !(v === null || v === ''));
      const re = wildRe(rest);
      return op === '=' ? (v => typeof v === 'string' && re.test(v)) : (v => !(typeof v === 'string' && re.test(v)));
    }
    return v => {
      if (typeof v !== 'string') return false;
      const c2 = cmp(v, rest);
      return op === '<' ? c2 < 0 : op === '>' ? c2 > 0 : op === '<=' ? c2 <= 0 : c2 >= 0;
    };
  }
  // SUMIFS 계열: 조건 범위들과 같은 위치의 값을 골라낸다
  function ifsPick(target, pairs) {
    const tm = asM(target);
    const preds = [];
    for (let i = 0; i < pairs.length; i += 2) {
      const rm = asM(pairs[i]);
      if (rm.h !== tm.h || rm.w !== tm.w) return E.VALUE;
      preds.push([rm, crit(pairs[i + 1])]);
    }
    const out = [];
    for (let i = 0; i < tm.h; i++) for (let j = 0; j < tm.w; j++) {
      if (preds.every(([rm, p]) => p(rm.v[i][j]))) out.push(tm.v[i][j]);
    }
    return out;
  }
  // SUMIF·AVERAGEIF: 엑셀은 합계 범위 크기가 달라도 왼쪽 위 셀부터 조건 범위와 같은 크기로 늘려 계산해요
  function fitRange(s, r, ctx) {
    if (!isM(s) || !s.ref || !isM(r) || (s.h === r.h && s.w === r.w)) return s;
    return rangeM(s.ref.r1, s.ref.c1, s.ref.r1 + r.h - 1, s.ref.c1 + r.w - 1, ctx);
  }
  const onlyNums = arr => arr.filter(v => typeof v === 'number');
  const sum = a => a.reduce((s, x) => s + x, 0);

  // ---------- 날짜 ----------
  const EPOCH = Date.UTC(1899, 11, 30);
  function dateSerial(y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 864e5); }
  function ymd(s) { const d = new Date(EPOCH + Math.floor(s) * 864e5); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
  function D(str) { const [y, m, d] = str.split('-').map(Number); return dateSerial(y, m, d); }
  const dow0 = s => ((Math.floor(s) % 7) + 6) % 7; // 0 = 일요일
  const KDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const EDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const EDAY_L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function toDateNum(x) {
    if (typeof x === 'string') {
      const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(x.trim());
      if (m) return dateSerial(+m[1], +m[2], +m[3]);
    }
    return toNum(x);
  }

  // ---------- TEXT 서식 ----------
  function pad(n, w) { let s = String(n); while (s.length < w) s = '0' + s; return s; }
  function addCommas(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function textFormat(v, f) {
    if (f === '@') return toStr(v);
    const lits = [];
    let fmt = f.replace(/"([^"]*)"/g, (_, s) => { lits.push(s); return '\u0001' + (lits.length - 1) + '\u0001'; }).replace(/\\(.)/g, (_, c) => { lits.push(c); return '\u0001' + (lits.length - 1) + '\u0001'; });
    const restore = s => s.replace(/\u0001(\d+)\u0001/g, (_, i) => lits[+i]);
    const n = toDateNum(v);
    if (/[yd]|a{3}/i.test(fmt) || /^m+$/i.test(fmt.replace(/\u0001\d+\u0001/g, ''))) {
      if (isErr(n)) return n;
      const [y, m, d] = ymd(n); const w = dow0(n);
      const out = fmt.replace(/yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|aaaa|aaa/gi, tok => {
        switch (tok.toLowerCase()) {
          case 'yyyy': return String(y); case 'yy': return pad(y % 100, 2);
          case 'mmmm': return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];
          case 'mmm': return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
          case 'mm': return pad(m, 2); case 'm': return String(m);
          case 'dddd': return EDAY_L[w]; case 'ddd': return EDAY[w]; case 'dd': return pad(d, 2); case 'd': return String(d);
          case 'aaaa': return KDAY[w] + '요일'; case 'aaa': return KDAY[w];
        }
        return tok;
      });
      return restore(out);
    }
    if (isErr(n)) return typeof v === 'string' ? v : n;
    const m = /[#0,.]*[#0][#0,.]*/.exec(fmt);
    if (!m) return restore(fmt);
    const pat = m[0];
    let x = n;
    if (fmt.includes('%')) x *= 100;
    const [ip, dp = ''] = pat.split('.');
    const dec = (dp.match(/[0#]/g) || []).length;
    const minInt = (ip.match(/0/g) || []).length;
    let r = roundHalf(Math.abs(x), dec);
    let [is, ds = ''] = r.toFixed(dec).split('.');
    if (dp.includes('#')) ds = ds.replace(/0+$/, '');
    if (is === '0' && minInt === 0) is = '';
    while (is.length < minInt) is = '0' + is;
    if (ip.includes(',')) is = addCommas(is);
    let body = is + (ds ? '.' + ds : '');
    if (x < 0 && Number(r) !== 0) body = '-' + body;
    return restore(fmt.slice(0, m.index) + body + fmt.slice(m.index + pat.length));
  }

  // ---------- 함수 정의 ----------
  // 논리
  def('IF', 2, 3, (args, ctx) => {
    const c = ev(args[0], ctx);
    const yes = () => args[1] && args[1].k !== 'empty' ? ev(args[1], ctx) : (args[1] ? 0 : true);
    const no = () => args[2] ? (args[2].k === 'empty' ? 0 : ev(args[2], ctx)) : false;
    if (isM(c) && (c.h > 1 || c.w > 1)) {
      const y = yes(), n = no();
      return broadcast([c, y, n], (cv, yv, nv) => { const b = toBool(cv); return isErr(b) ? b : b ? yv : nv; });
    }
    const b = toBool(c);
    if (isErr(b)) return b;
    return b ? yes() : no();
  }, true);
  def('IFS', 2, 254, (args, ctx) => {
    for (let i = 0; i + 1 < args.length; i += 2) { const b = toBool(ev(args[i], ctx)); if (isErr(b)) return b; if (b) return ev(args[i + 1], ctx); }
    return E.NA;
  }, true);
  def('IFERROR', 2, 2, (args, ctx) => {
    const v = ev(args[0], ctx);
    if (isM(v) && (v.h > 1 || v.w > 1)) { const alt = ev(args[1], ctx); return broadcast([v, alt], (a, b) => isErr(a) ? b : a); }
    const f = first(v);
    return isErr(f) ? ev(args[1], ctx) : v;
  }, true);
  def('IFNA', 2, 2, (args, ctx) => { const v = ev(args[0], ctx); const f = first(v); return isErr(f) && f.code === '#N/A' ? ev(args[1], ctx) : v; }, true);
  function boolAgg(args, mode) {
    const vals = [];
    for (const a of args) {
      if (a === undefined) continue;
      if (isM(a)) { for (const v of flatVals(a)) { if (isErr(v)) return v; if (typeof v === 'boolean' || typeof v === 'number') vals.push(toBool(v)); } }
      else { const b = toBool(a); if (isErr(b)) return b; vals.push(b); }
    }
    if (!vals.length) return E.VALUE;
    if (mode === 'and') return vals.every(Boolean);
    if (mode === 'or') return vals.some(Boolean);
    return vals.filter(Boolean).length % 2 === 1;
  }
  def('AND', 1, 255, a => boolAgg(a, 'and'));
  def('OR', 1, 255, a => boolAgg(a, 'or'));
  def('XOR', 1, 255, a => boolAgg(a, 'xor'));
  S('NOT', 1, 1, ([x]) => { const b = toBool(x); return isErr(b) ? b : !b; });
  def('TRUE', 0, 0, () => true);
  def('FALSE', 0, 0, () => false);
  def('SWITCH', 3, 254, (args, ctx) => {
    const v = first(ev(args[0], ctx));
    if (isErr(v)) return v;
    let i = 1;
    for (; i + 1 < args.length; i += 2) { const c = first(ev(args[i], ctx)); if (!isErr(c) && cmp(v, c) === 0) return ev(args[i + 1], ctx); }
    return i < args.length ? ev(args[i], ctx) : E.NA;
  }, true);
  def('CHOOSE', 2, 255, (args, ctx) => {
    const idx = ev(args[0], ctx);
    if (isM(idx) && (idx.h > 1 || idx.w > 1)) {
      const opts = args.slice(1).map(a => ev(a, ctx));
      return broadcast([idx, ...opts], (i, ...o) => { const n = toNum(i); if (isErr(n)) return n; const k = Math.floor(n); return k < 1 || k > o.length ? E.VALUE : o[k - 1]; });
    }
    const n = toNum(idx);
    if (isErr(n)) return n;
    const k = Math.floor(n);
    if (k < 1 || k >= args.length) return E.VALUE;
    return ev(args[k], ctx);
  }, true);
  S('ISERROR', 1, 1, () => false);
  FN.ISERROR = { min: 1, max: 1, fn: a => broadcast([a[0]], x => isErr(x)) };
  FN.ISERR = { min: 1, max: 1, fn: a => broadcast([a[0]], x => isErr(x) && x.code !== '#N/A') };
  FN.ISNA = { min: 1, max: 1, fn: a => broadcast([a[0]], x => isErr(x) && x.code === '#N/A') };
  FN.ISBLANK = { min: 1, max: 1, fn: a => broadcast([a[0]], x => x === null) };
  FN.ISNUMBER = { min: 1, max: 1, fn: a => broadcast([a[0]], x => typeof x === 'number') };
  FN.ISTEXT = { min: 1, max: 1, fn: a => broadcast([a[0]], x => typeof x === 'string') };
  FN.ISEVEN = { min: 1, max: 1, fn: a => broadcast([a[0]], x => { const n = toNum(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 0; }) };
  FN.ISODD = { min: 1, max: 1, fn: a => broadcast([a[0]], x => { const n = toNum(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 1; }) };

  // 수학
  def('SUM', 1, 255, a => { const v = nums(a); return isErr(v) ? v : sum(v); });
  def('PRODUCT', 1, 255, a => { const v = nums(a); return isErr(v) ? v : v.reduce((p, x) => p * x, 1); });
  def('SUMPRODUCT', 1, 255, a => {
    const ms = a.map(asM);
    const h = ms[0].h, w = ms[0].w;
    if (ms.some(m => m.h !== h || m.w !== w)) return E.VALUE;
    let s = 0;
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
      let p = 1;
      for (const m of ms) { const v = m.v[i][j]; if (isErr(v)) return v; p *= typeof v === 'number' ? v : 0; }
      s += p;
    }
    return s;
  });
  def('SUMIF', 2, 3, ([r, c, s], ctx) => { const v = ifsPick(s === undefined ? r : fitRange(s, r, ctx), [r, c]); return isErr(v) ? v : sum(onlyNums(v)); });
  def('SUMIFS', 3, 255, ([s, ...p]) => { if (p.length % 2) return E.VALUE; const v = ifsPick(s, p); return isErr(v) ? v : sum(onlyNums(v)); });
  S('ROUND', 2, 2, ([x, d]) => { x = toNum(x); d = toNum(d); if (isErr(x)) return x; if (isErr(d)) return d; return d >= 0 ? roundHalf(x, Math.trunc(d)) : Math.sign(x) * Math.round(fix(x / Math.pow(10, -d))) * Math.pow(10, -d); });
  S('ROUNDUP', 2, 2, ([x, d]) => { x = toNum(x); d = toNum(d); if (isErr(x)) return x; if (isErr(d)) return d; const p = Math.pow(10, Math.trunc(d)); return Math.sign(x) * Math.ceil(fix(x * p)) / p; });
  S('ROUNDDOWN', 2, 2, ([x, d]) => { x = toNum(x); d = toNum(d); if (isErr(x)) return x; if (isErr(d)) return d; const p = Math.pow(10, Math.trunc(d)); return Math.sign(x) * Math.floor(fix(x * p)) / p; });
  S('TRUNC', 1, 2, ([x, d]) => { x = toNum(x); d = num(d, 0); if (isErr(x)) return x; if (isErr(d)) return d; const p = Math.pow(10, Math.trunc(d)); return Math.sign(x) * Math.floor(fix(x * p)) / p; });
  S('INT', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : Math.floor(x); });
  S('ABS', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : Math.abs(x); });
  S('SIGN', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : Math.sign(x); });
  S('SQRT', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : x < 0 ? E.NUM : Math.sqrt(x); });
  S('POWER', 2, 2, ([x, y]) => binop('^', x, y));
  S('MOD', 2, 2, ([x, y]) => { x = toNum(x); y = toNum(y); if (isErr(x)) return x; if (isErr(y)) return y; if (y === 0) return E.DIV0; return x - y * Math.floor(x / y); });
  S('QUOTIENT', 2, 2, ([x, y]) => { x = toNum(x); y = toNum(y); if (isErr(x)) return x; if (isErr(y)) return y; if (y === 0) return E.DIV0; return Math.trunc(x / y); });
  S('CEILING CEILING.MATH', 1, 2, ([x, s]) => { x = toNum(x); s = num(s, 1); if (isErr(x)) return x; if (isErr(s)) return s; if (s === 0) return 0; return Math.ceil(fix(x / s) * Math.sign(x / s)) * s; });
  S('FLOOR FLOOR.MATH', 1, 2, ([x, s]) => { x = toNum(x); s = num(s, 1); if (isErr(x)) return x; if (isErr(s)) return s; if (s === 0) return E.DIV0; return Math.floor(fix(x / s) * Math.sign(x / s)) * s; });
  def('PI', 0, 0, () => Math.PI);
  S('EXP', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : Math.exp(x); });
  S('LN', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : x <= 0 ? E.NUM : Math.log(x); });
  S('LOG10', 1, 1, ([x]) => { x = toNum(x); return isErr(x) ? x : x <= 0 ? E.NUM : Math.log10(x); });
  S('LOG', 1, 2, ([x, b]) => { x = toNum(x); b = num(b, 10); if (isErr(x)) return x; if (isErr(b)) return b; return x <= 0 ? E.NUM : Math.log(x) / Math.log(b); });
  S('FACT', 1, 1, ([x]) => { x = toNum(x); if (isErr(x)) return x; if (x < 0) return E.NUM; let p = 1; for (let i = 2; i <= Math.floor(x); i++) p *= i; return p; });

  // 통계
  def('AVERAGE', 1, 255, a => { const v = nums(a); if (isErr(v)) return v; return v.length ? sum(v) / v.length : E.DIV0; });
  def('AVERAGEA', 1, 255, a => {
    const v = []; for (const x of a) { if (x === undefined) continue; for (const y of isM(x) ? flatVals(x) : [x]) { if (isErr(y)) return y; if (y === null) continue; v.push(typeof y === 'number' ? y : typeof y === 'boolean' ? (y ? 1 : 0) : 0); } }
    return v.length ? sum(v) / v.length : E.DIV0;
  });
  def('AVERAGEIF', 2, 3, ([r, c, s], ctx) => { const v = ifsPick(s === undefined ? r : fitRange(s, r, ctx), [r, c]); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? sum(n) / n.length : E.DIV0; });
  def('AVERAGEIFS', 3, 255, ([s, ...p]) => { if (p.length % 2) return E.VALUE; const v = ifsPick(s, p); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? sum(n) / n.length : E.DIV0; });
  def('COUNT', 1, 255, a => {
    let c = 0;
    for (const x of a) { if (x === undefined) continue; if (isM(x)) { for (const v of flatVals(x)) if (typeof v === 'number') c++; } else if (!isErr(toNum(x)) && x !== null && !(typeof x === 'string' && isErr(toNum(x)))) c++; }
    return c;
  });
  def('COUNTA', 1, 255, a => { let c = 0; for (const x of a) { if (x === undefined) continue; for (const v of isM(x) ? flatVals(x) : [x]) if (v !== null && v !== '') c++; } return c; });
  def('COUNTBLANK', 1, 1, ([r]) => flatVals(r).filter(v => v === null || v === '').length);
  def('COUNTIF', 2, 2, ([r, c]) => { const p = crit(c); return flatVals(r).filter(p).length; });
  def('COUNTIFS', 2, 255, (p) => { if (p.length % 2) return E.VALUE; const v = ifsPick(p[0], p); return isErr(v) ? v : v.length; });
  def('MAX', 1, 255, a => { const v = nums(a); if (isErr(v)) return v; return v.length ? Math.max(...v) : 0; });
  def('MIN', 1, 255, a => { const v = nums(a); if (isErr(v)) return v; return v.length ? Math.min(...v) : 0; });
  def('MAXA', 1, 255, a => { const v = []; for (const x of a) for (const y of isM(x) ? flatVals(x) : [x]) { if (isErr(y)) return y; if (y !== null) v.push(typeof y === 'number' ? y : typeof y === 'boolean' ? +y : 0); } return v.length ? Math.max(...v) : 0; });
  def('MINA', 1, 255, a => { const v = []; for (const x of a) for (const y of isM(x) ? flatVals(x) : [x]) { if (isErr(y)) return y; if (y !== null) v.push(typeof y === 'number' ? y : typeof y === 'boolean' ? +y : 0); } return v.length ? Math.min(...v) : 0; });
  def('MAXIFS', 3, 255, ([s, ...p]) => { const v = ifsPick(s, p); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? Math.max(...n) : 0; });
  def('MINIFS', 3, 255, ([s, ...p]) => { const v = ifsPick(s, p); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? Math.min(...n) : 0; });
  function kth(a, k, desc) {
    const v = nums([a]); if (isErr(v)) return v;
    return broadcast([k], kk => { const n = toNum(kk); if (isErr(n)) return n; const i = Math.ceil(n); if (i < 1 || i > v.length) return E.NUM; const s = v.slice().sort((x, y) => desc ? y - x : x - y); return s[i - 1]; });
  }
  def('LARGE', 2, 2, ([a, k]) => kth(a, k, true));
  def('SMALL', 2, 2, ([a, k]) => kth(a, k, false));
  function rank(n, ref, ord, avg) {
    const v = nums([ref]); if (isErr(v)) return v;
    return broadcast([n], x => {
      x = toNum(x); if (isErr(x)) return x;
      if (!v.includes(x)) return E.NA;
      const asc = ord !== undefined && toNum(ord) !== 0;
      const better = v.filter(y => asc ? y < x : y > x).length;
      if (!avg) return better + 1;
      const same = v.filter(y => y === x).length;
      return better + (same + 1) / 2;
    });
  }
  def('RANK RANK.EQ', 2, 3, ([n, r, o]) => rank(n, r, o, false));
  def('RANK.AVG', 2, 3, ([n, r, o]) => rank(n, r, o, true));
  def('MEDIAN', 1, 255, a => { const v = nums(a); if (isErr(v)) return v; if (!v.length) return E.NUM; const s = v.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; });
  def('MODE MODE.SNGL', 1, 255, a => {
    const v = nums(a); if (isErr(v)) return v;
    const cnt = new Map(); let best = null, bc = 1;
    for (const x of v) { const c = (cnt.get(x) || 0) + 1; cnt.set(x, c); if (c > bc || (c === bc && c > 1 && best === null)) { best = x; bc = c; } }
    let res = null, rc = 1; for (const x of v) { const c = cnt.get(x); if (c > rc) { res = x; rc = c; } }
    return res === null ? E.NA : res;
  });
  function variance(a, pop) { const v = nums(a); if (isErr(v)) return v; const n = v.length; if (n < (pop ? 1 : 2)) return E.DIV0; const m = sum(v) / n; return sum(v.map(x => (x - m) * (x - m))) / (pop ? n : n - 1); }
  def('VAR VAR.S', 1, 255, a => variance(a, false));
  def('VAR.P VARP', 1, 255, a => variance(a, true));
  def('STDEV STDEV.S', 1, 255, a => { const r = variance(a, false); return isErr(r) ? r : Math.sqrt(r); });
  def('STDEV.P STDEVP', 1, 255, a => { const r = variance(a, true); return isErr(r) ? r : Math.sqrt(r); });
  def('PERCENTILE PERCENTILE.INC', 2, 2, ([a, k]) => {
    const v = nums([a]); if (isErr(v)) return v; k = toNum(k); if (isErr(k)) return k;
    if (!v.length || k < 0 || k > 1) return E.NUM;
    const s = v.slice().sort((x, y) => x - y); const p = k * (s.length - 1); const lo = Math.floor(p);
    return lo + 1 < s.length ? s[lo] + (p - lo) * (s[lo + 1] - s[lo]) : s[lo];
  });
  def('QUARTILE QUARTILE.INC', 2, 2, ([a, q]) => { q = toNum(q); if (isErr(q)) return q; return FN.PERCENTILE.fn([a, q / 4]); });
  def('FREQUENCY', 2, 2, ([d, b]) => {
    const v = nums([d]); if (isErr(v)) return v;
    const bins = nums([b]); if (isErr(bins)) return bins;
    const sorted = bins.slice().sort((x, y) => x - y);
    const counts = new Map(sorted.map(x => [x, 0])); let over = 0;
    for (const x of v) { const bin = sorted.find(t => x <= t); if (bin === undefined) over++; else counts.set(bin, counts.get(bin) + 1); }
    return new M([...bins.map(x => [counts.get(x)]), [over]]);
  });
  def('TRANSPOSE', 1, 1, ([r]) => { const t = asM(r); const out = []; for (let c = 0; c < t.w; c++) { const row = []; for (let k = 0; k < t.h; k++) row.push(t.v[k][c]); out.push(row); } return new M(out); });
  def('COUNTUNIQUE', 1, 1, ([r]) => new Set(flatVals(r).filter(v => v !== null)).size);

  // 텍스트
  S('LEFT', 1, 2, ([t, n]) => { const s = toStr(t); n = num(n, 1); if (isErr(n)) return n; if (n < 0) return E.VALUE; return [...s].slice(0, Math.floor(n)).join(''); });
  S('RIGHT', 1, 2, ([t, n]) => { const s = [...toStr(t)]; n = num(n, 1); if (isErr(n)) return n; if (n < 0) return E.VALUE; return Math.floor(n) === 0 ? '' : s.slice(-Math.floor(n)).join(''); });
  S('MID', 3, 3, ([t, st, n]) => { const s = [...toStr(t)]; st = toNum(st); n = toNum(n); if (isErr(st)) return st; if (isErr(n)) return n; if (st < 1 || n < 0) return E.VALUE; return s.slice(Math.floor(st) - 1, Math.floor(st) - 1 + Math.floor(n)).join(''); });
  S('LEN', 1, 1, ([t]) => [...toStr(t)].length);
  S('UPPER', 1, 1, ([t]) => toStr(t).toUpperCase());
  S('LOWER', 1, 1, ([t]) => toStr(t).toLowerCase());
  S('PROPER', 1, 1, ([t]) => toStr(t).toLowerCase().replace(/(^|[^A-Za-z])([a-z])/g, (_, p, c) => p + c.toUpperCase()));
  S('TRIM', 1, 1, ([t]) => toStr(t).trim().replace(/ +/g, ' '));
  S('FIND', 2, 3, ([f, t, st]) => { const fs = toStr(f), ts = toStr(t); st = num(st, 1); if (isErr(st)) return st; const i = ts.indexOf(fs, Math.floor(st) - 1); return i < 0 || st < 1 ? E.VALUE : i + 1; });
  S('SEARCH', 2, 3, ([f, t, st]) => {
    const fs = toStr(f), ts = toStr(t); st = num(st, 1); if (isErr(st)) return st;
    const re = new RegExp(wildRe(fs).source.slice(1, -1), 'i');
    const sub = ts.slice(Math.floor(st) - 1); const m = re.exec(sub);
    return !m || st < 1 ? E.VALUE : m.index + Math.floor(st);
  });
  S('REPLACE', 4, 4, ([t, st, n, nt]) => { const s = [...toStr(t)]; st = toNum(st); n = toNum(n); if (isErr(st)) return st; if (isErr(n)) return n; s.splice(Math.floor(st) - 1, Math.floor(n), toStr(nt)); return s.join(''); });
  S('SUBSTITUTE', 3, 4, ([t, o, nw, k]) => {
    const s = toStr(t), os = toStr(o), ns = toStr(nw);
    if (os === '') return s;
    if (k === undefined) return s.split(os).join(ns);
    k = toNum(k); if (isErr(k)) return k;
    let idx = -1; for (let i = 0; i < k; i++) { idx = s.indexOf(os, idx + 1); if (idx < 0) return s; }
    return s.slice(0, idx) + ns + s.slice(idx + os.length);
  });
  S('REPT', 2, 2, ([t, n]) => { n = toNum(n); if (isErr(n)) return n; if (n < 0) return E.VALUE; return toStr(t).repeat(Math.floor(n)); });
  S('TEXT', 2, 2, ([v, f]) => textFormat(v, toStr(f)));
  S('VALUE', 1, 1, ([t]) => { const n = toDateNum(t); return n; });
  S('FIXED', 1, 3, ([x, d, nc]) => { x = toNum(x); d = num(d, 2); if (isErr(x)) return x; if (isErr(d)) return d; const noC = nc !== undefined && toBool(nc) === true; return textFormat(x, (noC ? '0' : '#,##0') + (d > 0 ? '.' + '0'.repeat(d) : '')); });
  S('EXACT', 2, 2, ([a, b]) => toStr(a) === toStr(b));
  S('CHAR', 1, 1, ([n]) => { n = toNum(n); return isErr(n) ? n : String.fromCharCode(n); });
  S('CODE', 1, 1, ([t]) => { const s = toStr(t); return s ? s.charCodeAt(0) : E.VALUE; });
  def('CONCAT CONCATENATE', 1, 255, a => {
    let s = '';
    for (const x of a) { if (x === undefined) continue; for (const v of isM(x) ? flatVals(x) : [x]) { const t = toStr(v); if (isErr(t)) return t; s += t; } }
    return s;
  });
  def('TEXTJOIN', 3, 255, ([d, ig, ...rest]) => {
    const dl = toStr(d), skip = toBool(ig) === true; const parts = [];
    for (const x of rest) { if (x === undefined) continue; for (const v of isM(x) ? flatVals(x) : [x]) { const t = toStr(v); if (isErr(t)) return t; if (skip && t === '') continue; parts.push(t); } }
    return parts.join(dl);
  });

  // 날짜·시간
  S('DATE', 3, 3, ([y, m, d]) => { y = toNum(y); m = toNum(m); d = toNum(d); for (const x of [y, m, d]) if (isErr(x)) return x; if (y < 1900) y += 1900; return Math.round((Date.UTC(Math.floor(y), Math.floor(m) - 1, Math.floor(d)) - EPOCH) / 864e5); });
  S('YEAR', 1, 1, ([s]) => { s = toDateNum(s); return isErr(s) ? s : ymd(s)[0]; });
  S('MONTH', 1, 1, ([s]) => { s = toDateNum(s); return isErr(s) ? s : ymd(s)[1]; });
  S('DAY', 1, 1, ([s]) => { s = toDateNum(s); return isErr(s) ? s : ymd(s)[2]; });
  S('WEEKDAY', 1, 2, ([s, t]) => {
    s = toDateNum(s); t = num(t, 1); if (isErr(s)) return s; if (isErr(t)) return t;
    const w = dow0(s);
    if (t === 1 || t === 17) return w + 1;
    if (t === 2 || t === 11) return ((w + 6) % 7) + 1;
    if (t === 3) return (w + 6) % 7;
    return E.NUM;
  });
  S('DAYS', 2, 2, ([e, s]) => { e = toDateNum(e); s = toDateNum(s); if (isErr(e)) return e; if (isErr(s)) return s; return Math.floor(e) - Math.floor(s); });
  S('EDATE', 2, 2, ([s, m]) => { s = toDateNum(s); m = toNum(m); if (isErr(s)) return s; if (isErr(m)) return m; const [y, mo, d] = ymd(s); const last = new Date(Date.UTC(y, mo - 1 + Math.trunc(m) + 1, 0)).getUTCDate(); return Math.round((Date.UTC(y, mo - 1 + Math.trunc(m), Math.min(d, last)) - EPOCH) / 864e5); });
  S('EOMONTH', 2, 2, ([s, m]) => { s = toDateNum(s); m = toNum(m); if (isErr(s)) return s; if (isErr(m)) return m; const [y, mo] = ymd(s); return Math.round((Date.UTC(y, mo + Math.trunc(m), 0) - EPOCH) / 864e5); });
  S('TIME', 3, 3, ([h, mi, se]) => { h = toNum(h); mi = toNum(mi); se = toNum(se); for (const x of [h, mi, se]) if (isErr(x)) return x; return ((h * 3600 + mi * 60 + se) / 86400) % 1; });
  S('HOUR', 1, 1, ([s]) => { s = toNum(s); return isErr(s) ? s : Math.floor(fix((s % 1) * 24)); });
  S('MINUTE', 1, 1, ([s]) => { s = toNum(s); return isErr(s) ? s : Math.floor(fix((s % 1) * 1440)) % 60; });
  S('SECOND', 1, 1, ([s]) => { s = toNum(s); return isErr(s) ? s : Math.round((s % 1) * 86400) % 60; });
  S('DATEVALUE', 1, 1, ([t]) => { const n = toDateNum(t); return typeof t === 'string' ? n : E.VALUE; });
  def('TODAY', 0, 0, (a, ctx) => ctx.today !== undefined ? ctx.today : (() => { const d = new Date(); return dateSerial(d.getFullYear(), d.getMonth() + 1, d.getDate()); })());
  function isWork(s, hol) { const w = dow0(s); return w !== 0 && w !== 6 && !hol.has(s); }
  def('NETWORKDAYS', 2, 3, ([s, e, h]) => {
    s = toDateNum(first(s)); e = toDateNum(first(e)); if (isErr(s)) return s; if (isErr(e)) return e;
    const hol = new Set(h === undefined ? [] : nums([h])); const sign = e >= s ? 1 : -1; let c = 0;
    for (let d = Math.floor(s); sign > 0 ? d <= e : d >= e; d += sign) if (isWork(d, hol)) c++;
    return c * sign;
  });
  def('WORKDAY', 2, 3, ([s, n, h]) => {
    s = toDateNum(first(s)); n = toNum(n); if (isErr(s)) return s; if (isErr(n)) return n;
    const hol = new Set(h === undefined ? [] : nums([h])); let d = Math.floor(s); let left = Math.trunc(n); const step = left >= 0 ? 1 : -1;
    while (left !== 0) { d += step; if (isWork(d, hol)) left -= step; }
    return d;
  });

  // 찾기·참조
  function lookupExact(vals, x) {
    const p = typeof x === 'string' ? (v => typeof v === 'string' && wildRe(x).test(v)) : (v => v !== null && !isErr(v) && cmp(v, x) === 0 && typeRank(v) === typeRank(x));
    return vals.findIndex(p);
  }
  function lookupApprox(vals, x, desc) {
    let ans = -1;
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (v === null || isErr(v) || typeRank(v) !== typeRank(x)) continue;
      const c = cmp(v, x);
      if (!desc) { if (c <= 0) ans = i; else break; } else { if (c >= 0) ans = i; else break; }
    }
    return ans;
  }
  function vh(args, vertical) {
    const [x0, tbl, idx, mode] = args;
    return broadcast([x0], x => {
      if (isErr(x)) return x;
      const t = asM(tbl); const k = toNum(idx); if (isErr(k)) return k;
      const n = Math.floor(k);
      if (n < 1 || n > (vertical ? t.w : t.h)) return n < 1 ? E.VALUE : E.REF;
      const keys = vertical ? t.v.map(r => r[0]) : t.v[0];
      const approx = mode === undefined ? true : toBool(mode);
      if (isErr(approx)) return approx;
      const i = approx ? lookupApprox(keys, x) : lookupExact(keys, x);
      if (i < 0) return E.NA;
      const out = vertical ? t.v[i][n - 1] : t.v[n - 1][i];
      return out === null ? 0 : out;
    });
  }
  def('VLOOKUP', 3, 4, a => vh(a, true));
  def('HLOOKUP', 3, 4, a => vh(a, false));
  function vec(m) { const t = asM(m); return t.h === 1 ? t.v[0] : t.v.map(r => r[0]); }
  def('MATCH', 2, 3, ([x0, arr, type]) => broadcast([x0], x => {
    if (isErr(x)) return x;
    const t = asM(arr); if (t.h > 1 && t.w > 1) return E.NA;
    const vals = vec(t); const ty = type === undefined ? 1 : toNum(type); if (isErr(ty)) return ty;
    const i = ty === 0 ? lookupExact(vals, x) : lookupApprox(vals, x, ty < 0);
    return i < 0 ? E.NA : i + 1;
  }));
  def('XMATCH', 2, 4, ([x0, arr, mm]) => broadcast([x0], x => {
    const vals = vec(arr); const m = mm === undefined ? 0 : toNum(mm);
    let i = lookupExact(vals, x);
    if (i < 0 && (m === -1 || m === 1)) { let best = -1; vals.forEach((v, k) => { if (typeof v !== typeof x) return; const c = cmp(v, x); if (m === -1 ? c < 0 : c > 0) { if (best < 0 || (m === -1 ? cmp(v, vals[best]) > 0 : cmp(v, vals[best]) < 0)) best = k; } }); i = best; }
    return i < 0 ? E.NA : i + 1;
  }));
  def('XLOOKUP', 3, 6, ([x0, look, ret, nf, mm]) => {
    const lv = vec(look); const r = asM(ret);
    return broadcast([x0], x => {
      if (isErr(x)) return x;
      let i = lookupExact(lv, x);
      const m = mm === undefined ? 0 : toNum(mm);
      if (i < 0 && (m === -1 || m === 1)) { let best = -1; lv.forEach((v, k) => { if (typeof v !== typeof x) return; const c = cmp(v, x); if (m === -1 ? c < 0 : c > 0) { if (best < 0 || (m === -1 ? cmp(v, lv[best]) > 0 : cmp(v, lv[best]) < 0)) best = k; } }); i = best; }
      if (i < 0) return nf === undefined ? E.NA : first(nf);
      // 돌려줄 범위의 크기가 찾을 범위와 다르면 엑셀처럼 #VALUE!
      const row = r.h === 1 && lv.length === r.w, vert = r.h === lv.length;
      if (!row && !vert) return E.VALUE;
      const out = row ? r.v[0][i] : r.v[i][0];
      return out === null || out === undefined ? 0 : out;
    });
  });
  def('INDEX', 2, 3, ([ref, r0, c0]) => {
    const t = asM(ref);
    return broadcast([r0, c0 === undefined ? null : c0], (rr, cc) => {
      let r = toNum(rr), c = cc === null ? null : toNum(cc);
      if (isErr(r)) return r; if (isErr(c)) return c;
      r = Math.floor(r);
      if (c === null) { if (t.h === 1) { c = r; r = 1; } else if (t.w === 1) c = 1; else c = 0; }
      c = Math.floor(c);
      if (r < 0 || c < 0 || r > t.h || c > t.w) return E.REF;
      if (r === 0 && c === 0) return t;
      if (r === 0) return new M(t.v.map(row => [row[c - 1]]));
      if (c === 0) return new M([t.v[r - 1].slice()]);
      const v = t.v[r - 1][c - 1];
      return v === null ? 0 : v;
    });
  });
  def('OFFSET', 3, 5, ([ref, r, c, h, w], ctx) => {
    if (!isM(ref) || !ref.ref) return E.VALUE;
    r = toNum(r); c = toNum(c); if (isErr(r)) return r; if (isErr(c)) return c;
    const hh = h === undefined ? ref.h : toNum(h), ww = w === undefined ? ref.w : toNum(w);
    if (isErr(hh)) return hh; if (isErr(ww)) return ww;
    const r1 = ref.ref.r1 + r, c1 = ref.ref.c1 + c;
    if (r1 < 0 || c1 < 0 || hh < 1 || ww < 1) return E.REF;
    return rangeM(r1, c1, r1 + hh - 1, c1 + ww - 1, ctx);
  });
  def('ROW', 0, 1, ([ref], ctx) => {
    if (ref === undefined) return (ctx.baseRow || 0) + (ctx.dr || 0) + 1;
    if (!isM(ref) || !ref.ref) return E.VALUE;
    if (ref.h === 1) return ref.ref.r1 + 1;
    const out = []; for (let r = ref.ref.r1; r <= ref.ref.r2; r++) out.push([r + 1]); return new M(out);
  });
  def('COLUMN', 0, 1, ([ref], ctx) => {
    if (ref === undefined) return (ctx.baseCol || 0) + (ctx.dc || 0) + 1;
    if (!isM(ref) || !ref.ref) return E.VALUE;
    if (ref.w === 1) return ref.ref.c1 + 1;
    const out = []; for (let c = ref.ref.c1; c <= ref.ref.c2; c++) out.push(c + 1); return new M([out]);
  });
  def('ROWS', 1, 1, ([r]) => asM(r).h);
  def('COLUMNS', 1, 1, ([r]) => asM(r).w);

  // 데이터베이스 함수
  function dbPick(db, field, criteria) {
    const d = asM(db), c = asM(criteria);
    const head = d.v[0].map(h => toStr(h).trim().toLowerCase());
    let fi;
    const f = first(field);
    if (typeof f === 'number') fi = Math.floor(f) - 1; else fi = head.indexOf(toStr(f).trim().toLowerCase());
    if (fi < 0 || fi >= d.w) return E.VALUE;
    const chead = c.v[0].map(h => toStr(h).trim().toLowerCase());
    const rows = c.v.slice(1).map(row => row.map((cv, j) => {
      if (cv === null || cv === '') return null;
      const ci = head.indexOf(chead[j]);
      if (ci < 0) return () => false;
      const p = crit(cv);
      return rec => p(rec[ci]);
    }).filter(Boolean));
    const out = [];
    for (const rec of d.v.slice(1)) {
      if (!rows.length || rows.some(ps => ps.every(p => p(rec)))) out.push(rec[fi]);
    }
    return out;
  }
  def('DSUM', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); return isErr(v) ? v : sum(onlyNums(v)); });
  def('DAVERAGE', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? sum(n) / n.length : E.DIV0; });
  def('DCOUNT', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); return isErr(v) ? v : onlyNums(v).length; });
  def('DCOUNTA', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); return isErr(v) ? v : v.filter(x => x !== null && x !== '').length; });
  def('DMAX', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? Math.max(...n) : 0; });
  def('DMIN', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); if (isErr(v)) return v; const n = onlyNums(v); return n.length ? Math.min(...n) : 0; });
  def('DGET', 3, 3, ([d, f, c]) => { const v = dbPick(d, f, c); if (isErr(v)) return v; if (!v.length) return E.VALUE; if (v.length > 1) return E.NUM; return v[0]; });

  // 재무
  S('PMT', 3, 5, ([r, n, pv, fv, ty]) => {
    r = toNum(r); n = toNum(n); pv = toNum(pv); fv = num(fv, 0); ty = num(ty, 0);
    for (const x of [r, n, pv, fv, ty]) if (isErr(x)) return x;
    if (r === 0) return -(pv + fv) / n;
    const q = Math.pow(1 + r, n);
    return -(r * (fv + pv * q)) / ((1 + r * ty) * (q - 1));
  });
  S('FV', 3, 5, ([r, n, p, pv, ty]) => {
    r = toNum(r); n = toNum(n); p = toNum(p); pv = num(pv, 0); ty = num(ty, 0);
    for (const x of [r, n, p, pv, ty]) if (isErr(x)) return x;
    if (r === 0) return -(pv + p * n);
    const q = Math.pow(1 + r, n);
    return -(pv * q + p * (1 + r * ty) * (q - 1) / r);
  });
  S('PV', 3, 5, ([r, n, p, fv, ty]) => {
    r = toNum(r); n = toNum(n); p = toNum(p); fv = num(fv, 0); ty = num(ty, 0);
    for (const x of [r, n, p, fv, ty]) if (isErr(x)) return x;
    if (r === 0) return -(fv + p * n);
    const q = Math.pow(1 + r, n);
    return -(fv + p * (1 + r * ty) * (q - 1) / r) / q;
  });
  def('NPV', 2, 255, ([r, ...rest]) => { r = toNum(r); if (isErr(r)) return r; const v = nums(rest); if (isErr(v)) return v; return v.reduce((s, x, i) => s + x / Math.pow(1 + r, i + 1), 0); });

  // ---------- 공개 API ----------
  function walk(ast, fn) { fn(ast); for (const key of ['a', 'b']) if (ast[key]) walk(ast[key], fn); if (ast.args) ast.args.forEach(a => walk(a, fn)); }
  function analyze(ast) {
    const fns = new Set(), refs = [];
    walk(ast, n => { if (n.k === 'fn') fns.add(n.name); if (n.k === 'ref') refs.push(n); });
    return { fns, refs };
  }
  // sheet: 2차원 배열(0행부터), base: 수식이 들어가는 셀, dr/dc: 채우기 이동량
  function evaluate(astOrSrc, sheet, opts = {}) {
    const ast = typeof astOrSrc === 'string' ? parse(astOrSrc) : astOrSrc;
    const ctx = {
      get: (r, c) => { const row = sheet[r]; const v = row ? row[c] : undefined; return v === undefined || v === '' ? null : v; },
      dr: opts.dr || 0, dc: opts.dc || 0, baseRow: opts.row || 0, baseCol: opts.col || 0, today: opts.today,
      usedFns: new Set(), unknownFns: [], unknownNames: [], argIssues: [], udf: opts.udf || null, udfErrors: []
    };
    let v = ev(ast, ctx);
    let spilled = false;
    let all = null;
    if (isM(v)) { spilled = v.h > 1 || v.w > 1; if (spilled) all = v.v.map(r => r.slice()); v = v.h && v.w ? v.v[0][0] : null; }
    if (v === null || v === undefined) v = 0;
    return { value: v, spilled, all, unknownFns: ctx.unknownFns, unknownNames: ctx.unknownNames, argIssues: ctx.argIssues, udfErrors: ctx.udfErrors };
  }
  function display(v, fmt) {
    if (v === null || v === undefined) return '';
    if (isErr(v)) return v.code;
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (typeof v === 'number') {
      if (fmt === 'date') return textFormat(v, 'yyyy-mm-dd');
      if (fmt === 'comma') return textFormat(v, '#,##0');
      return fmtGeneral(v);
    }
    return String(v);
  }
  function same(a, b) {
    if (isErr(a) || isErr(b)) return isErr(a) && isErr(b) && a.code === b.code;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    if (a === null && b === '' || a === '' && b === null) return true;
    return a === b;
  }

  const api = { tokenize, parse, evaluate, analyze, display, same, toA1, colToNum, numToCol, D, isErr, XErr, FormulaSyntaxError, functions: Object.keys(FN).sort(), textFormat };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KHEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
