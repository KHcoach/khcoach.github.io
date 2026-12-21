/* 오늘 푼 문제 수와 연속 공부 일수. 실기는 맞힌 문제, 필기는 답한 문항을 하루에 한 번씩 센다.
   저장: localStorage 'khday.v1' = { log: { 'YYYY-MM-DD': 개수 }, date: 오늘, keys: [오늘 센 문제] } */
(function () {
  'use strict';
  var KEY = 'khday.v1', GOAL = 3;
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.log) return s; } catch (e) { /* 무시 */ } return { log: {}, date: '', keys: [] }; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 불가 */ } }
  function bump(key) {
    if (String(key).indexOf('s:') === 0) silgiDay(String(key).slice(2));
    var s = load(), t = ymd(new Date());
    if (s.date !== t) { s.date = t; s.keys = []; }
    if (s.keys.indexOf(key) >= 0) return;
    s.keys.push(key);
    s.log[t] = (s.log[t] || 0) + 1;
    if (s.log[t] === GOAL) once('day-goal-3', t); // 하루 목표(3문제) 달성: 하루 1회
    // 오래된 기록은 400일만 남긴다
    var ks = Object.keys(s.log).sort(); while (ks.length > 400) delete s.log[ks.shift()];
    save(s);
  }
  function info() {
    var s = load(), d = new Date(), today = s.log[ymd(d)] || 0, streak = 0;
    // 오늘 아직 안 풀었으면 어제부터 센다 (오늘 풀면 이어짐)
    if (!today) d.setDate(d.getDate() - 1);
    while (s.log[ymd(d)] > 0) { streak++; d.setDate(d.getDate() - 1); }
    return { today: today, goal: GOAL, streak: streak, total: Object.keys(s.log).length };
  }
  window.KHDay = { bump: bump, info: info, ymd: ymd };

  /* 측정 이벤트 (개인정보 없음, 이 브라우저에만 저장)
     저장: localStorage 'khmetric.v1' = { sent: { 보낸 이벤트: 1 (실제로 보낸 뒤 기록) }, ref: 처음 들어온 ref, sdays: [실기 푼 날], w: { 오답 낸 문제: 1 }, v: { 정답 본 문제: 본 날짜(옛 기록은 1) }, fv: 처음 닿은 쪽(fv.js), fg: 새 채점자로 판단함 } */
  var MKEY = 'khmetric.v1';
  function mload() { var m = null; try { m = JSON.parse(localStorage.getItem(MKEY)); } catch (e) { /* 무시 */ } m = m && typeof m === 'object' ? m : {}; m.sent = m.sent || {}; m.sdays = m.sdays || []; m.w = m.w || {}; m.v = m.v || {}; m.ref = m.ref || ''; return m; }
  function msave(m) { try { localStorage.setItem(MKEY, JSON.stringify(m)); } catch (e) { /* 저장 불가 */ } }
  function cleanRef(r) { return String(r || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30); }
  // 처음 들어온 ?ref= 를 한 번만 기억 (계산기 페이지에서 넘어온 경우 그 탭의 ref도 받음)
  (function () {
    var r = ''; try { r = new URLSearchParams(location.search).get('ref') || sessionStorage.getItem('margin-ref') || ''; } catch (e) { /* 무시 */ }
    r = cleanRef(r); if (!r) return;
    var m = mload(); if (!m.ref) { m.ref = r; msave(m); }
  })();
  // done: 실제로 보냈을 때 부름 (count.js가 끝내 안 뜨면 부르지 않음)
  // fail: 10초 동안 기다려도 count.js가 없어서 못 보냈을 때 부름
  function send(name, done, fail) {
    var m = mload(), path = m.ref ? name + '--' + m.ref : name;
    var go = function () { try { if (window.goatcounter && goatcounter.count) { goatcounter.count({ path: path, title: path, event: true }); if (done) done(); return true; } } catch (e) { /* 무시 */ } return false; };
    // count.js가 아직 안 불렸으면 잠깐 기다렸다 보냄
    if (!go()) { var n = 0, t = setInterval(function () { if (go()) clearInterval(t); else if (++n > 20) { clearInterval(t); if (fail) fail(); } }, 500); }
  }
  // scope가 있으면 scope마다 1회 (예: 문제마다), 없으면 브라우저당 1회.
  // 실제로 보낸 뒤에 '보냈음'을 기록한다 (count.js가 막히거나 늦으면 다음 기회에 다시 보냄)
  var pending = {};
  function once(name, scope) {
    var k = scope ? name + '@' + scope : name;
    if (mload().sent[k] || pending[k]) return; pending[k] = 1;
    send(name, function () { var m = mload(); m.sent[k] = 1; msave(m); delete pending[k]; }, function () { delete pending[k]; }); // 못 보냈으면 다음 기회에 다시
  }
  function isoWeek(d) {
    var x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = x.getUTCDay() || 7;
    x.setUTCDate(x.getUTCDate() + 4 - day);
    var y = x.getUTCFullYear(), w = Math.ceil(((x - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
    return y + 'w' + String(w).padStart(2, '0');
  }
  // 실기 정답 기록 때: 실기 푼 날 수(그날 첫 정답)와 주간 활동.
  // 북극성 지표(주간 정답 학습자)는 silgi-active-주차: 그 문제의 정답을 보지 않고 맞혔을 때만 주 1회.
  // 정답을 본 뒤 맞힌 것은 silgi-after-answer-주차로 따로 주 1회 센다 (연속 공부 일수는 그대로)
  function silgiDay(id) {
    var m = mload(), d = new Date(), t = ymd(d);
    if (m.sdays.indexOf(t) < 0) {
      m.sdays.push(t); m.sdays.sort(); while (m.sdays.length > 400) m.sdays.shift(); msave(m);
      var n = m.sdays.length;
      if (n >= 2) once('silgi-return-2d');
      if (n >= 3) once('silgi-return-3d');
      if (n >= 7) once('silgi-return-7d');
    }
    once((id && m.v[id] === t ? 'silgi-after-answer-' : 'silgi-active-') + isoWeek(d)); // 정답을 본 '같은 날'의 정답만 따로 (며칠 뒤 다시 맞히면 복습이라 정답 학습)
  }
  // 실기 채점 결과: 첫 채점 오답, 오답 뒤 재채점, 오답 뒤 정답 (정답을 본 문제는 재채점·정답 제외)
  function graded(id, ok, first) {
    var m = mload(), had = !!m.w[id], saw = !!m.v[id];
    if (first && !ok) once('wrong-first', id);
    if (had && !saw) { once('retry-after-wrong', id); if (ok) once('fixed-after-wrong', id); }
    if (!ok && !had) { m = mload(); m.w[id] = 1; msave(m); }
  }
  // 정답을 본 날짜를 적는다 (옛 기록의 1은 '오늘 아님'으로 본다). graded()의 재채점 제외 규칙은 '본 적 있음'(값이 있으면) 그대로
  function sawAnswer(id) { var m = mload(), t = ymd(new Date()); if (m.v[id] !== t) { m.v[id] = t; msave(m); } once('answer-view', id); } // 정답 보기: 문제별 1회
  // 결정 단계: 처음 '무언가 써서 낸' 채점 1회. 채점 기록이 이미 있는 브라우저(이 기능 전부터 쓰던 사람)는 보내지 않고 기록만.
  // 화면이 이번 채점을 저장하기 전에 불러야 한다 (이번 채점이 '이미 있는 기록'으로 잡히지 않게)
  function firstGrade() {
    var m = mload(); if (m.sent['first-grade']) return;
    if (m.fg) return once('first-grade'); // 이미 '새 채점자'로 판단했는데 못 보낸 경우: 다시 보냄
    var old = m.sdays.length > 0 || Object.keys(m.w).length > 0;
    try { var c = JSON.parse(localStorage.getItem('khcoach.v1')) || {}; old = old || Object.keys(c.rec || {}).some(function (k) { var r = c.rec[k] || {}; return r.tries || r.ptries || r.solved || r.psolved; }); } catch (e) { /* 무시 */ }
    try { var s = JSON.parse(localStorage.getItem('khset.v1')) || {}; old = old || Object.keys(s).some(function (k) { var q = (s[k] || {}).q || {}; return Object.keys(q).some(function (n) { return q[n] && (q[n].tries || q[n].ok); }); }); } catch (e) { /* 무시 */ }
    if (old) { m.sent['first-grade'] = 'old'; msave(m); return; }
    m.fg = 1; msave(m); once('first-grade');
  }
  window.KHMetric = { count: send, once: once, graded: graded, sawAnswer: sawAnswer, firstGrade: firstGrade, isoWeek: isoWeek };
})();
