// 선지별 해설 검사: node pilgi/src/ox/check.js [파일...]
const fs = require('fs'), path = require('path');
const dir = __dirname, src = path.join(dir, '..');
const files = process.argv.slice(2).length ? process.argv.slice(2).map(f => path.basename(f)) : fs.readdirSync(dir).filter(f => /^b\d\d-s[123]\.js$/.test(f));
let bad = 0;
for (const f of files) {
  const rows = require(path.join(src, f)), ox = require(path.join(dir, f));
  if (rows.length !== ox.length) { console.log(f, '행 수 다름', rows.length, ox.length); bad++; continue; }
  ox.forEach((r, i) => {
    if (!Array.isArray(r) || r.length !== 4 || r.some(s => typeof s !== 'string' || s.trim().length < 8)) { console.log(f, i, '형식 오류'); bad++; }
    else if (r.some(s => /[1-4]번(은|는|이|과|도| )|①|②|③|④/.test(s))) { console.log(f, i, '보기 번호 사용'); bad++; }
    else if (r.some(s => s.length > 160)) { console.log(f, i, '너무 김'); bad++; }
  });
}
console.log(bad ? 'FAIL ' + bad : 'OK ' + files.length + ' files');
process.exit(bad ? 1 : 0);
