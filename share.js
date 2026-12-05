/* 공유: 폰에서는 공유 창(카카오톡 등), 안 되면 링크를 복사한다. 누른 횟수만 GoatCounter 이벤트로 센다. */
(function () {
  'use strict';
  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:200;background:#17211b;color:#fff;padding:12px 18px;border-radius:14px;font-family:inherit;font-weight:700;font-size:15px;line-height:1.4;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:calc(100% - 32px);text-align:center';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function count(tag) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'share-' + tag, title: '공유: ' + tag, event: true }); } catch (e) { /* 무시 */ } }
  function copy(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
    return new Promise(function (ok, no) { var a = document.createElement('textarea'); a.value = s; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } a.remove(); });
  }
  window.KHShare = function (text, url, tag) {
    count(tag || 'etc');
    if (navigator.share) { navigator.share({ title: '컴활 1급 코치', text: text, url: url }).catch(function () { /* 취소 */ }); return; }
    copy(text + '\n' + url).then(function () { toast('복사했어요. 카톡에 붙여넣어 보내 보세요!'); }, function () { toast(url); });
  };
})();
