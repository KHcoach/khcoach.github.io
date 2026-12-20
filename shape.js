/* 셀코치 수식 모양 검사: 값은 모범 답안과 같은데, 예시 표에서만 우연히 맞는 흔한 실수를 찾는다.
   - 값이 모두 맞을 때만 쓴다 (틀린 수식은 기존 안내가 설명한다)
   - 모범 답안과 내 수식의 구조를 같은 자리끼리 맞춰 본다. 구조가 갈라지면(IF 중첩 같은 다른 풀이) 그 아래는 보지 않는다
   - spill: 한 칸 자리에 범위 → 엑셀 2021(동적 배열)에서는 여러 칸으로 쏟아진다(#SPILL!). 판정은 '감점 위험'
   - num: 숫자 자리에 셀 → 그 칸의 값이 우연히 맞았을 뿐. 정답 아님
   - fix: 복사할 때 따라 움직여야 할 주소를 $로 고정. 정답 아님
   - unfix: 고정해야 할 주소의 $를 뺌. 정답 아님 */
(function (root) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const code = s => '<code>' + esc(s) + '</code>';
  const ROUNDS = new Set(['ROUND', 'ROUNDUP', 'ROUNDDOWN', 'FIXED', 'TRUNC']);

  function range(t) {
    const [a, b] = t.split(':'), q = x => { const m = /([A-Z]+)(\d+)/.exec(x); return { r: +m[2] - 1, c: m[1] }; };
    const A = q(a), B = b ? q(b) : A; return { rows: B.r > A.r, cols: B.c !== A.c };
  }
  function check(K, p, src) {
    if (p.kind === 'cf' || p.kind === 'af') return []; // 조건부 서식·고급 필터는 행 단위 채점이라 따로 본다
    let u, s;
    try { u = K.parse(src); s = K.parse(p.solution); } catch (e) { return []; }
    const mv = range(p.target), out = [], seen = new Set();
    const txt = n => n.k === 'range' ? txt(n.a) + ':' + txt(n.b) : K.toA1(n.row, n.col, n.absR, n.absC);
    const dir = mv.rows && mv.cols ? '' : mv.rows ? '아래로 ' : '오른쪽으로 ', way = dir + '복사하면', way2 = dir + '복사해도';
    const add = (kind, key, html) => { if (!seen.has(key)) { seen.add(key); out.push({ kind, html }); } };
    // 같은 칸을 가리키는 참조의 $ 비교 (복사할 때 움직이는 방향만)
    const absDiff = (a, b) => {
      let fix = false, unfix = false;
      if (mv.rows) { if (!a.absR && b.absR) fix = true; if (a.absR && !b.absR) unfix = true; }
      if (mv.cols) { if (!a.absC && b.absC) fix = true; if (a.absC && !b.absC) unfix = true; }
      return { fix, unfix };
    };
    const refPair = (sn, un) => {
      const ends = sn.k === 'range' ? [[sn.a, un.a], [sn.b, un.b]] : [[sn, un]];
      let fix = false, unfix = false;
      ends.forEach(([a, b]) => { const d = absDiff(a, b); fix = fix || d.fix; unfix = unfix || d.unfix; });
      const st = txt(sn), ut = txt(un);
      if (fix) add('fix', 'f' + ut, `${way} 따라 움직여야 하는 주소예요. ${st.includes('$') ? '이렇게' : '$ 없이'} 써요: ${code(st)}. ${code(ut)}처럼 고정하면 모든 칸이 같은 칸을 봐요.`);
      else if (unfix) add('unfix', 'u' + ut, `${way2} 움직이면 안 되는 주소예요. $로 고정해요: ${code(st)}. 지금은 복사하면 ${sn.k === 'range' ? '범위' : '주소'}가 밀려요.`);
    };
    const same = (a, b) => a.row === b.row && a.col === b.col;
    (function walk(sn, un, parent, i) {
      if (!sn || !un) return;
      if (sn.k === 'ref' && un.k === 'range') {
        if (parent && parent.name === 'OFFSET' && i === 0) return; // OFFSET은 높이·너비를 정하므로 쏟아지지 않음
        return add('spill', 's' + txt(un), `한 칸만 가리켜야 하는 자리에 범위를 넣었어요(${code(txt(un))}). 엑셀 2021에서는 결과가 여러 칸으로 쏟아져(#SPILL!) 틀려요. 이 자리에는 ${code(txt(sn))}처럼 한 칸을 써요.`);
      }
      if (sn.k === 'num' && un.k === 'ref') {
        const v = (p.data[un.row] || [])[un.col];
        if (v !== undefined && v !== null && K.same(v, sn.v)) return; // 같은 값이 든 칸을 가리킨 것은 괜찮다
        const ut = txt(un), sv = K.display(sn.v);
        return add('num', 'n' + ut + i, parent && ROUNDS.has(parent.name) && i === 1
          ? `자릿수 자리에는 숫자를 그대로 써요: ${code(sv)}. 셀(${code(ut)})을 넣으면 그 칸의 값이 자릿수가 돼요.`
          : `이 자리에는 숫자를 그대로 써요: ${code(sv)}. 셀(${code(ut)})을 넣으면 그 칸의 값에 따라 결과가 바뀌어요.`);
      }
      if (sn.k !== un.k) return;
      if (sn.k === 'ref') { if (same(sn, un)) refPair(sn, un); return; }
      if (sn.k === 'range') { if (same(sn.a, un.a) && same(sn.b, un.b)) refPair(sn, un); return; }
      if (sn.k === 'fn') { if (sn.name === un.name) sn.args.forEach((a, k) => walk(a, un.args[k], sn, k)); return; }
      if (sn.k === 'bin') {
        if (sn.op !== un.op) return;
        // 더하기·곱하기는 순서를 바꿔 써도 같다 (0.4*D2 = D2*0.4)
        const swap = (sn.op === '+' || sn.op === '*') && (sn.a.k !== un.a.k || sn.b.k !== un.b.k) && sn.a.k === un.b.k && sn.b.k === un.a.k;
        walk(sn.a, swap ? un.b : un.a, null, -1); walk(sn.b, swap ? un.a : un.b, null, -1); return;
      }
      if (sn.a && un.a) walk(sn.a, un.a, null, -1); // 부호, 퍼센트 등
    })(s, u, null, -1);
    return out;
  }
  const api = { check };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KHShape = api;
})(typeof window !== 'undefined' ? window : globalThis);
