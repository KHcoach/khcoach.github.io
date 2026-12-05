/* 오늘 푼 문제 수와 연속 공부 일수. 실기는 맞힌 문제, 필기는 답한 문항을 하루에 한 번씩 센다.
   저장: localStorage 'khday.v1' = { log: { 'YYYY-MM-DD': 개수 }, date: 오늘, keys: [오늘 센 문제] } */
(function () {
  'use strict';
  var KEY = 'khday.v1', GOAL = 3;
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.log) return s; } catch (e) { /* 무시 */ } return { log: {}, date: '', keys: [] }; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 불가 */ } }
  function bump(key) {
    var s = load(), t = ymd(new Date());
    if (s.date !== t) { s.date = t; s.keys = []; }
    if (s.keys.indexOf(key) >= 0) return;
    s.keys.push(key);
    s.log[t] = (s.log[t] || 0) + 1;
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
})();
