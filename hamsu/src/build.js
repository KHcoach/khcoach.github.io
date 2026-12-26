/* 함수 사전 만들기: node hamsu/src/build.js
   - hamsu/<slug>/index.html (함수별 페이지), hamsu/index.html (목록)
   - hamsu/map.js (실기 연습장에서 함수 이름 → 사전 링크)
   - silgi/p/<번호>/index.html (실기 문제별 페이지, 검색 유입용), silgi/p/index.html
   - sitemap.xml (전체 다시 씀)
   예제 결과는 engine.js로 계산한다. 오류 값이 나오면 빌드를 멈춘다. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const K = require(path.join(ROOT, 'engine.js'));
global.window = global.window || {};
require(path.join(ROOT, 'problems.js'));
const HELP = require(path.join(ROOT, 'help.js'));
const PS = global.window.KHProblems.problems;
const G = require('./data.js');
const SITE = 'https://cellcoach.kr';
const TODAY = new Date().toISOString().slice(0, 10);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bySlug = Object.fromEntries(G.map(g => [g.slug, g]));
const CATS = ['찾기·참조', '논리', '통계·집계', '수학', '텍스트', '날짜', '재무', '데이터베이스'];

function cellPos(a1) { const m = /^([A-Z]+)(\d+)$/.exec(a1); return { r: +m[2] - 1, c: K.colToNum(m[1]) }; }

function evalExample(ex, slug) {
  const fmt = ex.fmt || {};
  const data = ex.data.map(row => row.map((v, c) => fmt[c] === 'date' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? K.D(v) : v));
  const out = ex.rows.map(([at, f, note, rf]) => {
    const p = cellPos(at);
    const res = K.evaluate(K.parse(f), data, { row: p.r, col: p.c, dr: 0, dc: 0 });
    if (K.isErr(res.value)) throw new Error(`${slug}: ${at} ${f} → ${res.value.code}`);
    if (res.unknownFns.length || res.unknownNames.length) throw new Error(`${slug}: ${f} unknown ${res.unknownFns} ${res.unknownNames}`);
    return { at, p, f, note, show: K.display(res.value, rf), num: typeof res.value === 'number' };
  });
  return { data, fmt, out };
}

function sheetHTML(ex) {
  const { data, fmt, out } = ex;
  const nC = Math.max(...data.map(r => r.length), ...out.map(o => o.p.c + 1));
  const nR = Math.max(data.length, ...out.map(o => o.p.r + 1));
  const res = {}; out.forEach(o => { res[o.p.r + ',' + o.p.c] = o; });
  let h = '<div class="sheet"><table><thead><tr><th></th>';
  for (let c = 0; c < nC; c++) h += `<th>${K.numToCol(c)}</th>`;
  h += '</tr></thead><tbody>';
  for (let r = 0; r < nR; r++) {
    h += `<tr${r === 0 ? ' class="hd"' : ''}><th>${r + 1}</th>`;
    for (let c = 0; c < nC; c++) {
      const o = res[r + ',' + c];
      if (o) { h += `<td class="res${o.num ? ' n' : ''}">${esc(o.show)}</td>`; continue; }
      const v = data[r] ? data[r][c] : undefined;
      const txt = v === undefined || v === null ? '' : K.display(v, fmt[c] || (Number.isInteger(v) && Math.abs(v) >= 1000 ? 'comma' : undefined));
      h += `<td${typeof v === 'number' ? ' class="n"' : ''}>${esc(txt)}</td>`;
    }
    h += '</tr>';
  }
  return h + '</tbody></table></div>';
}

function practiceFor(g) {
  return PS.map((p, i) => ({ p, i })).filter(({ p }) => p.need.some(n => g.fns.includes(n)));
}

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#f6f7f4,#0d120f);--card:light-dark(#ffffff,#151c18);--ink:light-dark(#17211b,#e6ede8);--mute:light-dark(#5f6b63,#97a69d);--txt:light-dark(#3d4a42,#c9d6ce);--green:light-dark(#107c41,#5fd197);--btn:light-dark(#107c41,#1f7a4d);--greenbg:light-dark(#e7f3ec,#173226);--pen:light-dark(#d23a2a,#ff7a66);--penbg:light-dark(#ffecec,#3a1b17);--line:light-dark(#dde3de,#26302a);--head:light-dark(#f0f2ef,#1b231e);--soft:light-dark(#f9faf8,#121914);--shadow:0 0 0 1px var(--line)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16.5px/1.7 "Pretendard Variable",Pretendard,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:clip;word-break:keep-all}
a{color:var(--green)}
.top{color:var(--ink);padding:14px max(5vw,16px) 6px}
.in{max-width:860px;margin:0 auto}
.crumb{display:flex;gap:6px;flex-wrap:wrap;font-size:14px;align-items:center;min-height:40px}
.crumb a{color:var(--green);font-weight:700;text-decoration:none;padding:10px 4px;margin:-10px -4px}html{touch-action:manipulation;-webkit-text-size-adjust:100%}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}.crumb span{color:var(--mute)}
h1{font-size:clamp(30px,6vw,44px);line-height:1.15;letter-spacing:-.035em;font-weight:800;margin:10px 0 8px;overflow-wrap:anywhere}
.top p{margin:0;font-size:17px;color:var(--mute);max-width:40em}
main{max-width:860px;margin:0 auto;padding:8px max(5vw,16px) 24px}
h2{font-size:22px;line-height:1.25;margin:34px 0 12px;font-weight:800;letter-spacing:-.03em}
.mono,code,.syn,.fx{font-family:"IBM Plex Mono",ui-monospace,monospace}
.syn{background:var(--card);border-left:5px solid var(--green);border-radius:16px;padding:14px 16px;font-size:15.5px;font-weight:500;overflow-wrap:anywhere;box-shadow:var(--shadow)}
.args{width:100%;border-collapse:collapse;margin-top:12px;font-size:15.5px}
.args th,.args td{border-bottom:1px solid var(--line);padding:9px 8px;text-align:left;vertical-align:top}
.args{background:var(--card);border-radius:16px;box-shadow:var(--shadow);border-collapse:separate;border-spacing:0;overflow:hidden}
.args th,.args td{padding:12px 14px}.args tr:last-child th,.args tr:last-child td{border-bottom:0}
.args th{white-space:nowrap;color:var(--ink);font-weight:800;width:1%}.args td{color:var(--txt)}
@media(max-width:620px){.args,.args tbody{display:block}.args tr{display:block;padding:12px 14px;border-bottom:1px solid var(--line)}.args tr:last-child{border-bottom:0}.args th,.args td{display:block;border:0;padding:0;width:auto;white-space:normal}.args th{font-size:16.5px;margin-bottom:3px}}
.vs{display:grid;gap:10px}.vs+.vs{margin-top:10px}
.vr{background:var(--card);border-radius:18px;padding:14px;box-shadow:var(--shadow)}
.vr>b{display:block;font-size:16.5px;font-weight:800;letter-spacing:-.02em;margin-bottom:10px}
.vp{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:stretch}
.vp>div{border-radius:12px;padding:9px 12px 10px;font-weight:700;font-size:15.5px;line-height:1.45}
.vp small{display:block;font-size:12px;font-weight:700;letter-spacing:.01em;margin-bottom:2px;opacity:.75}
.vp .o{background:var(--head);color:var(--txt)}.vp .n{background:var(--btn);color:#fff}.vp .k{background:var(--greenbg);color:var(--ink)}
.vp .o.gone,.vp .n.gone{font-weight:600}.vp .n.gone{background:var(--penbg);color:var(--pen)}
.vp>i{align-self:center;font-style:normal;font-weight:800;color:var(--mute);font-size:17px}
.vr>p{margin:10px 0 0;font-size:14.5px;line-height:1.6;color:var(--txt)}
.vr.same{display:flex;gap:12px;align-items:flex-start}.vr.same>span{flex:none;margin-top:1px;background:var(--head);color:var(--txt);font-size:12.5px;font-weight:800;border-radius:999px;padding:3px 10px}
.vr.same>div b{display:block;font-weight:800}.vr.same>div{font-size:15.5px;color:var(--txt)}.vr.same>div b{color:var(--ink);font-size:16.5px}
main>p{color:var(--txt)}
details.sec{background:var(--card);border-radius:18px;box-shadow:var(--shadow);margin-top:10px;overflow:hidden}
details.sec>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 16px;min-height:60px}
details.sec>summary::-webkit-details-marker{display:none}
details.sec>summary h2{margin:0;font-size:18.5px}
.pm{flex:none;width:34px;height:34px;border-radius:50%;background:var(--btn);position:relative}
.pm::before,.pm::after{content:"";position:absolute;left:50%;top:50%;width:14px;height:2.5px;border-radius:2px;background:#fff;transform:translate(-50%,-50%);transition:transform .2s}
.pm::after{transform:translate(-50%,-50%) rotate(90deg)}details.sec[open] .pm::after{transform:translate(-50%,-50%) rotate(0)}
details.sec[open] .pm{background:var(--head)}details.sec[open] .pm::before,details.sec[open] .pm::after{background:var(--ink)}
.secb{padding:0 14px 16px;background:var(--soft);border-top:1px solid var(--line);padding-top:14px}
.secb>*:first-child{margin-top:0}.secb .vr,.secb .args,.secb .go a{box-shadow:none;border:1px solid var(--line)}
.allbar{margin:16px 0 4px;text-align:right}.allbar button{font:inherit;font-size:14.5px;font-weight:700;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:999px;padding:8px 16px;min-height:40px;cursor:pointer}
.ex{border-radius:20px;padding:16px;margin-top:14px;background:var(--card);box-shadow:var(--shadow)}
.ex h3{margin:0 0 10px;font-size:17px;font-weight:800;letter-spacing:-.02em}
.sheet{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
.sheet table{border-collapse:collapse;font-size:14px;width:max-content;min-width:100%}
.sheet th,.sheet td{border:1px solid var(--line);height:32px;padding:0 8px;white-space:nowrap}
.sheet th{background:var(--head);color:var(--mute);font:500 12px "IBM Plex Mono",monospace;text-align:center;min-width:30px}
.sheet td.n{text-align:right;font-variant-numeric:tabular-nums}
.sheet tr.hd td{font-weight:600;background:var(--soft)}
.sheet td.res{outline:2px solid var(--green);outline-offset:-2px;background:var(--greenbg);color:var(--green);font-weight:700}
.fl{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}
.fl li{display:grid;gap:2px;padding:10px 12px;border-radius:12px;background:var(--soft)}
.fx{font-size:14.5px;font-weight:500;overflow-wrap:anywhere}.fx b{color:var(--green);margin-right:6px}
.fx .to{color:var(--green);font-weight:700;white-space:nowrap}
.fl small{color:var(--mute);font-size:14px}
.mis{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.mis li{background:var(--card);border-radius:14px;padding:12px 14px 12px 16px;box-shadow:var(--shadow);border-left:4px solid var(--pen)}
.tip{background:var(--greenbg);border-radius:16px;padding:14px 16px;margin-top:10px}
details.tip summary{cursor:pointer;list-style-position:inside}details.tip[open] summary{margin-bottom:6px}.more{font-size:14.5px;color:var(--mute);margin:10px 2px 0}.ask{font-size:18px;font-weight:600;line-height:1.6;margin:0}.cta{margin-bottom:8px}
.tip{color:var(--ink)}.tip b{color:var(--ink);font-weight:800}
.go{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr))}
.go a{display:flex;gap:10px;align-items:center;border-radius:16px;padding:12px 14px;text-decoration:none;color:var(--ink);min-height:60px;background:var(--card);box-shadow:var(--shadow);transition:transform .15s}
.go a:hover{box-shadow:0 0 0 1.5px var(--green)}
.go .no{flex:none;width:36px;height:36px;border-radius:12px;background:var(--btn);color:#fff;display:grid;place-items:center;font-weight:800;font-size:14px}
.go small{display:block;color:var(--mute);font-size:13px}
.rel{display:flex;flex-wrap:wrap;gap:8px}
.rel a{background:var(--card);box-shadow:var(--shadow);border-radius:999px;padding:6px 16px;text-decoration:none;font-weight:700;font-size:14.5px;min-height:40px;display:inline-flex;align-items:center}
.cta{margin-top:36px;position:relative;background:var(--greenbg);color:var(--ink);border:2px solid var(--green);border-radius:4px;padding:22px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}.cta::after{content:"";position:absolute;right:-5px;bottom:-5px;width:8px;height:8px;background:var(--green);border:1.5px solid var(--bg)}
.cta p{margin:0;font-size:17px;font-weight:700}
.cta a{background:var(--green);color:light-dark(#fff,#0d120f);border-radius:10px;padding:0 18px;min-height:48px;display:inline-flex;align-items:center;font-weight:800;text-decoration:none}
.cat{margin-top:26px}.cat h2{margin:0 0 10px;font-size:19px}
.list{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))}
.list a{display:block;border-radius:18px;padding:14px 16px;text-decoration:none;color:var(--ink);background:var(--card);box-shadow:var(--shadow);transition:transform .15s}
.list a:hover{box-shadow:0 0 0 1.5px var(--green)}
.list b{display:block;font-size:17px;color:var(--green);font-weight:800}.list small{color:var(--mute);font-size:14px;display:block;margin-top:2px}
footer{max-width:860px;margin:0 auto;padding:8px max(5vw,16px) 36px;font-size:13px;color:var(--mute)}
a:focus-visible{outline:3px solid var(--green);outline-offset:2px}
.cs-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:16px}
.pbtn{background:var(--btn);color:#fff;border:0;border-radius:14px;min-height:46px;padding:0 18px;font:inherit;font-weight:800;cursor:pointer}
.cs-link{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;padding:14px 16px;border-radius:18px;background:var(--card);box-shadow:var(--shadow);text-decoration:none;color:var(--ink)}
.cs-link b{font-weight:800}.cs-link small{display:block;color:var(--mute);font-size:14px}.cs-link .ar{color:var(--green);font-weight:800;white-space:nowrap}
.cs{columns:2 340px;column-gap:16px;margin-top:8px}
.cs section{break-inside:avoid;background:var(--card);border-radius:18px;box-shadow:var(--shadow);padding:12px 14px;margin:0 0 16px}
.cs h2{margin:0 0 6px;font-size:16px;color:var(--green)}
.cs dl{margin:0}.cs dt{font:500 13.5px/1.45 "IBM Plex Mono",ui-monospace,monospace;margin-top:8px;overflow-wrap:anywhere}.cs dt a{color:var(--ink);text-decoration:none;display:inline-block;padding:7px 0;margin:-7px 0}.cs dt a b{color:var(--green)}
.cs dd{margin:1px 0 0;color:var(--mute);font-size:13.5px;line-height:1.5}
@media print{@page{size:A4;margin:10mm}:root{color-scheme:light}body{background:#fff;font-size:11px}.top{padding:0}.top p,.crumb,.cs-bar,.cta,footer,.noprint{display:none}h1{font-size:20px;margin:0 0 6px}main{padding:0;max-width:none}.cs{columns:2;column-gap:8mm}.cs section{box-shadow:none;border:1px solid #cfd8d2;border-radius:6px;padding:6px 8px;margin:0 0 6px}.cs dt{font-size:11.5px;margin-top:6px}.cs dd{font-size:10.5px}.cs h2{font-size:13.5px;margin:0 0 2px}}
`;

function shell({ title, desc, url, h1, lead, crumbs, body, ld, noCta }) {
  { const base = title.replace(/ \| 셀코치$/, ''); if (base !== title && !/컴활/.test(base)) title = base + ' | 셀코치 · 컴활 1급 무료 연습'; }
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<script src="/fv.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="셀코치">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#f6f7f4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d120f" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="셀코치">
<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));</script>
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&display=swap">
<style>
/* VOICE a clear study note, exact and calm
   IDEA a reference card from an Excel workbook: syntax, a small sheet, the answer cell marked
   PICTURE the example sheet with the result cell outlined in green
   COLOUR mint ground, white rounded cards, Excel green for results, red pen for common mistakes
   TYPE Pretendard for text, IBM Plex Mono for formulas and cell addresses
   LAYOUT one reading column: syntax, examples, mistakes, practice links */
${CSS}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script src="/motion.js"></script>
</head>
<body>
<header class="top"><div class="in">
  <nav class="crumb" aria-label="위치">${crumbs}</nav>
  <h1>${esc(h1)}</h1>
  <p>${esc(lead)}</p>
