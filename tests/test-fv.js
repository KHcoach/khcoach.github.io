// first-visit(fv.js) 설치 검사: count.js를 쓰는 모든 쪽에 fv.js가 <head>의 meta charset 바로 다음에 한 번씩 있는지
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..');
const files = execSync('git ls-files "*.html"', { cwd: root }).toString().trim().split('\n');
let withGc = 0, ok = 0, fail = 0; const noGc = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  const gc = (s.match(/gc\.zgo\.at\/count\.js/g) || []).length, fv = (s.match(/src="\/fv\.js"/g) || []).length;
  if (!gc) { noGc.push(f); if (fv) { fail++; console.log('FAIL fv.js without count.js', f); } continue; }
  withGc++;
  if (fv !== 1) { fail++; console.log('FAIL fv.js count', f, fv); continue; }
  if (!/<meta charset="utf-8">\s*<script src="\/fv\.js"><\/script>/.test(s)) { fail++; console.log('FAIL fv.js not first in head', f); continue; }
  if (s.indexOf('src="/fv.js"') > s.indexOf('</head>')) { fail++; console.log('FAIL fv.js not in head', f); continue; }
  ok++;
}
// 빌드 템플릿도 같은 자리에 있어야 다음 빌드에서 안 빠진다
const b = fs.readFileSync(path.join(root, 'hamsu/src/build.js'), 'utf8');
if (!/<meta charset="utf-8">\s*<script src="\/fv\.js"><\/script>/.test(b)) { fail++; console.log('FAIL build.js template'); }
console.log(`HTML ${files.length}쪽 중 count.js ${withGc}쪽, fv.js 바른 자리 ${ok}쪽. count.js 없는 쪽(${noGc.length}): ${noGc.join(', ')}`);
console.log(fail ? `${fail} FAIL` : 'ALL PASS fv');
process.exit(fail ? 1 : 0);
