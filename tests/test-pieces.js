// 조각 모드(pieces.js) 테스트: 정답 조각을 이으면 모범 답안과 같은 수식이 되는지, 조각·오답 조각 수가 범위 안인지
const K = require('../engine.js'); const { problems: P } = require('../problems.js'); const KP = require('../pieces.js');
const sig = s => JSON.stringify(K.tokenize(s.replace(/^=/, '')).map(t => [t.t, t.v, t.col, t.row, t.absC, t.absR]));
let fail = 0, on = 0, dropped = 0; const droppedAt = [];
function vals(p, src) { const [a, b] = p.target.split(':'), q = x => { const m = /([A-Z]+)(\d+)/.exec(x); return { r: +m[2] - 1, c: K.colToNum(m[1]) }; };
  const A = q(a), B = b ? q(b) : A, ast = K.parse(src), out = [];
  for (let r = A.r; r <= B.r; r++) for (let c = A.c; c <= B.c; c++) out.push(K.evaluate(ast, p.data, { row: A.r, col: A.c, dr: r - A.r, dc: c - A.c }).value);
  return out; }
P.forEach((p, i) => {
  const z = KP.make(K, p), no = i + 1;
  if (z.off) { if (p.kind !== 'cf' && p.kind !== 'af') { fail++; console.log('FAIL off', no, z.off); } return; }
  on++;
  if (sig('=' + z.answer.join('')) !== sig(p.solution)) { fail++; console.log('FAIL join', no); }
  if (z.answer.length > 14) { fail++; console.log('FAIL too many', no, z.answer.length); }
  if (z.wrong.length < 2 || z.wrong.length > 4) { fail++; console.log('FAIL wrong count', no, z.wrong.length); }
  if (z.wrong.some(w => z.answer.includes(w))) { fail++; console.log('FAIL wrong equals answer', no); }
  if (z.bank.length !== z.answer.length + z.wrong.length) { fail++; console.log('FAIL bank', no); }
  // 함정 조각을 제자리에 넣어 채점: 모범 답안과 모든 칸 값이 같으면 실패 (이 검사는 pieces.js와 따로 계산)
  const good = vals(p, p.solution);
  z.wrong.forEach((w, k) => { const parts = z.answer.slice(); parts[z.at[k]] = w; let mine; try { mine = vals(p, '=' + parts.join('')); } catch (e) { return; }
    if (mine.every((v, j) => K.same(v, good[j]))) { fail++; console.log('FAIL trap graded right', no, w); } });
  z.wrong.forEach(w => { const r = /\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)/.exec(w); if (r && (K.colToNum(r[1]) > K.colToNum(r[3]) || +r[2] > +r[4])) { fail++; console.log('FAIL reversed range', no, w); } });
  dropped += z.dropped.length; if (z.dropped.length) droppedAt.push(no);
  const again = KP.make(K, p); if (JSON.stringify(again.bank) !== JSON.stringify(z.bank)) { fail++; console.log('FAIL not stable', no); }
});
console.log(`버려진 함정 ${dropped}개: ${droppedAt.join(', ')}번`);
console.log(fail ? `${fail} FAIL` : `ALL PASS ${on} piece problems`);
process.exit(fail ? 1 : 0);
