/* 사용자 정의 함수 채점용 작은 VBA 해석기.
   컴활 1급 실기의 사용자 정의 함수에 쓰는 문법만 실행한다:
   Public/Private Function ~ End Function, Dim, 대입, If~ElseIf~Else~End If(한 줄 If 포함), Select Case,
   For~Next, Do While/Until~Loop, Exit Function, 사칙연산·\·Mod·^·&·비교·And/Or/Not, 기본 내장 함수.
   지원하지 않는 문법을 만나면 VBAUnsupported 오류를 던져 '아직 지원하지 않는 문법'으로 안내한다. */
(function (root) {
  'use strict';
  class VBAError extends Error { constructor(msg, line) { super(msg); this.line = line; } }
  class VBAUnsupported extends VBAError {}

  // ---------- 토큰 ----------
  const KW = new Set(['PUBLIC', 'PRIVATE', 'FUNCTION', 'END', 'DIM', 'AS', 'IF', 'THEN', 'ELSE', 'ELSEIF', 'SELECT', 'CASE', 'IS', 'TO', 'FOR', 'NEXT', 'STEP', 'DO', 'LOOP', 'WHILE', 'UNTIL', 'WEND', 'EXIT', 'AND', 'OR', 'NOT', 'XOR', 'MOD', 'BYVAL', 'BYREF', 'OPTIONAL', 'CALL', 'SET', 'SUB', 'ON', 'ERROR', 'GOTO', 'RESUME', 'WITH', 'EACH', 'IN', 'TRUE', 'FALSE', 'LET']);
  function lex(line, ln) {
    const t = []; let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      if (ch === "'") break; // 주석
      if (ch === '"') {
        let s = ''; i++;
        for (;;) {
          if (i >= line.length) throw new VBAError('큰따옴표가 닫히지 않았어요', ln);
          if (line[i] === '"') { if (line[i + 1] === '"') { s += '"'; i += 2; continue; } i++; break; }
          s += line[i++];
        }
        t.push({ k: 'str', v: s }); continue;
      }
      const num = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/i.exec(line.slice(i));
      if (num) { t.push({ k: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
      const id = /^[A-Za-z_가-힣][A-Za-z0-9_가-힣]*[$%&!#@]?/.exec(line.slice(i));
      if (id) {
        const w = id[0].replace(/[$%&!#@]$/, ''), up = w.toUpperCase();
        if (up === 'REM' && !t.length) break;
        t.push(KW.has(up) ? { k: 'kw', v: up } : { k: 'id', v: w, up });
        i += id[0].length; continue;
      }
      const op2 = line.slice(i, i + 2);
      if (op2 === '<=' || op2 === '>=' || op2 === '<>') { t.push({ k: 'op', v: op2 }); i += 2; continue; }
      if ('+-*/\\^&=<>(),:'.includes(ch)) { t.push({ k: 'op', v: ch }); i++; continue; }
      if (ch === '#') throw new VBAUnsupported('#날짜# 표기는 아직 지원하지 않아요. DateSerial(2026, 12, 31)처럼 써 보세요', ln);
      throw new VBAError(`알 수 없는 글자 ${ch}`, ln);
    }
    return t;
  }

  // ---------- 줄 나누기 (줄 이어쓰기 _ , 콜론으로 여러 문장) ----------
  function lines(src) {
    const raw = String(src).replace(/\r\n?/g, '\n').split('\n'), out = [];
    let buf = '', start = 0;
    raw.forEach((l, i) => {
      if (!buf) start = i + 1;
      const m = /\s_\s*$/.exec(l);
      if (m) { buf += l.slice(0, m.index) + ' '; return; }
      buf += l;
      const toks = lex(buf, start);
      buf = '';
      if (!toks.length) return;
      // 콜론으로 문장 나누기(한 줄 If 안의 콜론은 그대로 둔다)
      if (toks[0].k === 'kw' && toks[0].v === 'IF') { out.push({ toks, ln: start }); return; }
      let cur = [];
      toks.forEach(tk => { if (tk.k === 'op' && tk.v === ':') { if (cur.length) out.push({ toks: cur, ln: start }); cur = []; } else cur.push(tk); });
      if (cur.length) out.push({ toks: cur, ln: start });
    });
    return out;
  }

  // ---------- 식 파서 ----------
  function exprParser(toks, ln) {
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const isOp = (v) => peek() && peek().k === 'op' && peek().v === v;
    const isKw = (v) => peek() && peek().k === 'kw' && peek().v === v;
    function expect(v) { if (!isOp(v)) throw new VBAError(`${v}가 필요해요`, ln); p++; }
    function prim() {
      const t = next();
      if (!t) throw new VBAError('식이 덜 끝났어요', ln);
      if (t.k === 'num') return { k: 'lit', v: t.v };
      if (t.k === 'str') return { k: 'lit', v: t.v };
      if (t.k === 'kw' && (t.v === 'TRUE' || t.v === 'FALSE')) return { k: 'lit', v: t.v === 'TRUE' };
      if (t.k === 'op' && t.v === '(') { const e = or(); expect(')'); return e; }
      if (t.k === 'id') {
        if (isOp('(')) { p++; const args = []; if (!isOp(')')) { do { args.push(or()); } while (isOp(',') && ++p); } expect(')'); return { k: 'call', name: t.up, raw: t.v, args }; }
        return { k: 'var', name: t.up, raw: t.v };
      }
      throw new VBAError(`식에서 ${t.v}를 읽을 수 없어요`, ln);
    }
    function pow() { let a = prim(); while (isOp('^')) { p++; a = { k: 'bin', op: '^', a, b: unary() }; } return a; }
    function unary() { if (isOp('-')) { p++; return { k: 'neg', a: unary() }; } if (isOp('+')) { p++; return unary(); } return pow(); }
    function mul() { let a = unary(); while (isOp('*') || isOp('/')) { const op = next().v; a = { k: 'bin', op, a, b: unary() }; } return a; }
    function idiv() { let a = mul(); while (isOp('\\')) { p++; a = { k: 'bin', op: '\\', a, b: mul() }; } return a; }
    function mod() { let a = idiv(); while (isKw('MOD')) { p++; a = { k: 'bin', op: 'MOD', a, b: idiv() }; } return a; }
    function add() { let a = mod(); while (isOp('+') || isOp('-')) { const op = next().v; a = { k: 'bin', op, a, b: mod() }; } return a; }
    function cat() { let a = add(); while (isOp('&')) { p++; a = { k: 'bin', op: '&', a, b: add() }; } return a; }
    function cmp() { let a = cat(); while (peek() && peek().k === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) { const op = next().v; a = { k: 'bin', op, a, b: cat() }; } return a; }
    function not() { if (isKw('NOT')) { p++; return { k: 'not', a: not() }; } return cmp(); }
    function and() { let a = not(); while (isKw('AND')) { p++; a = { k: 'bin', op: 'AND', a, b: not() }; } return a; }
    function or() { let a = and(); while (isKw('OR') || isKw('XOR')) { const op = next().v; a = { k: 'bin', op, a, b: and() }; } return a; }
    return { parse: () => or(), pos: () => p, setPos: (x) => { p = x; }, peek, next, isOp, isKw };
  }
  function parseExpr(toks, ln) {
    const ep = exprParser(toks, ln), e = ep.parse();
    if (ep.pos() < toks.length) throw new VBAError(`${toks[ep.pos()].v} 앞에서 식이 끝나야 해요`, ln);
    return e;
  }
  const kwAt = (toks, i, v) => toks[i] && toks[i].k === 'kw' && toks[i].v === v;
  const findKw = (toks, v, from = 0) => { for (let i = from; i < toks.length; i++) if (kwAt(toks, i, v)) return i; return -1; };

  // ---------- 문장 파서 ----------
  function parseFunction(src) {
    const L = lines(src);
    if (!L.length) throw new VBAError('코드가 비어 있어요', 1);
    let i = 0;
    while (i < L.length && kwAt(L[i].toks, 0, 'OPTION')) i++;
    const h = L[i].toks; let j = 0;
    if (kwAt(h, j, 'PUBLIC') || kwAt(h, j, 'PRIVATE')) j++;
    if (kwAt(h, j, 'SUB')) throw new VBAError('사용자 정의 함수는 Sub가 아니라 Function으로 만들어요', L[i].ln);
    if (!kwAt(h, j, 'FUNCTION')) throw new VBAError('첫 줄은 Public Function 이름(인수, …)으로 시작해야 해요', L[i].ln);
    j++;
    if (!h[j] || h[j].k !== 'id') throw new VBAError('Function 뒤에 함수 이름이 필요해요', L[i].ln);
    const name = h[j].v, up = h[j].up; j++;
    const params = [];
    if (h[j] && h[j].k === 'op' && h[j].v === '(') {
      j++;
      while (h[j] && !(h[j].k === 'op' && h[j].v === ')')) {
        while (kwAt(h, j, 'BYVAL') || kwAt(h, j, 'BYREF')) j++;
        if (kwAt(h, j, 'OPTIONAL')) throw new VBAUnsupported('Optional 인수는 아직 지원하지 않아요', L[i].ln);
        if (!h[j] || h[j].k !== 'id') throw new VBAError('인수 이름이 필요해요', L[i].ln);
        params.push(h[j].up); j++;
        if (kwAt(h, j, 'AS')) j += 2;
        if (h[j] && h[j].k === 'op' && h[j].v === ',') j++;
      }
      j++;
    }
    const body = [];
    const stack = [{ type: 'fn', list: body }];
    const cur = () => stack[stack.length - 1];
    let ended = false;
    for (i = i + 1; i < L.length; i++) {
      const { toks: t, ln } = L[i];
      if (ended) throw new VBAError('End Function 뒤에는 코드가 없어야 해요', ln);
      const add = (s) => { s.ln = ln; cur().list.push(s); };
      if (kwAt(t, 0, 'END')) {
        const w = t[1] && t[1].v;
        const top = cur();
        if (w === 'FUNCTION') { if (top.type !== 'fn') throw new VBAError(`${blockName(top)}가 닫히지 않았어요`, ln); ended = true; continue; }
        if (w === 'IF') { if (top.type !== 'if') throw new VBAError('End If와 짝인 If가 없어요', ln); stack.pop(); continue; }
        if (w === 'SELECT') { if (top.type !== 'case' && top.type !== 'sel') throw new VBAError('End Select와 짝인 Select Case가 없어요', ln); if (top.type === 'case') stack.pop(); stack.pop(); continue; }
        throw new VBAUnsupported(`End ${w || ''} 는 아직 지원하지 않아요`, ln);
      }
      if (kwAt(t, 0, 'DIM')) { // Dim a As Integer, b
        let k = 1; while (k < t.length) { if (t[k].k === 'id') add({ k: 'dim', name: t[k].up }); k++; while (k < t.length && !(t[k].k === 'op' && t[k].v === ',')) k++; k++; }
        continue;
      }
      if (kwAt(t, 0, 'IF')) {
        const th = findKw(t, 'THEN');
        if (th < 0) throw new VBAError('If 줄 끝에 Then이 필요해요', ln);
        const cond = parseExpr(t.slice(1, th), ln);
        if (th === t.length - 1) { const s = { k: 'if', arms: [{ cond, list: [] }], els: null }; add(s); stack.push({ type: 'if', node: s, list: s.arms[0].list }); continue; }
        // 한 줄 If: If 조건 Then 문장 [Else 문장]
        const rest = t.slice(th + 1), ei = findKw(rest, 'ELSE');
        const thenT = ei < 0 ? rest : rest.slice(0, ei), elseT = ei < 0 ? null : rest.slice(ei + 1);
        const split = (ts) => { const out = []; let c = []; ts.forEach(x => { if (x.k === 'op' && x.v === ':') { if (c.length) out.push(c); c = []; } else c.push(x); }); if (c.length) out.push(c); return out.map(x => simple(x, ln)); };
        add({ k: 'if', arms: [{ cond, list: split(thenT) }], els: elseT ? split(elseT) : null });
        continue;
      }
      if (kwAt(t, 0, 'ELSEIF')) {
        const top = cur(); if (top.type !== 'if') throw new VBAError('ElseIf와 짝인 If가 없어요', ln);
        const th = findKw(t, 'THEN'); if (th < 0) throw new VBAError('ElseIf 줄 끝에 Then이 필요해요', ln);
        const arm = { cond: parseExpr(t.slice(1, th), ln), list: [] }; top.node.arms.push(arm); top.list = arm.list; continue;
      }
      if (kwAt(t, 0, 'ELSE')) {
        const top = cur(); if (top.type !== 'if') throw new VBAError('Else와 짝인 If가 없어요', ln);
        if (t.length > 1) { // Else If … 를 한 줄로 쓴 경우
          if (kwAt(t, 1, 'IF')) throw new VBAError('ElseIf는 붙여서 써야 해요(Else If가 아니라 ElseIf)', ln);
        }
        top.node.els = []; top.list = top.node.els; continue;
      }
      if (kwAt(t, 0, 'SELECT')) {
        if (!kwAt(t, 1, 'CASE')) throw new VBAError('Select 뒤에는 Case가 와야 해요', ln);
        const s = { k: 'sel', e: parseExpr(t.slice(2), ln), cases: [], els: null }; add(s); stack.push({ type: 'sel', node: s, list: [] }); continue;
      }
      if (kwAt(t, 0, 'CASE')) {
        let top = cur(); if (top.type === 'case') { stack.pop(); top = cur(); }
        if (top.type !== 'sel') throw new VBAError('Case와 짝인 Select Case가 없어요', ln);
        if (kwAt(t, 1, 'ELSE')) { top.node.els = []; stack.push({ type: 'case', list: top.node.els }); continue; }
        const tests = parseCaseTests(t.slice(1), ln), c = { tests, list: [] };
        top.node.cases.push(c); stack.push({ type: 'case', list: c.list }); continue;
      }
      if (kwAt(t, 0, 'FOR')) {
        if (kwAt(t, 1, 'EACH')) throw new VBAUnsupported('For Each는 아직 지원하지 않아요', ln);
        if (!t[1] || t[1].k !== 'id' || !(t[2] && t[2].v === '=')) throw new VBAError('For 변수 = 시작 To 끝 형식이어야 해요', ln);
        const to = findKw(t, 'TO'), st = findKw(t, 'STEP');
        if (to < 0) throw new VBAError('For 줄에 To가 필요해요', ln);
        const s = { k: 'for', v: t[1].up, from: parseExpr(t.slice(3, to), ln), to: parseExpr(t.slice(to + 1, st < 0 ? t.length : st), ln), step: st < 0 ? null : parseExpr(t.slice(st + 1), ln), list: [] };
        add(s); stack.push({ type: 'for', list: s.list }); continue;
      }
      if (kwAt(t, 0, 'NEXT')) { if (cur().type !== 'for') throw new VBAError('Next와 짝인 For가 없어요', ln); stack.pop(); continue; }
      if (kwAt(t, 0, 'DO')) {
        const s = { k: 'do', pre: null, post: null, list: [] };
        if (kwAt(t, 1, 'WHILE') || kwAt(t, 1, 'UNTIL')) s.pre = { until: t[1].v === 'UNTIL', e: parseExpr(t.slice(2), ln) };
        add(s); stack.push({ type: 'do', node: s, list: s.list }); continue;
      }
      if (kwAt(t, 0, 'LOOP')) {
        const top = cur(); if (top.type !== 'do') throw new VBAError('Loop와 짝인 Do가 없어요', ln);
        if (kwAt(t, 1, 'WHILE') || kwAt(t, 1, 'UNTIL')) top.node.post = { until: t[1].v === 'UNTIL', e: parseExpr(t.slice(2), ln) };
        stack.pop(); continue;
      }
      if (kwAt(t, 0, 'WHILE')) { const s = { k: 'do', pre: { until: false, e: parseExpr(t.slice(1), ln) }, post: null, list: [] }; add(s); stack.push({ type: 'wend', list: s.list }); continue; }
      if (kwAt(t, 0, 'WEND')) { if (cur().type !== 'wend') throw new VBAError('Wend와 짝인 While이 없어요', ln); stack.pop(); continue; }
      add(simple(t, ln));
    }
    if (!ended) throw new VBAError(stack.length > 1 ? `${blockName(cur())}가 닫히지 않았어요` : '마지막 줄에 End Function이 필요해요', L[L.length - 1].ln);
    return { name, up, params, body };
  }
  function blockName(b) { return { if: 'If(End If)', sel: 'Select Case(End Select)', case: 'Select Case(End Select)', for: 'For(Next)', do: 'Do(Loop)', wend: 'While(Wend)', fn: 'Function' }[b.type] || '블록'; }
  function parseCaseTests(t, ln) {
    const parts = []; let c = [], depth = 0;
    t.forEach(x => { if (x.k === 'op' && x.v === '(') depth++; if (x.k === 'op' && x.v === ')') depth--; if (depth === 0 && x.k === 'op' && x.v === ',') { parts.push(c); c = []; } else c.push(x); });
    if (c.length) parts.push(c);
    return parts.map(ps => {
      if (kwAt(ps, 0, 'IS')) { const op = ps[1] && ps[1].v; if (!['=', '<>', '<', '>', '<=', '>='].includes(op)) throw new VBAError('Case Is 뒤에는 비교 기호가 와야 해요', ln); return { k: 'is', op, e: parseExpr(ps.slice(2), ln) }; }
      if (ps[0] && ps[0].k === 'op' && ['<', '>', '<=', '>=', '<>'].includes(ps[0].v)) throw new VBAError('Case 뒤에 비교 기호를 쓰려면 Case Is >= 90 처럼 Is를 붙여요', ln);
      const to = findKw(ps, 'TO');
      if (to >= 0) return { k: 'to', a: parseExpr(ps.slice(0, to), ln), b: parseExpr(ps.slice(to + 1), ln) };
      return { k: 'eq', e: parseExpr(ps, ln) };
    });
  }
  function simple(t, ln) {
    if (kwAt(t, 0, 'EXIT')) { if (kwAt(t, 1, 'FUNCTION')) return { k: 'exit' }; if (kwAt(t, 1, 'FOR')) return { k: 'exitfor' }; if (kwAt(t, 1, 'DO')) return { k: 'exitdo' }; throw new VBAUnsupported('이 Exit 문은 아직 지원하지 않아요', ln); }
    if (kwAt(t, 0, 'LET')) t = t.slice(1);
    if (t[0] && t[0].k === 'kw' && ['ON', 'GOTO', 'RESUME', 'WITH', 'SET', 'CALL'].includes(t[0].v)) throw new VBAUnsupported(`${t[0].v} 문은 아직 지원하지 않아요`, ln);
    if (t[0] && t[0].k === 'id' && t[1] && t[1].k === 'op' && t[1].v === '=') return { k: 'set', name: t[0].up, raw: t[0].v, e: parseExpr(t.slice(2), ln), ln };
    if (t[0] && t[0].k === 'id' && /^(MSGBOX|DEBUG)$/i.test(t[0].up)) throw new VBAUnsupported(`${t[0].v}는 함수 채점에서 실행하지 않아요. 결과는 함수 이름에 넣어 돌려주세요`, ln);
    throw new VBAError(`이 줄을 읽을 수 없어요: ${t.map(x => x.k === 'str' ? '"' + x.v + '"' : x.v).join(' ')}`, ln);
  }

  // ---------- 실행 ----------
  const XL0 = Date.UTC(1899, 11, 30);
  const toDate = n => new Date(XL0 + Math.round(n) * 864e5);
  function num(v, ln) {
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? -1 : 0; // VBA의 True는 -1
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(String(v).trim()); if (String(v).trim() !== '' && !isNaN(n)) return n;
    throw new VBAError(`"${v}"는 숫자로 계산할 수 없어요(형식이 일치하지 않음)`, ln);
  }
  const str = v => typeof v === 'boolean' ? (v ? 'True' : 'False') : v === null || v === undefined ? '' : typeof v === 'number' ? String(+v.toPrecision(15)) : String(v);
  const bool = (v, ln) => typeof v === 'boolean' ? v : num(v, ln) !== 0;
  // VBA의 Round와 CInt는 은행원 반올림(0.5는 짝수 쪽)
  function bankRound(x, d) { const m = Math.pow(10, d || 0), y = x * m, f = Math.floor(y), r = y - f; let o; if (Math.abs(r - 0.5) < 1e-9) o = f % 2 === 0 ? f : f + 1; else o = Math.round(y); return o / m; }
  const BI = {
    INT: (a, ln) => Math.floor(num(a[0], ln)), FIX: (a, ln) => Math.trunc(num(a[0], ln)), ABS: (a, ln) => Math.abs(num(a[0], ln)),
    ROUND: (a, ln) => bankRound(num(a[0], ln), a.length > 1 ? num(a[1], ln) : 0), SQR: (a, ln) => Math.sqrt(num(a[0], ln)),
    CINT: (a, ln) => bankRound(num(a[0], ln), 0), CLNG: (a, ln) => bankRound(num(a[0], ln), 0), CDBL: (a, ln) => num(a[0], ln), CSTR: a => str(a[0]), VAL: a => { const m = /^\s*[-+]?(\d+\.?\d*|\.\d+)/.exec(str(a[0])); return m ? parseFloat(m[0]) : 0; },
    LEN: a => str(a[0]).length, LEFT: (a, ln) => str(a[0]).slice(0, num(a[1], ln)), RIGHT: (a, ln) => { const s = str(a[0]), n = num(a[1], ln); return n <= 0 ? '' : s.slice(-n); },
    MID: (a, ln) => { const s = str(a[0]), st = num(a[1], ln) - 1; return a.length > 2 ? s.substr(st, num(a[2], ln)) : s.slice(st); },
    UCASE: a => str(a[0]).toUpperCase(), LCASE: a => str(a[0]).toLowerCase(), TRIM: a => str(a[0]).trim(), LTRIM: a => str(a[0]).replace(/^\s+/, ''), RTRIM: a => str(a[0]).replace(/\s+$/, ''),
    INSTR: (a, ln) => { if (a.length >= 3) return str(a[1]).indexOf(str(a[2]), num(a[0], ln) - 1) + 1; return str(a[0]).indexOf(str(a[1])) + 1; },
    REPLACE: a => str(a[0]).split(str(a[1])).join(str(a[2])), STRING: (a, ln) => str(a[1]).charAt(0).repeat(Math.max(0, num(a[0], ln))), SPACE: (a, ln) => ' '.repeat(Math.max(0, num(a[0], ln))),
    YEAR: (a, ln) => toDate(num(a[0], ln)).getUTCFullYear(), MONTH: (a, ln) => toDate(num(a[0], ln)).getUTCMonth() + 1, DAY: (a, ln) => toDate(num(a[0], ln)).getUTCDate(),
    WEEKDAY: (a, ln) => toDate(num(a[0], ln)).getUTCDay() + 1, DATESERIAL: (a, ln) => Math.round((Date.UTC(num(a[0], ln), num(a[1], ln) - 1, num(a[2], ln)) - XL0) / 864e5),
    IIF: (a, ln) => bool(a[0], ln) ? a[1] : a[2], ISNUMERIC: a => typeof a[0] === 'number' || (str(a[0]).trim() !== '' && !isNaN(Number(a[0]))), ISEMPTY: a => a[0] === null || a[0] === undefined || a[0] === '',
  };
  const UNSUP_FN = /^(DATE|NOW|TIME|FORMAT|DATEDIFF|DATEADD|WORKSHEETFUNCTION|APPLICATION|RANGE|CELLS|MSGBOX|INPUTBOX|ARRAY|SPLIT|JOIN|CHOOSE|SWITCH)$/;
  function compare(op, x, y) {
    let a = x, b = y;
    if (typeof a === 'string' && typeof b === 'number') { const n = Number(a); if (a.trim() !== '' && !isNaN(n)) a = n; else return op === '<>' ? true : op === '=' ? false : (op === '>' || op === '>='); }
    if (typeof b === 'string' && typeof a === 'number') { const n = Number(b); if (b.trim() !== '' && !isNaN(n)) b = n; else return op === '<>' ? true : op === '=' ? false : (op === '<' || op === '<='); }
    if (typeof a === 'boolean') a = a ? -1 : 0; if (typeof b === 'boolean') b = b ? -1 : 0;
    if (a === null || a === undefined) a = typeof b === 'string' ? '' : 0; if (b === null || b === undefined) b = typeof a === 'string' ? '' : 0;
    switch (op) { case '=': return a === b; case '<>': return a !== b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
  }
  function run(fn, args, opts) {
    const vars = new Map(), maxSteps = (opts && opts.maxSteps) || 20000; let steps = 0;
    fn.params.forEach((p, i) => vars.set(p, args[i] === undefined ? null : args[i]));
    vars.set(fn.up, null);
    const used = new Set();
    function ev(e, ln) {
      switch (e.k) {
        case 'lit': return e.v;
        case 'var': if (!vars.has(e.name)) { if (BI[e.name] || e.name === 'DATE') throw new VBAUnsupported(`${e.raw}는 아직 지원하지 않아요`, ln); return null; } used.add(e.name); return vars.get(e.name);
        case 'neg': return -num(ev(e.a, ln), ln);
        case 'not': { const v = ev(e.a, ln); return typeof v === 'boolean' ? !v : ~num(v, ln); }
        case 'call': {
          if (e.name === fn.up) throw new VBAUnsupported('함수 안에서 자기 자신을 다시 부르는 코드(재귀)는 아직 지원하지 않아요', ln);
          if (vars.has(e.name)) throw new VBAUnsupported(`${e.raw}(…)처럼 배열은 아직 지원하지 않아요`, ln);
          const f = BI[e.name];
          if (!f) throw (UNSUP_FN.test(e.name) ? new VBAUnsupported(`${e.raw} 함수는 셀코치 채점기가 아직 지원하지 않아요`, ln) : new VBAError(`${e.raw}라는 VBA 함수는 없어요`, ln));
          if (e.name === 'IIF') return BI.IIF([ev(e.args[0], ln), ev(e.args[1], ln), ev(e.args[2], ln)], ln);
          return f(e.args.map(a => ev(a, ln)), ln);
        }
        case 'bin': {
          const op = e.op;
          if (op === 'AND' || op === 'OR' || op === 'XOR') { const a = ev(e.a, ln), b = ev(e.b, ln); if (typeof a === 'boolean' && typeof b === 'boolean') return op === 'AND' ? a && b : op === 'OR' ? a || b : a !== b; const x = num(a, ln), y = num(b, ln); return op === 'AND' ? x & y : op === 'OR' ? x | y : x ^ y; }
          const a = ev(e.a, ln), b = ev(e.b, ln);
          switch (op) {
            case '&': return str(a) + str(b);
            case '+': if (typeof a === 'string' && typeof b === 'string') return a + b; return num(a, ln) + num(b, ln);
            case '-': return num(a, ln) - num(b, ln);
            case '*': return num(a, ln) * num(b, ln);
            case '/': { const y = num(b, ln); if (y === 0) throw new VBAError('0으로 나눴어요', ln); return num(a, ln) / y; }
            case '\\': { const y = bankRound(num(b, ln), 0); if (y === 0) throw new VBAError('0으로 나눴어요', ln); return Math.trunc(bankRound(num(a, ln), 0) / y); }
            case 'MOD': { const y = bankRound(num(b, ln), 0); if (y === 0) throw new VBAError('0으로 나눴어요', ln); return bankRound(num(a, ln), 0) % y; }
            case '^': return Math.pow(num(a, ln), num(b, ln));
            default: return compare(op, a, b);
          }
        }
      }
    }
    const EXIT = {}, EXITFOR = {}, EXITDO = {};
    function exec(list) {
      for (const s of list) {
        if (++steps > maxSteps) throw new VBAError('반복이 끝나지 않아요(무한 반복인지 확인하세요)', s.ln);
        switch (s.k) {
          case 'dim': if (!vars.has(s.name)) vars.set(s.name, null); break;
          case 'set': if (s.name !== fn.up && !vars.has(s.name) && opts && opts.explicit) throw new VBAError(`${s.raw} 변수가 선언되지 않았어요`, s.ln); vars.set(s.name, ev(s.e, s.ln)); break;
          case 'if': { let done = false; for (const arm of s.arms) if (bool(ev(arm.cond, s.ln), s.ln)) { exec(arm.list); done = true; break; } if (!done && s.els) exec(s.els); break; }
          case 'sel': {
            const v = ev(s.e, s.ln); let hit = false;
            for (const c of s.cases) {
              if (c.tests.some(t => t.k === 'is' ? compare(t.op, v, ev(t.e, s.ln)) : t.k === 'to' ? compare('>=', v, ev(t.a, s.ln)) && compare('<=', v, ev(t.b, s.ln)) : compare('=', v, ev(t.e, s.ln)))) { exec(c.list); hit = true; break; }
            }
            if (!hit && s.els) exec(s.els);
            break;
          }
          case 'for': {
            const from = num(ev(s.from, s.ln), s.ln), to = num(ev(s.to, s.ln), s.ln), st = s.step ? num(ev(s.step, s.ln), s.ln) : 1;
            if (st === 0) throw new VBAError('Step 0으로는 반복이 끝나지 않아요', s.ln);
            vars.set(s.v, from);
            try { while (st > 0 ? vars.get(s.v) <= to : vars.get(s.v) >= to) { exec(s.list); vars.set(s.v, num(vars.get(s.v), s.ln) + st); if (++steps > maxSteps) throw new VBAError('반복이 끝나지 않아요(무한 반복인지 확인하세요)', s.ln); } }
            catch (x) { if (x !== EXITFOR) throw x; }
            break;
          }
          case 'do': {
            try {
              for (;;) {
                if (s.pre) { const c = bool(ev(s.pre.e, s.ln), s.ln); if (s.pre.until ? c : !c) break; }
                exec(s.list);
                if (s.post) { const c = bool(ev(s.post.e, s.ln), s.ln); if (s.post.until ? c : !c) break; }
                if (++steps > maxSteps) throw new VBAError('반복이 끝나지 않아요(무한 반복인지 확인하세요)', s.ln);
              }
            } catch (x) { if (x !== EXITDO) throw x; }
            break;
          }
          case 'exit': throw EXIT;
          case 'exitfor': throw EXITFOR;
          case 'exitdo': throw EXITDO;
        }
      }
    }
    try { exec(fn.body); } catch (x) { if (x !== EXIT) throw x; }
    const r = vars.get(fn.up);
    return { value: r === null ? 0 : r, assigned: r !== null };
  }

  const api = { parseFunction, run, VBAError, VBAUnsupported, bankRound };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KHVBA = api;
})(typeof window !== 'undefined' ? window : globalThis);
