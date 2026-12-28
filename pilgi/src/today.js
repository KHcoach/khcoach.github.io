/* 홈 '오늘의 개념' 데이터: /today.js 를 만든다 (홈에서 43만 바이트 문제 은행 전체를 읽지 않으려고 필요한 문항만 뽑아 둠)
   - PLAN: 날짜 → 은행 문항 번호(KHBANK 인덱스, 0부터). 릴스 게시일과 맞출 때 여기에 적는다
   - 지정이 없는 날은 POOL(☆3, 두 기준 공통, 세 과목 20개씩 번갈아 60개)에서 날짜 순서대로 돈다
   - 실행: node pilgi/src/today.js (pilgi/src/build.js 끝에서도 부름) */
const fs = require('fs'), path = require('path');
const PLAN = {
  '2026-12-22': 228, // DNS
  '2026-12-23': 231, // IoT (6회 출현)
  '2026-12-24': 405, // 배열 수식 곱하기=AND (6회)
  '2026-12-25': 385, // 게이트웨이
  '2026-12-26': 142, // AutoExec 매크로 (6회)
  '2026-12-27': 586, // 방화벽 (4회)
  '2026-12-28': 759, // IPv6 주소 유형 (4회)
  '2026-12-30': 759  // IPv6 재게시 (12/28 미게시분)
};
global.window = global.window || {};
require(path.join(__dirname, '..', 'bank.js'));
const B = window.KHBANK;
for (const [d, i] of Object.entries(PLAN)) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !B[i]) throw new Error('오늘의 개념 지정 오류: ' + d + ' → ' + i); }
// 세 과목이 하루씩 번갈아 나오게: 과목마다 20문항씩 고르게 뽑아 컴퓨터 일반 → 스프레드시트 → 데이터베이스 순서로 섞음
const SUBJ = ['컴퓨터 일반', '스프레드시트 일반', '데이터베이스 일반'];
const per = SUBJ.map(sj => { const c = B.map((b, i) => i).filter(i => B[i][0] === sj && B[i][6] === 3 && !B[i][7] && !Object.values(PLAN).includes(i)); return Array.from({ length: 20 }, (_, k) => c[Math.floor(k * c.length / 20)]); });
const POOL = []; for (let k = 0; k < 20; k++) per.forEach(x => POOL.push(x[k]));
if (new Set(POOL).size !== 60) throw new Error('오늘의 개념 자동 문항 중복');
const items = {};
[...Object.values(PLAN), ...POOL].forEach(i => { const b = B[i]; items[i] = [b[0], b[1], b[2], b[3], b[4], b[5]]; });
const out = '/* 자동 생성: pilgi/src/today.js. 직접 고치지 말 것. 문항 = [과목, 문제, 보기, 정답 번호, 해설, 단원] */\nwindow.KHTODAY = ' +
  JSON.stringify({ plan: PLAN, pool: POOL, items }).replace(/\],"/g, '],\n"') + ';\n';
fs.writeFileSync(path.join(__dirname, '..', '..', 'today.js'), out);
console.log('오늘의 개념: 지정 ' + Object.keys(PLAN).length + '일, 자동 ' + POOL.length + '문항, ' + Math.round(out.length / 1024) + 'KB');
