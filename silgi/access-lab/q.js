/* 액세스 쿼리 디자인 시제품: 조건식 해석 + 쿼리 실행 + 채점 (브라우저·노드 공용) */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.AQ = f(); })(this, function () {
  'use strict';

  // ── 조건 칸 해석 (액세스 조건식 일부) ──
  function tokenize(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"' || c === "'") { let j = i + 1, v = ''; while (j < s.length && s[j] !== c) v += s[j++]; if (j >= s.length) throw new Error('따옴표가 닫히지 않았어요'); t.push({ k: 'str', v }); i = j + 1; continue; }
      if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: 'num', v: +s.slice(i, j) }); i = j; continue; }
      if (c === '<' || c === '>' || c === '=') { let op = c; if ((c === '<' && (s[i + 1] === '=' || s[i + 1] === '>')) || (c === '>' && s[i + 1] === '=')) op += s[i + 1]; t.push({ k: 'op', v: op }); i += op.length; continue; }
      if (c === '(' || c === ')' || c === ',') { t.push({ k: c }); i++; continue; }
      if (c === '-' && /[0-9]/.test(s[i + 1] || '')) { let j = i + 1; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: 'num', v: +s.slice(i, j) }); i = j; continue; }
      let j = i; while (j < s.length && !/[\s"'<>=(),]/.test(s[j])) j++;
      if (j === i) throw new Error(`'${c}'를 읽을 수 없어요`);
      t.push({ k: 'word', v: s.slice(i, j) }); i = j;
    }
    return t;
  }
  const KW = w => tk => tk && tk.k === 'word' && tk.v.toLowerCase() === w;
  function parseCriteria(src) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], next = () => t[p++];
    const isKw = w => KW(w)(peek());
    const expect = w => { if (!isKw(w)) throw new Error(`'${w}'가 있어야 해요`); p++; };
    function value() {
      const tk = next(); if (!tk) throw new Error('값이 빠졌어요');
      if (tk.k === 'num' || tk.k === 'str') return tk.v;
      if (tk.k === 'word') { if (['and', 'or', 'not', 'between', 'in', 'like', 'is'].includes(tk.v.toLowerCase())) throw new Error(`'${tk.v}' 앞이나 뒤에 값이 빠졌어요`); return tk.v; }
      throw new Error('값을 읽을 수 없어요');
    }
    function atom() {
      const tk = peek(); if (!tk) throw new Error('조건이 비었어요');
      if (tk.k === '(') { p++; const e = orE(); if (!peek() || peek().k !== ')') throw new Error('괄호가 닫히지 않았어요'); p++; return e; }
      if (isKw('not')) { p++; const e = atom(); return v => !e(v); }
      if (isKw('between')) { p++; const a = value(); expect('and'); const b = value(); return v => cmp(v, a) >= 0 && cmp(v, b) <= 0; }
      if (isKw('in')) { p++; if (!peek() || peek().k !== '(') throw new Error('In 뒤에는 괄호가 와야 해요'); p++; const L = [value()]; while (peek() && peek().k === ',') { p++; L.push(value()); } if (!peek() || peek().k !== ')') throw new Error('괄호가 닫히지 않았어요'); p++; return v => L.some(x => cmp(v, x) === 0); }
      if (isKw('like')) { p++; const pat = String(value()); const re = new RegExp('^' + pat.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/#/g, '[0-9]') + '$', 'i'); return v => v != null && re.test(String(v)); }
      if (isKw('is')) { p++; let neg = false; if (isKw('not')) { p++; neg = true; } expect('null'); return v => (v == null || v === '') !== neg; }
      if (tk.k === 'op') { p++; const op = tk.v, a = value(); return v => { if (v == null || v === '') return false; const c = cmp(v, a); return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '>' ? c > 0 : op === '<' ? c < 0 : op === '>=' ? c >= 0 : c <= 0; }; }
      const a = value(); return v => cmp(v, a) === 0;
    }
    function andE() { let e = atom(); while (isKw('and')) { p++; const l = e, r = atom(); e = v => l(v) && r(v); } return e; }
    function orE() { let e = andE(); while (isKw('or')) { p++; const l = e, r = andE(); e = v => l(v) || r(v); } return e; }
    const e = orE(); if (p < t.length) throw new Error(`'${t[p].v || t[p].k}' 부분을 읽을 수 없어요`);
    return e;
  }
  function cmp(a, b) {
    if (a == null) return -1;
    const na = typeof a === 'number' ? a : (String(a).trim() !== '' && !isNaN(+a) ? +a : null);
    const nb = typeof b === 'number' ? b : (String(b).trim() !== '' && !isNaN(+b) ? +b : null);
    if (na != null && nb != null) return na - nb;
    const x = String(a).toLowerCase(), y = String(b).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0;
  }

  // ── 쿼리 실행 ──
  // q = { tables:[이름], joins:[{a:'사원.부서코드', b:'부서.부서코드'}], total:bool,
  //       cols:[{field:'사원.이름', sort:''|'asc'|'desc', show:bool, crit:['',''], agg:'group'|'sum'|'avg'|'count'|'max'|'min'}] }
  const AGG = { group: '묶는 방법', sum: '합계', avg: '평균', count: '개수', max: '최대값', min: '최소값' };
  const AGGN = { sum: '의합계', avg: '의평균', count: '의개수', max: '의최대값', min: '의최소값' };
  function run(q, db) {
    const cols = q.cols.filter(c => c.field);
    for (const c of cols) { const [tb] = c.field.split('.'); if (!q.tables.includes(tb)) throw new Error(`${tb} 테이블이 화면에 없어요`); }
    // FROM: 화면에 있는 테이블 전부, 이은 선은 INNER JOIN
    let rows = [{}];
    for (const tb of q.tables) { const out = []; for (const r of rows) for (const x of db[tb]) { const o = Object.assign({}, r); for (const k in x) o[tb + '.' + k] = x[k]; out.push(o); } rows = out; }
    for (const j of q.joins || []) rows = rows.filter(r => cmp(r[j.a], r[j.b]) === 0 && r[j.a] != null);
    // 조건: 같은 줄은 And, 줄끼리는 Or
    const preds = cols.map(c => (c.crit || []).map(s => (s && s.trim()) ? { f: parseCriteria(s.trim()) } : null));
    const nLines = Math.max(0, ...cols.map(c => (c.crit || []).length));
    const lineHas = l => cols.some((c, i) => preds[i][l]);
    const apply = (rs, pick) => {
      const lines = []; for (let l = 0; l < nLines; l++) if (lineHas(l)) lines.push(l);
      if (!lines.length) return rs;
      return rs.filter(r => lines.some(l => cols.every((c, i) => !preds[i][l] || preds[i][l].f(pick(r, c, i)))));
    };
    let out;
    if (q.total) {
      // 묶는 방법 열의 조건은 묶기 전에, 계산 열의 조건은 묶은 뒤에(HAVING)
      const isG = c => (c.agg || 'group') === 'group';
      const pre = cols.map((c, i) => isG(c) ? preds[i] : preds[i].map(() => null));
      const post = cols.map((c, i) => isG(c) ? preds[i].map(() => null) : preds[i]);
      const filt = (rs, P, pick) => { const lines = []; for (let l = 0; l < nLines; l++) if (cols.some((c, i) => P[i][l])) lines.push(l); if (!lines.length) return rs; return rs.filter(r => lines.some(l => cols.every((c, i) => !P[i][l] || P[i][l].f(pick(r, c, i))))); };
      rows = filt(rows, pre, (r, c) => r[c.field]);
      const groups = new Map();
      for (const r of rows) { const key = JSON.stringify(cols.filter(isG).map(c => r[c.field])); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); }
      out = [];
      for (const g of groups.values()) out.push(cols.map(c => { const vs = g.map(r => r[c.field]); const a = c.agg || 'group'; if (a === 'group') return vs[0]; const ns = vs.filter(v => v != null && v !== '').map(Number); if (a === 'count') return vs.filter(v => v != null && v !== '').length; if (!ns.length) return null; if (a === 'sum') return ns.reduce((s, x) => s + x, 0); if (a === 'avg') return ns.reduce((s, x) => s + x, 0) / ns.length; if (a === 'max') return Math.max(...ns); return Math.min(...ns); }));
      out = filt(out, post, (r, c, i) => r[i]);
    } else {
      rows = apply(rows, (r, c) => r[c.field]);
      out = rows.map(r => cols.map(c => r[c.field]));
    }
    // 정렬: 왼쪽 열부터
    const sk = cols.map((c, i) => [c.sort, i]).filter(x => x[0]);
    if (sk.length) out.sort((a, b) => { for (const [s, i] of sk) { const c = cmp(a[i], b[i]); if (c) return s === 'desc' ? -c : c; } return 0; });
    const head = cols.map(c => { const f = c.field.split('.')[1]; return q.total && c.agg && c.agg !== 'group' ? f + AGGN[c.agg] : f; });
    const show = cols.map(c => c.show !== false);
    return { head: head.filter((h, i) => show[i]), rows: out.map(r => r.filter((v, i) => show[i])) };
  }

  // ── 채점 ──
  const fmt = v => v == null ? '' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);
  function same(a, b, ordered) {
    if (a.head.length !== b.head.length || a.rows.length !== b.rows.length) return false;
    const ra = a.rows.map(r => r.map(fmt).join('\u0001')), rb = b.rows.map(r => r.map(fmt).join('\u0001'));
    if (ordered) return ra.every((x, i) => x === rb[i]);
    return ra.slice().sort().join('\u0002') === rb.slice().sort().join('\u0002');
  }
  function grade(P, q) {
    let mine, ans, mineH, ansH;
    try { mine = run(q, P.db); mineH = run(q, P.hidden); } catch (e) { return { ok: false, title: '실행할 수 없어요', msg: e.message }; }
    ans = run(P.answer, P.db); ansH = run(P.answer, P.hidden);
    const ordered = !!P.ordered;
    if (P.answer.joins && P.answer.joins.length && !(q.joins || []).length && q.tables.length > 1)
      return { ok: false, title: '두 테이블을 잇지 않았어요', msg: `테이블을 잇지 않으면 모든 짝이 다 나와서 결과가 ${mine.rows.length}줄이 돼요. 공통 필드를 다른 테이블의 같은 필드 위로 끌어서 이어 보세요.`, mine };
    if (mine.head.length !== ans.head.length) return { ok: false, title: '보여 줄 필드가 달라요', msg: `결과에 나와야 하는 필드는 ${ans.head.length}개(${ans.head.join(', ')})예요. 지금은 ${mine.head.length}개예요. '표시' 체크도 확인해 보세요.`, mine };
    if (same(mine, ans, false) && !same(mine, ans, ordered)) return { ok: false, title: '정렬이 달라요', msg: '레코드는 맞는데 순서가 달라요. 정렬 칸을 확인해 보세요.', mine };
    if (!same(mine, ans, ordered)) {
      const miss = ans.rows.filter(r => !mine.rows.some(m => m.map(fmt).join() === r.map(fmt).join())).length;
      const extra = mine.rows.filter(r => !ans.rows.some(m => m.map(fmt).join() === r.map(fmt).join())).length;
      return { ok: false, title: '조건이 달라요', msg: `나와야 할 레코드 ${ans.rows.length}개 중 ${miss}개가 빠졌고, 나오면 안 되는 레코드가 ${extra}개 들어갔어요.`, mine };
    }
    if (!same(mineH, ansH, ordered)) {
      const diff = ansH.rows.filter(r => !mineH.rows.some(m => m.map(fmt).join() === r.map(fmt).join())).concat(mineH.rows.filter(r => !ansH.rows.some(m => m.map(fmt).join() === r.map(fmt).join())));
      return { ok: false, title: '예시 표에서만 맞아요', kind: 'hidden', msg: `보이는 데이터에서는 맞지만, 다른 데이터로 돌리면 결과가 달라져요. 차이 나는 레코드: ${diff.slice(0, 2).map(r => r.map(fmt).join(' / ')).join(', ')}. 경계값(이상·초과)이나 직접 고른 값이 없는지 보세요.`, mine };
    }
    return { ok: true, title: '정답이에요!', msg: P.why, mine };
  }

  // ── 외부 데이터 가져오기 (엑셀 시트·구분 기호 텍스트 파일 → 새 테이블) ──
  // src: { kind: 'xlsx'|'txt', rows: [[...]] 또는 lines: ['a,b', ...] }
  // o: { mode: 'new'|'append'|'link', delim: 'tab'|'semi'|'comma'|'space', header, skip: [열 번호], pk: 'auto'|'none'|열 번호, name }
  const DELIM = { tab: '\t', semi: ';', comma: ',', space: ' ' };
  const DELIM_NAME = { tab: '탭', semi: '세미콜론', comma: '쉼표', space: '공백' };
  const ro = w => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 && c % 28 !== 8 ? '으로' : '로'; };
  const eul = w => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '을' : '를'; };
  function impRows(src, o) {
    const raw = src.kind === 'txt' ? src.lines.map(l => l.split(DELIM[o.delim] || '\t')) : src.rows.map(r => r.slice());
    const n = Math.max(...raw.map(r => r.length)); raw.forEach(r => { while (r.length < n) r.push(''); });
    return raw;
  }
  function impTable(src, o) {
    const raw = impRows(src, o), n = raw[0].length;
    const names = o.header ? raw[0].map((h, i) => String(h).trim() || '필드' + (i + 1)) : raw[0].map((h, i) => '필드' + (i + 1));
    const data = (o.header ? raw.slice(1) : raw).filter(r => r.some(v => String(v).trim() !== ''));
    const keep = names.map((h, i) => i).filter(i => !(o.skip || []).includes(i));
    const num = keep.map(i => data.length > 0 && data.every(r => /^-?\d+(\.\d+)?$/.test(String(r[i]).trim())));
    let head = keep.map(i => names[i]), rows = data.map(r => keep.map((i, k) => num[k] ? +String(r[i]).trim() : String(r[i]).trim()));
    let pk = null;
    if (o.pk === 'auto') { head = ['ID'].concat(head); rows = rows.map((r, i) => [i + 1].concat(r)); pk = 'ID'; }
    else if (typeof o.pk === 'number' && keep.includes(o.pk)) pk = names[o.pk];
    return { name: String(o.name || '').trim(), head, rows, pk, cols: n };
  }
  function impGrade(P, o) {
    const t = P.target, mine = impTable(P.src, o), ans = impTable(P.src, t);
    const bad = (title, msg) => ({ ok: false, title, msg, mine });
    if (o.mode === 'append') return bad('기존 테이블에 추가했어요', `지시는 <${ans.name}> 테이블을 새로 만드는 거예요. "새 테이블로 가져오기"를 골라요.`);
    if (o.mode === 'link') return bad('연결 테이블을 만들었어요', '연결은 원본 파일을 바라보기만 해서 데이터가 이 데이터베이스에 들어오지 않아요. "새 테이블로 가져오기"를 골라요.');
    if (P.src.kind === 'txt' && o.delim !== t.delim) return bad('필드가 바르게 나뉘지 않았어요', `지금은 ${DELIM_NAME[o.delim]}${ro(DELIM_NAME[o.delim])} 나눠서 필드가 ${mine.cols}개가 됐어요. 이 파일은 ${DELIM_NAME[t.delim]}${ro(DELIM_NAME[t.delim])} 필드가 구분돼 있어요.`);
    if (!o.header && t.header) return bad('첫 행이 데이터로 들어갔어요', `필드 이름이 필드1, 필드2…가 되고, "${impRows(P.src, o)[0].join(', ')}"가 레코드 한 줄로 들어갔어요. ${P.src.kind === 'txt' ? '"첫 행에 필드 이름 포함"' : '"첫 행에 열 머리글이 있음"'}을 체크해요.`);
    const names = impTable(P.src, Object.assign({}, o, { skip: [], pk: 'none' })).head;
    const extra = (o.skip || []).filter(i => !(t.skip || []).includes(i)).map(i => names[i]), keepX = (t.skip || []).filter(i => !(o.skip || []).includes(i)).map(i => names[i]);
    if (keepX.length) return bad('가져오면 안 되는 필드가 있어요', `[${keepX.join('], [')}] 필드는 "필드 포함 안 함"으로 건너뛰어요.`);
    if (extra.length) return bad('필요한 필드를 빼 버렸어요', `[${extra.join('], [')}] 필드도 가져와야 해요.`);
    if (mine.pk !== ans.pk) {
      if (o.pk === 'auto') return bad('ID 필드가 새로 생겼어요', `"Access에서 기본 키 추가"를 고르면 일련번호 [ID] 필드가 앞에 붙어요. ${ans.pk ? `"기본 키 선택"에서 [${ans.pk}]를 골라요.` : '지시대로 "기본 키 없음"을 골라요.'}`);
      return bad('기본 키가 달라요', ans.pk ? `기본 키는 [${ans.pk}]예요. "기본 키 선택"에서 골라요.` : '지시에 기본 키를 지정하지 말라고 했어요. "기본 키 없음"을 골라요.');
    }
    if (mine.name !== ans.name) return bad('테이블 이름이 달라요', `지금 이름은 "${mine.name || '(빈칸)'}"이에요. "테이블로 가져오기" 칸에 ${ans.name}${eul(ans.name)} 넣어요.`);
    return { ok: true, title: '정답이에요!', msg: P.why, mine };
  }

  return { parseCriteria, run, grade, AGG, fmt, cmp, impTable, impGrade, DELIM_NAME };
});
