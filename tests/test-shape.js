// 직접 입력 채점 빈틈 테스트 (shape.js + 문제별 변형 데이터)
// 1) 82문제 모범 답안: 모양 검사에 안 걸리고 변형 데이터에서도 맞음
// 2) 흔한 실수 4종(한 칸 자리에 범위, 숫자 자리에 셀, 움직일 주소 고정, 고정할 범위 $ 빼기) 중 예시 표에서 값이 같은 것: 모두 막힘
// 3) 다른 풀이(IF 중첩, AVERAGEIFS, 혼합 참조 등): 판정이 바뀌지 않음
const K = require('../engine.js'); const { problems: P } = require('../problems.js'); const S = require('../shape.js');
const at = x => { const m = /([A-Z]+)(\d+)/.exec(x); return { r: +m[2] - 1, c: K.colToNum(m[1]) }; };
function vals(p, src, data) {
  const [a, b] = p.target.split(':'), A = at(a), B = b ? at(b) : A, ast = K.parse(src), o = [];
  for (let r = A.r; r <= B.r; r++) for (let c = A.c; c <= B.c; c++) o.push(K.evaluate(ast, data, { row: A.r, col: A.c, dr: r - A.r, dc: c - A.c }).value);
  return o;
}
const eq = (a, b) => a.length === b.length && a.every((v, i) => K.same(v, b[i]));
function variantData(p, vr) { const d = p.data.map(r => r.slice()); for (const [a1, v] of Object.entries(vr.set)) { const { r, c } = at(a1); while (d.length <= r) d.push([]); d[r][c] = v; } return d; }
// 화면의 판정과 같은 순서: 값 → 모양 검사 → 변형 데이터
function verdict(p, src) {
  let u; try { u = vals(p, src, p.data); } catch (e) { return 'error'; }
  if (!eq(u, vals(p, p.solution, p.data))) return 'wrong';
  const sh = S.check(K, p, src);
  if (sh.some(x => x.kind !== 'spill')) return 'shape:' + sh.map(x => x.kind).join(',');
  for (const vr of p.variants || []) { const d = variantData(p, vr); if (!eq(vals(p, src, d), vals(p, p.solution, d))) return 'variant'; }
  if (sh.length) return 'risk:spill';
  return 'ok';
}
let fail = 0;
// 1) 모범 답안
P.forEach((p, k) => { if (p.kind === 'cf' || p.kind === 'af') return; const v = verdict(p, p.solution); if (v !== 'ok') { fail++; console.log('FAIL solution', k + 1, v); } });
// 2) 흔한 실수
const RE = /(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(])(:\$?[A-Z]{1,3}\$?\d+)?/g;
let tried = 0, blocked = 0; const by = {};
P.forEach((p, k) => {
  if (p.kind === 'cf' || p.kind === 'af') return;
  const s = p.solution, [a, b] = p.target.split(':'), r1 = +/\d+/.exec(a)[0], r2 = +/\d+/.exec(b || a)[0], muts = [];
  for (const m of s.matchAll(RE)) {
    const [all, c1, col, rs, row, rng] = m, i = m.index, rep = x => s.slice(0, i) + x + s.slice(i + all.length);
    if (!rng) { if (!c1 && !rs) { muts.push(['abs', rep('$' + col + '$' + row)]); if (+row === r1 && r2 > r1) muts.push(['rangeInScalar', rep(col + row + ':' + col + r2)]); } }
    else if (c1 || rs) muts.push(['unfix', rep(all.replace(/\$/g, ''))]);
  }
  for (const m of s.matchAll(/,(\d+)\)/g)) muts.push(['digitsToCell', s.slice(0, m.index) + ',$D$2)' + s.slice(m.index + m[0].length)]);
  muts.forEach(([kind, src]) => {
    if (src === s) return;
    if (/OFFSET\(\$?[A-Z]+\$?\d+:/.test(src) && !/OFFSET\(\$?[A-Z]+\$?\d+:/.test(s)) return; // 높이·너비를 정한 OFFSET의 기준에 범위: 엑셀 2021에서도 쏟아지지 않음 (실수 아님)
    const v = verdict(p, src); if (v === 'wrong' || v === 'error') return;
    tried++; by[kind] = by[kind] || [0, 0]; by[kind][0]++;
    if (v === 'ok') { fail++; console.log('FAIL not blocked', k + 1, kind, src); } else { blocked++; by[kind][1]++; }
  });
});
console.log(`예시 표에서 값이 같은 흔한 실수 ${tried}건 중 ${blocked}건 막힘`, JSON.stringify(by));
// 3) 다른 풀이: 지금 받는 판정(정답 또는 감점 위험)이 그대로여야 함
const ALT = [[23, '=HLOOKUP(C2, $B$11:$D$12, 2, FALSE)'], [39, '=DAVERAGE(A1:E9, 5, A11:B12)'], [42, '=DCOUNTA(A1:E9, 1, A11:B13)'], [46, '=VLOOKUP(C2, $A$12:$B$14, 2, FALSE)'], [46, '=VLOOKUP(C2,$A$12:$B$14,2,0)'],
  [48, '=SUMIF($B$2:$B$9, A12, $E$2:$E$9)'], [49, '=SUMIFS($E$2:$E$9, $B$2:$B$9, $A12, $C$2:$C$9, B$11)'], [50, '=COUNTIFS($B$2:$B$9, $A12, $C$2:$C$9, B$11)'], [73, '=SUMIFS($E$2:$E$9, $B$2:$B$9, A12, $D$2:$D$9, ">=70")'], [74, '=SUMIFS($E$2:$E$9, $B$2:$B$9, A12, $C$2:$C$9, "상병")'],
  [1, '=ROUND(0.4*D2+0.6*E2,1)'], [1, '=ROUND(D2*40%+E2*60%,1)'], [1, '=ROUND($D2*0.4+$E2*0.6,1)'],
  [2, '=IF(AND(D2>=60,E2>=60,(D2+E2)/2>=70),"합격","불합격")'], [2, '=IF(AND($D2>=60,$E2>=60,AVERAGE($D2:$E2)>=70),"합격","불합격")'],
  [4, '=IF(E2>=90,"우수",IF(E2>=70,"보통","노력"))'], [64, '=IF(B2>=90,"A",IF(B2>=80,"B",IF(B2>=70,"C","D")))'],
  [12, '=COUNTIFS($B$2:$B$9,$A12,$E$2:$E$9,">=70")&"명"'], [12, '=COUNTIFS(B$2:B$9,A12,E$2:E$9,">=70")&"명"'],
  [24, '=ROUND(AVERAGEIFS($D$2:$D$9,$B$2:$B$9,A12),0)&"점"'], [54, '=EDATE(B2,18)'], [54, '=DATE(YEAR($B2),MONTH($B2)+18,DAY($B2))'],
  [55, '=COUNT(IF((B$2:B$9=A12)*(E$2:E$9>=70),1))'], [55, '=SUM(($B$2:$B$9=A12)*($E$2:$E$9>=70))'],
  [67, '=RANK.EQ(B2,$B$2:$B$9)'], [67, '=RANK(B2,B$2:B$9)'], [68, '=COUNTIF(B$2:B$9,">="&D2)']];
let altN = 0;
ALT.forEach(([n, f]) => {
  const p = P[n - 1]; let base; try { base = eq(vals(p, f, p.data), vals(p, p.solution, p.data)); } catch (e) { base = false; }
  if (!base) return; // 지금도 값이 다른 풀이는 대상이 아님
  altN++; const v = verdict(p, f);
  if (v !== 'ok') { fail++; console.log('FAIL alternative changed', n, f, v); }
});
console.log(`다른 풀이 ${altN}개 판정 그대로`);
// 4) 실전 세트 1: 모범 답안은 안 걸리고, 예시 표에서 값이 같은 흔한 실수는 막힘
global.window = global.window || globalThis; require('../silgi/set/set1.js');
const SET = globalThis.KHSet1; let setN = 0, setB = 0;
SET.questions.forEach(q => {
  if (q.kind === 'udf') return;
  const p = { solution: q.solution, target: q.target, data: SET.data, kind: q.kind };
  if (S.check(K, p, q.solution).length) { fail++; console.log('FAIL set solution flagged', q.no); }
  const s = q.solution, [a, b] = q.target.split(':'), r1 = +/\d+/.exec(a)[0], r2 = +/\d+/.exec(b || a)[0], muts = [];
  for (const m of s.matchAll(RE)) { const [all, c1, col, rs, row, rng] = m, i = m.index, rep = x => s.slice(0, i) + x + s.slice(i + all.length);
    if (!rng) { if (!c1 && !rs) { muts.push(rep('$' + col + '$' + row)); if (+row === r1 && r2 > r1) muts.push(rep(col + row + ':' + col + r2)); } } else if (c1 || rs) muts.push(rep(all.replace(/\$/g, ''))); }
  muts.forEach(f => { let u; try { u = vals(p, f, SET.data); } catch (e) { return; } if (!eq(u, vals(p, s, SET.data))) return; setN++;
    if (S.check(K, p, f).length) setB++; else { fail++; console.log('FAIL set not blocked', q.no, f); } });
});
console.log(`세트 1: 예시 표에서 값이 같은 흔한 실수 ${setN}건 중 ${setB}건 막힘`);
console.log(fail ? `${fail} FAIL` : 'ALL PASS shape');
process.exit(fail ? 1 : 0);
