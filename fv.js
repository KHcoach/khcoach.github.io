/* 처음 온 브라우저: first-visit 이벤트 1회 (인지 단계 '신규 방문자' 근사용).
   day.js와 같은 저장소(localStorage 'khmetric.v1')와 ref 규칙(?ref= → 이벤트 이름 뒤 --ref)을 쓴다.
   실제로 보낸 뒤에 기록하므로, count.js가 막히거나 늦으면 다음 페이지에서 다시 보낸다. 개인정보 없음 */
(function () {
  'use strict';
  var KEY = 'khmetric.v1';
  function load() { var m = null; try { m = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } m = m && typeof m === 'object' ? m : {}; m.sent = m.sent || {}; return m; }
  function save(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* 저장 불가 */ } }
  var m = load(); if (!m || m.sent['first-visit']) return;
  var r = ''; try { r = new URLSearchParams(location.search).get('ref') || sessionStorage.getItem('margin-ref') || ''; } catch (e) { /* 무시 */ }
  r = String(r).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
  if (r && !m.ref) { m.ref = r; save(m); }
  var n = 0;
  function go() {
    try {
      if (!(window.goatcounter && goatcounter.count)) return false;
      var x = load(); if (x.sent['first-visit']) return true;
      var path = x.ref ? 'first-visit--' + x.ref : 'first-visit';
      goatcounter.count({ path: path, title: path, event: true });
      x.sent['first-visit'] = 1; save(x); return true;
    } catch (e) { return false; }
  }
  if (!go()) { var t = setInterval(function () { if (go() || ++n > 20) clearInterval(t); }, 500); }
})();
