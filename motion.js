/* 부드러운 등장 애니메이션 + 페이지 전환 (동작 줄이기 설정이면 꺼짐) */
(() => {
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  const css = `
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:.28s;animation-timing-function:cubic-bezier(.2,.7,.2,1)}
html.mo-on .mo{opacity:0;transform:translateY(14px)}
html.mo-on .mo.in{opacity:1;transform:none;transition:opacity .5s cubic-bezier(.2,.7,.2,1) var(--mo-d,0ms),transform .6s cubic-bezier(.2,.7,.2,1) var(--mo-d,0ms)}
.c,.row,.today{transition:transform .18s ease,box-shadow .18s ease}
.c:active,.row:active,.today:active{transform:scale(.98)}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  document.documentElement.classList.add('mo-on');

  const SEL = [
    'header.top .in > *', 'main > *', 'main > section > *',
    '.main section > *', '.grid .c', '.grid .row', '.more', 'body > footer', '.wrap > footer'
  ].join(',');

  const start = () => {
    const seen = new Set();
    const els = [...document.querySelectorAll(SEL)].filter(el => {
      if (seen.has(el)) return false;
      // 바깥 요소가 이미 대상이면 안쪽은 따로 움직이지 않음(이중 이동 방지), 단 section 안쪽은 허용
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (seen.has(p) && p.tagName !== 'SECTION' && p.tagName !== 'MAIN') return false;
      }
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.hidden) return false;
      // 고정·스티키 요소나 원래 transform/animation이 있는 요소는 건드리지 않음
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'sticky' || cs.transform !== 'none' || cs.animationName !== 'none') return false;
      if (el.tagName === 'SECTION' && el.parentElement && el.parentElement.tagName === 'MAIN' && el.children.length > 1) return false;
      seen.add(el);
      return true;
    });
    els.forEach(el => el.classList.add('mo'));
    let batch = [], timer = 0;
    const flush = () => {
      batch.sort((a, b) => (a.compareDocumentPosition(b) & 4) ? -1 : 1)
        .forEach((el, i) => { el.style.setProperty('--mo-d', Math.min(i, 8) * 70 + 'ms'); el.classList.add('in'); });
      batch = []; timer = 0;
    };
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); batch.push(e.target); } });
      if (batch.length && !timer) timer = requestAnimationFrame(flush);
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    els.forEach(el => io.observe(el));
    // 지연 시간이 끝나면 인라인 변수 정리 (나중 hover/active 전환에 영향 없게)
    document.addEventListener('transitionend', e => { if (e.target.classList && e.target.classList.contains('mo')) e.target.style.removeProperty('--mo-d'); });
    // 인쇄할 때는 전부 보이게
    addEventListener('beforeprint', () => els.forEach(el => el.classList.add('in')));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