</div></header>
<main>
${body}
${noCta ? '' : '<div class="cta"><p>읽기만 하면 금방 잊어요. 직접 써 보고 채점받아 보세요.</p><a href="/silgi/">실기 함수 연습하기 →</a></div>'}
</main>
<footer>문제와 예제는 모두 셀코치가 새로 만든 연습용이에요. 정확한 출제 기준은 대한상공회의소 자격평가사업단 공지를 확인하세요.</footer>
<script data-goatcounter="https://khcoach.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
</body>
</html>
`;
}

function crumb(...items) {
  return items.map(([t, href]) => href ? `<a href="${href}">${esc(t)}</a>` : `<span>${esc(t)}</span>`).join('<span aria-hidden="true">›</span>');
}

function page(g) {
  const url = `${SITE}/hamsu/${g.slug}/`;
  const title = `${g.name} 함수 사용법 · 컴활 1급 실기 | 셀코치`;
  const exs = g.ex.map(ex => ({ cap: ex.cap, ...evalExample(ex, g.slug) }));
  let b = `<h2>형식</h2><div class="syn">${esc(g.syntax)}</div>`;
  b += '<table class="args"><tbody>' + g.args.map(([a, d]) => `<tr><th>${esc(a)}</th><td>${esc(d)}</td></tr>`).join('') + '</tbody></table>';
  b += '<h2>예제</h2>' + exs.map(ex => `<div class="ex"><h3>${esc(ex.cap)}</h3>${sheetHTML(ex)}<ol class="fl">` +
    ex.out.map(o => `<li><span class="fx"><b>${esc(o.at)}</b>${esc(o.f)} <span class="to">→ ${esc(o.show === '' ? '(빈칸)' : o.show)}</span></span><small>${esc(o.note)}</small></li>`).join('') + '</ol></div>').join('');
  b += '<h2>자주 틀리는 실수</h2><ul class="mis">' + g.mistakes.map(m => `<li>${esc(m)}</li>`).join('') + '</ul>';
  const tips = g.tips.filter(t => HELP.TIP[t]);
  if (tips.length) b += '<h2>시험 팁</h2>' + tips.map(t => `<div class="tip"><b>${esc(t)}</b> ${esc(HELP.TIP[t])}</div>`).join('');
  const pr = practiceFor(g);
  if (pr.length) b += `<h2>이 함수로 연습하기</h2><div class="go">` + pr.map(({ p, i }) => `<a href="/silgi/#p${i + 1}"><span class="no">${i + 1}</span><span>${esc(p.title)}<small>${esc(p.need.join(' · '))}</small></span></a>`).join('') + '</div>' +
    '<p class="more">풀기 전에 문제와 해설을 먼저 보고 싶다면 ' + pr.map(({ i }) => `<a href="/silgi/p/${i + 1}/">${i + 1}번</a>`).join(' · ') + ' · <a href="/silgi/p/">전체 목록</a></p>';
  const rel = g.related.map(s => bySlug[s]).filter(Boolean);
  if (rel.length) b += '<h2>함께 보면 좋은 함수</h2><div class="rel">' + rel.map(r => `<a href="/hamsu/${r.slug}/">${esc(r.name)}</a>`).join('') + '</div>';
  const gl = [...VS.filter(v => v[7].includes(g.slug)).map(v => [`/guide/vs/${v[0]}/`, `${v[1]} 차이`]), ...ERR.filter(e => e[7].includes(g.slug)).map(e => [`/guide/error/${e[0]}/`, `${e[1]} 오류가 날 때`])];
  if (gl.length) b += '<h2>막힐 때 보는 안내</h2><div class="rel">' + gl.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('') + '</div>';
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: '함수 사전', item: SITE + '/hamsu/' },
    { '@type': 'ListItem', position: 3, name: g.name, item: url }] };
  return shell({ title, desc: `${g.lead} 형식, 예제, 자주 틀리는 실수와 연습 문제.`, url, h1: `${g.name} 함수`, lead: g.lead,
    crumbs: crumb(['홈', '/'], ['함수 사전', '/hamsu/'], [g.name]), body: b, ld });
}

function indexPage() {
  const url = `${SITE}/hamsu/`;
  let b = '';
  for (const c of CATS) {
    const gs = G.filter(g => g.cat === c); if (!gs.length) continue;
    b += `<section class="cat"><h2>${esc(c)}</h2><div class="list">` + gs.map(g => `<a href="/hamsu/${g.slug}/"><b>${esc(g.name)}</b><small>${esc(g.lead.split('. ')[0].replace(/\.$/, ''))}.</small></a>`).join('') + '</div></section>';
  }
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '함수 사전', item: url }] };
  return shell({ title: '컴활 1급 실기 함수 사전 · 형식과 예제, 자주 틀리는 실수 | 셀코치',
    desc: `컴활 1급 실기 계산작업에 나오는 함수 ${G.length}개를 정리했어요. 함수마다 형식, 시트 예제, 자주 틀리는 실수, 바로 풀어 볼 연습 문제가 있어요.`,
    url, h1: '실기 함수 사전', lead: `컴활 1급 계산작업에 나오는 함수를 정리했어요. 함수마다 형식, 예제, 자주 틀리는 실수, 연습 문제가 있어요.`,
    crumbs: crumb(['홈', '/'], ['함수 사전']), body: '<a class="cs-link" href="/hamsu/cheatsheet/"><span><b>📄 한 장 정리 (인쇄용)</b><small>함수 '+G.length+'개 형식을 A4 한 장에. 시험 전날 보기 좋아요.</small></span><span class="ar">보기 →</span></a>' + b, ld });
}

function cheatPage() {
  const url = `${SITE}/hamsu/cheatsheet/`;
  let b = '<div class="cs-bar"><button type="button" class="pbtn" onclick="print()">인쇄 · PDF로 저장</button><span class="mute" style="color:var(--mute);font-size:14px">A4 한 장에 맞춰 인쇄돼요</span></div><div class="cs">';
  for (const c of CATS) {
    const gs = G.filter(g => g.cat === c); if (!gs.length) continue;
    b += `<section><h2>${esc(c)}</h2><dl>` + gs.map(g => `<dt><a href="/hamsu/${g.slug}/">${esc(g.syntax).replace(/^=?([A-Z.]+)/, '<b>$1</b>')}</a></dt><dd>${esc(g.lead.split('. ')[0].replace(/\.$/, ''))}.</dd>`).join('') + '</dl></section>';
  }
  b += '</div><div class="cta noprint"><p>외웠으면 바로 써 볼 차례예요. 수식을 쓰면 바로 채점해요.</p><a href="/silgi/">실기 함수 연습하기 →</a></div>';
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '함수 사전', item: SITE + '/hamsu/' }, { '@type': 'ListItem', position: 3, name: '한 장 정리', item: url }] };
  return shell({ title: `컴활 1급 실기 함수 한 장 정리 (${G.length}개, 인쇄용) | 셀코치`,
    desc: `컴활 1급 실기 계산작업 함수 ${G.length}개의 형식과 뜻을 A4 한 장에 정리했어요. 인쇄하거나 PDF로 저장해서 시험 직전에 보세요.`,
    url, h1: '실기 함수 한 장 정리', lead: `계산작업 함수 ${G.length}개의 형식과 뜻을 한 장에 모았어요. 함수 이름을 누르면 예제와 자주 틀리는 실수를 볼 수 있어요.`,
    crumbs: crumb(['홈', '/'], ['함수 사전', '/hamsu/'], ['한 장 정리']), body: b, ld, noCta: true });
}


// ---- 실기 문제별 페이지 (/silgi/p/N/) : 검색 유입용 ----
const fnSlug = {}; G.forEach(g => g.fns.forEach(f => { fnSlug[f] = g.slug; }));
function probPage(p, i) {
  const N = i + 1, url = `${SITE}/silgi/p/${N}/`;
  const t = p.target.split(':'), a = cellPos(t[0]), z = cellPos(t[1] || t[0]);
  const out = [];
  for (let r = a.r; r <= z.r; r++) for (let c = a.c; c <= z.c; c++) out.push({ p: { r, c }, show: '?', num: false });
  const kind = p.kind === 'cf' ? '조건부 서식' : p.kind === 'af' ? '고급 필터' : '계산작업';
  let b = `<h2>문제</h2><p class="ask">${esc(p.ask)}</p>`;
  b += `<div class="ex"><h3>${kind} · 결과를 넣을 칸은 ?로 표시했어요</h3>${sheetHTML({ data: p.data, fmt: p.fmt || {}, out })}</div>`;
  const fl = p.need.map(f => fnSlug[f] ? `<a href="/hamsu/${fnSlug[f]}/">${esc(f)}</a>` : `<span>${esc(f)}</span>`).join('');
  if (fl) b += `<h2>쓰는 함수</h2><div class="rel">${fl}</div>`;
  b += `<div class="cta"><p>정답을 보기 전에 직접 써 보세요. 수식을 입력하면 바로 채점하고, 틀린 칸과 이유를 알려줘요.</p><a href="/silgi/#p${N}">${N}번 직접 풀고 채점받기 →</a></div>`;
  b += '<h2>힌트</h2>' + p.hints.map((h, k) => `<details class="tip"><summary><b>힌트 ${k + 1}</b></summary>${esc(h)}</details>`).join('');
  b += `<h2>정답과 해설</h2><details class="tip"><summary><b>정답 수식 보기</b></summary><div class="syn">${esc(p.solution)}</div><p>${esc(p.explain)}</p></details>`;
  const nav = [];
  if (i > 0) nav.push(`<a href="/silgi/p/${N - 1}/">← ${N - 1}번 ${esc(PS[i - 1].title)}</a>`);
  if (i < PS.length - 1) nav.push(`<a href="/silgi/p/${N + 1}/">${N + 1}번 ${esc(PS[i + 1].title)} →</a>`);
  b += `<h2>다른 문제</h2><div class="rel">${nav.join('')}<a href="/silgi/p/">전체 ${PS.length}문제 목록</a></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: '실기 문제', item: SITE + '/silgi/p/' },
    { '@type': 'ListItem', position: 3, name: `${N}번 ${p.title}`, item: url }] };
  return shell({ title: `${p.title} | 컴활 1급 실기 ${N}번${p.need.length ? ` (${p.need.join('·')})` : ''} | 셀코치`,
    desc: `컴활 1급 실기 연습 ${N}번. ${p.ask} 힌트와 정답 수식, 해설, 바로 채점.`, url,
    h1: `${N}번 · ${p.title}`, lead: `컴활 1급 실기 ${kind} 연습 문제 · ${[p.level, ...p.need].join(' · ')}`,
    crumbs: crumb(['홈', '/'], ['실기 문제', '/silgi/p/'], [`${N}번`]), body: b, ld, noCta: true });
}
function probIndex() {
  const url = `${SITE}/silgi/p/`;
  const b = '<div class="go">' + PS.map((p, i) => `<a href="/silgi/p/${i + 1}/"><span class="no">${i + 1}</span><span>${esc(p.title)}<small>${esc([p.level, ...p.need].join(' · '))}</small></span></a>`).join('') + '</div>';
  return shell({ title: `컴활 1급 실기 함수 연습 문제 ${PS.length}개 | 셀코치`, desc: `VLOOKUP, SUMIFS, INDEX·MATCH, 배열 수식, 조건부 서식, 고급 필터까지 컴활 1급 실기 연습 문제 ${PS.length}개. 힌트·정답·해설과 바로 채점.`,
    url, h1: `실기 연습 문제 ${PS.length}개`, lead: '문제를 고르면 힌트와 해설을 볼 수 있고, 직접 풀면 바로 채점해 줘요.',
    crumbs: crumb(['홈', '/'], ['실기 문제']), body: b,
    ld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '실기 문제', item: url }] } });
}

// 비교 블록: [항목, 전, 후, (설명)] 전→후를 나란히. 후가 null이면 "빠짐"
const vs = (rows, [lo, ln]) => `<div class="vs">${rows.map(([name, o, n, note]) => `<div class="vr"><b>${name}</b><div class="vp"><div class="o"><small>${lo}</small>${o}</div><i>→</i><div class="n${n === null ? ' gone' : ''}"><small>${ln}</small>${n === null ? '없어져요' : n}</div></div>${note ? `<p>${note}</p>` : ''}</div>`).join('')}</div>`;
const same = rows => `<div class="vs">${rows.map(([name, d]) => `<div class="vr same"><span>그대로</span><div><b>${name}</b>${d}</div></div>`).join('')}</div>`;
// 헷갈리는 짝: [제목, A이름, A설명, B이름, B설명]
const duo = rows => `<div class="vs">${rows.map(([name, a, ad, b, bd]) => `<div class="vr"><b>${name}</b><div class="vp"><div class="k"><small>${a}</small>${ad}</div><i>vs</i><div class="o"><small>${b}</small>${bd}</div></div></div>`).join('')}</div>`;

// 접는 문단: <h2> 제목만 보이고 + 를 누르면 내용이 펼쳐진다 (안내 페이지용)
const fold = body => {
  const parts = body.split(/<h2>(.*?)<\/h2>/);
  let out = parts[0] + '<p class="allbar"><button type="button" id="allT" aria-pressed="false">모두 펼치기</button></p>';
  for (let i = 1; i < parts.length; i += 2) out += `<details class="sec"><summary><h2>${parts[i]}</h2><span class="pm" aria-hidden="true"></span></summary><div class="secb">${parts[i + 1]}</div></details>`;
  return out + `<script>{const b=document.getElementById('allT'),d=[...document.querySelectorAll('details.sec')];b.onclick=()=>{const o=b.getAttribute('aria-pressed')!=='true';d.forEach(x=>x.open=o);b.setAttribute('aria-pressed',o);b.textContent=o?'모두 접기':'모두 펼치기'};if(location.hash){const t=document.querySelector(location.hash);if(t&&t.closest('details'))t.closest('details').open=true}}</script>`;
};

