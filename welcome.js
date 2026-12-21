/* 첫 방문 환영 화면: 어서와 → 사용법 → 시작. 한 번 보면 다시 뜨지 않고, 사용법 버튼으로 다시 열 수 있어요. */
(function () {
  'use strict';
  var KEY = 'kh-welcome-v1';
  var css = [
    '.wl{position:fixed;inset:0;z-index:100;background:linear-gradient(160deg,#0f8443,#0b7360);color:#fff;display:flex;flex-direction:column;font-family:inherit;outline:none;touch-action:pan-y;user-select:none;-webkit-user-select:none}',
    '.wl-top{display:flex;justify-content:space-between;align-items:center;padding:max(14px,env(safe-area-inset-top)) max(5vw,18px) 0}',
    '.wl-dots{display:flex;gap:8px}.wl-dots i{width:8px;height:8px;border-radius:99px;background:rgba(255,255,255,.4);transition:width .25s,background .25s}.wl-dots i.on{width:24px;background:#fff}',
    '.wl-skip{background:none;border:0;color:#fff;font-family:inherit;font-weight:600;font-size:15px;opacity:.85;min-height:44px;padding:0 4px;cursor:pointer}',
    '.wl-track{flex:1;display:flex;transition:transform .35s ease;min-height:0}',
    '.wl-s{flex:0 0 100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:20px max(6vw,22px);overflow-y:auto}',
    '.wl h2{font-size:clamp(40px,11vw,68px);line-height:1.05;margin:0 0 14px;letter-spacing:-.04em;font-weight:800}',
    '.wl h3{font-size:clamp(26px,6.5vw,36px);line-height:1.2;margin:0 0 18px;letter-spacing:-.035em;font-weight:800}',
    '.wl p{margin:0;font-size:17px;line-height:1.6;opacity:.95;max-width:30em;word-break:keep-all}',
    '.wl-pill{display:inline-block;margin-top:18px;padding:6px 14px;border-radius:99px;background:rgba(255,255,255,.16);font-size:14px;font-weight:600}',
    '.wl-wave{display:inline-block;transform-origin:70% 80%;animation:wlw 1.6s ease-in-out 2}',
    '@keyframes wlw{0%,100%{transform:rotate(0)}20%,60%{transform:rotate(16deg)}40%,80%{transform:rotate(-8deg)}}',
    '.wl-mini{margin:0 auto 22px;width:min(320px,86vw);background:#fff;color:#14201a;border-radius:16px;overflow:hidden;text-align:left;box-shadow:0 12px 28px rgba(0,0,0,.22);font:500 14px "IBM Plex Mono",ui-monospace,monospace}',
    '.wl-mini .f{padding:9px 12px;background:#f1f5f2;border-bottom:1px solid #d5ded8}.wl-mini .f b{color:#107c41;margin-right:8px}',
    '.wl-mini .r{display:flex;border-bottom:1px solid #d5ded8}.wl-mini .r:last-child{border:0}.wl-mini .r span{padding:8px 12px}.wl-mini .r span:first-child{width:52px;background:#f1f5f2;color:#56665d;border-right:1px solid #d5ded8}',
    '.wl-mini .r span:last-child{flex:1}.wl-mini .ok{color:#107c41;font-weight:700}.wl-mini .no{color:#cc2e1c;font-weight:700}.wl-mini .t{outline:2px dashed #107c41;outline-offset:-4px}',
    '.wl-steps{list-style:none;margin:0;padding:0;display:grid;gap:12px;width:min(420px,100%);text-align:left}',
    '.wl-steps li{display:flex;gap:12px;align-items:flex-start;background:rgba(255,255,255,.13);border-radius:16px;padding:12px 14px;font-size:16px;line-height:1.5;word-break:keep-all}',
    '.wl-steps b.n{flex:none;width:28px;height:28px;border-radius:99px;background:#fff;color:#107c41;display:grid;place-items:center;font-size:15px}',
    '.wl-steps small{display:block;opacity:.85;font-size:14px}',
    '.wl-go{display:grid;gap:10px;width:min(360px,100%);margin-top:26px}',
    '.wl-go button,.wl-go a{min-height:54px;border-radius:16px;font-family:inherit;font-weight:800;font-size:17px;display:grid;place-items:center;text-decoration:none;cursor:pointer}',
    '.wl-go .p{background:#fff;color:#107c41;border:0}.wl-go .s{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.75)}',
    '.wl-hint{padding:0 18px max(18px,env(safe-area-inset-bottom));text-align:center;font-size:14px;opacity:.8;min-height:40px}',
    '.wl button:focus-visible,.wl a:focus-visible{outline:3px solid #fff;outline-offset:3px}',
    '@media (prefers-reduced-motion:reduce){.wl-track,.wl-dots i{transition:none}.wl-wave{animation:none}}'
  ].join('\n');

  var slides = [
    '<div class="wl-s">' +
      '<h2>어서와! <span class="wl-wave" aria-hidden="true">👋</span></h2>' +
      '<p>컴활 1급, 여기서 직접 풀어 보면서 준비하자.<br>수식을 쓰면 바로 채점하고, 틀리면 왜 틀렸는지 알려줄게.</p>' +
      '<span class="wl-pill">무료 · 회원가입 없음</span>' +
    '</div>',
    '<div class="wl-s">' +
      '<div class="wl-mini" aria-hidden="true"><div class="f"><b>fx</b>=ROUND(D2*0.4+E2*0.6,1)</div>' +
        '<div class="r"><span>F2</span><span class="ok">✓ 정답</span></div>' +
        '<div class="r"><span>F3</span><span class="no">✗ 여기가 달라요</span></div>' +
        '<div class="r"><span>F4</span><span class="t">&nbsp;</span></div></div>' +
      '<h3>이렇게 연습해</h3>' +
      '<ol class="wl-steps">' +
        '<li><b class="n">1</b><span>위에서 <b>문제 번호</b>를 골라<small>문제마다 쓸 함수가 적혀 있어.</small></span></li>' +
        '<li><b class="n">2</b><span><b>초록 점선 칸</b>을 누르고 수식을 써<small>표의 셀을 누르면 주소가 자동으로 들어가.</small></span></li>' +
        '<li><b class="n">3</b><span><b>채점하기</b>를 눌러<small>틀리면 내 수식이 어떻게 계산됐는지 풀어서 보여줘. 막히면 힌트!</small></span></li>' +
      '</ol>' +
    '</div>',
    '<div class="wl-s">' +
      '<h3>필기도 준비돼 있어</h3>' +
      '<p>과목별 연습 900여 문항, 제한시간 모의고사, 오답노트, 약점 분석까지.<br>푼 기록은 이 기기에만 저장돼.</p>' +
      '<div class="wl-go">' +
        '<a class="p" href="/silgi/" data-act="silgi">실기 연습 시작하기</a>' +
        '<a class="s" href="/pilgi/" data-act="pilgi">필기 문제 풀러 가기</a>' +
      '</div>' +
    '</div>'
  ];
  var HINTS = ['화면을 누르면 다음으로 넘어가요', '화면을 누르면 다음으로 넘어가요', ''];

  var el, track, dots, hint, i = 0, lastFocus = null;

  function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* 저장 불가 환경 */ } }

  function go(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    track.style.transform = 'translateX(' + (-100 * i) + '%)';
    Array.prototype.forEach.call(dots.children, function (d, k) { d.className = k === i ? 'on' : ''; });
    hint.textContent = HINTS[i];
    el.querySelector('.wl-skip').textContent = i === slides.length - 1 ? '닫기' : '건너뛰기';
    Array.prototype.forEach.call(track.children, function (s, k) { s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); s.inert = k !== i; });
    el.setAttribute('aria-label', '환영 안내 ' + (i + 1) + '/' + slides.length);
  }

  function close() {
    mark();
    if (!el) return;
    document.removeEventListener('keydown', onKey);
    el.remove(); el = null;
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target === el)) { e.preventDefault(); go(i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
  }

  function open() {
    if (el) return;
    lastFocus = document.activeElement;
    el = document.createElement('div');
    el.className = 'wl';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.tabIndex = -1;
    el.innerHTML = '<div class="wl-top"><div class="wl-dots">' + slides.map(function () { return '<i></i>'; }).join('') +
      '</div><button type="button" class="wl-skip">건너뛰기</button></div>' +
      '<div class="wl-track">' + slides.join('') + '</div><div class="wl-hint" aria-hidden="true"></div>';
    document.body.appendChild(el);
    track = el.querySelector('.wl-track'); dots = el.querySelector('.wl-dots'); hint = el.querySelector('.wl-hint');
    document.documentElement.style.overflow = 'hidden';

    var sx = null, sy = 0, swiped = false;
    el.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; swiped = false; });
    el.addEventListener('pointerup', function (e) {
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped = true; go(i + (dx < 0 ? 1 : -1)); }
      sx = null;
    });
    el.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }
      var t = e.target.closest('button,a');
      if (t) {
        if (t.classList.contains('wl-skip')) close();
        else if (t.dataset.act === 'silgi' && location.pathname.indexOf('/silgi') === 0) { e.preventDefault(); close(); }
        else mark();
        return;
      }
      if (i < slides.length - 1) go(i + 1);
    });
    document.addEventListener('keydown', onKey);
    go(0);
    el.focus();
  }

  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var hb = document.getElementById('helpOpen');
  if (hb) hb.addEventListener('click', function () { open(); });
  // 공유 링크로 특정 문제(/silgi/#p3, /silgi/p/3/)에 바로 들어오면 안내 없이 문제부터 보여 준다 (이번 방문 동안은 안내를 띄우지 않음)
  var direct = /^\/silgi\/p\/\d+\/?$/.test(location.pathname) || (/^\/silgi\/?$/.test(location.pathname) && /^#p\d+$/.test(location.hash));
  var skipNow = false; try { if (direct) sessionStorage.setItem('kh-welcome-skip', '1'); skipNow = sessionStorage.getItem('kh-welcome-skip') === '1'; } catch (e) { skipNow = direct; }
  // 첫 화면(/)은 큰 버튼 넷이 바로 보이게 안내를 띄우지 않는다 ('사용법' 버튼으로는 열 수 있음)
  var home = location.pathname === '/' || location.pathname === '/index.html';
  if (!seen() && !skipNow && !home) open();
  window.KHWelcome = { open: open };
})();
