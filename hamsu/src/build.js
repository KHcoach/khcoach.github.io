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
const SITE = 'https://khcoach.github.io';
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

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#eef8f1,#0c1410);--card:light-dark(#ffffff,#16201a);--ink:light-dark(#17211b,#e3ece6);--mute:light-dark(#5d6b62,#a3b4aa);--green:light-dark(#107c41,#4cc98b);--btn:#0f8443;--greenbg:light-dark(#e3f6ea,#173a29);--pen:light-dark(#d23a2a,#ff7a66);--penbg:light-dark(#ffecec,#3a1b17);--line:light-dark(#e1eae4,#2a3830);--head:light-dark(#f3f8f5,#1c2822);--soft:light-dark(#f7fbf8,#131d17);--shadow:0 4px 16px light-dark(rgba(23,33,27,.06),rgba(0,0,0,.35))}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16.5px/1.7 "Pretendard Variable",Pretendard,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:clip;word-break:keep-all}
a{color:var(--green)}
.top{color:var(--ink);padding:14px max(5vw,16px) 6px}
.in{max-width:860px;margin:0 auto}
.crumb{display:flex;gap:6px;flex-wrap:wrap;font-size:14px;align-items:center;min-height:40px}
.crumb a{color:var(--green);font-weight:700;text-decoration:none}.crumb span{color:var(--mute)}
h1{font-size:clamp(30px,6vw,44px);line-height:1.15;letter-spacing:-.035em;font-weight:800;margin:10px 0 8px;overflow-wrap:anywhere}
.top p{margin:0;font-size:17px;color:var(--mute);max-width:40em}
main{max-width:860px;margin:0 auto;padding:8px max(5vw,16px) 24px}
h2{font-size:22px;line-height:1.25;margin:34px 0 12px;font-weight:800;letter-spacing:-.03em}
.mono,code,.syn,.fx{font-family:"IBM Plex Mono",ui-monospace,monospace}
.syn{background:var(--card);border-left:5px solid var(--green);border-radius:16px;padding:14px 16px;font-size:15.5px;font-weight:500;overflow-wrap:anywhere;box-shadow:var(--shadow)}
.args{width:100%;border-collapse:collapse;margin-top:12px;font-size:15.5px}
.args th,.args td{border-bottom:1px solid var(--line);padding:9px 8px;text-align:left;vertical-align:top}
.args th{white-space:nowrap;color:var(--green);font-weight:700;width:1%}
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
.tip b{color:var(--green)}
.go{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr))}
.go a{display:flex;gap:10px;align-items:center;border-radius:16px;padding:12px 14px;text-decoration:none;color:var(--ink);min-height:60px;background:var(--card);box-shadow:var(--shadow);transition:transform .15s}
.go a:hover{transform:translateY(-2px)}
.go .no{flex:none;width:36px;height:36px;border-radius:12px;background:var(--btn);color:#fff;display:grid;place-items:center;font-weight:800;font-size:14px}
.go small{display:block;color:var(--mute);font-size:13px}
.rel{display:flex;flex-wrap:wrap;gap:8px}
.rel a{background:var(--card);box-shadow:var(--shadow);border-radius:999px;padding:6px 16px;text-decoration:none;font-weight:700;font-size:14.5px;min-height:40px;display:inline-flex;align-items:center}
.cta{margin-top:36px;background:linear-gradient(135deg,#0f8443,#0b7360);color:#fff;border-radius:24px;padding:22px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;box-shadow:0 10px 24px rgba(15,132,67,.25)}
.cta p{margin:0;font-size:17px;font-weight:700}
.cta a{background:#fff;color:#0b6e3a;border-radius:14px;padding:0 18px;min-height:48px;display:inline-flex;align-items:center;font-weight:800;text-decoration:none}
.cat{margin-top:26px}.cat h2{margin:0 0 10px;font-size:19px}
.list{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))}
.list a{display:block;border-radius:18px;padding:14px 16px;text-decoration:none;color:var(--ink);background:var(--card);box-shadow:var(--shadow);transition:transform .15s}
.list a:hover{transform:translateY(-2px)}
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
.cs dl{margin:0}.cs dt{font:500 13.5px/1.45 "IBM Plex Mono",ui-monospace,monospace;margin-top:8px;overflow-wrap:anywhere}.cs dt a{color:var(--ink);text-decoration:none}.cs dt a b{color:var(--green)}
.cs dd{margin:1px 0 0;color:var(--mute);font-size:13.5px;line-height:1.5}
@media print{@page{size:A4;margin:10mm}:root{color-scheme:light}body{background:#fff;font-size:11px}.top{padding:0}.top p,.crumb,.cs-bar,.cta,footer,.noprint{display:none}h1{font-size:20px;margin:0 0 6px}main{padding:0;max-width:none}.cs{columns:2;column-gap:8mm}.cs section{box-shadow:none;border:1px solid #cfd8d2;border-radius:6px;padding:6px 8px;margin:0 0 6px}.cs dt{font-size:11.5px;margin-top:6px}.cs dd{font-size:10.5px}.cs h2{font-size:13.5px;margin:0 0 2px}}
@media(max-width:600px){.args th{white-space:normal;width:6.5em}}`;

function shell({ title, desc, url, h1, lead, crumbs, body, ld, noCta }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="컴활코치">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#eef8f1" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0c1410" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="컴활코치">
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
<footer>문제와 예제는 모두 새로 만든 연습용이며 기출 복원이 아니에요. 정확한 출제 기준은 대한상공회의소 자격평가사업단 공지를 확인하세요.</footer>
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
  const title = `${g.name} 함수 사용법 · 컴활 1급 실기 | 컴활코치`;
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
  return shell({ title: '컴활 1급 실기 함수 사전 · 형식과 예제, 자주 틀리는 실수 | 컴활코치',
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
  return shell({ title: `컴활 1급 실기 함수 한 장 정리 (${G.length}개, 인쇄용) | 컴활코치`,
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
  return shell({ title: `${p.title} | 컴활 1급 실기 ${N}번${p.need.length ? ` (${p.need.join('·')})` : ''} | 컴활코치`,
    desc: `컴활 1급 실기 연습 ${N}번. ${p.ask} 힌트와 정답 수식, 해설, 바로 채점.`, url,
    h1: `${N}번 · ${p.title}`, lead: `컴활 1급 실기 ${kind} 연습 문제 · ${[p.level, ...p.need].join(' · ')}`,
    crumbs: crumb(['홈', '/'], ['실기 문제', '/silgi/p/'], [`${N}번`]), body: b, ld, noCta: true });
}
function probIndex() {
  const url = `${SITE}/silgi/p/`;
  const b = '<div class="go">' + PS.map((p, i) => `<a href="/silgi/p/${i + 1}/"><span class="no">${i + 1}</span><span>${esc(p.title)}<small>${esc([p.level, ...p.need].join(' · '))}</small></span></a>`).join('') + '</div>';
  return shell({ title: `컴활 1급 실기 함수 연습 문제 ${PS.length}개 | 컴활코치`, desc: `VLOOKUP, SUMIFS, INDEX·MATCH, 배열 수식, 조건부 서식, 고급 필터까지 컴활 1급 실기 연습 문제 ${PS.length}개. 힌트·정답·해설과 바로 채점.`,
    url, h1: `실기 연습 문제 ${PS.length}개`, lead: '문제를 고르면 힌트와 해설을 볼 수 있고, 직접 풀면 바로 채점해 줘요.',
    crumbs: crumb(['홈', '/'], ['실기 문제']), body: b,
    ld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '실기 문제', item: url }] } });
}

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
const pDir = path.join(ROOT, 'silgi', 'p'); fs.mkdirSync(pDir, { recursive: true });
fs.writeFileSync(path.join(pDir, 'index.html'), probIndex());
PS.forEach((p, i) => { const d = path.join(pDir, String(i + 1)); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), probPage(p, i)); });
const urls = ['/', '/silgi/', '/silgi/p/', '/pilgi/', '/hamsu/', '/hamsu/cheatsheet/', ...G.map(g => `/hamsu/${g.slug}/`), ...PS.map((p, i) => `/silgi/p/${i + 1}/`)];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n') + '\n</urlset>\n');
console.log(`문제 페이지 ${PS.length}개, 함수 페이지 ${n}개, 목록 1개, map.js, sitemap.xml(${urls.length}개 주소)`);
