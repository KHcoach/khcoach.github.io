/* 처음 온 브라우저: first-visit-{쪽 종류} 이벤트 1회 (인지 단계 '신규 방문자'와 '검색으로 처음 닿는 쪽' 근사용).
   - <head>의 맨 앞(meta charset 바로 다음)에서 동기로 돈다. 그래서 같은 쪽의 다른 스크립트(day.js가 ref를 쓰는 것,
     환영 창·모드 저장 등)가 저장소에 무언가 쓰기 '전에' 이미 다녀간 브라우저인지 판단한다.
   - 이미 다녀간 흔적(아래 키 중 하나)이 있으면 보내지 않고 '봤음'만 기록한다 (배포한 날 기존 방문자가 새로 잡히지 않게)
   - day.js와 같은 저장소(localStorage 'khmetric.v1')와 ref 규칙(?ref= → 이벤트 이름 뒤 --ref)을 쓴다
   - 첫 방문일(fd)을 저장해 두고, 다른 날 다시 열면 back-d1 / back-d2-7 / back-d8-30 (--처음 닿은 쪽, --ref)을 구간마다 1회 보낸다
   - 실제로 보낸 뒤에 기록한다. count.js가 막히거나 늦으면 다음 쪽에서 다시 보낸다. 개인정보 없음 */
(function () {
  'use strict';
  var KEY = 'khmetric.v1', OLD = ['khday.v1', 'khmetric.v1', 'khmargin.v1', 'khset.v1', 'khpilgi.v1', 'khcoach.v1', 'khvba.v1', 'khsql.v1', 'kh-welcome-v1', 'kh-mode-v1', 'kh-exammonth-v1'];
  function has(k) { try { return localStorage.getItem(k) !== null; } catch (e) { return true; } }
  function load() { var m = null; try { m = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 무시 */ } m = m && typeof m === 'object' ? m : {}; m.sent = m.sent || {}; return m; }
  function save(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* 저장 불가 */ } }
  // 보낸 뒤에 기록하는 보내기 (path는 보낼 때의 저장값으로 만듦) (count.js가 늦으면 0.5초마다 10초까지 다시)
  function sendOnce(key, path) {
    var n = 0;
    function go() {
      try {
        if (!(window.goatcounter && goatcounter.count)) return false;
        var x = load(); if (x.sent[key]) return true;
        var p = path(x); goatcounter.count({ path: p, title: p, event: true });
        x.sent[key] = 1; save(x); return true;
      } catch (e) { return false; }
    }
    if (!go()) { var t = setInterval(function () { if (go() || ++n > 20) clearInterval(t); }, 500); }
  }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var today = ymd(new Date());
  var m = load();
  // 재방문: 첫 방문일(fd)과 다른 날 어느 쪽이든 다시 열면 구간별로 브라우저당 1회. back-d1 / back-d2-7 / back-d8-30 --처음 닿은 쪽 [--ref]
  if (m.fd && m.fd !== today) {
    var a = m.fd.split('-').map(Number), now = new Date();
    var diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(a[0], a[1] - 1, a[2])) / 864e5);
    var b = diff === 1 ? 'back-d1' : diff >= 2 && diff <= 7 ? 'back-d2-7' : diff >= 8 && diff <= 30 ? 'back-d8-30' : '';
    if (b && !m.sent[b]) sendOnce(b, function (x) { return b + '--' + (x.fv || 'etc') + (x.ref ? '--' + x.ref : ''); });
  }
  if (m.sent['first-visit']) return;
  if (!has(KEY) && OLD.some(has)) { m.sent['first-visit'] = 'old'; save(m); return; } // 이미 다녀간 브라우저: 보내지 않음
  if (has(KEY) && !m.fv) { m.sent['first-visit'] = 'old'; save(m); return; } // fv.js 전에 쌓인 측정 기록이 있음 = 기존 방문자
  // 여기부터는 새 브라우저: 이 방문에서 만든 기록임을 표시해 둔다 (다음 쪽에서 다시 판단할 때 기존 방문자로 오해하지 않게)
  var r = ''; try { r = new URLSearchParams(location.search).get('ref') || sessionStorage.getItem('margin-ref') || ''; } catch (e) { /* 무시 */ }
  r = String(r).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
  if (r && !m.ref) m.ref = r;
  var seg = location.pathname.split('/')[1] || '', kind = seg === '' || seg === 'index.html' ? 'home' : ['silgi', 'pilgi', 'hamsu', 'guide'].indexOf(seg) >= 0 ? seg : 'etc';
  if (seg === 'silgi' && /^access/.test(location.pathname.split('/')[2] || '')) kind = 'access'; // 액세스 쪽(/silgi/access/, /silgi/access-lab/)은 함수 실기와 따로
  if (!m.fv) m.fv = kind; // 처음 닿은 쪽 (보내기 전에 다른 쪽으로 넘어가도 처음 쪽으로 보냄)
  if (!m.fd) m.fd = today; // 첫 방문일 (재방문 구간 계산용)
  save(m);
  sendOnce('first-visit', function (x) { return 'first-visit-' + (x.fv || kind) + (x.ref ? '--' + x.ref : ''); }); // ref는 보낼 때 읽음 (day.js가 나중에 쓸 수 있음)
})();