// ---- 안내 페이지: 2027 개정 (/guide/2027/) ----
function guide2027() {
  const url = `${SITE}/guide/2027/`;
  const b = `<h2>바뀌는 것 4가지</h2>
${vs([['운영체제', 'Windows 10', 'Windows 11', 'Windows 10 기술지원이 2025년 10월에 끝났기 때문이에요. 출제기준 원문에는 "2027년부터 Windows 11 적용 예정"으로 적혀 있어요.'],
    ['필기 1과목 · AI', 'AI 단원 없음', '인공지능(AI) 기초 활용 + AI 윤리', 'AI의 이해, 원리와 학습 개념, 데이터와 기계학습, 활용 사례, 한계와 유의사항 다섯 항목이 새로 생겨요.'],
    ['필기 1과목 · 멀티미디어', '멀티미디어 활용 단원', '"멀티미디어 관련 용어" 한 줄', '개요, 시스템, 데이터 종류, 하드웨어, 애플리케이션 항목이 없어져요. 대신 "ICT 융합 관련 용어"가 들어가요.'],
    ['필기 1과목 · 설정 메뉴', '장치 / 업데이트 및 보안', 'Bluetooth 및 장치 / Windows 업데이트', 'Windows 11의 설정 이름에 맞게 바뀌어요.']], ['2026년까지', '2027년부터'])}
<h2>안 바뀌는 것 4가지</h2>
${same([['오피스 버전', 'MS Office 2021 그대로예요. 엑셀·액세스 화면은 달라지지 않아요.'],
    ['필기 2·3과목', '스프레드시트 일반, 데이터베이스 일반은 항목이 같아요.'],
    ['실기', '출제 항목, 함수 목록, 시험 시간(90분, 과목별 45분)이 모두 같아요. VLOOKUP, SUMIFS, INDEX·MATCH, 배열 수식을 지금처럼 연습하면 돼요.'],
    ['합격 기준', '필기는 과목당 40점 이상·평균 60점 이상, 실기는 과목별 70점 이상이에요.']])}
<p>적용 시점은 <b>2027년 1월 1일 시험부터</b>예요(2027~2029년 기준). 2026년 12월 31일까지 응시하면 지금 기준이에요.</p>
<h2>그래서 언제 보는 게 좋을까요?</h2>

<div class="tip"><b>지금 기준으로 공부해 왔다면</b> 2026년 안에 응시하는 편이 안전해요. 새로 추가되는 AI 내용을 따로 공부하지 않아도 돼요.</div>
<div class="tip"><b>2027년에 응시한다면</b> 1과목에서 AI 기초와 Windows 11 관련 내용을 추가로 봐야 해요. 2·3과목과 실기 함수는 지금 공부한 내용을 그대로 쓸 수 있어요.</div>
<div class="tip">필기에 합격한 뒤 실기를 2027년에 보더라도 엑셀·액세스 내용은 같아요. 시험장 운영체제가 Windows 11로 적용될 예정이라는 점만 달라요.</div>

<h2>합격 기준은 그대로예요</h2>
<table class="args"><tbody>
<tr><th>필기</th><td>3과목(컴퓨터 일반 · 스프레드시트 일반 · 데이터베이스 일반), 과목당 20문항. 과목마다 40점 이상이고 평균 60점 이상이면 합격이에요. 한 과목이라도 40점 미만이면 불합격(과락)이에요.</td></tr>
<tr><th>실기</th><td>스프레드시트 실무와 데이터베이스 실무, 두 과목 모두 70점 이상이어야 합격이에요.</td></tr>
<tr><th>시험 방식</th><td>정해진 회차 없이 상시검정으로 운영돼요. 원하는 날짜와 시험장을 골라 접수해요.</td></tr>
</tbody></table>
<h2>워드프로세서도 같이 바뀌나요?</h2>
<p>네. 워드프로세서도 2027년 1월 1일부터 새 출제기준(2027~2029)이 적용돼요.</p>
${vs([['운영체제', 'Windows 10', 'Windows 11'],
    ['필기 · AI', 'AI 항목 없음', '인공지능(AI) 기초 활용', 'AI 단원의 다섯 항목은 컴활과 같아요. 다만 정보 보안의 "AI 윤리" 항목은 컴활에만 있어요.']], ['2026년까지', '2027년부터'])}
${same([['실기 프로그램', '한글 2022, MS Office Word 2021 그대로예요.'],
    ['시험 시간·합격 기준', '필기 60문항 60분(과목당 40점·평균 60점 이상), 실기 30분(80점 이상)으로 같아요.']])}
<p>출처: 대한상공회의소 "2027-2029년 워드프로세서 출제기준"과 현행-개편(안) 대조표(2026년 6월 29일 관련자료 게시).</p>
<h2>2027 기준으로 미리 연습하기</h2>
<div class="go">
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제에서 "2027년부터" 기준 고르기<small>AI 23문항 · Windows 11 10문항 포함</small></span></a>
<a href="/guide/ai/"><span class="no">AI</span><span>새로 나오는 AI 기초 핵심 정리<small>지도·비지도 학습, 과적합, 할루시네이션</small></span></a>
<a href="/guide/win11/"><span class="no">Win</span><span>Windows 11에서 달라지는 점<small>설정 범주 · 새 바로 가기 키</small></span></a>
<a href="/silgi/p/"><span class="no">실기</span><span>실기 함수 연습 문제 ${PS.length}개<small>수식을 쓰면 바로 채점</small></span></a>
<a href="/hamsu/"><span class="no">사전</span><span>함수 사전 ${G.length}개<small>형식 · 예제 · 자주 틀리는 실수</small></span></a>
</div>
<div class="tip"><b>확인하고 응시하세요</b> 이 페이지는 대한상공회의소가 2026년 6월 29일에 올린 "2027-2029년 컴퓨터활용능력 출제기준"과 1급 현행-개편(안) 대조표를 직접 대조해 정리했어요(2026년 12월 확인). 응시료와 시험 일정은 바뀔 수 있으니 접수 전에 대한상공회의소 자격평가사업단의 <a href="https://license.korcham.net/co/examguide04Sub.do?cd=0103&mm=21&no=320236&pg=1" rel="noopener">출제기준 원문(관련자료, 첨부 PDF)</a>과 공지를 확인하세요.</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '2027 컴활 1급 개정', item: url }] };
  return shell({ title: '2027년 컴활 1급 개정 정리 | 바뀌는 점과 응시 시기 | 셀코치',
    desc: '2027년 1월 1일부터 적용되는 컴퓨터활용능력 1급 새 출제기준 요약. 필기 1과목 AI 기초 추가, Windows 11 기준, 언제 응시하는 게 유리한지, 합격 기준까지.',
    url, h1: '2027년 컴활 1급, 뭐가 바뀌나요?', lead: '2027년 1월 1일부터 새 출제기준이 적용돼요. 바뀌는 점과 응시 시기를 짧게 정리했어요.',
    crumbs: crumb(['홈', '/'], ['2027 개정']), body: fold(b), ld });
}

// ---- 안내 페이지: 필기 AI 기초 핵심 정리 (/guide/ai/) ----
function guideAI() {
  const url = `${SITE}/guide/ai/`;
  const t = rows => `<table class="args"><tbody>${rows.map(([a, c]) => `<tr><th>${a}</th><td>${c}</td></tr>`).join('')}</tbody></table>`;
  const b = `<div class="tip"><b>어디서 나오나요?</b> 2027년 1월 1일부터 필기 1과목(컴퓨터 일반)에 "인공지능(AI) 기초 활용" 5개 항목이 새로 들어가고, 정보 보안에 "AI 윤리"가 추가돼요. 아래는 그 항목 순서대로 정리한 핵심 용어예요.</div>
<h2>1. 인공지능(AI)의 이해</h2>
${t([['인공지능(AI)', '사람의 학습·추론·판단 같은 지적 능력을 컴퓨터로 구현한 기술이에요.'],
    ['약한 AI (좁은 AI)', '바둑, 번역처럼 정해진 한 분야의 일만 처리하는 AI예요. 지금 쓰이는 AI는 대부분 여기에 속해요.'],
    ['강한 AI (범용 AI)', '사람처럼 여러 분야의 문제를 스스로 이해하고 해결하는 AI예요. 아직 연구 단계예요.'],
    ['포함 관계', '인공지능 ⊃ 기계학습(머신러닝) ⊃ 딥러닝 순서로 범위가 좁아져요.'],
    ['튜링 테스트', '기계가 사람처럼 대화하는지로 지능을 판별하는 시험이에요.']])}
<h2>2. AI의 원리와 학습 개념</h2>
${t([['기계학습(머신러닝)', '사람이 규칙을 일일이 정해 주지 않고, 데이터에서 규칙을 스스로 배우게 하는 방법이에요.'],
    ['지도 학습', '정답(레이블)이 붙은 데이터로 학습해요. 예: 스팸 메일 분류, 집값 예측.'],
    ['비지도 학습', '정답 없이 데이터의 구조나 비슷한 묶음(군집)을 스스로 찾아요. 예: 고객 군집화.'],
    ['강화 학습', '행동의 결과로 받는 보상이 커지도록 시행착오를 반복하며 배워요. 예: 게임, 로봇 제어.'],
    ['딥러닝', '인공 신경망을 여러 층으로 깊게 쌓아 특징을 스스로 학습하는 방법이에요. 이미지·음성 인식에 강해요.']])}
<h2>3. 데이터와 기계학습의 이해</h2>
${t([['학습 데이터', '모델을 학습시키는 데 쓰는 데이터예요.'],
    ['테스트 데이터', '학습에 쓰지 않고 따로 떼어 둔 데이터예요. 새 데이터에서도 잘 맞는지 성능을 평가할 때 써요.'],
    ['레이블', '데이터에 붙인 정답이에요. 지도 학습에 필요해요.'],
    ['과대적합(과적합)', '학습 데이터는 지나치게 잘 맞히지만 새 데이터에서는 성능이 떨어지는 현상이에요.'],
    ['과소적합', '학습이 부족해서 학습 데이터조차 잘 맞히지 못하는 상태예요.'],
    ['데이터 편향', '학습 데이터가 한쪽으로 치우친 것이에요. 결과도 그대로 치우쳐요.']])}
<h2>4. AI 활용 사례</h2>
${t([['자연어 처리(NLP)', '사람의 말과 글을 다뤄요. 챗봇, 기계 번역, 문서 요약이 여기에 속해요.'],
    ['컴퓨터 비전', '이미지와 영상을 다뤄요. 얼굴 인식, 불량품 검사, 자율주행의 사물 인식이 여기에 속해요.'],
    ['음성 인식', '말소리를 글자로 바꿔요. 음성 비서, 자동 자막에 쓰여요.'],
    ['추천 시스템', '이용 기록을 바탕으로 상품이나 영상을 추천해요.'],
    ['생성형 AI', '글, 그림, 소리, 코드 같은 새 콘텐츠를 만들어 내는 AI예요.'],
    ['프롬프트', '생성형 AI에게 주는 지시문이나 질문이에요. 역할·조건·형식을 구체적으로 적을수록 결과가 좋아져요.']])}
<h2>5. AI의 한계와 활용 시 유의사항</h2>
${t([['할루시네이션(환각)', '생성형 AI가 사실이 아닌 내용을 그럴듯하게 만들어 내는 현상이에요. 결과는 꼭 사람이 확인해야 해요.'],
    ['개인정보·기밀', 'AI 서비스에 개인정보나 회사 기밀을 입력하면 밖으로 새어 나갈 수 있어 주의해야 해요.'],
    ['저작권', 'AI가 만든 결과물을 쓸 때 저작권 문제가 생길 수 있어요.'],
    ['편향된 결과', '학습 데이터가 치우쳐 있으면 차별적인 결과가 나올 수 있어요.']])}
<h2>6. AI 윤리 (정보 보안 단원)</h2>
${t([['공정성', '특정 집단을 차별하지 않아야 해요.'],
    ['설명 가능성(투명성)', 'AI가 왜 그런 판단을 내렸는지 사람이 이해하고 확인할 수 있어야 해요.'],
    ['책임성', 'AI가 낸 결과의 책임이 누구에게 있는지 분명해야 해요.'],
    ['딥페이크', 'AI로 실제 인물의 얼굴이나 목소리를 합성한 가짜 영상·음성이에요. 사기, 명예 훼손에 악용돼요.']])}
<h2>헷갈리는 짝 4개</h2>
${duo([['학습 방법', '지도 학습', '정답(레이블)이 있어요. 분류, 예측', '비지도 학습', '정답이 없어요. 군집'],
    ['학습 상태', '과대적합', '학습 데이터만 잘 맞혀요', '과소적합', '학습 데이터도 못 맞혀요'],
    ['AI의 부작용', '할루시네이션', 'AI가 틀린 내용을 사실처럼 말해요', '딥페이크', '사람이 AI로 가짜 영상·음성을 만들어요'],
    ['활용 분야', '자연어 처리', '글과 말. 챗봇, 번역, 요약', '컴퓨터 비전', '사진과 영상. 얼굴 인식']])}
<h2>문제로 확인하기</h2>
<div class="go">
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제에서 "2027년부터" 기준 고르기<small>AI 기초·AI 윤리 23문항 포함</small></span></a>
<a href="/guide/2027/"><span class="no">개정</span><span>2027 개정에서 바뀌는 점 전체 보기<small>공식 출제기준 대조</small></span></a>
</div>
<div class="tip"><b>참고</b> 항목 구성은 대한상공회의소 "2027-2029년 컴퓨터활용능력 출제기준"의 세세항목을 따랐어요. 아직 새 기준으로 치러진 시험이 없어서, 용어 설명은 출제기준 항목에 맞춰 일반적인 내용으로 정리한 것이에요. 실제 출제 범위는 <a href="https://license.korcham.net/co/examguide04Sub.do?cd=0103&mm=21&no=320236&pg=1" rel="noopener">출제기준 원문(관련자료, 첨부 PDF)</a>을 확인하세요.</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '컴활 필기 AI 기초 정리', item: url }] };
  return shell({ title: '컴활 필기 AI 기초 핵심 정리 (2027 신설) | 셀코치',
    desc: '2027년부터 컴활 필기 1과목에 새로 나오는 인공지능(AI) 기초 활용과 AI 윤리 핵심 용어 정리. 지도·비지도·강화 학습, 딥러닝, 과적합, 할루시네이션, 딥페이크까지.',
    url, h1: '컴활 필기 AI 기초, 이것만 알면 돼요', lead: '2027년부터 필기 1과목에 새로 나오는 AI 단원을 출제기준 항목 순서대로 정리했어요.',
    crumbs: crumb(['홈', '/'], ['AI 기초 정리']), body: fold(b), ld });
}

// ---- 안내 페이지: Windows 11 달라지는 점 (/guide/win11/) ----
function guideWin11() {
  const url = `${SITE}/guide/win11/`;
  const t = (rows, head) => `<table class="args"><tbody>${head ? `<tr><th>${head[0]}</th><td><b>${head[1]}</b></td></tr>` : ''}${rows.map(([a, c]) => `<tr><th>${a}</th><td>${c}</td></tr>`).join('')}</tbody></table>`;
  const b = `<div class="tip"><b>왜 바뀌나요?</b> Windows 10 기술지원이 2025년 10월 14일에 끝나서, 출제기준 원문에 "2027년부터 Windows 11 적용 예정"으로 적혀 있어요. 오피스는 MS Office 2021 그대로예요.</div>
<h2>출제기준에서 바뀐 설정 항목</h2>
<p>공식 현행-개편 대조표에서 "컴퓨터 시스템 설정 변경"의 세세항목이 이렇게 달라졌어요.</p>
${vs([['장치', '장치 설정', 'Bluetooth 및 장치 설정'],
    ['개인정보', '개인정보 설정', '개인정보 및 보안 설정'],
    ['업데이트', '업데이트 및 보안 설정', 'Windows 업데이트 설정'],
    ['전화', '전화 설정', null],
    ['검색', '검색 설정', null]], ['Windows 10', 'Windows 11'])}
<p>시스템, 네트워크 및 인터넷, 개인 설정, 앱, 계정, 시간 및 언어, 게임, 접근성 설정은 그대로예요.</p>
<h2>Windows 11 설정, 어디에 뭐가 있나요?</h2>
${t([['시스템', '디스플레이(해상도·배율), 소리, 알림, 전원, 저장소, 정보(PC 사양)'],
    ['Bluetooth 및 장치', '블루투스 기기, 프린터 및 스캐너, 마우스, 터치 패드'],
    ['네트워크 및 인터넷', 'Wi-Fi, 이더넷, VPN, 프록시'],
    ['개인 설정', '배경, 색, 테마, 잠금 화면, 시작, 작업 표시줄'],
    ['앱', '설치된 앱(제거), 기본 앱, 시작 프로그램'],
    ['계정', '사용자 정보, 로그인 옵션, 다른 사용자 추가'],
    ['시간 및 언어', '날짜 및 시간, 언어 및 지역, 입력'],
    ['접근성', '텍스트 크기, 돋보기, 대비 테마, 내레이터'],
    ['개인정보 및 보안', 'Windows 보안(바이러스 및 위협 방지, 방화벽), 앱 사용 권한'],
    ['Windows 업데이트', '업데이트 확인, 업데이트 일시 중지, 업데이트 기록']])}
<h2>화면에서 달라진 점</h2>
${t([['작업 표시줄', '시작 단추와 아이콘이 기본으로 가운데에 놓여요. [개인 설정]-[작업 표시줄]에서 왼쪽 맞춤으로 바꿀 수 있어요. 작업 표시줄 자체는 화면 아래쪽에 고정돼 있어요.'],
    ['스냅 레이아웃', '창의 최대화 단추에 마우스를 올리면 창을 나누어 배치하는 틀이 나와요.'],
    ['바로 가기 메뉴', '마우스 오른쪽 단추 메뉴가 간략해졌어요. 전체 메뉴는 [더 많은 옵션 표시]를 눌러요.'],
    ['빠른 설정', '작업 표시줄 오른쪽의 네트워크·음량 아이콘을 누르면 Wi-Fi, 블루투스, 음량, 밝기를 한곳에서 바꿔요.'],
    ['위젯', '날씨, 뉴스, 일정 같은 정보를 모아 보여 주는 판이에요.']])}
<h2>Windows 11에서 새로 생긴 바로 가기 키</h2>
${t([['Win + A', '빠른 설정'], ['Win + N', '알림 센터와 달력'], ['Win + W', '위젯'], ['Win + Z', '스냅 레이아웃'], ['Shift + F10', '바로 가기 메뉴의 전체 메뉴(더 많은 옵션 표시)']])}
<p>Win+E(파일 탐색기), Win+D(바탕 화면), Win+L(잠금), Win+I(설정), Win+Tab(작업 보기), Alt+Tab(창 전환)처럼 예전부터 있던 키는 그대로예요.</p>
<h2>Windows 10과 헷갈리기 쉬운 6가지</h2>
${vs([['Windows 보안이 있는 곳', '[업데이트 및 보안]', '[개인정보 및 보안]'],
    ['프린터를 추가하는 곳', '[장치]', '[Bluetooth 및 장치]'],
    ['Win + A를 누르면', '알림 센터', '빠른 설정'],
    ['알림 센터를 여는 키', 'Win + A', 'Win + N'],
    ['시작 단추의 기본 위치', '작업 표시줄 왼쪽', '작업 표시줄 가운데', '[개인 설정]-[작업 표시줄]에서 왼쪽 맞춤으로 바꿀 수 있어요.'],
    ['작업 표시줄의 위치', '화면의 네 가장자리로 옮길 수 있음', '화면 아래쪽에 고정']], ['Windows 10', 'Windows 11'])}
<h2>문제로 확인하기</h2>
<div class="go">
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제에서 "2027년부터" 기준 고르기<small>Windows 11 10문항 · AI 23문항 포함</small></span></a>
<a href="/guide/ai/"><span class="no">AI</span><span>새로 나오는 AI 기초 핵심 정리<small>지도·비지도 학습, 과적합, 할루시네이션</small></span></a>
<a href="/guide/2027/"><span class="no">개정</span><span>2027 개정에서 바뀌는 점 전체 보기<small>공식 출제기준 대조</small></span></a>
</div>
<div class="tip"><b>참고</b> "출제기준에서 바뀐 설정 항목"은 대한상공회의소 "컴퓨터활용능력 1급 출제기준 현행-개편(안) 대조표"를 그대로 옮긴 것이에요. 나머지는 Windows 11의 일반적인 기능을 정리한 것으로, 새 기준으로 치러진 시험이 아직 없어 실제 출제 내용과 다를 수 있어요. <a href="https://license.korcham.net/co/examguide04Sub.do?cd=0103&mm=21&no=320236&pg=1" rel="noopener">출제기준 원문(관련자료, 첨부 PDF)</a></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '컴활 Windows 11 달라지는 점', item: url }] };
  return shell({ title: '컴활 필기 Windows 11, 뭐가 달라지나요? (2027 기준) | 셀코치',
    desc: '2027년부터 컴활 시험에 Windows 11이 적용될 예정입니다. 출제기준에서 바뀐 설정 항목, Windows 11 설정 범주, 새 바로 가기 키(Win+A, Win+N, Win+W, Win+Z)를 정리했습니다.',
    url, h1: '컴활 필기 Windows 11, 뭐가 달라지나요?', lead: '2027년부터 컴활 시험에 Windows 11이 적용될 예정이에요. Windows 10과 달라진 부분만 모았어요.',
    crumbs: crumb(['홈', '/'], ['Windows 11 정리']), body: fold(b), ld });
}

function guideExcel() {
  const url = `${SITE}/guide/silgi/`;
  const t = rows => `<table class="args"><tbody>${rows.map(([a, c]) => `<tr><th>${a}</th><td>${c}</td></tr>`).join('')}</tbody></table>`;
  const b = `<div class="tip"><b>이 페이지는</b> 셀코치에서 연습할 수 없는 부분, 곧 엑셀을 켜고 직접 눌러 봐야 하는 작업의 체크리스트예요. 연습할 때 옆에 두고 하나씩 확인해 보세요. 함수(계산작업)와 프로시저는 <a href="/silgi/">실기 연습</a>에서 풀 수 있어요.</div>
<h2>먼저, 실기 엑셀은 이렇게 나뉘어요</h2>
${t([['기본작업', '고급 필터, 조건부 서식, 페이지 레이아웃, 시트 보호 등. 수식을 쓰는 부분은 <a href="/silgi/">여기서 연습</a>할 수 있어요.'],
    ['계산작업', '함수와 배열 수식, 사용자 정의 함수. <a href="/silgi/">여기서 연습</a>할 수 있어요.'],
    ['분석작업', '피벗 테이블, 데이터 유효성 검사, 부분합, 정렬, 목표값 찾기, 시나리오, 데이터 표, 통합 등. 엑셀에서 직접 연습해요.'],
    ['기타작업', '차트 수정, 매크로 기록, 프로시저(VBA). 프로시저는 <a href="/silgi/vba/">빈칸 채우기</a>로 연습할 수 있어요.']])}
<h2>피벗 테이블에서 자주 놓치는 것</h2>
${t([['시작 위치', '문제에서 지정한 셀에서 시작하게 만들었는지 확인해요. 위치가 다르면 점수를 받기 어려워요.'],
    ['보고서 레이아웃', '"개요 형식"이나 "테이블 형식"으로 바꾸라는 지시가 있으면 [디자인] 탭의 [보고서 레이아웃]에서 바꿔요. 기본값은 압축 형식이에요.'],
    ['그룹', '날짜를 월·분기로, 숫자를 구간으로 묶으라는 지시는 해당 필드에서 마우스 오른쪽 단추의 [그룹]으로 해요.'],
    ['값 요약 기준', '합계가 기본이에요. 평균, 개수, 최대로 바꾸라는 지시는 [값 필드 설정]에서 바꿔요.'],
    ['표시 형식', '천 단위 구분 기호 같은 지시는 셀 서식이 아니라 [값 필드 설정]의 [표시 형식]에서 지정해요.'],
    ['빈 셀·총합계', '빈 셀에 "*"를 표시하거나 행·열 총합계를 숨기는 지시는 [피벗 테이블 옵션]에 있어요.'],
    ['피벗 스타일', '스타일 이름과 "줄무늬 행", "줄무늬 열" 같은 옵션을 지시대로 골랐는지 확인해요.']])}
<h2>분석작업의 다른 기능</h2>
${t([['부분합', '부분합을 넣기 전에 그룹으로 삼을 필드를 먼저 정렬해요. 부분합을 두 번 넣을 때는 두 번째에서 "새로운 값으로 대치"를 해제해요.'],
    ['데이터 유효성 검사', '제한 대상(목록, 정수, 사용자 지정 등)과 함께 설명 메시지, 오류 메시지의 제목·내용·스타일까지 지시가 있으면 모두 입력해요.'],
    ['목표값 찾기', '"수식 셀"에는 수식이 들어 있는 셀, "값을 바꿀 셀"에는 숫자가 직접 입력된 셀을 지정해요.'],
    ['시나리오', '변경 셀과 결과 셀에 이름을 정의하라는 지시가 있으면 먼저 이름부터 정의해요. 시나리오 이름도 지시된 그대로 입력해요.'],
    ['데이터 표', '행 입력 셀과 열 입력 셀을 서로 바꿔 넣지 않았는지 확인해요. 표의 맨 위 왼쪽 셀에는 수식이 연결되어 있어야 해요.'],
    ['통합', '"첫 행"과 "왼쪽 열" 사용할 레이블을 지시대로 선택했는지 확인해요.']])}
<h2>차트 수정에서 자주 놓치는 것</h2>
${t([['데이터 범위', '계열을 추가하거나 빼라는 지시는 [데이터 선택]에서 처리해요. 지시에 없는 계열이 남아 있지 않은지 확인해요.'],
    ['차트 종류', '한 계열만 꺾은선형으로 바꾸고 보조 축에 표시하라는 지시가 나올 수 있어요. [차트 종류 변경]의 혼합(콤보)에서 계열별로 지정해요.'],
    ['차트 제목', '제목을 특정 셀과 연동하라는 지시는 제목을 선택한 뒤 수식 입력줄에 =을 입력하고 그 셀을 눌러요.'],
    ['축 눈금', '세로 축의 최소값, 최대값, 기본 단위를 지시한 숫자로 맞춰요.'],
    ['데이터 레이블', '어느 계열(또는 어느 요소 하나)에 표시하는지, 값·항목 이름·계열 이름 중 무엇을 표시하는지 확인해요.'],
    ['범례', '위치(위쪽, 아래쪽, 오른쪽 등)와 글꼴, 테두리 지시를 확인해요.'],
    ['차트 영역 서식', '"둥근 모서리"와 "그림자"는 차트 영역 서식에서 지정해요.']])}
<h2>매크로 기록에서 자주 놓치는 것</h2>
${t([['매크로 이름', '지시된 이름을 글자 하나 다르지 않게 입력해요. 이름에는 공백을 쓸 수 없어요.'],
    ['기록 전 셀 위치', '기록을 시작하기 전에, 매크로와 상관없는 빈 셀을 눌러 둬요. 기록을 시작한 뒤에 대상 범위를 선택해야 그 선택이 매크로에 들어가요.'],
    ['사용자 지정 서식', '매크로 문제는 셀 서식의 사용자 지정 표시 형식과 함께 나오는 경우가 많아요. [빨강], [>=90] 같은 대괄호 조건과 0, #, @ 기호의 뜻을 알아 두세요.'],
    ['단추·도형 연결', '지시된 위치와 크기로 단추나 도형을 만들고, 텍스트를 입력한 뒤 매크로를 지정해요. 셀에 맞추려면 Alt 키를 누른 채 끌어요.'],
    ['잘못 기록했을 때', '고치려 하지 말고 매크로를 삭제한 뒤 같은 이름으로 다시 기록하는 편이 빨라요.']])}
<h2>연습 순서 추천</h2>
<p>함수가 손에 익으면 나머지는 순서를 외우는 작업이라 훨씬 빨리 늘어요. 하루에 분석작업 하나, 기타작업 하나씩 직접 눌러 보고, 이동 시간에는 폰으로 함수와 프로시저를 풀어 보세요.</p>
<p><a href="/silgi/">실기 함수 연습 →</a> · <a href="/silgi/vba/">VBA 프로시저 빈칸 채우기 →</a> · <a href="/silgi/sql/">액세스 쿼리 빈칸 채우기 →</a> · <a href="/silgi/access/">액세스 속성·식 빈칸 채우기 →</a></p>
<div class="tip"><b>참고</b> 메뉴 이름과 위치는 MS Office 2021 기준이에요. 실제 문제의 지시사항은 회차마다 다르니, 여기 적힌 것은 "확인할 곳"의 목록으로 써 주세요. 정확한 출제 기준은 대한상공회의소 자격평가사업단 공지를 확인하세요.</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '실기 엑셀 체크리스트', item: url }] };
  return shell({ title: '컴활 1급 실기 엑셀 체크리스트: 피벗 테이블, 차트, 매크로에서 놓치기 쉬운 것 | 셀코치',
    desc: '컴활 1급 실기 엑셀의 분석작업과 기타작업에서 자주 놓치는 지시사항을 정리했습니다. 피벗 테이블 레이아웃과 그룹, 부분합, 목표값 찾기, 차트 수정, 매크로 기록 체크리스트.',
    url, h1: '실기 엑셀 체크리스트', lead: '피벗 테이블, 차트, 매크로처럼 엑셀에서 직접 연습해야 하는 작업에서 놓치기 쉬운 것만 모았어요.',
    crumbs: crumb(['홈', '/'], ['실기 엑셀 체크리스트']), body: fold(b), ld });
}

