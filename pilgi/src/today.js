/* 홈 '오늘의 개념' 데이터: /today.js 를 만든다 (홈에서 43만 바이트 문제 은행 전체를 읽지 않으려고 필요한 문항만 뽑아 둠)
   - PLAN: 날짜 → 은행 문항 번호(KHBANK 인덱스, 0부터). 릴스 게시일과 맞출 때 여기에 적는다
   - 지정이 없는 날은 POOL(☆3, 두 기준 공통 문항 중 고르게 60개)에서 날짜 순서대로 돈다
   - 실행: node pilgi/src/today.js (pilgi/src/build.js 끝에서도 부름) */
const fs = require('fs'), path = require('path');
const PLAN = {
  '2026-12-22': 4,   // FIND 대소문자
  '2026-12-23': 1,   // TRIM
  '2026-12-24': 490, // LEFT+1
  '2026-12-25': 7,   // WEEKDAY
  '2026-12-26': 150, // 차수
  '2026-12-27': 103, // Is Null
  '2026-12-28': 131  // 짧은 텍스트 255자
};
global.window = global.window || {};
require(path.join(__dirname, '..', 'bank.js'));
const B = window.KHBANK;
for (const [d, i] of Object.entries(PLAN)) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !B[i]) throw new Error('오늘의 개념 지정 오류: ' + d + ' → ' + i); }
const cand = B.map((b, i) => i).filter(i => B[i][6] === 3 && !B[i][7] && !Object.values(PLAN).includes(i));
const POOL = Array.from({ length: 60 }, (_, k) => cand[Math.floor(k * cand.length / 60)]);
const items = {};
[...Object.values(PLAN), ...POOL].forEach(i => { const b = B[i]; items[i] = [b[0], b[1], b[2], b[3], b[4], b[5]]; });
const out = '/* 자동 생성: pilgi/src/today.js. 직접 고치지 말 것. 문항 = [과목, 문제, 보기, 정답 번호, 해설, 단원] */\nwindow.KHTODAY = ' +
  JSON.stringify({ plan: PLAN, pool: POOL, items }).replace(/\],"/g, '],\n"') + ';\n';
fs.writeFileSync(path.join(__dirname, '..', '..', 'today.js'), out);
console.log('오늘의 개념: 지정 ' + Object.keys(PLAN).length + '일, 자동 ' + POOL.length + '문항, ' + Math.round(out.length / 1024) + 'KB');
