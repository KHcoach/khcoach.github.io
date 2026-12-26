/* 실기 가이드 3개: 액세스 쿼리 유형, 배열 수식, 사용자 지정 서식(m과 mm)
   배열 수식과 서식 결과표는 LibreOffice Calc 24.2로 직접 계산해 확인한 값만 적는다.
   원칙: 채점·감점·시험장 환경 단정 금지, 빈도 표현 금지, '기출' 금지. */
module.exports = ({ shell, crumb, esc, SITE }) => {
  const CSS = `<style>
.gw{overflow-x:auto;margin:12px 0;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.gt{border-collapse:collapse;width:100%;font-size:15px}
.gt th,.gt td{border-bottom:1px solid var(--line);padding:9px 10px;text-align:left;vertical-align:top}
.gt tr:last-child td{border-bottom:0}
.gt th{background:var(--head);color:var(--ink);font-weight:800;font-size:14px}
li code,p code{word-break:break-all}
.gt td.c,.gt code{font:500 14.5px "IBM Plex Mono",monospace;white-space:nowrap}
.gt td.r{color:var(--green);font-weight:700}.gt td.x{color:var(--pen);font-weight:700}
.qt{border-top:1px solid var(--line);padding:22px 0 8px;margin:0}.qt:first-of-type{margin-top:18px}
.qt h2{margin:0 0 6px;font-size:19px}.qt p{margin:0 0 8px}.qt pre{margin:8px 0;white-space:pre-wrap;word-break:break-all;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font:500 14.5px/1.6 "IBM Plex Mono",monospace}
.gt small{display:block;font:400 12.5px/1.4 "Pretendard Variable",Pretendard,system-ui,sans-serif;letter-spacing:0;color:var(--mute);white-space:normal;margin-top:2px}
.gt td.f{background:var(--soft);font:500 14px "IBM Plex Mono",monospace;word-break:break-all}.gt td.f small{font-family:"Pretendard Variable",Pretendard,sans-serif}
.qt .cl{background:var(--greenbg);border-radius:10px;padding:8px 12px;margin:8px 0;font-size:15.5px}
.qt .cl b{color:var(--green)}
</style>`;
  const ld = (url, name) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '막혔을 때 바로 찾기', item: SITE + '/guide/' }, { '@type': 'ListItem', position: 3, name, item: url }] });
  const table = (head, rows) => `<div class="gw"><table class="gt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => typeof c === 'string' ? `<td>${c}</td>` : `<td class="${c[1]}"${c[3] ? ` colspan="${c[3]}"` : ''}>${esc(c[0])}${c[2] ? `<small>${c[2]}</small>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  // 1. 액세스 쿼리 유형별 가이드
  const Q = [
    ['select', '선택 쿼리', '조건에 맞는 레코드를 골라 보여 줘요. 테이블의 데이터는 바뀌지 않아요.',
      '“조회하시오”, “표시하시오”처럼 데이터를 보기만 하는 지시예요.',
      'SELECT 이름, 부서 FROM 사원 WHERE 부서 = "영업";', [[2, '조건에 맞는 레코드만'], [5, '묶어서 계산하기']]],
    ['param', '매개 변수 쿼리', '실행할 때 값을 입력받아, 그 값으로 조건을 걸어요.',
      '“~을 입력받아”, “매개 변수 메시지는 ~로 표시”처럼 실행할 때 물어보는 창이 나와야 하는 지시예요. 조건 칸에 대괄호로 메시지를 적어요.',
      'SELECT * FROM 사원 WHERE 부서 = [조회할 부서를 입력하세요];', [[7, '특정 글자로 시작하는 값']]],
    ['cross', '크로스탭 쿼리', '한 필드를 행 머리글, 다른 필드를 열 머리글로 놓고, 가운데에 합계나 개수를 요약해요.',
      '“~을 행 머리글로, ~을 열 머리글로”, “값은 ~의 합계”처럼 머리글과 값이 나뉘어 나오는 지시예요.',
      'TRANSFORM Sum(급여) SELECT 부서 FROM 사원 GROUP BY 부서 PIVOT 직급;', [[5, '묶어서 계산하기']]],
    ['update', '업데이트 쿼리', '이미 있는 레코드의 필드 값을 바꿔요. 레코드 수는 그대로예요.',
      '“~로 변경하시오”, “~만큼 올리시오”가 대표적이에요. <b>“비고 필드에 ‘우수’를 추가하시오”처럼 ‘추가’라는 말이 있어도</b>, 이미 있는 레코드의 필드에 값을 넣는 거라면 업데이트 쿼리예요.',
      'UPDATE 사원 SET 비고 = "우수" WHERE 점수 >= 90;', [[15, '값 고치기']]],
    ['delete', '삭제 쿼리', '조건에 맞는 레코드를 통째로 지워요. 필드 하나만 지우는 게 아니에요.',
      '“~인 레코드를 삭제하시오”처럼 레코드를 없애는 지시예요. 필드 값만 비우라는 지시라면 업데이트 쿼리(값을 Null로)예요.',
      'DELETE FROM 사원 WHERE 퇴사 = True;', [[16, '레코드 지우기']]],
    ['append', '추가 쿼리', '다른 테이블에서 고른 레코드를, 이미 있는 테이블 끝에 새 레코드로 덧붙여요. 레코드 수가 늘어나요.',
      '“<우수사원> 테이블에 레코드를 추가하시오”처럼 <b>대상이 이미 있는 테이블</b>이고, <b>행(레코드)이 늘어나는</b> 지시예요.',
      'INSERT INTO 우수사원 (사번, 이름) SELECT 사번, 이름 FROM 사원 WHERE 점수 >= 90;', [[17, '레코드 추가하기']]],
    ['make', '테이블 만들기 쿼리', '쿼리 결과를 새 테이블로 저장해요.',
      '“~ 테이블을 새로 만드시오”, “결과를 <~> 테이블로 생성하시오”처럼 <b>아직 없는 테이블</b>이 결과로 생기는 지시예요.',
      'SELECT 사번, 이름 INTO 우수사원 FROM 사원 WHERE 점수 >= 90;', [[1, '어느 테이블에서 가져올지']]],
  ];
  function accessQueryPage() {
    const url = `${SITE}/guide/access-query/`;
    const b = `${CSS}<div class="tip"><b>먼저 이것부터</b> 쿼리 디자인에서 고르는 쿼리 종류는 아래 7가지예요. 문제 문장의 지시어를 읽고 어느 종류인지부터 정하면, 무엇을 만들지가 정해져요.</div>
<h2>한눈에 고르기</h2>
${table(['이럴 때', '쿼리 종류'], [
  ['보기만 한다', '<a href="#select">선택 쿼리</a>'],
  ['실행할 때 값을 물어본다', '<a href="#param">매개 변수 쿼리</a>'],
  ['행 머리글 × 열 머리글로 요약한다', '<a href="#cross">크로스탭 쿼리</a>'],
  ['있는 레코드의 값을 바꾼다 (레코드 수 그대로)', '<a href="#update">업데이트 쿼리</a>'],
  ['레코드를 지운다 (레코드 수 줄어듦)', '<a href="#delete">삭제 쿼리</a>'],
  ['있는 테이블에 레코드를 덧붙인다 (레코드 수 늘어남)', '<a href="#append">추가 쿼리</a>'],
  ['결과로 새 테이블을 만든다', '<a href="#make">테이블 만들기 쿼리</a>'],
])}
${Q.map(([id, name, what, clue, sql, links]) => `<section class="qt" id="${id}"><h2>${name}</h2><p>${what}</p><p class="cl"><b>문장에서 알아보기</b> ${clue}</p><pre>${esc(sql)}</pre><p>${links.map(([n, t]) => `<a href="/silgi/sql/#q${n}">빈칸 채우기 ${n}번: ${t} →</a>`).join(' · ')}</p></section>`).join('\n')}
<h2>헷갈리는 짝: 업데이트 vs 추가</h2>
${table(['', '업데이트 쿼리', '추가 쿼리'], [
  ['무엇이 바뀌나', '이미 있는 레코드의 필드 값', '테이블에 새 레코드가 생김'],
  ['레코드 수', '그대로', '늘어남'],
  ['SQL 첫 낱말', '<code>UPDATE</code>', '<code>INSERT INTO</code>'],
])}
<p>문장에 ‘추가’가 있으면 먼저 <b>무엇을</b> 추가하는지 보세요. 필드에 값을 넣는 거면 업데이트, 레코드(행)를 넣는 거면 추가예요.</p>
<h2>실행 쿼리는 실행해야 바뀌어요</h2>
<p>업데이트·삭제·추가·테이블 만들기 쿼리는 데이터를 바꾸는 쿼리예요. 저장만 해서는 데이터가 바뀌지 않고, [실행]을 눌러야 바뀌어요. 추가 쿼리를 두 번 실행하면 같은 레코드가 두 번 들어가니 조심하세요.</p>
<h2>바로 연습하기</h2>
<div class="go">
<a href="/silgi/sql/"><span class="no">SQL</span><span>액세스 쿼리 빈칸 채우기<small>SQL 문장의 빈칸을 직접 써 보기</small></span></a>
<a href="/silgi/access/"><span class="no">폼</span><span>액세스 속성·식 빈칸 채우기<small>테이블·폼·보고서 속성과 식 직접 써 보기</small></span></a>
<a href="/guide/pair/#having"><span class="no">비교</span><span>WHERE vs HAVING<small>묶기 전과 묶은 뒤의 조건</small></span></a>
</div>
<div class="tip"><b>참고</b> 쿼리 종류와 SQL 문법을 셀코치가 직접 풀어 쓴 정리예요. 예시 문장은 이해를 돕기 위해 새로 만든 거예요.</div>`;
    return shell({ title: '컴활 1급 실기 액세스 쿼리 종류 7가지: 문제 문장으로 고르는 법 | 셀코치',
      desc: '선택·매개 변수·크로스탭·업데이트·삭제·추가·테이블 만들기 쿼리를 언제 쓰는지, 문제 문장의 지시어로 구별하는 법, SQL 한 줄 예시로 정리했습니다. ‘추가’라고 써 있어도 업데이트 쿼리인 경우까지.',
      url, h1: '액세스 쿼리 종류별 가이드', lead: '문제 문장의 지시어로 쿼리 종류를 고르는 법을 정리했어요.',
      crumbs: crumb(['홈', '/'], ['막혔을 때 바로 찾기', '/guide/'], ['액세스 쿼리 종류']), body: b, ld: ld(url, '액세스 쿼리 종류') });
  }

  // 2. 배열 수식 (LibreOffice Calc 24.2로 확인한 결과)
  function arrayFormulaPage() {
    const url = `${SITE}/guide/array-formula/`;
    const R = [
      ['=SUM((A2:A6="영업")*B2:B6)', '영업 실적 합계', '90', '#VALUE!', '0'],
      ['=SUM(IF(A2:A6="영업",B2:B6))', '영업 실적 합계', '90', '#VALUE!', '0'],
      ['=MAX((A2:A6="영업")*B2:B6)', '영업 실적 최댓값', '50', '#VALUE!', '0'],
      ['=SUM(B2:B6*2)', '실적을 두 배 해서 합계', '300', '#VALUE!', '40'],
    ];
    const b = `${CSS}<div class="tip"><b>한 줄 요약</b> 범위 전체를 한 번에 계산하는 수식은 Enter 대신 <b>Ctrl+Shift+Enter</b>로 입력해요. 그러면 수식 입력줄에 <code style="display:inline">{=…}</code>처럼 중괄호가 붙어요.</div>
<h2>입력하는 법</h2>
<ol>
<li>결과를 넣을 셀을 고르고 수식을 써요. 예: <code style="display:inline">=SUM((A2:A6="영업")*B2:B6)</code></li>
<li>Enter 대신 <b>Ctrl과 Shift를 누른 채 Enter</b>를 눌러요.</li>
<li>수식 입력줄에 <code style="display:inline">{=SUM((A2:A6="영업")*B2:B6)}</code>처럼 양 끝에 중괄호가 붙으면 배열 수식으로 들어간 거예요.</li>
</ol>
<p><b>중괄호를 직접 쳐서 넣으면 안 돼요.</b> 키보드로 <code style="display:inline">{</code> <code style="display:inline">}</code>를 입력하면 수식이 아니라 글자로 들어가요. 수식을 고친 뒤에도 다시 Ctrl+Shift+Enter로 마무리해요.</p>
<h2>Enter만 누르면 어떻게 될까</h2>
<p>아래 데이터로 같은 수식을 두 가지 방법으로 입력해 봤어요.</p>
${table(['', 'A (부서)', 'B (실적)'], [['1', '부서', '실적'], ['2', '영업', '10'], ['3', '기획', '20'], ['4', '영업', '30'], ['5', '총무', '40'], ['6', '영업', '50']])}
${table(['Ctrl+Shift+Enter', 'Enter만<br>(다른 행에 입력)', 'Enter만<br>(3행에 입력)'], R.flatMap(([f, w, ok, x, row3]) => [[[f, 'f', w, 3]], [[ok, 'r'], [x, 'x'], [row3, 'x']]]))}
<p><b>Ctrl+Shift+Enter</b>로 넣으면 범위 전체를 계산해서 원하는 값이 나와요. <b>Enter만</b> 누르면 범위 가운데 수식과 같은 행에 있는 값 하나만 계산에 쓰여요. 그래서 데이터와 다른 행에 입력하면 <code style="display:inline">#VALUE!</code>가 나오고, 3행에 입력하면 3행(기획, 20)만 보고 계산해서 엉뚱한 값이 나와요. 오류 없이 숫자가 나와도 틀린 값일 수 있다는 점이 함정이에요.</p>
<h2>여러 셀에 한꺼번에 넣는 배열 수식</h2>
<p>FREQUENCY처럼 결과가 여러 칸인 함수는, 결과가 들어갈 칸을 <b>먼저 모두 선택</b>한 다음 수식을 쓰고 Ctrl+Shift+Enter를 눌러요. 위 데이터에서 구간 20, 40으로 <code style="display:inline">=FREQUENCY(B2:B6,구간)</code>을 세 칸에 넣으면 2, 2, 1이 나와요. 한 칸만 선택하고 넣으면 첫 번째 값(2)만 보여요.</p>
<div class="tip"><b>확인한 환경</b> 위 결과는 LibreOffice Calc 24.2로 직접 계산한 값이에요. 마이크로소프트 365와 엑셀 2021은 동적 배열을 지원해서, 같은 수식을 Enter만 눌러도 범위 전체로 계산해요. 프로그램과 버전에 따라 Enter만 눌렀을 때의 결과가 다를 수 있으니, 배열 계산이 필요한 수식은 Ctrl+Shift+Enter로 입력하면 어느 쪽에서든 같은 결과가 나와요.</div>
<h2>배열 수식으로 연습하기</h2>
<div class="go">
<a href="/silgi/p/35/"><span class="no">35</span><span>소속별 실기 합계<small>배열 수식</small></span></a>
<a href="/silgi/p/52/"><span class="no">52</span><span>계급별 필기 평균<small>배열 수식</small></span></a>
<a href="/silgi/p/55/"><span class="no">55</span><span>소속별 실기 70점 이상 인원<small>배열 수식</small></span></a>
<a href="/hamsu/frequency/"><span class="no">함수</span><span>FREQUENCY 사용법<small>여러 칸에 한꺼번에 넣기</small></span></a>
<a href="/hamsu/sumproduct/"><span class="no">함수</span><span>SUMPRODUCT 사용법<small>Ctrl+Shift+Enter 없이 배열 계산</small></span></a>
</div>`;
    return shell({ title: '배열 수식 Ctrl+Shift+Enter 입력법과 중괄호 { }: Enter만 누르면 어떻게 될까 | 셀코치',
      desc: '컴활 1급 실기 배열 수식을 Ctrl+Shift+Enter로 입력하는 법, 수식 입력줄에 붙는 중괄호, Enter만 눌렀을 때 #VALUE!나 엉뚱한 값이 나오는 이유를 직접 계산한 결과표로 정리했습니다.',
      url, h1: '배열 수식 입력법 (Ctrl+Shift+Enter)', lead: '중괄호가 붙는 모습과, Enter만 눌렀을 때 결과가 어떻게 달라지는지 확인해요.',
      crumbs: crumb(['홈', '/'], ['막혔을 때 바로 찾기', '/guide/'], ['배열 수식']), body: b, ld: ld(url, '배열 수식') });
  }

  // 3. 사용자 지정 서식 m과 mm (LibreOffice Calc 24.2, 영어(미국) 서식 코드로 확인)
  function formatPage() {
    const url = `${SITE}/guide/format-m-mm/`;
    const D = [
      ['m', '3', '11', '월 (앞에 0 없음)'], ['mm', '03', '11', '월 (두 자리)'], ['mmm', 'Mar', 'Nov', '월 영어 약자'], ['mmmm', 'March', 'November', '월 영어 전체'],
      ['d', '5', '25', '일 (앞에 0 없음)'], ['dd', '05', '25', '일 (두 자리)'], ['ddd', 'Thu', 'Wed', '요일 영어 약자'], ['dddd', 'Thursday', 'Wednesday', '요일 영어 전체'],
      ['yy', '26', '26', '연도 두 자리'], ['yyyy', '2026', '2026', '연도 네 자리'],
      ['yyyy-mm-dd', '2026-03-05', '2026-11-25', ''], ['yyyy-m-d', '2026-3-5', '2026-11-25', ''], ['yy.m.d', '26.3.5', '26.11.25', ''], ['m/d', '3/5', '11/25', ''], ['mm/dd', '03/05', '11/25', ''],
      ['yyyy"년" m"월"', '2026년 3월', '2026년 11월', '글자는 큰따옴표로 감싸요'],
    ];
    const T = [
      ['h:m', '9:7', '14:45'], ['h:mm', '9:07', '14:45'], ['hh:mm', '09:07', '14:45'], ['hh:mm:ss', '09:07:04', '14:45:30'],
      ['m:ss', '7:04', '45:30'], ['mm:ss', '07:04', '45:30'], ['h"시" m"분"', '9시 7분', '14시 45분'],
    ];
    const b = `${CSS}<div class="tip"><b>한 줄 요약</b> 글자 수가 하나면 앞에 0을 붙이지 않고, 두 개면 두 자리로 맞춰요. <b>m은 월일 수도, 분일 수도</b> 있어요. h 바로 뒤나 s 바로 앞에 있으면 분, 그 밖에는 월이에요.</div>
<h2>날짜 서식 비교표</h2>
<p>두 날짜 <b>2026-03-05</b>와 <b>2026-11-25</b>에 서식만 바꿔 입혀 본 결과예요.</p>
${table(['서식 코드', '2026-03-05', '2026-11-25'], D.map(([c, a, z, m]) => [[c, 'c', m], [a, 'c'], [z, 'c']]))}
<p>3월처럼 한 자리 수일 때 차이가 보여요. 11월처럼 두 자리 수는 m과 mm 결과가 같아요.</p>
<h2>시간 서식 비교표</h2>
<p>시간 <b>09:07:04</b>와 <b>14:45:30</b>에 서식을 입혀 본 결과예요.</p>
${table(['서식 코드', '09:07:04', '14:45:30'], T.map(([c, a, z]) => [[c, 'c'], [a, 'c'], [z, 'c']]))}
<h2>월의 m과 분의 m 구별하기</h2>
<p>시각 <b>2026-03-05 09:07:04</b>에 입혀 본 결과예요.</p>
${table(['서식 코드', '결과'], [
  [['mm', 'c', '월: h나 s와 붙어 있지 않아요'], ['03', 'c']],
  [['yyyy-mm', 'c', '월'], ['2026-03', 'c']],
  [['hh:mm', 'c', '분: h 바로 뒤예요'], ['09:07', 'c']],
  [['mm"분" ss"초"', 'c', '분: s 바로 앞이에요'], ['07분 04초', 'c']],
])}
<p>mm만 따로 쓰면 월이에요. 분만 보여 주고 싶다면 뒤에 초(ss)를 붙이거나 앞에 시(h)를 붙여야 분으로 읽혀요.</p>
<h2>24시간을 넘는 시간: [h]</h2>
<p>30시간 5분을 h:mm으로 보여 주면 24시간을 뺀 <code style="display:inline">6:05</code>가 나와요. 시를 대괄호로 감싼 <code style="display:inline">[h]:mm</code>을 쓰면 <code style="display:inline">30:05</code>로 그대로 보여요. 근무 시간 합계처럼 24시간을 넘을 수 있는 값에 써요.</p>
<div class="tip"><b>확인한 환경</b> 위 결과는 LibreOffice Calc 24.2에서 영어(미국) 서식 코드로 직접 확인한 값이에요. mmm, ddd처럼 이름이 나오는 코드는 프로그램의 언어 설정에 따라 다른 말로 보일 수 있어요.</div>
<h2>함께 보기</h2>
<div class="go">
<a href="/hamsu/text/"><span class="no">함수</span><span>TEXT 사용법<small>서식 코드를 함수 안에서 쓰기</small></span></a>
<a href="/hamsu/date-parts/"><span class="no">함수</span><span>YEAR · MONTH · DAY<small>날짜에서 연·월·일 꺼내기</small></span></a>
<a href="/hamsu/hour-minute-second/"><span class="no">함수</span><span>HOUR · MINUTE · SECOND<small>시간에서 시·분·초 꺼내기</small></span></a>
</div>`;
    return shell({ title: '사용자 지정 서식 m과 mm 차이, d·dd·yy·yyyy 결과 비교표: 월의 m과 분의 m | 셀코치',
      desc: '엑셀 사용자 지정 서식 m, mm, mmm, d, dd, ddd, yy, yyyy를 같은 날짜에 입혀 본 결과표와, 월의 m과 분의 m을 구별하는 법, 24시간을 넘는 [h]:mm까지 정리했습니다.',
      url, h1: '사용자 지정 서식 m과 mm 차이', lead: '같은 날짜에 서식만 바꿔 입힌 결과로 비교해요.',
      crumbs: crumb(['홈', '/'], ['막혔을 때 바로 찾기', '/guide/'], ['서식 m과 mm']), body: b, ld: ld(url, '사용자 지정 서식 m과 mm') });
  }

  return { accessQueryPage, arrayFormulaPage, formatPage };
};
