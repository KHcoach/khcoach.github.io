// 문제 원본(src/bNN-*.js)을 합쳐 pilgi/bank.js를 만든다.
// 주의: 기록(정답률, 오답노트)이 문제 번호로 저장되므로 새 문제는 항상 새 묶음 파일(bNN)로 "뒤에" 추가한다.
// 기존 묶음 파일 중간에 문제를 끼워 넣거나 순서를 바꾸지 말 것. 고칠 때는 문장만 고친다.
const fs = require('fs'), path = require('path');
const SUBJ = { 1: '컴퓨터 일반', 2: '스프레드시트 일반', 3: '데이터베이스 일반' };
const files = fs.readdirSync(__dirname).filter(f => /^b\d\d-s[123]\.js$/.test(f)).sort();
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
const out = [];
// 선지별 해설(src/ox/): 문제 번호 순서. 앞의 73개는 index.html에 들어 있는 문제(q00.js)
const oxDir = path.join(__dirname, 'ox'), oxOf = f => fs.existsSync(path.join(oxDir, f)) ? require(path.join(oxDir, f)) : null;
const q00 = oxOf('q00.js'), ox = Array.from({ length: 73 }, (_, i) => (q00 && q00[i]) || null);
for (const f of files) {
  const sub = SUBJ[f.match(/s(\d)/)[1]];
  const oxr = oxOf(f); let row = -1;
  if (oxr && oxr.length !== require(path.join(__dirname, f)).length) throw new Error('선지 해설 행 수가 다름: ' + f);
  for (const [unit, freq, q, opts, exp, std] of require(path.join(__dirname, f))) {
    row++;
    if (std && !['26', '27'].includes(std)) throw new Error('기준 표시 오류: ' + q);
    if (opts.length !== 4 || new Set(opts).size !== 4) throw new Error('보기 4개가 아님/중복: ' + q);
    if (/[1-4]번(은|는|이|과|도)/.test(exp)) throw new Error('해설에 보기 번호: ' + q);
    let h = hash(q); const idx = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    out.push([sub, q, idx.map(i => opts[i]), idx.indexOf(0), exp, unit, freq].concat(std ? [std] : []));
    const o4 = oxr && oxr[row];
    if (o4 && (o4.length !== 4 || o4.some(x => typeof x !== 'string' || !x.trim()))) throw new Error('선지 해설 형식 오류: ' + q);
    ox.push(o4 ? idx.map(i => o4[i]) : null);
  }
}
const dup = out.map(x => x[1]).filter((q, i, a) => a.indexOf(q) !== i);
if (dup.length) throw new Error('중복 문제: ' + dup.join(' / '));
fs.writeFileSync(path.join(__dirname, '..', 'bank.js'), '/* 자동 생성: pilgi/src/build.js. 직접 고치지 말 것 */\nwindow.KHBANK = ' + JSON.stringify(out).replace(/\],\[/g, '],\n[') + ';\n');
{ // 홈 화면 필기 진도 막대의 전체 문항 수를 맞춘다
  const home = path.join(__dirname, '..', '..', 'index.html');
  const h = fs.readFileSync(home, 'utf8'), h2 = h.replace(/const PILGI_TOTAL = \d+;/, `const PILGI_TOTAL = ${out.length};`);
  if (h2 !== h) fs.writeFileSync(home, h2);
}
fs.writeFileSync(path.join(__dirname, '..', 'ox.js'), '/* 자동 생성: pilgi/src/build.js. 직접 고치지 말 것 */\nwindow.KHOX = ' + JSON.stringify(ox).replace(/\],\[/g, '],\n[').replace(/null,/g, 'null,\n') + ';\n');
console.log('선지 해설', ox.filter(Boolean).length + '/' + ox.length);
const cnt = {}; out.forEach(x => { const key = x[0] + ' ☆' + x[6]; cnt[key] = (cnt[key] || 0) + 1; });
console.log(out.length + '문항', cnt, '정답 위치', [0, 1, 2, 3].map(a => out.filter(x => x[3] === a).length));
require('./today.js'); // 홈 '오늘의 개념' 데이터도 다시 만든다