// ---- 필기 필수 개념 정리 (/guide/pilgi/, /guide/pilgi/1~3/) ----
const CONCEPT = require('./concept.js');
const CSTYLE = `<style>
.cl{background:var(--card);border-radius:16px;box-shadow:var(--shadow);margin-top:12px;overflow:hidden}
.cl div{padding:13px 16px;border-bottom:1px solid var(--line)}.cl div:last-child{border-bottom:0}
.cl b{display:block;font-weight:800;color:var(--ink);font-size:16px;letter-spacing:-.01em}
.cl span{display:block;color:var(--txt);font-size:15.5px;line-height:1.6;margin-top:3px}
.cnav{display:grid;gap:10px;margin:14px 0}
.cnav a{display:block;background:var(--card);border-radius:16px;box-shadow:var(--shadow);padding:16px;text-decoration:none;color:var(--ink)}
.cnav a b{display:block;font-size:18px;font-weight:800}.cnav a small{display:block;color:var(--mute);font-size:14.5px;margin-top:4px;line-height:1.5}
.cnav a.on{outline:2px solid var(--btn)}
.cnum{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}
.cnum a{background:var(--head);color:var(--ink);border-radius:999px;padding:8px 14px;font-weight:700;font-size:15px;text-decoration:none}
.cnum a.on{background:var(--btn);color:#fff}
.cgo{margin:10px 2px 0;font-weight:700;font-size:15px}
</style>`;
const CUNIT = { '자료의 단위와 문자 코드': '자료 표현·멀티미디어', '하드웨어': '하드웨어', '소프트웨어': '소프트웨어·운영체제', '네트워크와 인터넷': '네트워크·인터넷', '멀티미디어': '자료 표현·멀티미디어', '정보 보안': '정보 보안', 'Windows 사용': '소프트웨어·운영체제',
  '데이터 입력': '입력·바로 가기 키', '셀 서식 (사용자 지정)': '서식', '수식과 참조': '수식·참조', '데이터 분석 도구': '데이터 분석 도구', '정렬과 필터': '데이터 분석 도구', '차트': '매크로·차트', '매크로와 VBA': '매크로·차트',
  '데이터베이스의 기본': 'DB 이론·설계', '관계형 데이터베이스': 'DB 이론·설계', '테이블': '액세스 개체·쿼리', '쿼리와 SQL': 'SQL', '폼': '액세스 개체·쿼리', '보고서': '액세스 개체·쿼리' };
const ulink = h => CUNIT[h] ? `<p class="cgo"><a href="/pilgi/?ref=concept#u=${encodeURIComponent(CUNIT[h])}">「${CUNIT[h]}」 단원 문제 풀기 →</a></p>` : '';
function conceptPage(n) {
  const [num, name, intro, secs] = CONCEPT.find(c => c[0] === n);
  const url = `${SITE}/guide/pilgi/${n}/`;
  const cnt = secs.reduce((a, x) => a + x[1].length, 0);
  const tabs = `<p class="cnum">${CONCEPT.map(c => `<a${c[0] === n ? ' class="on" aria-current="page"' : ''} href="/guide/pilgi/${c[0]}/">${c[0]}과목 ${c[1]}</a>`).join('')}</p>`;
  const b = `${CSTYLE}${tabs}<div class="tip"><b>${num}과목 ${name}</b> ${intro} 제목을 누르면 펼쳐져요. 읽은 뒤에는 <a href="/pilgi/">필기 문제</a>로 바로 확인해 보세요.</div>
${secs.map(([h, rows]) => `<h2>${h}</h2><div class="cl">${rows.map(([a, d]) => `<div><b>${a}</b><span>${d}</span></div>`).join('')}</div>${ulink(h)}`).join('\n')}
<h2>다 읽었다면</h2>
<p>개념은 문제를 풀면서 확인해야 남아요. 틀린 문제는 해설을 읽고, 이 페이지에서 그 단원만 다시 보세요.</p>
<p><a href="/pilgi/">필기 문제 풀기 →</a>${n < 3 ? ` · <a href="/guide/pilgi/${n + 1}/">${n + 1}과목 개념 보기 →</a>` : ' · <a href="/guide/pilgi/">과목 목록 →</a>'}</p>
<div class="tip"><b>참고</b> 공개 문제와 출제 기준을 보고, 꼭 알아 둘 내용을 직접 풀어 쓴 정리예요. 시험에 나오는 모든 내용을 담지는 못해요. 정확한 범위는 대한상공회의소 자격평가사업단의 출제 기준을 확인하세요.</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '필기 필수 개념', item: SITE + '/guide/pilgi/' }, { '@type': 'ListItem', position: 3, name: `${num}과목 ${name}`, item: url }] };
  return shell({ title: `컴활 1급 필기 ${num}과목 ${name} 필수 개념 정리 (${cnt}개) | 셀코치`,
    desc: `컴활 1급 필기 ${num}과목 ${name}에서 꼭 알아 둘 개념 ${cnt}개를 단원별로 한 줄씩 정리했습니다. ${secs.map(x => x[0]).join(', ')}.`,
    url, h1: `${num}과목 ${name} 필수 개념`, lead: `꼭 알아 둘 개념 ${cnt}개를 단원별로 한 줄씩 정리했어요.`,
    crumbs: crumb(['홈', '/'], ['필기 필수 개념', '/guide/pilgi/'], [`${num}과목`]), body: fold(b), ld });
}

// 함수 실수 티어리스트: 릴스에서 소개한 내용을 실제 연습으로 연결
const TIER = [
  ['S', '#ff7a85', 'VLOOKUP', '범위에 $를 안 붙이면 아래로 채울 때 범위가 밀려 #N/A가 나와요. 마지막 인수(FALSE는 정확히 일치, TRUE는 구간 찾기)도 자주 틀려요.', ['vlookup-pay', 'vlookup-iferror', 'vlookup-approx'], 'vlookup'],
  ['S', '#ff7a85', '배열 수식', 'SUM(IF(조건, 값)) 모양을 떠올리지 못하거나, 조건 여러 개를 곱하기(*)로 잇는 걸 놓쳐요. 시험에서는 Ctrl+Shift+Enter로 입력해요.', ['sum-if', 'max-if', 'count-both', 'large-if', 'index-match2', 'count-if-array', 'avg-if-rank'], null],
  ['A', '#ffd27a', 'SUMIFS', '합계 범위가 맨 앞이에요. SUMIF(맨 뒤)와 반대라서 순서를 바꿔 쓰는 실수가 많아요.', ['sumifs-rank', 'sumifs-score', 'sumifs-cross', 'sumif-unit'], 'sumifs'],
  ['A', '#ffd27a', 'INDEX + MATCH', 'INDEX(범위, 행, 열)에서 행과 열 순서를 바꾸거나, MATCH의 마지막 인수 0을 빼먹어요.', ['index-2d', 'index-match2'], 'index'],
  ['B', '#fff07a', 'RANK.EQ', '순위를 매길 범위에 $를 안 붙이면 아래로 갈수록 순위가 틀어져요. 작은 값이 1위면 세 번째 인수에 1을 써요.', ['rank-basic', 'rank-asc', 'rank-group'], 'rank-eq'],
  ['B', '#fff07a', 'IF 중첩', '괄호 개수가 안 맞거나, 조건 순서를 잘못 잡아 앞 조건에서 다 걸러져요.', ['if-and-grade', 'ifs-grade', 'grade'], 'if'],
  ['C', '#a8e67a', 'LEFT · MID', '글자 수만 잘 세면 돼요. 다만 결과가 글자라서 숫자와 비교할 때는 VALUE나 따옴표가 필요해요.', ['left-if'], 'left-mid-right'],
  ['D', '#7ab8ff', 'SUM', '거의 안 틀려요. 범위만 맞게 잡으면 끝이에요.', [], null],
];
const TIER2 = [
  ['S', '#ff7a85', 'D 함수', 'DSUM, DAVERAGE, DCOUNTA 같은 D 함수는 조건 범위에 필드명(열 제목)까지 같이 잡아야 해요. 필드명 없이 조건 값만 잡으면 결과가 틀려요. 같은 행에 쓰면 AND, 다른 행에 쓰면 OR이에요.', ['davg', 'dcounta-or'], 'database'],
  ['S', '#ff7a85', 'FREQUENCY', '구간별 개수를 배열로 한 번에 돌려줘요. 결과 칸을 먼저 모두 선택하고 배열 수식으로 입력해야 해요. 시험에서는 Ctrl+Shift+Enter예요.', [], 'frequency'],
  ['A', '#ffd27a', 'HLOOKUP', 'VLOOKUP과 달리 표를 가로로 찾아요. 세 번째 인수는 열 번호가 아니라 행 번호예요.', ['hlookup'], 'hlookup'],
  ['B', '#fff07a', 'WEEKDAY', '두 번째 인수를 빼면 일요일이 1이에요. 월요일을 1로 세려면 2를 써요. CHOOSE와 같이 쓸 때 요일이 하루씩 밀리는 실수가 많아요.', ['return-day', 'text-day'], 'weekday'],
  ['B', '#fff07a', 'ROUNDDOWN', '자릿수가 0이면 정수, 1이면 소수 첫째 자리, -1이면 십의 자리까지 남겨요. 음수 자릿수를 헷갈려요.', ['point-rounddown'], 'round'],
  ['C', '#a8e67a', 'CHOOSE', '첫 번째 인수가 1이면 첫 번째 값, 2면 두 번째 값을 돌려줘요. 순서만 맞추면 돼요.', ['medal', 'choose-rank'], 'choose'],
  ['C', '#a8e67a', 'YEAR · MONTH', '날짜에서 연도와 월을 꺼내요. 나이를 구할 때 현재 연도에서 빼는 순서만 조심해요.', ['date-discharge'], 'date-parts'],
  ['D', '#7ab8ff', 'MAX · MIN', '범위만 맞게 잡으면 끝이에요.', [], 'max-min-median'],
];
function tierPage() {
  const url = `${SITE}/guide/tier/`;
  const idx = id => PS.findIndex(p => p.id === id);
  const tierRow = ([t, c, name, why, ids, slug]) => {
    const links = ids.filter(id => idx(id) >= 0).map(id => `<li><a href="/silgi/p/${idx(id) + 1}/">${PS[idx(id)].title} →</a></li>`).join('');
    return `<div class="tr"><b style="background:${c}">${t}</b><div><h3>${name}</h3><p>${why}</p>${links ? `<ul>${links}</ul>` : ''}${slug ? `<p style="margin-top:8px"><a href="/hamsu/${slug}/">${name} 사용법 보기 →</a></p>` : ''}</div></div>`;
  };
  const b = `<style>.tr{display:flex;gap:12px;align-items:flex-start;margin:14px 0;padding:14px;border:1px solid var(--line,#e1eae4);border-radius:16px}
.tr>b{flex:none;width:46px;height:46px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;color:#17211b}
.tr h3{margin:0 0 6px;font-size:18px}.tr p{margin:0 0 8px}.tr ul{margin:0;padding-left:18px}.tr li{margin:4px 0}</style>
<div class="tip"><b>통계가 아니라 셀코치 기준이에요.</b> 계산작업을 연습할 때 실수가 많이 나는 순서로 나눴어요. 위에서부터 풀면 돼요.</div>
${TIER.map(tierRow).join('\n')}
<h2 id="2">2탄: 실수 티어리스트 두 번째</h2>
<p>1탄에 없던 함수를 같은 기준으로 나눴어요.</p>
${TIER2.map(tierRow).join('\n')}
<h2>이렇게 쓰면 좋아요</h2>
<p>S티어 문제부터 풀어 보세요. 막히면 힌트를 한 개씩 열고, 그래도 어려우면 사용법 페이지를 읽고 다시 풀어요. 전체 문제는 <a href="/silgi/">실기 함수 연습</a>에 있어요.</p>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '함수 실수 티어리스트', item: url }] };
  return shell({ title: '컴활 1급 실기 함수 실수 티어리스트: 어디서 많이 틀릴까 | 셀코치',
    desc: '컴활 1급 실기 계산작업에서 실수가 많이 나는 함수를 S~D 티어로 나누고, 함수마다 바로 풀어 볼 연습 문제를 묶었습니다. 무료, 회원가입 없음.',
    url, h1: '함수 실수 티어리스트', lead: '실수가 많이 나는 함수부터 연습해요.',
    crumbs: crumb(['홈', '/'], ['함수 실수 티어리스트']), body: b, ld });
}

