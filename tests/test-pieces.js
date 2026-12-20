// 조각 모드(pieces.js) 테스트: 정답 조각을 이으면 모범 답안과 같은 수식이 되는지, 조각·오답 조각 수가 범위 안인지
const K = require('../engine.js'); const { problems: P } = require('../problems.js'); const KP = require('../pieces.js');
const sig = s => JSON.stringify(K.tokenize(s.replace(/^=/, '')).map(t => [t.t, t.v, t.col, t.row, t.absC, t.absR]));
let fail = 0, on = 0;
P.forEach((p, i) => {
  const z = KP.make(K, p), no = i + 1;
  if (z.off) { if (p.kind !== 'cf' && p.kind !== 'af') { fail++; console.log('FAIL off', no, z.off); } return; }
  on++;
  if (sig('=' + z.answer.join('')) !== sig(p.solution)) { fail++; console.log('FAIL join', no); }
  if (z.answer.length > 14) { fail++; console.log('FAIL too many', no, z.answer.length); }
  if (z.wrong.length < 2 || z.wrong.length > 4) { fail++; console.log('FAIL wrong count', no, z.wrong.length); }
  if (z.wrong.some(w => z.answer.includes(w))) { fail++; console.log('FAIL wrong equals answer', no); }
  if (z.bank.length !== z.answer.length + z.wrong.length) { fail++; console.log('FAIL bank', no); }
  // 함정 조각은 모두 ok:false (화면은 ok:false 조각이 하나라도 들어가면 정답으로 치지 않는다)
  if (z.bank.filter(c => !c.ok).length !== z.wrong.length || z.bank.some(c => !c.ok && !c.why)) { fail++; console.log('FAIL trap mark', no); }
  z.wrong.forEach(w => { const r = /\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)/.exec(w); if (r && (K.colToNum(r[1]) > K.colToNum(r[3]) || +r[2] > +r[4])) { fail++; console.log('FAIL reversed range', no, w); } });
  const again = KP.make(K, p); if (JSON.stringify(again.bank) !== JSON.stringify(z.bank)) { fail++; console.log('FAIL not stable', no); }
});
// 흔한 실수 조각: 정한 문제에 들어 있고, 그 조각으로 바꿔 넣은 수식은 예시 표에서 값이 달라야 한다
const at = x => { const m = /([A-Z]+)(\d+)/.exec(x); return { r: +m[2] - 1, c: K.colToNum(m[1]) }; };
function vals(p, src) { const [a, b] = p.target.split(':'), A = at(a), B = b ? at(b) : A, ast = K.parse(src), o = []; for (let r = A.r; r <= B.r; r++) for (let c = A.c; c <= B.c; c++) o.push(K.evaluate(ast, p.data, { row: A.r, col: A.c, dr: r - A.r, dc: c - A.c }).value); return o; }
// [바꿀 부분, 바꿔 넣을 글자, 맨 앞 오답 조각]
const COMMON = { 68: [/"(>=)"&D2/, '">=D2"', '">=D2"'], 22: [/">="&AVERAGE\(D2:D9\)/, '">=AVERAGE(D2:D9)"', '">=AVERAGE(D2:D9)"'], 44: [/">"&E2/, '">E2"', '">E2"'],
  10: [/,0\)\)$/, ',1))', '1'], 13: [/,0\)\)$/, ',1))', '1'], 41: [/,0\)\)$/, ',1))', '),1))'], 51: [/,0\),/, ',1),', ',1'],
  23: [/FALSE/, 'TRUE', 'TRUE'], 46: [/FALSE/, 'TRUE', 'TRUE'], 47: [/FALSE/, 'TRUE', 'TRUE'] };
let commonN = 0;
Object.entries(COMMON).forEach(([no, [re, to, piece]]) => {
  const p = P[no - 1], z = KP.make(K, p), sol = p.solution.replace(/^=/, ''), src = sol.replace(re, to);
  if (z.wrong[0] !== piece) { fail++; console.log('FAIL common piece', no, z.wrong[0]); return; }
  if (src === sol) { fail++; console.log('FAIL common replace', no); return; }
  const a = vals(p, src), b = vals(p, sol);
  if (a.every((v, i) => K.same(v, b[i]))) { fail++; console.log('FAIL common same value', no, src); } else commonN++;
});
if (commonN !== 10) { fail++; console.log('FAIL common count', commonN); }
console.log(fail ? `${fail} FAIL` : `ALL PASS ${on} piece problems`);
process.exit(fail ? 1 : 0);
