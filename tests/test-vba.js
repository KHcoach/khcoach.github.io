// 사용자 정의 함수 해석기(silgi/set/vba.js) 테스트
const V = require('../silgi/set/vba.js');
const S = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5);
let fail = 0;
const T = (label, code, args, exp) => {
  let r; try { r = V.run(V.parseFunction(code), args).value; } catch (e) { r = (e instanceof V.VBAUnsupported ? 'UNSUP:' : 'ERR:') + e.message; }
  const ok = typeof exp === 'number' ? Math.abs(r - exp) < 1e-9 : (exp instanceof RegExp ? exp.test(String(r)) : r === exp);
  if (!ok) { fail++; console.log('FAIL', label, '=>', r, 'expected', exp); }
};
const IFC = `Public Function fn등급(점수)
  If 점수 >= 90 Then
    fn등급 = "A"
  ElseIf 점수 >= 80 Then
    fn등급 = "B"
  Else
    fn등급 = "C"
  End If
End Function`;
T('if A', IFC, [95], 'A'); T('if B', IFC, [80], 'B'); T('if C', IFC, [10], 'C');
const SEL = `Function f(n)
  Select Case n
    Case 1, 2: f = "작음"
    Case 3 To 5
      f = "중간"
    Case Is >= 6
      f = "큼"
    Case Else
      f = "없음"
  End Select
End Function`;
T('sel list', SEL, [2], '작음'); T('sel to', SEL, [4], '중간'); T('sel is', SEL, [9], '큼'); T('sel else', SEL, [0], '없음');
T('for/step', `Function f(n)\n Dim i, s\n For i = 1 To n Step 2\n  s = s + i\n Next i\n f = s\nEnd Function`, [7], 16);
T('do while', `Function f(n)\n Do While n > 10\n  n = n - 10\n Loop\n f = n\nEnd Function`, [37], 7);
T('do until post', `Function f(n)\n Do\n  n = n * 2\n Loop Until n > 100\n f = n\nEnd Function`, [3], 192);
T('exit function', `Function f(n)\n f = 1\n If n > 0 Then Exit Function\n f = 2\nEnd Function`, [5], 1);
T('single-line if else', `Function f(n)\n If n Mod 2 = 0 Then f = "짝" Else f = "홀"\nEnd Function`, [7], '홀');
T('string fns', `Function f(s)\n f = UCase(Left(s, 2)) & Mid(s, 3, 2) & Right(s, 1) & Len(s)\nEnd Function`, ['abcdef'], 'ABcdf6');
T('date fns', `Function f(d)\n f = Year(d) & "-" & Month(d) & "-" & Day(d) & "/" & Weekday(d)\nEnd Function`, [S(2026, 12, 15)], '2026-12-15/3');
T('int div mod pow', `Function f(a, b)\n f = (a \\ b) * 100 + (a Mod b) * 10 + 2 ^ 3\nEnd Function`, [17, 5], 328);
T('banker round', `Function f(x)\n f = Round(x, 0) + CInt(3.5)\nEnd Function`, [2.5], 6);
T('and/or/not', `Function f(a, b)\n If a > 0 And Not b > 0 Or a = 99 Then f = 1 Else f = 0\nEnd Function`, [1, -1], 1);
T('line continuation', `Function f(a)\n f = a + _\n   1\nEnd Function`, [1], 2);
T('as types/byval', `Public Function f(ByVal a As Integer, b As Double) As Double\n Dim c As Double\n c = a * b\n f = c\nEnd Function`, [2, 1.5], 3);
T('iif', `Function f(a)\n f = IIf(a > 1, "y", "n")\nEnd Function`, [2], 'y');
T('unassigned → 0', `Function f(a)\n If a > 1 Then f = 1\nEnd Function`, [0], 0);
T('missing end if', `Function f(a)\n If a Then\n f = 1\nEnd Function`, [1], /^ERR:.*End If/);
T('sub', `Sub f()\nEnd Sub`, [], /^ERR:.*Function/);
T('case without is', `Function f(a)\n Select Case a\n Case >= 1\n f = 1\n End Select\nEnd Function`, [1], /^ERR:.*Is/);
T('format unsupported', `Function f(a)\n f = Format(a, "0")\nEnd Function`, [1], /^UNSUP:/);
T('date literal unsupported', `Function f(a)\n f = #2026-01-01#\nEnd Function`, [1], /^UNSUP:/);
T('infinite loop', `Function f(a)\n Do While 1 = 1\n a = a + 1\n Loop\nEnd Function`, [1], /^ERR:.*무한/);
T('else if spaced', `Function f(a)\n If a = 1 Then\n f = 1\n Else If a = 2 Then\n f = 2\n End If\nEnd Function`, [2], /^ERR:.*ElseIf/);
T('comment', `Function f(a) ' 주석\n ' 한 줄 주석\n Rem 주석\n f = a ' 끝\nEnd Function`, [3], 3);
// 엔진의 사용자 정의 함수 연결
{
  const K = require('../engine.js');
  const fn = V.parseFunction(`Public Function fn성과급(실적, 목표)\n If 실적 / 목표 >= 1 Then fn성과급 = 실적 * 0.03 Else fn성과급 = 0\nEnd Function`);
  const udf = { [fn.up]: a => V.run(fn, a).value };
  const data = [[200, 100], [50, 100]];
  const ev = (f, o) => K.evaluate(K.parse(f), data, Object.assign({ row: 0, col: 2 }, o));
  const a = ev('=fn성과급(A1,B1)', { udf }), b = ev('=fn성과급(A2,B2)', { udf });
  const val = r => (r && typeof r === 'object' && 'value' in r) ? r.value : r;
  if (Math.abs(val(a) - 6) > 1e-9) { fail++; console.log('FAIL udf hook', a); }
  if (val(b) !== 0) { fail++; console.log('FAIL udf hook 0', b); }
  const bad = { [fn.up]: () => { throw new V.VBAError('오류 테스트'); } };
  const c = ev('=fn성과급(A1,B1)', { udf: bad });
  if (String(val(c)) !== '#VALUE!') { fail++; console.log('FAIL udf error', c); }
}
console.log(fail ? `${fail} FAIL` : 'ALL PASS');
process.exit(fail ? 1 : 0);