// 자주 묻는 질문: 검색으로 들어오는 사람을 위한 페이지 (/guide/faq/)
const FAQ = [
  ['컴활 1급 필기 합격 기준은 몇 점인가요?', '과목마다 40점 이상이고 세 과목 평균이 60점 이상이면 합격이에요. 과목당 20문제(한 문제 5점)라서, 과목마다 8문제 이상 맞히고 전체 60문제 중 36문제 이상 맞히면 돼요.'],
  ['과락이 뭔가요?', '평균이 60점을 넘어도 한 과목이라도 40점 미만이면 불합격이에요. 이것을 과락이라고 해요. 20문제 중 7문제 이하로 맞힌 과목이 있으면 과락이에요. 그래서 자신 있는 과목만 파지 말고 약한 과목도 8문제는 맞히도록 준비해야 해요.'],
  ['필기는 몇 과목, 몇 문제, 몇 분인가요?', '컴퓨터 일반, 스프레드시트 일반, 데이터베이스 일반 세 과목이에요. 과목당 20문제씩 모두 60문제이고 시험 시간은 60분이에요. 모두 네 개 중 하나를 고르는 객관식이에요.'],
  ['실기 합격 기준은요?', '스프레드시트 실무(엑셀)와 데이터베이스 실무(액세스) 두 과목을 보고, 두 과목 모두 70점 이상이어야 합격이에요. 한 과목만 70점을 넘으면 불합격이에요. 시험 시간은 과목별 45분씩 모두 90분이에요.'],
  ['필기에 합격하면 언제까지 실기를 볼 수 있나요?', '필기 합격은 합격 발표일부터 2년 동안 유효해요. 그 안에는 실기를 여러 번 볼 수 있어요. 2년이 지나면 필기부터 다시 봐야 해요.'],
  ['시험은 언제 보나요? 접수는 어디서 하나요?', '정해진 회차 없이 상시검정으로 운영돼요. 대한상공회의소 자격평가사업단 누리집에서 원하는 날짜와 시험장을 골라 접수해요. 응시료와 일정은 바뀔 수 있으니 접수할 때 공식 누리집에서 확인하세요.'],
  ['1급 필기에 합격하면 2급 실기를 볼 수 있나요?', '네. 1급 필기에 합격하면 1급 실기와 2급 실기 가운데 골라서 볼 수 있어요.'],
  ['2027년에 시험이 바뀐다던데요?', '2027년 1월 1일 시험부터 새 출제기준이 적용돼요. 필기 1과목에 인공지능(AI) 기초가 들어가고, 운영체제는 Windows 11이 적용될 예정이에요. 합격 기준과 실기 출제 범위는 그대로예요(실기 운영체제만 Windows 11로 바뀔 예정이에요). <a href="/guide/2027/">바뀌는 점 자세히 보기 →</a>'],
  ['독학으로 필기를 준비하려면 어떤 순서가 좋나요?', '셀코치가 권하는 순서예요. 먼저 문제를 풀어 보고, 틀린 문제의 해설만 읽고, 며칠 뒤 틀린 문제만 다시 풀어요. 개념서를 처음부터 끝까지 읽는 것보다 빨라요. 과락을 피하려면 점수가 가장 낮은 과목부터 8문제 이상 맞히는 수준으로 올려 두세요. <a href="/guide/start/">독학 첫날 가이드 보기 →</a>'],
  ['실기 계산작업은 어떻게 연습하나요?', '함수는 눈으로 보는 것보다 직접 입력해 봐야 늘어요. 실수가 많이 나는 함수(VLOOKUP, SUMIFS, INDEX와 MATCH, 배열 수식)부터 매일 몇 문제씩 직접 쳐 보세요. 오류가 나면 오류 종류별 원인을 확인하고 다시 풀어요.'],
];
function faqPage() {
  const url = `${SITE}/guide/faq/`;
  const strip = h => h.replace(/<[^>]+>/g, '').replace(' →', '');
  const b = `<style>.fq{margin:14px 0;padding:14px 16px;border:1px solid var(--line,#e1eae4);border-radius:16px}.fq h2{margin:0 0 8px;font-size:18px}.fq p{margin:0}</style>
<div class="tip"><b>합격 기준 한 줄 요약.</b> 필기는 과목당 40점 이상이면서 평균 60점 이상, 실기는 두 과목 모두 70점 이상이에요.</div>
${FAQ.map(([q, a]) => `<div class="fq"><h2>${q}</h2><p>${a}</p></div>`).join('\n')}
<h2>바로 연습하기</h2>
<div class="go">
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제 풀기<small>과목별 · 틀린 문제 다시 풀기</small></span></a>
<a href="/guide/pilgi/"><span class="no">개념</span><span>필기 필수 개념 정리<small>과목별 핵심만</small></span></a>
<a href="/silgi/p/"><span class="no">실기</span><span>실기 함수 연습 문제 ${PS.length}개<small>수식을 쓰면 바로 채점</small></span></a>
<a href="/guide/tier/"><span class="no">티어</span><span>함수 실수 티어리스트<small>실수가 많이 나는 함수부터</small></span></a>
<a href="/guide/error/"><span class="no">오류</span><span>엑셀 오류 해결<small>#N/A, #VALUE! 등 원인 정리</small></span></a>
</div>
<p style="margin-top:14px">시험 제도는 바뀔 수 있어요. 접수하기 전에 대한상공회의소 자격평가사업단의 공지를 확인하세요.</p>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '자주 묻는 질문', item: url }] }];
  return shell({ title: '컴활 1급 합격 기준과 과락, 유효 기간, 독학 순서: 자주 묻는 질문 10개 | 셀코치',
    desc: '컴활 1급 필기 합격 기준(과목당 40점·평균 60점), 과락, 실기 70점 기준, 필기 합격 유효 기간 2년, 2027 개정, 독학 순서를 질문과 답으로 정리했습니다.',
    url, h1: '컴활 1급 자주 묻는 질문', lead: '합격 기준, 과락, 유효 기간, 독학 순서를 한 번에 확인해요.',
    crumbs: crumb(['홈', '/'], ['자주 묻는 질문']), body: b, ld });
}

// 필기에서 헷갈리는 개념 짝 (/guide/pair/)
const PAIR = [
  ['bitmap', '비트맵', '벡터', '자료 표현·멀티미디어', [['표현 방법', '점(픽셀)', '점을 잇는 선과 곡선'], ['확대하면', '계단처럼 깨져요', '매끄러워요'], ['대표 프로그램', '포토샵, 그림판', '일러스트레이터, 코렐드로'], ['파일 형식', 'BMP, JPG, GIF, PNG', 'WMF, AI, CDR']], '점은 비트맵, 선은 벡터예요.'],
  ['cache', '캐시 메모리', '가상 메모리', '하드웨어', [['하는 일', 'CPU와 주기억장치의 속도 차이를 줄여요', '보조기억장치의 일부를 주기억장치처럼 써요'], ['목적', '속도를 높여요', '기억 공간을 넓혀요'], ['만드는 것', 'SRAM', '하드디스크 같은 보조기억장치의 공간']], '캐시는 속도, 가상은 공간이에요.'],
  ['ram', 'RAM', 'ROM', '하드웨어', [['전원을 끄면', '내용이 지워져요(휘발성)', '내용이 남아요(비휘발성)'], ['쓰기', '읽고 쓸 수 있어요', '기본적으로 읽기만 해요'], ['쓰는 곳', '주기억장치', 'BIOS 같은 펌웨어 저장']], 'RAM은 지워지고 ROM은 남아요.'],
  ['sram', 'SRAM', 'DRAM', '하드웨어', [['재충전', '필요 없어요', '주기적으로 필요해요'], ['속도', '빨라요', '느려요'], ['가격과 집적도', '비싸고 집적도가 낮아요', '싸고 집적도가 높아요'], ['쓰는 곳', '캐시 메모리', '주기억장치']], 'S는 빠르고 비싸서 캐시에, D는 싸서 주기억장치에 써요.'],
  ['ssd', 'HDD', 'SSD', '하드웨어', [['저장 방식', '회전하는 자기 디스크와 헤드', '반도체(플래시 메모리)'], ['속도', '느려요', '빨라요'], ['소음과 충격', '소음이 있고 충격에 약해요', '소음이 없고 충격에 강해요'], ['같은 용량의 가격', '싸요', '비싸요']], 'HDD는 돌아가는 원판, SSD는 반도체라 빠르고 조용해요.'],
  ['compile', '컴파일러', '인터프리터', '소프트웨어·운영체제', [['번역 단위', '프로그램 전체를 한 번에', '한 줄씩'], ['목적 프로그램', '만들어요', '만들지 않아요'], ['실행 속도', '빨라요', '느려요'], ['번역 속도', '느려요', '빨라요']], '컴파일러는 한꺼번에, 인터프리터는 한 줄씩이에요.'],
  ['ipv', 'IPv4', 'IPv6', '네트워크·인터넷', [['주소 길이', '32비트', '128비트'], ['구분', '8비트씩 4부분, 점(.)', '16비트씩 8부분, 콜론(:)'], ['표기', '10진수', '16진수']], '4는 32비트와 점, 6은 128비트와 콜론이에요.'],
  ['key', '대칭키(비밀키) 암호화', '비대칭키(공개키) 암호화', '정보 보안', [['키', '암호화 키와 복호화 키가 같아요', '암호화 키와 복호화 키가 달라요'], ['속도', '빨라요', '느려요'], ['대표 방식', 'DES', 'RSA']], '키가 같으면 대칭(DES), 다르면 비대칭(RSA)이에요.'],
  ['virus', '바이러스', '웜', '정보 보안', [['퍼지는 방법', '다른 파일이나 프로그램에 붙어 감염시켜요', '스스로 복제해 네트워크로 퍼져요'], ['붙을 파일', '필요해요', '필요 없어요(혼자 실행돼요)'], ['주된 피해', '파일과 프로그램을 망가뜨려요', '네트워크와 시스템에 부하를 줘요']], '바이러스는 파일에 붙어 감염, 웜은 혼자 복제해 네트워크로 퍼져요.'],
  ['sniff', '스니핑', '스푸핑', '정보 보안', [['뜻', '엿보기(sniff: 냄새 맡다)', '속이기(spoof: 속이다)'], ['하는 일', '네트워크에 오가는 패킷을 몰래 엿봐 정보를 빼내요', 'IP 주소나 메일 주소 등을 남의 것으로 꾸며 상대를 속여요'], ['공격 모습', '조용히 지켜봐요', '남인 척 끼어들어요']], '스니핑은 몰래 엿보기, 스푸핑은 남인 척 속이기예요.'],
  ['tcp', 'TCP', 'UDP', '네트워크·인터넷', [['연결', '연결을 맺고 보내요', '연결 없이 보내요'], ['믿을 수 있나', '순서와 오류를 검사해요', '전송을 보장하지 않아요'], ['속도', '느려요', '빨라요']], '둘 다 전송 계층이에요. TCP는 꼼꼼하게, UDP는 빠르게 보내요.'],
  ['tcpip', 'TCP', 'IP', '네트워크·인터넷', [['계층', '전송 계층', '네트워크(인터넷) 계층'], ['하는 일', '데이터를 나누고 순서와 오류를 검사해요', '주소를 보고 경로를 정해 전달해요'], ['한마디로', '제대로 도착했는지 확인', '어디로 보낼지 결정']], 'TCP는 확인, IP는 길 찾기예요. 둘을 함께 써서 TCP/IP라고 불러요.'],
  ['mail', 'SMTP', 'POP3 · IMAP', '네트워크·인터넷', [['하는 일', '메일을 보내요', '메일을 받아요'], ['함께 외울 것', 'MIME은 메일에 그림이나 파일을 실어요', 'POP3와 IMAP 둘 다 받는 쪽이에요']], '보낼 때 SMTP, 받을 때 POP3나 IMAP이에요.'],
  ['cookie', '쿠키', '캐시', '네트워크·인터넷', [['저장하는 것', '로그인 상태, 설정 같은 사용자 정보', '방문한 페이지의 이미지와 파일 사본'], ['목적', '사이트가 나를 기억해요', '다시 열 때 빨리 보여 줘요'], ['주의할 점', '개인 정보가 담길 수 있어 보안과 사생활 문제가 있어요', '바뀐 내용 대신 옛 내용이 보이면 캐시를 지워요']], '쿠키는 나를 기억하고, 캐시는 페이지를 기억해요.'],
  ['filter', '자동 필터', '고급 필터', '데이터 분석 도구', [['조건 쓰는 곳', '열 제목의 단추에서 골라요', '시트에 조건 범위를 따로 만들어요'], ['AND와 OR', '한 열에서 조건 두 개까지 AND나 OR, 여러 열은 AND', '같은 행에 쓰면 AND, 다른 행에 쓰면 OR'], ['결과 위치', '원래 자리에서 걸러요', '다른 곳에 복사할 수 있어요']], '결과를 다른 곳에 복사하려면 고급 필터예요.'],
  ['goal', '목표값 찾기', '시나리오', '데이터 분석 도구', [['하는 일', '정해진 결과가 나오게 입력값을 거꾸로 찾아요', '여러 입력값 묶음을 저장해 두고 결과를 비교해요'], ['바꾸는 셀', '하나만', '최대 32개']], '목표값 찾기는 셀 하나, 시나리오는 여러 셀이에요.'],
  ['having', 'WHERE', 'HAVING', 'SQL', [['거르는 때', '그룹으로 묶기 전', '그룹으로 묶은 뒤'], ['거르는 대상', '레코드', '그룹'], ['쓰는 자리', 'FROM 다음', 'GROUP BY 다음']], 'WHERE는 묶기 전, HAVING은 묶은 뒤예요.'],
  ['ref', '상대 참조', '절대 참조', '수식·참조', [['모양', 'A1', '$A$1'], ['수식을 복사하면', '위치에 따라 주소가 바뀌어요', '주소가 그대로예요'], ['쓰는 때', '채우는 위치마다 주소가 달라져야 할 때', '기준 셀이나 표 범위를 고정할 때']], '$가 붙은 쪽은 복사해도 안 움직여요.']
];
const PAIR_TIER = [['S', '#ff7a85', ['having', 'filter']], ['A', '#ffd27a', ['sram', 'key']], ['B', '#fff07a', ['tcp', 'compile']], ['C', '#a8e67a', ['ipv']], ['D', '#7ab8ff', ['ram']]];
function pairPage() {
  const url = `${SITE}/guide/pair/`;
  const b = `<style>.vt{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 4px}.vt th,.vt td{border:1px solid var(--line,#e1eae4);padding:8px;text-align:left;vertical-align:top}.vt th{font-weight:800}.vt thead th{font-size:13px}.vt tbody th{width:24%}.pk{margin:6px 0 0;font-weight:700}.cgo{margin:6px 0 0;font-weight:700;font-size:15px}.ptier{border-radius:16px;overflow:hidden;background:#17211b;margin:10px 0 4px}.pr{display:flex;border-bottom:2px solid #2a362f}.pr:last-child{border:0}.pr>b{flex:none;width:52px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;color:#17211b}.pr>div{display:flex;flex-wrap:wrap;gap:6px;padding:8px}.pr a{background:#fff;color:#17211b;border-radius:10px;padding:6px 10px;font-weight:700;font-size:14px;text-decoration:none}</style>
<div class="tip"><b>이렇게 쓰면 좋아요.</b> 필기에서는 짝이 되는 개념의 특징을 서로 바꿔 놓은 보기가 자주 보여요. 두 개를 나란히 놓고 차이만 외우면 헷갈리지 않아요.</div>
<p class="cnum" style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0">${PAIR.map(p => `<a style="background:var(--head);color:var(--ink);border-radius:999px;padding:7px 12px;font-weight:700;font-size:14px;text-decoration:none" href="#${p[0]}">${p[1]} vs ${p[2]}</a>`).join('')}</p>
<h2 id="tier">헷갈림 티어리스트</h2>
<p>셀코치 기준으로 헷갈리기 쉬운 순서예요. 통계가 아니에요. 누르면 비교표로 가요.</p>
<div class="ptier">${PAIR_TIER.map(([t, c, ids]) => `<div class="pr"><b style="background:${c}">${t}</b><div>${ids.map(id => { const p = PAIR.find(q => q[0] === id); return `<a href="#${id}">${p[1]} vs ${p[2]}</a>`; }).join('')}</div></div>`).join('')}</div>
${PAIR.map(([id, x, y, u, rows, key]) => `<h2 id="${id}">${x} vs ${y}</h2>
<table class="vt"><thead><tr><th></th><th>${x}</th><th>${y}</th></tr></thead><tbody>${rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
<p class="pk">한 줄로: ${key}</p>
<p class="cgo"><a href="/pilgi/?ref=pair#u=${encodeURIComponent(u)}">「${u}」 단원 문제 풀기 →</a></p>`).join('\n')}
<h2>더 보기</h2>
<div class="go">
<a href="/guide/pilgi/"><span class="no">개념</span><span>필기 필수 개념 정리<small>과목별 핵심만</small></span></a>
<a href="/guide/vs/"><span class="no">함수</span><span>헷갈리는 함수 비교<small>ROUND, SUMIF, VLOOKUP 등</small></span></a>
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제 풀기<small>보기마다 해설</small></span></a>
</div>
<p style="margin-top:14px">자주 헷갈리는 내용을 셀코치가 직접 풀어 쓴 정리예요. 정확한 범위는 대한상공회의소 자격평가사업단의 출제 기준을 확인하세요.</p>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '헷갈리는 개념 짝', item: url }] }];
  return shell({ title: '컴활 1급 필기 헷갈리는 개념 비교: 비트맵과 벡터, 캐시와 가상 메모리, RAM과 ROM | 셀코치',
    desc: `컴활 1급 필기에서 헷갈리는 개념 짝 ${PAIR.length}개를 표로 비교했습니다. 비트맵과 벡터, 캐시 메모리와 가상 메모리, RAM과 ROM, SRAM과 DRAM, 컴파일러와 인터프리터, IPv4와 IPv6, TCP와 UDP, 자동 필터와 고급 필터, WHERE와 HAVING 등.`,
    url, h1: `필기에서 헷갈리는 개념 짝 ${PAIR.length}개`, lead: '둘을 나란히 놓고 차이만 봐요.',
    crumbs: crumb(['홈', '/'], ['헷갈리는 개념 짝']), body: b, ld });
}

// 막혔을 때 바로 찾기 (/guide/): 인스타 프로필 링크가 도착하는 허브
function stuckHub() {
  const url = `${SITE}/guide/`;
  const chip = (h, t) => `<a style="background:var(--head);color:var(--ink);border-radius:999px;padding:7px 12px;font-weight:700;font-size:14px;text-decoration:none" href="${h}">${t}</a>`;
  const row = a => `<p style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0">${a.join('')}</p>`;
  const b = `<div class="tip"><b>어디서 막혔나요?</b> 오류가 떴으면 1번, 함수 두 개가 헷갈리면 2번, 실기 작업이 헷갈리면 3번, 필기 개념이 헷갈리면 4번을 눌러요.</div>
<h2>1. 엑셀 오류가 떴어요</h2>
${row(ERR.map(e => chip(`/guide/error/${e[0]}/`, e[1])))}
<p style="margin-top:8px"><a href="/guide/error/">오류 전체 보기 →</a></p>
<h2>2. 함수 두 개가 헷갈려요</h2>
${row(VS.map(v => chip(`/guide/vs/${v[0]}/`, v[1])))}
<p style="margin-top:8px"><a href="/guide/vs/">함수 비교 전체 보기 →</a></p>
<h2>3. 실기에서 헷갈려요</h2>
${row([chip('/guide/access-query/', '액세스 쿼리 종류 고르기'), chip('/guide/array-formula/', '배열 수식 Ctrl+Shift+Enter'), chip('/guide/format-m-mm/', '서식 m과 mm 차이')])}
<h2>4. 필기 개념이 헷갈려요</h2>
${row(PAIR.map(p => chip(`/guide/pair/#${p[0]}`, `${p[1]} vs ${p[2]}`)))}
<h2>바로 풀어 보기</h2>
<div class="go">
<a href="/pilgi/?ref=hub#today"><span class="no">필기</span><span>오늘의 10문제<small>보기마다 해설</small></span></a>
<a href="/silgi/p/"><span class="no">실기</span><span>실기 함수 연습 문제 ${PS.length}개<small>수식을 쓰면 바로 채점</small></span></a>
<a href="/guide/tier/"><span class="no">티어</span><span>함수 실수 티어리스트<small>실수가 많이 나는 함수부터</small></span></a>
<a href="/hamsu/"><span class="no">사전</span><span>함수 사전<small>함수마다 사용법과 예시</small></span></a>
<a href="/guide/start/"><span class="no">시작</span><span>독학 첫날 가이드<small>무엇부터 할까</small></span></a>
</div>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '막혔을 때 바로 찾기', item: url }] }];
  return shell({ title: '컴활 1급 막혔을 때 바로 찾기: 엑셀 오류, 헷갈리는 함수, 필기 개념 짝 | 셀코치',
    desc: '#N/A, #VALUE! 같은 엑셀 오류 해결, ROUND·SUMIF·VLOOKUP 등 헷갈리는 함수 비교, 비트맵과 벡터 같은 필기 개념 짝을 한 곳에 모았습니다. 무료, 회원가입 없음.',
    url, h1: '막혔을 때 바로 찾기', lead: '오류, 헷갈리는 함수, 필기 개념을 한 곳에서 찾아요.',
    crumbs: crumb(['홈', '/'], ['막혔을 때 바로 찾기']), body: b, ld });
}

