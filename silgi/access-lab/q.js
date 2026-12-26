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

  // ── 콤보 상자: 행 원본·열 개수·열 너비·바운드 열로 목록에 보이는 열과 저장되는 값을 계산 ──
  // o: { rst: '테이블/쿼리'|'값 목록', rs, cc, cw, bc, lim: '예'|'아니요' }
  function comboView(o, db) {
    if (o.rst === '값 목록') { const vals = String(o.rs || '').split(';').map(v => v.trim().replace(/^"|"$/g, '')).filter(Boolean); return { valueList: true, cols: ['값'], vis: ['값'], rows: vals.map(v => [v]), stored: '값', bound: 0 }; }
    const rs = String(o.rs || '').trim(); let tb, cols;
    let m = /^\[?([^\s\[\];]+)\]?;?$/.exec(rs);
    if (m && db[m[1]]) { tb = m[1]; cols = Object.keys(db[tb][0]); }
    else if ((m = /^select\s+(.+?)\s+from\s+\[?([^\s\[\];]+)\]?\s*;?$/i.exec(rs)) && db[m[2]]) {
      tb = m[2]; const all = Object.keys(db[tb][0]);
      cols = m[1].split(',').map(x => x.trim().replace(/^\[?[^\].]*\]?\./, '').replace(/^\[|\]$/g, ''));
      if (cols.length === 1 && cols[0] === '*') cols = all;
      const bad = cols.filter(c => !all.includes(c)); if (bad.length) return { err: `<${tb}> 테이블에 [${bad.join('], [')}] 필드가 없어요.` };
    } else return { err: rs ? `행 원본 "${rs}"는 읽을 수 없어요. 테이블 이름(예: 부서)이나 SELECT 문을 넣어요.` : '행 원본이 비어 있어요.' };
    const n = Math.max(1, Math.min(cols.length, parseInt(o.cc, 10) || 1)), used = cols.slice(0, n);
    const w = String(o.cw || '').split(';').map(x => x.trim()).map(x => x === '' ? null : parseFloat(x.replace(/cm$/i, '')));
    const width = used.map((c, i) => (w[i] == null || isNaN(w[i]) ? 2.54 : w[i]));
    const vis = used.filter((c, i) => width[i] > 0), bound = parseInt(o.bc, 10) || 0;
    if (bound < 1 || bound > cols.length) return { err: `바운드 열은 행 원본의 1~${cols.length}번째 열 중 하나여야 해요. 지금 값: ${o.bc || '(빈칸)'}` };
    return { tb, cols: used, width, vis, rows: db[tb].map(r => used.map(c => r[c])), storedRows: db[tb].map(r => r[cols[bound - 1]]), stored: cols[bound - 1], bound };
  }
  function comboGrade(P, o) {
    const t = P.target, v = comboView(o, P.db), bad = (title, msg) => ({ ok: false, title, msg, view: v });
    if (v.valueList) return bad('값 목록으로 만들었어요', '<부서> 테이블의 값을 쓰려면 행 원본 유형을 "테이블/쿼리"로 골라요.');
    if (v.err) return bad('행 원본을 확인해요', v.err);
    if (v.stored !== t.stored) return bad('저장되는 값이 달라요', `지금은 목록에서 고르면 [${v.stored}] 값이 저장돼요. 바운드 열은 행 원본의 몇 번째 열을 저장할지 정해요. [${t.stored}]는 ${v.cols.indexOf(t.stored) + 1 || '?'}번째 열이에요.`);
    if (!v.cols.includes(t.vis[0])) return bad(`[${t.vis[0]}]이 목록에 없어요`, `열 개수가 ${v.cols.length}이라 [${v.cols.join('], [')}]만 목록에 들어가요. 열 개수를 늘려요.`);
    const hidX = t.vis.filter(c => !v.vis.includes(c)), visX = v.vis.filter(c => !t.vis.includes(c));
    if (hidX.length) return bad(`[${hidX.join('], [')}]이 안 보여요`, '그 열의 열 너비가 0cm예요. 보일 열에는 0보다 큰 너비를 줘요.');
    if (visX.length) return bad(`[${visX.join('], [')}]도 목록에 보여요`, visX.includes(t.stored) ? `저장할 열은 두되 목록에서 숨기려면 그 열의 열 너비를 0cm로 해요(예: 0cm;2cm).` : `필요 없는 열은 열 개수를 줄여서 빼요.`);
    if (o.lim !== t.lim) return bad('목록에 없는 값도 입력돼요', '"목록 값만 허용"을 예로 바꾸면 목록에 없는 값은 막혀요.');
    return { ok: true, title: '정답이에요!', msg: P.why, view: v };
  }

  // ── 하위 폼: 기본 필드 연결·하위 필드 연결로 기본 폼 레코드마다 하위 폼에 나오는 레코드 ──
  // o: { src: 하위 폼 원본 개체(폼 이름), lm: 기본 필드 연결, lc: 하위 필드 연결 }, forms: { 폼 이름: 테이블 이름 }
  function subRows(o, db, main, forms) {
    const tb = forms[o.src]; if (!tb) return null;
    return db[main].map(mr => (o.lm && o.lc ? db[tb].filter(cr => String(cr[o.lc]) === String(mr[o.lm])) : db[tb].slice()));
  }
  function subGrade(P, o) {
    const t = P.target, bad = (title, msg) => ({ ok: false, title, msg });
    if (!o.src) return bad('하위 폼이 없어요', `위의 폼 목록에서 [${t.src}] 폼을 기본 폼의 빈 영역으로 끌어 놓아요.`);
    if (o.src !== t.src) return bad('다른 폼을 넣었어요', `하위 폼의 원본 개체는 [${t.src}]여야 해요.`);
    if (!o.lm && !o.lc) return bad('모든 레코드가 나와요', '연결 필드가 비어 있어서 기본 폼에서 무엇을 고르든 하위 폼에 전체 레코드가 나와요. 기본 필드 연결과 하위 필드 연결을 채워요.');
    if (!o.lm || !o.lc) return bad('연결 필드가 하나 비었어요', '기본 필드 연결(기본 폼 쪽)과 하위 필드 연결(하위 폼 쪽)을 둘 다 채워야 연결돼요.');
    for (const db of [P.db, P.hidden]) {
      const mine = subRows(o, db, t.main, P.forms), ans = subRows(t, db, t.main, P.forms);
      for (let i = 0; i < ans.length; i++) {
        const a = ans[i].map(r => JSON.stringify(r)).sort().join(), b = mine[i].map(r => JSON.stringify(r)).sort().join();
        if (a !== b) return bad(mine.every(x => !x.length) ? '하위 폼이 비었어요' : '다른 레코드가 나와요', `${db === P.db ? '' : '다른 데이터로 돌려 보니 '}${db[t.main][i][Object.keys(db[t.main][0])[1]]} 레코드에서 하위 폼에 ${ans[i].length}개가 나와야 하는데 ${mine[i].length}개가 나와요. 두 폼에 같은 값이 들어 있는 필드끼리 이어요.`);
      }
    }
    return { ok: true, title: '정답이에요!', msg: P.why };
  }

  // ── 이벤트 프로시저: 조각으로 만든 VBA 몇 줄을 실행 (Me.Filter / Me.FilterOn / DoCmd.OpenReport 정도만) ──
  function vbaTok(line) {
    const t = []; let i = 0; const s = line;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') { let j = i + 1, v = ''; for (;;) { if (j >= s.length) throw new Error('큰따옴표가 닫히지 않았어요'); if (s[j] === '"') { if (s[j + 1] === '"') { v += '"'; j += 2; continue; } break; } v += s[j++]; } t.push({ k: 'str', v }); i = j + 1; continue; }
      if (c === '&' || c === '=' || c === ',') { t.push({ k: c }); i++; continue; }
      let j = i; while (j < s.length && !/[\s"&=,]/.test(s[j])) j++;
      t.push({ k: 'id', v: s.slice(i, j).replace(/^\[|\]$/g, '') }); i = j;
    }
    return t;
  }
  function vbaExpr(ts, env) {
    if (!ts.length) return { v: undefined };
    let out = '', want = true;
    for (const tk of ts) {
      if (want) {
        if (tk.k === 'str') out += tk.v;
        else if (tk.k === 'id') { const n = tk.v.replace(/^Me[.!]/i, ''); if (!(n in env)) throw new Error(`${tk.v}는 이 폼에 없는 이름이에요`); out += env[n]; }
        else throw new Error('& 앞뒤에 값이 있어야 해요');
        want = false;
      } else { if (tk.k !== '&') throw new Error('값과 값 사이는 &로 이어요'); want = true; }
    }
    if (want) throw new Error('& 뒤에 값이 빠졌어요');
    return { v: out };
  }
  function vbaRun(lines, env) {
    const st = { filter: '', filterOn: false, report: null, form: null };
    for (const raw of lines) {
      const line = raw.trim(); if (!line) continue;
      const ts = vbaTok(line), h = ts[0];
      if (!h || h.k !== 'id') throw new Error(`"${line}"을 읽을 수 없어요`);
      const head = h.v.toLowerCase();
      if (head === 'me.filter' || head === 'me.filteron') {
        if (!ts[1] || ts[1].k !== '=') throw new Error(`${h.v} 뒤에는 = 가 와야 해요`);
        if (head === 'me.filteron') { const w = (ts[2] || {}).v || ''; if (!/^(true|false)$/i.test(w) || ts.length > 3) throw new Error('Me.FilterOn에는 True나 False를 넣어요'); st.filterOn = /^true$/i.test(w); }
        else st.filter = vbaExpr(ts.slice(2), env).v || '';
      } else if (head === 'me.requery') { /* 다시 읽기만 함 */ }
      else if (head === 'docmd.openreport' || head === 'docmd.openform') {
        const args = [[]]; ts.slice(1).forEach(tk => { if (tk.k === ',') args.push([]); else args[args.length - 1].push(tk); });
        const name = vbaExpr(args[0], env).v, view = args[1] && args[1].length ? args[1].map(x => x.v).join('') : '';
        const o = { name, view, filterName: args[2] && args[2].length ? vbaExpr(args[2], env).v : '', where: args[3] && args[3].length ? vbaExpr(args[3], env).v : '' };
        if (head === 'docmd.openreport') st.report = o; else st.form = o;
      } else throw new Error(`${h.v}는 이 연습에서 쓰지 않아요`);
    }
    return st;
  }
  // 조건 문자열(예: 부서코드 = 'D1') → 레코드 거르기. 따옴표 없는 글자는 액세스가 매개 변수로 묻는다
  function whereRows(where, rows) {
    const m = /^\s*\[?([^\s\[\]=<>]+)\]?\s*(=|<>)\s*(.+?)\s*$/.exec(where || '');
    if (!m) throw new Error(`조건 "${where}"을 읽을 수 없어요`);
    let v = m[3], q = /^'(.*)'$/.exec(v) || /^"(.*)"$/.exec(v);
    if (q) v = q[1]; else if (/^-?\d+(\.\d+)?$/.test(v)) v = +v; else return { ask: v };
    if (rows.length && !(m[1] in rows[0])) return { ask: m[1] };
    return { rows: rows.filter(r => (m[2] === '=') === (String(r[m[1]]) === String(v))) };
  }
  function evGrade(P, lines) {
    const bad = (title, msg, extra) => Object.assign({ ok: false, title, msg }, extra || {});
    for (const db of [P.db, P.hidden]) {
      const opts = [...new Set(db[P.table].map(r => r[P.field]))];
      for (const val of opts) {
        const env = { [P.ctl]: val }; let st;
        try { st = vbaRun(lines, env); } catch (e) { return bad('코드를 실행할 수 없어요', e.message); }
        const want = db[P.table].filter(r => String(r[P.field]) === String(val));
        let where;
        if (P.ev === 'filter') {
          if (st.report || st.form) return bad('폼을 거르는 코드가 아니에요', '지금 폼에서 고른 값으로 레코드를 거르려면 Me.Filter와 Me.FilterOn을 써요.');
          if (!st.filter) return bad('조건이 없어요', 'Me.Filter = 에 조건 문자열을 넣어요.');
          if (!st.filterOn) return bad('필터가 켜지지 않았어요', `조건(${st.filter})은 들어갔지만 Me.FilterOn = True가 없어서 레코드가 그대로예요.`);
          where = st.filter;
        } else {
          if (st.form && !st.report) return bad('폼을 열었어요', '보고서를 여는 명령은 DoCmd.OpenReport예요.');
          if (!st.report) return bad('보고서를 열지 않았어요', 'DoCmd.OpenReport로 보고서를 열어요.');
          if (st.report.name !== P.report) return bad('보고서 이름이 달라요', `열 보고서는 "${P.report}"예요.`);
          if (!/^acViewPreview$/i.test(st.report.view)) return bad(/^acViewNormal$/i.test(st.report.view) || !st.report.view ? '바로 인쇄돼요' : '보기 방식이 달라요', '인쇄 미리 보기로 열려면 두 번째 자리에 acViewPreview를 넣어요. 비워 두거나 acViewNormal이면 바로 인쇄돼요.');
          if (st.report.filterName && !st.report.where) return bad('조건이 세 번째 자리에 들어갔어요', '세 번째 자리는 필터 이름, 네 번째 자리가 Where 조건이에요. acViewPreview 뒤에 쉼표를 하나 더 넣어 세 번째 자리를 비워요.');
          if (!st.report.where) return bad('조건이 없어요', `보고서가 전체 레코드로 열려요. 네 번째 자리에 ${P.field} 조건을 넣어요.`);
          where = st.report.where;
        }
        let r; try { r = whereRows(where, db[P.table]); } catch (e) { return bad('조건을 읽을 수 없어요', e.message); }
        if (r.ask) return bad(`"${r.ask}" 값을 묻는 창이 떠요`, `만들어진 조건: ${where}. ${/^[A-Za-z가-힣]/.test(r.ask) && r.ask === String(val) ? `텍스트 값은 작은따옴표로 감싸야 해요(${P.field} = '${val}').` : '필드 이름을 확인해요.'}`, { where });
        if (r.rows.length !== want.length || r.rows.some(x => String(x[P.field]) !== String(val))) return bad(db === P.db ? '다른 레코드가 나와요' : '예시 데이터에서만 맞아요', `${val} 값을 골랐을 때 ${want.length}개가 나와야 하는데 ${r.rows.length}개가 나와요.`, { where });
      }
    }
    return { ok: true, title: '정답이에요!', msg: P.why };
  }

  return { parseCriteria, run, grade, AGG, fmt, cmp, impTable, impGrade, DELIM_NAME, comboView, comboGrade, subRows, subGrade, vbaRun, whereRows, evGrade };
});