// 독학 첫날 안내 (/guide/start/)
const START_DO = [
  ['시험 구조와 합격 기준을 5분만 확인해요', '필기는 세 과목 60문제, 과목마다 40점 이상이면서 평균 60점 이상이에요. 실기는 엑셀과 액세스 두 과목 모두 70점 이상이에요. 목표 점수를 알아야 어디까지 공부할지 정할 수 있어요.', '/guide/faq/', '합격 기준 자세히 보기'],
  ['문제 10개를 먼저 풀어 봐요', '개념을 몰라도 괜찮아요. 풀어 봐야 어떤 식으로 묻는지, 내가 뭘 모르는지 보여요. 첫날 점수는 낮은 게 당연해요.', '/pilgi/?ref=start#today', '오늘의 10문제 풀기'],
  ['틀린 문제는 해설을, 맞힌 문제는 나머지 보기를 읽어요', '답만 확인하고 넘어가면 같은 개념을 다른 보기로 물었을 때 또 틀려요. 보기 옆의 +를 누르면 보기마다 해설이 나와요.', '', ''],
  ['헷갈리는 보기에 별표를 해 둬요', '별표한 보기는 [개념 체크]에 과목과 단원별로 모여요. 며칠 뒤에 이것만 다시 보면 돼요.', '', ''],
  ['가장 약한 과목을 확인해요', '세 과목을 조금씩 풀어 보면 유난히 낮은 과목이 보여요. 과락(한 과목 40점 미만)을 피하려면 그 과목부터 8문제 이상 맞히는 수준으로 올려요.', '', '']
];
const START_DONT = [
  ['개념서를 1쪽부터 끝까지 읽기', '분량이 많아서 중간에 지치기 쉬워요. 문제를 먼저 풀고, 틀린 부분의 개념만 찾아 읽는 쪽이 빨라요.'],
  ['필기와 실기를 같이 시작하기', '필기에 합격해야 실기를 볼 수 있고, 필기 합격은 2년 동안 유효해요. 필기부터 끝내도 늦지 않아요.'],
  ['자신 있는 과목만 풀기', '평균이 60점을 넘어도 한 과목이 40점 미만이면 불합격이에요.'],
  ['답만 맞히고 해설을 건너뛰기', '맞힌 문제에도 모르는 보기가 섞여 있어요. 그 보기가 다음에 다른 문제로 나올 수 있어요.']
];
function startPage() {
  const url = `${SITE}/guide/start/`;
  const b = `<style>.st{margin:12px 0;padding:14px 16px;border:1px solid var(--line,#e1eae4);border-radius:16px}.st h3{margin:0 0 6px;font-size:17px}.st p{margin:0}.st a{display:inline-block;margin-top:8px;font-weight:700}.st.no h3{text-decoration:line-through;text-decoration-thickness:2px;opacity:.75}</style>
<div class="tip"><b>한 줄 요약.</b> 첫날은 개념서를 펴기 전에 문제 10개부터 풀어 봐요. 틀린 문제의 해설을 읽는 것이 첫 공부예요.</div>
<h2>첫날 할 일 5가지</h2>
${START_DO.map(([t, d, h, l], i) => `<div class="st"><h3>${i + 1}. ${t}</h3><p>${d}</p>${h ? `<a href="${h}">${l} →</a>` : ''}</div>`).join('\n')}
<h2>첫날에는 안 해도 되는 것</h2>
${START_DONT.map(([t, d]) => `<div class="st no"><h3>${t}</h3><p>${d}</p></div>`).join('\n')}
<h2>둘째 날부터는</h2>
<p>매일 문제를 풀고, 며칠 뒤 틀린 문제만 다시 풀어요. 필기 연습에서 [틀린 문제]와 [개념 체크]를 누르면 따로 모아서 볼 수 있어요. 연습 모의고사를 보면 과목별 점수와 약한 단원이 기록돼요.</p>
<p>필기 점수가 어느 정도 잡히면 실기 함수를 하루 몇 문제씩 직접 입력해 봐요. 2과목(스프레드시트 일반) 공부에도 도움이 돼요.</p>
<h2>바로 시작하기</h2>
<div class="go">
<a href="/pilgi/"><span class="no">필기</span><span>필기 문제 풀기<small>오늘의 10문제 · 보기마다 해설</small></span></a>
<a href="/guide/pilgi/"><span class="no">개념</span><span>필기 필수 개념 정리<small>틀린 부분만 찾아 읽기</small></span></a>
<a href="/guide/faq/"><span class="no">기준</span><span>합격 기준·자주 묻는 질문<small>과락, 유효 기간</small></span></a>
<a href="/silgi/p/"><span class="no">실기</span><span>실기 함수 연습 문제 ${PS.length}개<small>수식을 쓰면 바로 채점</small></span></a>
</div>
<p style="margin-top:14px">여기 적은 순서는 셀코치가 권하는 방법이에요. 사람마다 맞는 방법은 다를 수 있어요. 시험 제도는 바뀔 수 있으니 접수하기 전에 대한상공회의소 자격평가사업단의 공지를 확인하세요.</p>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '독학 첫날 가이드', item: url }] }];
  return shell({ title: '컴활 1급 독학 첫날, 무엇부터 할까: 할 일 5가지와 안 해도 되는 것 | 셀코치',
    desc: '컴활 1급을 독학으로 시작하는 첫날에 할 일 5가지와 안 해도 되는 것 4가지를 정리했습니다. 문제 10개부터 풀고 틀린 문제의 해설을 읽는 순서를 권합니다.',
    url, h1: '컴활 1급 독학 첫날 가이드', lead: '개념서를 펴기 전에 문제 10개부터 풀어 봐요.',
    crumbs: crumb(['홈', '/'], ['독학 첫날 가이드']), body: b, ld });
}

// 엑셀 오류별 안내: 검색으로 들어오는 사람을 위한 페이지
const ERR = [
  ['na', '#N/A', '찾는 값이 없어요', 'VLOOKUP, HLOOKUP, MATCH, XLOOKUP이 찾는 값을 범위에서 못 찾았을 때 나와요.',
    [['범위에 $를 안 붙였어요', '수식을 아래로 채우면 찾을 범위도 한 칸씩 내려가서 값이 범위 밖으로 빠져요. <code>$E$2:$F$5</code>처럼 고정해요.'],
     ['찾는 값이 범위의 첫 열에 없어요', 'VLOOKUP은 범위의 맨 왼쪽 열에서만 찾아요. 찾을 열이 첫 열이 되도록 범위를 다시 잡아요.'],
     ['숫자와 글자가 섞였어요', '한쪽은 숫자 101, 다른 쪽은 글자 "101"이면 다른 값으로 봐요. 정렬을 따로 바꾸지 않았다면 숫자는 셀 오른쪽, 글자는 왼쪽에 붙어서 구분할 수 있어요. 형식을 맞추거나 VALUE, TEXT로 바꿔요.'],
     ['앞뒤에 빈칸이 있어요', '"서울 "과 "서울"은 달라요. TRIM으로 빈칸을 지워요.'],
     ['마지막 인수를 빼먹었어요', '정확히 같은 값을 찾을 때는 마지막에 FALSE(또는 0)를 써요. 빼면 구간 찾기가 되어 엉뚱한 값이나 #N/A가 나와요.']],
    '오류 대신 다른 글자를 보이려면 <code>=IFERROR(VLOOKUP(…),"없음")</code>처럼 IFERROR로 감싸요.', ['vlookup-pay', 'vlookup-iferror', 'vlookup-approx', 'index-2d'], ['vlookup', 'iferror', 'match']],
  ['value', '#VALUE!', '계산할 수 없는 값이 들어갔어요', '숫자가 와야 할 자리에 글자가 있거나, 인수의 종류가 맞지 않을 때 나와요.',
    [['숫자 자리에 글자가 있어요', '<code>="10개"+5</code>처럼 글자가 섞인 값은 계산이 안 돼요. LEFT나 SUBSTITUTE로 숫자만 꺼낸 뒤 VALUE로 바꿔요.'],
     ['빈칸처럼 보이는 공백 문자가 있어요', '셀에 스페이스가 들어 있으면 글자로 봐요. 지우고 다시 계산해요.'],
     ['날짜가 글자로 입력됐어요', '2026.12.08처럼 마침표로 쓴 날짜는 글자예요. 2026-12-08이나 2026/12/08로 써요.'],
     ['배열 수식인데 Enter만 눌렀어요', '엑셀 2019 이하와 시험에서는 SUM(IF(…)) 같은 배열 수식을 Ctrl+Shift+Enter로 입력해요.'],
     ['FIND가 글자를 못 찾았어요', 'FIND와 SEARCH는 찾는 글자가 없으면 #VALUE!를 내요. IFERROR로 감싸요.']],
    '어느 부분에서 오류가 나는지 모르겠으면 수식의 일부를 선택하고 F9를 눌러 중간 결과를 봐요. 본 뒤에는 Esc로 빠져나와요.', ['left-if', 'sum-if', 'count-both'], ['left-mid-right', 'find-search', 'iferror']],
  ['ref', '#REF!', '가리키던 셀이 사라졌어요', '수식이 참조하던 셀, 행, 열, 시트가 지워졌거나 범위를 벗어났을 때 나와요.',
    [['참조하던 행이나 열을 지웠어요', '수식에 쓰인 셀을 삭제하면 그 자리가 #REF!로 바뀌어요. Ctrl+Z로 되돌리거나 참조를 다시 잡아요.'],
     ['VLOOKUP의 열 번호가 범위보다 커요', '범위가 2열인데 열 번호를 3으로 쓰면 #REF!가 나와요. 열 번호는 범위 안에서 왼쪽부터 세요.'],
     ['수식을 복사했더니 범위 밖으로 나갔어요', '<code>=A1</code>이 든 셀을 위쪽으로 복사하면 0행을 가리키게 되어 오류가 나요. 필요한 곳에 $를 붙여요.'],
     ['INDEX의 행·열 번호가 범위를 넘었어요', '3행짜리 범위에 4번째 행을 달라고 하면 #REF!예요. MATCH가 찾는 범위와 INDEX의 범위 크기를 맞춰요.']],
    '셀 내용만 지우려면 삭제가 아니라 Delete 키를 써요. Delete는 값만 지워서 참조가 깨지지 않아요.', ['index-2d', 'vlookup-pay'], ['vlookup', 'index']],
  ['div0', '#DIV/0!', '0으로 나눴어요', '나누는 값이 0이거나 빈 셀일 때 나와요. AVERAGE 계열은 평균 낼 값이 하나도 없을 때도 나와요.',
    [['나누는 셀이 비어 있어요', '아직 값을 안 넣은 셀로 나누면 0으로 나눈 것과 같아요.'],
     ['AVERAGEIF의 조건에 맞는 값이 없어요', '조건에 맞는 행이 0개면 평균을 낼 수 없어서 #DIV/0!가 나와요.'],
     ['MOD의 두 번째 인수가 0이에요', '나머지를 구할 때도 0으로는 나눌 수 없어요.']],
    '<code>=IFERROR(A2/B2,0)</code>이나 <code>=IF(B2=0,"",A2/B2)</code>로 0일 때 보일 값을 정해 둬요.', ['iferror-rate'], ['iferror', 'averageifs', 'mod']],
  ['name', '#NAME?', '엑셀이 모르는 이름이에요', '함수 이름을 잘못 썼거나, 글자에 따옴표를 안 붙였거나, 없는 이름을 썼을 때 나와요.',
    [['함수 이름 철자가 틀렸어요', 'VLOKUP, SUMIFS를 SUMIF로 잘못 쓰는 식이에요. 수식 입력 중에 뜨는 목록에서 골라 넣으면 틀리지 않아요.'],
     ['글자에 큰따옴표를 안 붙였어요', '<code>=IF(A2=합격,…)</code>이 아니라 <code>=IF(A2="합격",…)</code>이에요. 따옴표가 없으면 이름으로 알아요.'],
     ['범위의 콜론(:)을 빼먹었어요', 'A1A10이 아니라 A1:A10이에요.'],
     ['이 버전에 없는 함수예요', 'IFS와 SWITCH는 엑셀 2019부터, XLOOKUP은 엑셀 2021부터 쓸 수 있어요. 그보다 예전 버전에서는 #NAME?이 나와요.'],
     ['정의하지 않은 이름을 썼어요', '이름 정의로 만든 이름의 철자가 다르면 나와요. [수식]-[이름 관리자]에서 확인해요.']],
    '함수 이름을 소문자로 입력해 보세요. 맞는 이름이면 Enter를 눌렀을 때 대문자로 바뀌어요. 안 바뀌면 철자가 틀린 거예요.', ['ifs-grade', 'xlookup-left'], ['ifs', 'xlookup', 'switch']],
  ['num', '#NUM!', '숫자가 잘못됐어요', '함수에 쓸 수 없는 숫자를 넣었거나, 결과가 너무 크거나 작을 때 나와요.',
    [['LARGE·SMALL의 순번이 개수보다 커요', '값이 5개인데 6번째로 큰 값을 달라고 하면 #NUM!이에요.'],
     ['음수의 제곱근을 구했어요', '<code>=SQRT(-4)</code>는 계산할 수 없어요. ABS로 절댓값을 먼저 구해요.'],
     ['DGET의 조건에 맞는 값이 여러 개예요', 'DGET은 값이 딱 하나일 때만 돌려줘요. 여러 개면 #NUM!, 없으면 #VALUE!예요.'],
     ['날짜 계산 결과가 음수예요', '시작일과 끝나는 날의 순서가 바뀌면 나올 수 있어요.']],
    '배열 수식에서 조건에 맞는 값이 하나도 없을 때도 LARGE, SMALL이 #NUM!을 내요. IFERROR로 감싸면 깔끔해요.', ['large-if'], ['large-small', 'database']],
  ['null', '#NULL!', '겹치는 범위가 없어요', '두 범위 사이에 쉼표나 콜론 대신 빈칸을 넣었는데, 두 범위가 겹치지 않을 때 나와요.',
    [['쉼표 대신 빈칸을 넣었어요', '<code>=SUM(A1:A5 C1:C5)</code>는 두 범위가 겹치는 부분을 더하라는 뜻이에요. 겹치는 곳이 없어서 오류가 나요. <code>=SUM(A1:A5,C1:C5)</code>로 고쳐요.'],
     ['콜론을 빼먹었어요', 'A1 A5가 아니라 A1:A5예요.']],
    '빈칸은 엑셀에서 "교차 연산자"예요. 일부러 쓸 일은 거의 없으니 수식 안의 빈칸을 먼저 의심해요.', [], []],
  ['hash', '#####', '칸이 좁아요', '오류가 아니에요. 숫자나 날짜가 열 너비보다 길어서 다 못 보여 줄 때 나와요.',
    [['열 너비가 좁아요', '열 머리글의 오른쪽 경계선을 두 번 누르면 내용에 맞게 넓어져요.'],
     ['날짜나 시간이 음수예요', '날짜 형식인 셀에 음수가 들어가면 열을 넓혀도 #####로 보여요. 계산 순서를 확인해요.']],
    '글자(문자)는 칸이 좁아도 #####로 바뀌지 않고 옆 칸으로 넘쳐 보이거나 잘려요. #####는 숫자와 날짜에서만 나와요.', [], []],
];
function errPage(e) {
  const [slug, code, short, what, causes, tip, pids, slugs] = e;
  const url = `${SITE}/guide/error/${slug}/`;
  const idx = id => PS.findIndex(p => p.id === id);
  const fl = slugs.map(sl => G.find(g => g.slug === sl)).filter(Boolean);
  const b = `<div class="tip"><b>${code}: ${short}.</b> ${what}</div>
<h2>원인과 고치는 법</h2>
${causes.map(([h, d], i) => `<h3>${i + 1}. ${h}</h3><p>${d}</p>`).join('\n')}
<h2>알아 두면 좋은 것</h2><p>${tip}</p>
${pids.filter(id => idx(id) >= 0).length ? `<h2>직접 풀어 보기</h2><p>엑셀 없이 수식을 입력하면 바로 채점해요.</p><ul>${pids.filter(id => idx(id) >= 0).map(id => `<li><a href="/silgi/p/${idx(id) + 1}/">${PS[idx(id)].title} →</a></li>`).join('')}</ul>` : ''}
${fl.length ? `<h2>관련 함수 사용법</h2><ul>${fl.map(g => `<li><a href="/hamsu/${g.slug}/">${g.name || g.title || g.slug} →</a></li>`).join('')}</ul>` : ''}
<h2>다른 오류 보기</h2><p>${ERR.filter(x => x[0] !== slug).map(x => `<a href="/guide/error/${x[0]}/">${x[1]}</a>`).join(' · ')}</p>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: `엑셀 ${code} 오류는 왜 나오나요?`, acceptedAnswer: { '@type': 'Answer', text: `${what} ${causes.map(c => c[0]).join(', ')} 같은 경우에 나옵니다.` } }] };
  return shell({ title: `엑셀 ${code} 오류 원인과 해결 방법 ${causes.length}가지 | 셀코치`,
    desc: `엑셀 ${code} 오류가 나오는 이유와 고치는 방법을 ${causes.length}가지로 정리했습니다. ${what}`,
    url, h1: `${code} 오류: ${short}`, lead: what,
    crumbs: crumb(['홈', '/'], ['엑셀 오류', '/guide/error/'], [code]), body: b, ld });
}
function errHub() {
  const url = `${SITE}/guide/error/`;
  const b = `<div class="tip"><b>오류는 엑셀이 주는 힌트예요.</b> 오류 이름만 알아도 어디를 고칠지 절반은 보여요.</div>
${CSTYLE}<div class="cnav">${ERR.map(e => `<a href="/guide/error/${e[0]}/"><b>${e[1]} →</b><small>${e[2]} · ${e[4].map(c => c[0]).slice(0, 2).join(' · ')}</small></a>`).join('')}</div>
<h2>한눈에 보기</h2>
${ERR.map(e => `<p><b>${e[1]}</b> ${e[3]}</p>`).join('\n')}`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '엑셀 오류', item: url }] };
  return shell({ title: '엑셀 오류 8가지 원인과 해결: #N/A, #VALUE!, #REF!, #DIV/0!, #NAME? | 셀코치',
    desc: '엑셀 수식 오류 #N/A, #VALUE!, #REF!, #DIV/0!, #NAME?, #NUM!, #NULL!, #####가 나오는 이유와 고치는 방법을 오류별로 정리했습니다.',
    url, h1: '엑셀 오류, 이름만 알면 고쳐요', lead: '오류 8가지의 원인과 고치는 법을 정리했어요.',
    crumbs: crumb(['홈', '/'], ['엑셀 오류']), body: b, ld });
}

// 헷갈리는 함수 비교: 검색으로 들어오는 사람을 위한 페이지
const VS = [
  ['sumif-sumifs', 'SUMIF와 SUMIFS', '조건이 하나면 SUMIF, 둘 이상이면 SUMIFS. 합계 범위의 자리가 반대예요.',
    [['', 'SUMIF', 'SUMIFS'], ['조건 개수', '1개', '1개 이상 (여러 개)'], ['합계 범위 자리', '맨 뒤', '맨 앞'], ['모양', '=SUMIF(조건 범위, 조건, 합계 범위)', '=SUMIFS(합계 범위, 조건 범위1, 조건1, 조건 범위2, 조건2)']],
    [['=SUMIF(B2:B9,"영업",E2:E9)', '부서가 영업인 행의 E열 합계'], ['=SUMIFS(E2:E9,B2:B9,"영업",C2:C9,"대리")', '부서가 영업이면서 직급이 대리인 행의 E열 합계'], ['=SUMIFS(E2:E9,D2:D9,">=70")', '조건이 하나여도 SUMIFS를 쓸 수 있어요']],
    '헷갈리면 SUMIFS만 쓰는 것도 방법이에요. 조건이 하나일 때도 되니까요. 다만 시험에서는 문제에 적힌 함수를 그대로 써야 해요. AVERAGEIF와 AVERAGEIFS, COUNTIF와 COUNTIFS도 같은 관계예요.',
    ['sumif-unit', 'sumifs-rank', 'sumifs-score', 'sumifs-cross'], ['sumifs', 'averageifs', 'countifs']],
  ['vlookup-index-match', 'VLOOKUP과 INDEX+MATCH', 'VLOOKUP은 오른쪽 열만 가져올 수 있고, INDEX+MATCH는 어느 방향이든 가져와요.',
    [['', 'VLOOKUP', 'INDEX + MATCH'], ['찾는 방향', '찾는 값이 맨 왼쪽 열에 있어야 함', '어느 열에 있어도 됨'], ['가져올 열', '열 번호(숫자)로 지정', '범위로 직접 지정'], ['모양', '=VLOOKUP(찾는 값, 범위, 열 번호, FALSE)', '=INDEX(가져올 범위, MATCH(찾는 값, 찾을 범위, 0))']],
    [['=VLOOKUP(A2,$E$2:$F$5,2,FALSE)', 'E열에서 A2를 찾아 그 줄의 두 번째 열(F) 값을 가져옴'], ['=INDEX($E$2:$E$5,MATCH(A2,$F$2:$F$5,0))', 'F열에서 A2를 찾아 그 줄의 E열 값을 가져옴. 왼쪽 열도 가져올 수 있어요'], ['=INDEX($B$2:$D$4,MATCH(A8,$A$2:$A$4,0),MATCH(B8,$B$1:$D$1,0))', '행과 열을 둘 다 찾아 교차하는 값을 가져옴']],
    '둘 다 범위에 $를 붙여야 아래로 채워도 안 틀어져요. MATCH의 마지막 0과 VLOOKUP의 마지막 FALSE는 "정확히 같은 값"이라는 같은 뜻이에요. 엑셀 2021부터는 XLOOKUP 하나로 둘 다 할 수 있어요.',
    ['vlookup-pay', 'index-2d', 'index-match2', 'xlookup-left'], ['vlookup', 'index', 'match', 'xlookup']],
  ['count-counta', 'COUNT, COUNTA, COUNTBLANK', 'COUNT는 숫자만, COUNTA는 비어 있지 않은 칸 전부, COUNTBLANK는 빈칸만 세요.',
    [['', 'COUNT', 'COUNTA', 'COUNTBLANK'], ['세는 것', '숫자(날짜 포함)가 든 칸', '무엇이든 들어 있는 칸', '비어 있는 칸'], ['글자', '안 셈', '셈', '안 셈'], ['모양', '=COUNT(범위)', '=COUNTA(범위)', '=COUNTBLANK(범위)']],
    [['=COUNT(A1:A5)', 'A1:A5에 10, "결석", 20, 빈칸, 30이 있으면 3'], ['=COUNTA(A1:A5)', '같은 범위에서 4 (빈칸만 빼고 다 셈)'], ['=COUNTBLANK(A1:A5)', '같은 범위에서 1']],
    '"인원수"를 셀 때 이름 열을 COUNT로 세면 0이 나와요. 이름은 글자라서 COUNTA로 세야 해요. 조건을 붙여 세려면 COUNTIF, COUNTIFS를 써요.',
    ['count-both', 'count-if-array'], ['count-counta', 'countifs']],
  ['countif-countifs', 'COUNTIF와 COUNTIFS', '조건이 하나면 COUNTIF, 둘 이상이면 COUNTIFS. 여러 조건은 모두 만족하는(그리고) 셀만 세요.',
    [['', 'COUNTIF', 'COUNTIFS'], ['조건 개수', '1개', '1개 이상 (여러 개)'], ['여러 조건의 관계', '-', '모두 만족(그리고)'], ['모양', '=COUNTIF(범위, 조건)', '=COUNTIFS(범위1, 조건1, 범위2, 조건2, …)']],
    [['=COUNTIF(B2:B5,"가부대")', '소속이 가부대인 사람 수'], ['=COUNTIFS(B2:B5,"가부대",C2:C5,">=70")', '가부대이면서 점수가 70 이상인 사람 수'], ['=COUNTIFS(C2:C5,">=70",C2:C5,"<90")', '같은 열에 조건 두 개: 70 이상 90 미만인 사람 수'], ['=COUNTIF(B2:B5,"가부대")+COUNTIF(B2:B5,"나부대")', '"또는"은 COUNTIF를 더해요. 가부대이거나 나부대인 사람 수']],
    'COUNTIFS의 조건은 전부 "그리고"예요. "또는"이 필요하면 COUNTIF를 두 번 써서 더해요. 셀 값과 비교할 때는 ">="&D2처럼 기호만 따옴표에 넣고 &로 이어요. COUNTIFS의 범위들은 크기가 모두 같아야 해요.',
    ['count-unit', 'countifs-cross', 'wild-count', 'countif-concat'], ['countifs', 'count-counta', 'sumifs']],
  ['round-roundup-rounddown', 'ROUND, ROUNDUP, ROUNDDOWN', 'ROUND는 반올림, ROUNDUP은 무조건 올림, ROUNDDOWN은 무조건 내림이에요. 자릿수 쓰는 법은 셋이 같아요.',
    [['', 'ROUND', 'ROUNDUP', 'ROUNDDOWN'], ['하는 일', '반올림', '올림', '내림(버림)'], ['12.345를 자릿수 2로', '12.35', '12.35', '12.34'], ['1234를 자릿수 -2로', '1200', '1300', '1200']],
    [['=ROUND(87.666,1)', '소수 첫째 자리까지 남김 → 87.7'], ['=ROUNDUP(1234,-2)', '십의 자리에서 올림 → 1300'], ['=ROUNDDOWN(8654.78,0)', '소수를 버림 → 8654'], ['=ROUNDUP(-3.2,0)', '음수는 0에서 먼 쪽이 올림이에요 → -4. =ROUNDDOWN(-3.7,0)은 0에 가까운 쪽으로 내려서 -3이에요.']],
    '자릿수가 양수면 소수점 아래 자리, 0이면 정수, 음수면 정수 부분의 자리예요. "소수 둘째 자리에서 반올림"은 첫째 자리까지 남긴다는 뜻이라 자릿수는 1이에요. 여기서 가장 많이 틀려요.',
    ['weighted', 'round-avg'], ['round', 'int-trunc-abs']],
  ['find-search', 'FIND와 SEARCH', '둘 다 글자의 위치를 찾아요. FIND는 대소문자를 구분하고, SEARCH는 구분하지 않으며 와일드카드를 쓸 수 있어요.',
    [['', 'FIND', 'SEARCH'], ['대소문자', '구분함', '구분 안 함'], ['와일드카드 (*, ?)', '못 씀', '쓸 수 있음'], ['못 찾으면', '#VALUE!', '#VALUE!']],
    [['=FIND("a","Banana")', '소문자 a의 첫 위치 → 2'], ['=FIND("B","banana")', '대문자 B가 없어서 #VALUE!'], ['=SEARCH("B","banana")', '대소문자를 안 가려서 1']],
    '한글에는 대소문자가 없어서 결과가 같아요. 못 찾을 때를 대비해 IFERROR로 감싸거나, ISNUMBER(SEARCH(…))로 "들어 있는지"만 확인하는 식으로 많이 써요. 바이트 단위로 세는 FINDB, SEARCHB도 있어요.',
    [], ['find-search', 'left-mid-right', 'replace']],
  ['int-trunc', 'INT와 TRUNC', '양수에서는 같고, 음수에서 달라요. INT는 더 작은 정수로 내리고, TRUNC는 소수를 그냥 잘라요.',
    [['', 'INT', 'TRUNC'], ['3.7', '3', '3'], ['-3.7', '-4', '-3'], ['자릿수 지정', '못 함', '할 수 있음 (=TRUNC(3.789,2) → 3.78)']],
    [['=INT(-3.7)', '-3.7보다 크지 않은 가장 큰 정수 → -4'], ['=TRUNC(-3.7)', '소수 부분만 버림 → -3'], ['=INT(A2/7)', '몫을 구할 때 자주 써요']],
    '음수에서 결과가 달라지니 꼭 확인하세요. INT는 수직선에서 왼쪽 정수로, TRUNC는 0 쪽으로 간다고 기억하면 돼요.',
    [], ['int-trunc-abs', 'mod', 'round']],
  ['rank-eq-avg', 'RANK.EQ와 RANK.AVG', '동점일 때만 달라요. RANK.EQ는 높은 순위를 같이 주고, RANK.AVG는 순위의 평균을 줘요.',
    [['', 'RANK.EQ', 'RANK.AVG'], ['2등이 두 명일 때', '둘 다 2', '둘 다 2.5'], ['다음 사람', '4', '4'], ['모양', '=RANK.EQ(값, 범위, 방식)', '=RANK.AVG(값, 범위, 방식)']],
    [['=RANK.EQ(B2,$B$2:$B$9)', '큰 값이 1등 (방식 생략 또는 0)'], ['=RANK.EQ(B2,$B$2:$B$9,1)', '작은 값이 1등. 달리기 기록처럼 작을수록 좋을 때'], ['=RANK.AVG(B2,$B$2:$B$9)', '동점이면 평균 순위']],
    '범위에 $를 안 붙이면 아래로 채울 때 범위가 밀려서 순위가 다 틀어져요. 예전 함수 RANK는 RANK.EQ와 똑같이 동작해요.',
    ['rank-basic', 'rank-asc', 'rank-group'], ['rank-eq']],
  ['if-ifs-switch', 'IF 중첩, IFS, SWITCH', '조건이 여러 개일 때 IF를 겹쳐 쓰는 대신 IFS나 SWITCH를 쓰면 괄호가 줄어요.',
    [['', 'IF 중첩', 'IFS', 'SWITCH'], ['알맞은 때', '어느 버전에서나', '조건이 여러 개(범위 비교)', '한 값을 여러 경우와 비교'], ['나머지 처리', '마지막 인수', 'TRUE, 값', '마지막 인수'], ['쓸 수 있는 버전', '전부', '2019부터', '2019부터']],
    [['=IF(A2>=90,"A",IF(A2>=80,"B","C"))', 'IF를 겹쳐 3단계로 나눔'], ['=IFS(A2>=90,"A",A2>=80,"B",TRUE,"C")', '같은 결과. 맨 끝의 TRUE가 "그 밖에"예요'], ['=SWITCH(A2,1,"일반",2,"우수","기타")', 'A2가 1이면 일반, 2면 우수, 그 밖은 기타']],
    'IF 중첩과 IFS는 위에서부터 차례로 검사해서 처음 맞는 조건에서 멈춰요. 그래서 큰 기준부터 써야 해요. 90 이상을 먼저 묻지 않고 60 이상을 먼저 물으면 95점도 거기서 걸려요.',
    ['if-and-grade', 'ifs-grade', 'left-if'], ['if', 'ifs', 'switch', 'choose']],
];
function vsPage(v) {
  const [slug, name, one, tb, ex, tip, pids, slugs] = v;
  const url = `${SITE}/guide/vs/${slug}/`;
  const idx = id => PS.findIndex(p => p.id === id);
  const fl = slugs.map(sl => G.find(g => g.slug === sl)).filter(Boolean);
  const ok = pids.filter(id => idx(id) >= 0);
  const b = `<style>.vt{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 4px}.vt th,.vt td{border:1px solid var(--line,#e1eae4);padding:8px;text-align:left;vertical-align:top;word-break:break-all}.vt th{font-weight:800}.vt thead th{word-break:normal;white-space:nowrap;font-size:11.5px;letter-spacing:-.02em;padding:8px 5px}.vt tbody th{width:27%;word-break:keep-all}.vx{margin:10px 0;padding:12px;border:1px solid var(--line,#e1eae4);border-radius:12px}.vx code{display:block;font-size:14px;word-break:break-all;margin-bottom:4px}</style>
<div class="tip"><b>한 줄 요약.</b> ${one}</div>
<h2>차이 한눈에 보기</h2>
<table class="vt"><thead><tr>${tb[0].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${tb.slice(1).map(r => `<tr>${r.map((x, i) => i ? `<td>${x}</td>` : `<th>${x}</th>`).join('')}</tr>`).join('')}</tbody></table>
<h2>예시</h2>
${ex.map(([f, d]) => `<div class="vx"><code>${f.replace(/</g, '&lt;')}</code>${d}</div>`).join('\n')}
<h2>헷갈리지 않는 법</h2><p>${tip}</p>
${ok.length ? `<h2>직접 풀어 보기</h2><p>엑셀 없이 수식을 입력하면 바로 채점해요.</p><ul>${ok.map(id => `<li><a href="/silgi/p/${idx(id) + 1}/">${PS[idx(id)].title} →</a></li>`).join('')}</ul>` : ''}
${fl.length ? `<h2>함수 사용법 자세히</h2><ul>${fl.map(g => `<li><a href="/hamsu/${g.slug}/">${g.name || g.title || g.slug} →</a></li>`).join('')}</ul>` : ''}
<h2>다른 비교 보기</h2><p>${VS.filter(x => x[0] !== slug).map(x => `<a href="/guide/vs/${x[0]}/">${x[1]}</a>`).join(' · ')}</p>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: `${name}의 차이는 무엇인가요?`, acceptedAnswer: { '@type': 'Answer', text: one } }] };
  return shell({ title: `${name} 차이: 언제 무엇을 쓸까 | 셀코치`,
    desc: `${name}의 차이를 표와 예시로 정리했습니다. ${one}`,
    url, h1: `${name}, 뭐가 달라요?`, lead: one,
    crumbs: crumb(['홈', '/'], ['함수 비교', '/guide/vs/'], [name]), body: b, ld });
}
function vsHub() {
  const url = `${SITE}/guide/vs/`;
  const b = `<div class="tip"><b>비슷하게 생긴 함수는 차이 하나만 기억하면 돼요.</b> 시험에서 자주 헷갈리는 짝을 모았어요.</div>
${CSTYLE}<div class="cnav">${VS.map(v => `<a href="/guide/vs/${v[0]}/"><b>${v[1]} →</b><small>${v[2]}</small></a>`).join('')}</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '함수 비교', item: url }] };
  return shell({ title: `헷갈리는 엑셀 함수 비교 ${VS.length}가지: SUMIF와 SUMIFS, VLOOKUP과 INDEX MATCH | 셀코치`,
    desc: 'SUMIF와 SUMIFS, VLOOKUP과 INDEX MATCH, COUNT와 COUNTA, COUNTIF와 COUNTIFS, ROUND 계열, FIND와 SEARCH, INT와 TRUNC 등 헷갈리는 엑셀 함수의 차이를 표와 예시로 정리했습니다.',
    url, h1: '헷갈리는 함수, 차이만 콕', lead: `비슷한 함수 ${VS.length}쌍의 차이를 표와 예시로 정리했어요.`,
    crumbs: crumb(['홈', '/'], ['함수 비교']), body: b, ld });
}
function conceptHub() {
  const url = `${SITE}/guide/pilgi/`;
  const total = CONCEPT.reduce((a, c) => a + c[3].reduce((x, y) => x + y[1].length, 0), 0);
  const b = `${CSTYLE}<div class="tip"><b>문제만 풀면 구멍이 생겨요.</b> 문제를 풀기 전에, 또는 틀린 뒤에 읽는 개념 정리예요. 과목마다 꼭 알아 둘 것만 한 줄씩 적었어요. 모두 ${total}개예요.</div>
<div class="cnav">${CONCEPT.map(c => `<a href="/guide/pilgi/${c[0]}/"><b>${c[0]}과목 ${c[1]} →</b><small>${c[3].map(x => x[0]).join(' · ')}</small></a>`).join('')}</div>
<h2>이렇게 쓰면 좋아요</h2>
<p>1. 한 과목을 처음부터 끝까지 한 번 읽어요. 외우려 하지 말고 "이런 게 있구나" 정도로 봐요.</p>
<p>2. <a href="/pilgi/">필기 문제</a>에서 그 과목을 풀어요.</p>
<p>3. 틀린 문제의 단원만 여기서 다시 읽어요. 이 순서를 두세 번 되풀이하면 대부분 남아요.</p>
<p>비슷해서 헷갈리는 개념은 <a href="/guide/pair/">헷갈리는 개념 짝 비교표</a>에서 나란히 볼 수 있어요.</p>
<h2>합격 기준</h2>
<p>세 과목 모두 40점 이상이고, 평균이 60점 이상이면 합격이에요. 한 과목이라도 40점 아래면 평균이 높아도 불합격이에요.</p>
<p>2027년부터 1과목에 인공지능(AI) 내용이 들어가요. <a href="/guide/2027/">바뀌는 점 보기 →</a> · <a href="/guide/ai/">AI 단원 정리 →</a></p>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '필기 필수 개념', item: url }] };
  return shell({ title: `컴활 1급 필기 필수 개념 정리: 과목별 핵심 ${total}개 | 셀코치`,
    desc: `컴활 1급 필기 세 과목(컴퓨터 일반, 스프레드시트 일반, 데이터베이스 일반)에서 꼭 알아 둘 개념 ${total}개를 단원별로 한 줄씩 정리했습니다. 무료, 회원가입 없음.`,
    url, h1: '필기 필수 개념 정리', lead: `세 과목에서 꼭 알아 둘 개념 ${total}개를 한 줄씩 정리했어요.`,
    crumbs: crumb(['홈', '/'], ['필기 필수 개념']), body: b, ld });
}

function quizPage(V, o) {
  const url = `${SITE}${o.path}`;
  const b = `<style>
.vq{background:var(--card);border-radius:18px;box-shadow:var(--shadow);padding:18px;margin:14px 0}
.vq h3{margin:0 0 6px;font-size:18px;font-weight:800;letter-spacing:-.02em;display:flex;gap:8px;align-items:center}
.vq h3 i{font-style:normal;font:500 13px "IBM Plex Mono",monospace;background:var(--head);color:var(--mute);border-radius:8px;padding:2px 8px}
.vq h3 em{font-style:normal;margin-left:auto;font-size:13px;color:#fff;background:var(--btn);border-radius:999px;padding:2px 10px;display:none}
.vq.ok h3 em{display:inline}
.vq p{margin:0 0 10px;color:var(--txt)}
.vq pre{margin:0 0 12px;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px;font:500 14.5px/1.65 "IBM Plex Mono",monospace;overflow-x:auto;color:var(--ink);white-space:pre}
.vq pre mark{background:var(--penbg);color:var(--pen);border-radius:6px;padding:1px 8px;font-weight:700}
.vq.ok pre mark{background:var(--greenbg);color:var(--ink)}
.vr2{display:flex;gap:8px}
.vr2 input{flex:1;font:500 17px "IBM Plex Mono",monospace;padding:11px 12px;border-radius:12px;border:2px solid var(--line);background:var(--card);color:var(--ink)}
.vr2 input:focus{outline:none;border-color:var(--green)}
.vr2 button,.vshow{font:800 16px inherit;font-family:inherit;border:0;border-radius:12px;padding:0 18px;min-height:48px;background:var(--btn);color:#fff;cursor:pointer}
.vshow{background:none;color:var(--mute);font-weight:700;font-size:14px;padding:0;min-height:40px;text-decoration:underline}
.vfb{margin:10px 0 0;padding:10px 12px;border-radius:12px;font-size:15.5px;display:none;color:var(--ink)}
.vfb.g{display:block;background:var(--greenbg)}.vfb.r{display:block;background:var(--penbg)}
.vfb b{font-weight:800}.vfb code{font:500 15px "IBM Plex Mono",monospace}
.vbar{position:sticky;top:0;z-index:5;background:var(--bg);padding:8px 0;font-weight:800;display:flex;gap:10px;align-items:center}
.vbar span{flex:1;height:8px;border-radius:9px;background:var(--line);overflow:hidden}.vbar span i{display:block;height:100%;background:var(--btn);width:0}
</style>
<div class="tip"><b>이렇게 풀어요</b> ${o.how}</div>
<div class="vbar"><b id="vcnt">0 / ${V.length}</b><span><i id="vfill"></i></span></div>
${V.map(([t, ask, code], i) => `<section class="vq" id="q${i + 1}" data-i="${i}"><h3><i>${i + 1}</i>${esc(t)}<em>해결</em></h3><p>${esc(ask)}</p><pre>${esc(code).replace(/____/g, '<mark>____</mark>')}</pre><div class="vr2"><input type="text" aria-label="${i + 1}번 빈칸에 들어갈 말" placeholder="빈칸에 들어갈 말" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"><button type="button">채점</button></div><div class="vfb" role="status"></div><button type="button" class="vshow">정답 보기</button></section>`).join('\n')}
<div class="tip"><b>참고</b> ${o.note}</div>
<script>
(function(){var V=${JSON.stringify(V.map(v => [v[3], v[4]]))},KEY='${o.key}',st={};try{st=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
var norm=function(s){return String(s).replace(/\\s+/g,'').replace(/[−–]/g,'-').toLowerCase()},esc=function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')};
function bar(){var n=0;for(var k in st)if(st[k])n++;document.getElementById('vcnt').textContent=n+' / '+V.length;document.getElementById('vfill').style.width=(n/V.length*100)+'%'}
function done(q,i){q.classList.add('ok');q.querySelectorAll('mark').forEach(function(m){m.textContent=V[i][0][0]})}
document.querySelectorAll('.vq').forEach(function(q){var i=+q.dataset.i,inp=q.querySelector('input'),fb=q.querySelector('.vfb');
  if(st[i])done(q,i);
  function check(){var v=norm(inp.value);if(!v){fb.className='vfb r';fb.innerHTML='빈칸에 들어갈 말을 먼저 입력해 주세요.';return}
    if(V[i][0].some(function(a){return norm(a)===v})){fb.className='vfb g';fb.innerHTML='<b>정답이에요!</b> '+esc(V[i][1]);st[i]=1;try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}done(q,i);bar()}
    else{fb.className='vfb r';fb.innerHTML='<b>아직 아니에요.</b> 철자를 다시 확인하거나 정답 보기를 눌러 보세요.'}}
  q.querySelector('.vr2 button').addEventListener('click',check);inp.addEventListener('keydown',function(e){if(e.key==='Enter')check()});
  q.querySelector('.vshow').addEventListener('click',function(){fb.className='vfb g';fb.innerHTML='<b>정답</b> <code>'+esc(V[i][0][0])+'</code><br>'+esc(V[i][1])})});
bar()})();
</script>${o.metric ? `
<script src="/day.js"></script>
<script>
/* 측정: 이름 앞에 ${o.metric}- (함수 실기와 따로 봄). ref 꼬리는 day.js가 붙인다 */
(function(){var M=window.KHMetric;if(!M)return;var P='${o.metric}',mo=function(n,sc){try{M.once(n,sc)}catch(e){}};
try{if(!sessionStorage.getItem('kh-s-'+P+'-open')){sessionStorage.setItem('kh-s-'+P+'-open','1');M.count(P+'-open')}}catch(e){}
document.querySelectorAll('.vq').forEach(function(q){var i=+q.dataset.i+1,inp=q.querySelector('input'),was=q.classList.contains('ok');
  inp.addEventListener('pointerdown',function(){mo(P+'-first-tap')});inp.addEventListener('focus',function(){mo(P+'-first-tap')});
  var g=function(){if(!inp.value.trim())return;mo(P+'-first-grade');try{M.firstGrade()}catch(e){}setTimeout(function(){if(!was&&q.classList.contains('ok')){mo(P+'-solved',i);mo(P+'-active-'+M.isoWeek(new Date()))}},0)};
  q.querySelector('.vr2 button').addEventListener('click',g);inp.addEventListener('keydown',function(e){if(e.key==='Enter')g()})})})();
</script>` : ''}`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '실기', item: SITE + '/silgi/' }, { '@type': 'ListItem', position: 3, name: o.h1, item: url }] };
  return shell({ title: o.title(V.length), desc: o.desc(V.length), url, h1: o.h1, lead: o.lead(V.length),
    crumbs: crumb(['홈', '/'], ['실기', '/silgi/'], [o.crumb]), body: b, ld });
}

const vbaPage = () => quizPage(require('./vba.js'), { path: '/silgi/vba/', key: 'khvba.v1', h1: 'VBA 프로시저 빈칸 채우기', crumb: 'VBA 프로시저',
  how: '코드의 빨간 빈칸에 들어갈 말을 입력하고 채점을 눌러요. 대소문자와 띄어쓰기 개수는 달라도 정답으로 봐요. 실제 시험의 "기타작업 - 프로시저" 유형을 손으로 익히는 연습이에요.',
  note: '모두 새로 만든 연습 문제예요. 컨트롤 이름(cmb부서, txt이름 등)과 셀 위치는 시험마다 달라지니, 낱말을 외우기보다 "어떤 일을 할 때 어떤 낱말을 쓰는지"를 익혀 두세요. 차트·매크로 기록·피벗 테이블은 엑셀에서 직접 눌러 보며 연습해야 해요.',
  title: n => `컴활 1급 실기 VBA 프로시저 빈칸 채우기 ${n}문제 (무료) | 셀코치`,
  desc: n => `컴활 1급 실기 기타작업의 프로시저 유형을 빈칸 채우기로 연습합니다. 폼 띄우기(Show), 콤보 상자(RowSource, AddItem), 입력행(CurrentRegion), Cells, Val, Format, 이벤트 프로시저까지 ${n}문제, 바로 채점.`,
  lead: n => `기타작업 프로시저에 자주 쓰이는 낱말 ${n}개를 직접 입력하며 익혀요. 폰에서도 풀 수 있어요.` });
const sqlPage = () => quizPage(require('./sql.js'), { path: '/silgi/sql/', key: 'khsql.v1', h1: '액세스 쿼리(SQL) 빈칸 채우기', crumb: '액세스 쿼리',
  how: 'SQL 문의 빨간 빈칸에 들어갈 말을 입력하고 채점을 눌러요. 대소문자와 띄어쓰기 개수는 달라도 정답으로 봐요. 필기 3과목(데이터베이스)의 SQL 문제와 실기 액세스의 쿼리 작성에 모두 쓰이는 내용이에요. 쿼리 종류부터 헷갈리면 <a href="/guide/access-query/">액세스 쿼리 종류별 가이드</a>를 먼저 보세요.',
  note: '모두 새로 만든 연습 문제예요. 테이블과 필드 이름은 시험마다 달라져요. 실기에서는 쿼리 디자인 화면에서 만드는 경우가 많지만, 조건식과 SQL 낱말의 뜻을 알아야 디자인 화면의 "조건", "정렬", "요약" 칸도 채울 수 있어요. 폼·보고서 만들기는 액세스에서 직접 연습해야 해요.',
  title: n => `컴활 1급 액세스 쿼리(SQL) 빈칸 채우기 ${n}문제 (무료) | 셀코치`,
  desc: n => `컴활 1급 필기 3과목과 실기 액세스에 나오는 SQL을 빈칸 채우기로 연습합니다. SELECT, WHERE, ORDER BY, GROUP BY, HAVING, Like, Between, In, UPDATE, DELETE, INSERT, INNER JOIN까지 ${n}문제, 바로 채점.`,
  lead: n => `쿼리에 쓰이는 SQL 낱말과 조건식 ${n}개를 직접 입력하며 익혀요. 폰에서도 풀 수 있어요.` });

const accessPage = () => quizPage(require('./access.js'), { path: '/silgi/access/', key: 'khacc.v1', metric: 'access', h1: '액세스 속성·식 빈칸 채우기', crumb: '액세스 속성·식',
  how: '속성 시트와 식의 빨간 빈칸에 들어갈 말을 입력하고 채점을 눌러요. 대소문자와 띄어쓰기 개수는 달라도 정답으로 봐요. 실기 액세스의 테이블 속성, 폼·보고서 속성, 컨트롤 원본 식, 매크로와 이벤트 프로시저에서 직접 입력하는 값을 익히는 연습이에요. 쿼리 SQL은 <a href="/silgi/sql/">액세스 쿼리 빈칸 채우기</a>에 따로 있어요.',
  note: '모두 새로 만든 연습 문제예요. 테이블·폼·컨트롤 이름은 시험마다 달라지니, 속성 이름과 식의 모양을 익혀 두세요. 디자인 보기에서 컨트롤을 놓고 크기를 맞추는 일은 액세스에서 직접 눌러 보며 연습해야 해요.',
  title: n => `컴활 1급 실기 액세스 속성·식 빈칸 채우기 ${n}문제 (무료) | 셀코치`,
  desc: n => `컴활 1급 실기 액세스에서 직접 입력하는 값을 빈칸 채우기로 연습합니다. 유효성 검사 규칙, 입력 마스크, 레코드 원본, 컨트롤 원본, IIf, DLookUp, Format, 누적 합계, OpenReport, Forms!, FilterOn까지 ${n}문제, 바로 채점.`,
  lead: n => `테이블·폼·보고서 속성과 식 ${n}개를 직접 입력하며 익혀요. 폰에서도 풀 수 있어요.` });

// ---- 쓰기 ----
const outDir = path.join(ROOT, 'hamsu');
let n = 0;
for (const g of G) {
  const d = path.join(outDir, g.slug); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'index.html'), page(g)); n++;
}
fs.writeFileSync(path.join(outDir, 'index.html'), indexPage());
fs.mkdirSync(path.join(outDir, 'cheatsheet'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'cheatsheet', 'index.html'), cheatPage());
const map = {}; G.forEach(g => g.fns.forEach(f => { map[f] = g.slug; }));
fs.writeFileSync(path.join(outDir, 'map.js'), '/* build.js가 만든 파일: 함수 이름 → 함수 사전 주소 */\nwindow.KHHamsu = ' + JSON.stringify(map) + ';\n');
fs.mkdirSync(path.join(ROOT, 'guide', '2027'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', '2027', 'index.html'), guide2027());
fs.mkdirSync(path.join(ROOT, 'guide', 'ai'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'ai', 'index.html'), guideAI());
fs.mkdirSync(path.join(ROOT, 'guide', 'win11'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'win11', 'index.html'), guideWin11());
fs.mkdirSync(path.join(ROOT, 'guide', 'silgi'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'silgi', 'index.html'), guideExcel());
fs.mkdirSync(path.join(ROOT, 'silgi', 'vba'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'silgi', 'vba', 'index.html'), vbaPage());
fs.mkdirSync(path.join(ROOT, 'silgi', 'sql'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'silgi', 'sql', 'index.html'), sqlPage());
fs.mkdirSync(path.join(ROOT, 'silgi', 'access'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'silgi', 'access', 'index.html'), accessPage());
fs.mkdirSync(path.join(ROOT, 'guide', 'pilgi'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'pilgi', 'index.html'), conceptHub());
fs.mkdirSync(path.join(ROOT, 'guide', 'tier'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'tier', 'index.html'), tierPage());
fs.mkdirSync(path.join(ROOT, 'guide', 'faq'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'faq', 'index.html'), faqPage());
fs.mkdirSync(path.join(ROOT, 'guide', 'start'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'start', 'index.html'), startPage());
fs.mkdirSync(path.join(ROOT, 'guide', 'pair'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'guide', 'pair', 'index.html'), pairPage());
fs.writeFileSync(path.join(ROOT, 'guide', 'index.html'), stuckHub());
const GD = require('./guides.js')({ shell, crumb, esc, SITE });
[['access-query', GD.accessQueryPage], ['array-formula', GD.arrayFormulaPage], ['format-m-mm', GD.formatPage]].forEach(([d, f]) => { fs.mkdirSync(path.join(ROOT, 'guide', d), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'guide', d, 'index.html'), f()); });
ERR.forEach(e => { fs.mkdirSync(path.join(ROOT, 'guide', 'error', e[0]), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'guide', 'error', e[0], 'index.html'), errPage(e)); });
fs.writeFileSync(path.join(ROOT, 'guide', 'error', 'index.html'), errHub());
VS.forEach(v => { fs.mkdirSync(path.join(ROOT, 'guide', 'vs', v[0]), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'guide', 'vs', v[0], 'index.html'), vsPage(v)); });
fs.writeFileSync(path.join(ROOT, 'guide', 'vs', 'index.html'), vsHub());
CONCEPT.forEach(c => { fs.mkdirSync(path.join(ROOT, 'guide', 'pilgi', String(c[0])), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'guide', 'pilgi', String(c[0]), 'index.html'), conceptPage(c[0])); });
const pDir = path.join(ROOT, 'silgi', 'p'); fs.mkdirSync(pDir, { recursive: true });
fs.writeFileSync(path.join(pDir, 'index.html'), probIndex());
PS.forEach((p, i) => { const d = path.join(pDir, String(i + 1)); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), probPage(p, i)); });
// sitemap lastmod: 페이지 파일(과 그 페이지가 읽는 데이터)의 마지막 커밋 날짜. 커밋 안 된 변경이 있으면 오늘, git이 없으면 오늘
const LASTMOD_DEPS = { '/silgi/': ['problems.js'], '/silgi/set/1/': ['silgi/set/set1.js', 'silgi/set/vba.js'], '/pilgi/': ['pilgi/bank.js', 'pilgi/ox.js'] };
function lastmod(u) {
  const files = [path.join(u.slice(1), 'index.html'), ...(LASTMOD_DEPS[u] || [])].filter(f => fs.existsSync(path.join(ROOT, f)));
  try {
    const { execFileSync } = require('child_process'), git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (git(['status', '--porcelain', '--', ...files])) return TODAY;
    return git(['log', '-1', '--format=%cs', '--', ...files]) || TODAY;
  } catch (e) { return TODAY; }
}
const urls = ['/', '/silgi/', '/silgi/p/', '/silgi/set/1/', '/silgi/vba/', '/silgi/sql/', '/silgi/access/', '/pilgi/', '/guide/2027/', '/guide/ai/', '/guide/win11/', '/guide/silgi/', '/guide/tier/', '/guide/faq/', '/guide/start/', '/guide/pair/', '/guide/access-query/', '/guide/array-formula/', '/guide/format-m-mm/', '/guide/margin/', '/guide/', '/guide/vs/', ...VS.map(v => `/guide/vs/${v[0]}/`), '/guide/error/', ...ERR.map(e => `/guide/error/${e[0]}/`), '/guide/pilgi/', '/guide/pilgi/1/', '/guide/pilgi/2/', '/guide/pilgi/3/', '/hamsu/', '/hamsu/cheatsheet/', ...G.map(g => `/hamsu/${g.slug}/`), ...PS.map((p, i) => `/silgi/p/${i + 1}/`)];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${lastmod(u)}</lastmod></url>`).join('\n') + '\n</urlset>\n');
console.log(`문제 페이지 ${PS.length}개, 함수 페이지 ${n}개, 목록 1개, map.js, sitemap.xml(${urls.length}개 주소)`);
