const K=require('../engine.js');const {problems}=require('../problems.js');
function rng(t){const [a,b]=t.split(':');const p=s=>{const m=/([A-Z]+)(\d+)/.exec(s);return{r:+m[2]-1,c:K.colToNum(m[1])}};const A=p(a),B=b?p(b):A;return{r1:A.r,c1:A.c,r2:B.r,c2:B.c}}
const expect={weighted:[70.2,71.2,89.6,60.4,72.8,89.8,66,55.2],pass:['합격','불합격','합격','불합격','합격','합격','불합격','불합격'],grade:['C','D','A','D','C','B','D','F'],bonus:[67,82,91,60,77,91,70,64],medal:['동','','금','','','은','',''],'count-unit':['2명','2명','1명'],'top-name':['강하람'],bar:['■■■■■■','■■■■■■■■','■■■■■■■■','■■■■■','■■■■■■■','■■■■■■■■■','■■■■■■■','■■■■■■'],'return-day':['수요일','월요일','목요일','금요일','화요일','일요일'],'sum-if':[223,218,149],'max-if':[88,82,91],'count-both':[3,1,1],'avg-2d':[60,78,92,55,45,71,88,64,'-'],davg:[76.5],
'savings-fv':[[400000,18,.05],[300000,18,.045],[550000,12,.05],[200000,18,.04],[400000,12,.055],[550000,18,.05]].map(([p,n,y])=>{const r=y/12;return Math.round(p*((1+r)**n-1)/r)}),
'goal-pmt':[[3e6,12,.04],[2e6,10,.035],[5e6,18,.05],[6e5,6,.03],[8e6,18,.05]].map(([f,n,y])=>{const r=y/12;return Math.ceil(f*r/((1+r)**n-1))}),
'code-month':['12월','1월','2월','12월','3월','1월'],'code-region':['서울','부산','서울','대전','부산','서울'],
'code-date':['2026-12-07','2027-01-12','2027-02-03','2026-12-21','2027-03-05','2027-01-18'].map(K.D),
sumproduct:[230,171,152],avgifs:[85,58,64],'above-avg':[4],'large-if':[70,74,58],'index-match2':['박지호','이서준','최민재'],
hlookup:[2,1,3,2,3,1,1,2],ifs:['노력','보통','보통','노력','보통','우수','보통','노력'],'dcounta-or':[2],'or-array':[1,0,1],
'avgif-text':['77점','57점','76점'],'wild-count':[1,0,1],workday:['2026-12-29','2027-01-12','2027-01-22','2027-02-09'].map(K.D),eomonth:['2028-03-31','2028-01-31','2027-12-31','2027-07-31'].map(K.D),'mask-phone':['010-****-7730','010-****-0148','010-****-6621','010-****-2086'],'rank-group':[3,1,1,2,2,1,2,3],
'vlookup-pay':[45000,30000,60000,45000,60000,30000,30000,45000],'vlookup-iferror':[20000,10000,'해당없음',20000,'해당없음',10000,10000,20000],'sumif-unit':[223,218,149],'sumifs-cross':[70,65,88,82,62,74,91,58,0],
'countifs-cross':[1,1,1,1,1,1,1,1,0],'index-2d':[20,12,30,24,32,14,10,22],'avg-if-rank':[67.7,62.3,81.5],
'text-day':['월요일','목요일','화요일','토요일','월요일'],'date-discharge':['2027-09-02','2027-11-14','2028-01-21','2028-03-05','2028-05-30'].map(K.D),'count-if-array':[2,2,1],
'email-id':['doyun92','sj.lee','jiho_park','mj7','woojin.jung'],'rank-asc':['5위','2위','7위','1위','6위','2위','4위'],'gender-mod':['남','남','여','여','남','여'],
'phone-clean':['01000001234','01000005678','020009012','0310003456','01000007890'],'if-and-grade':['우수','합격','합격','재시험','우수','재시험','합격'],'point-rounddown':[700,2940,380,7300,380,1190],
'xlookup-left':['마우스','헤드셋','키보드','충전기','마우스','키보드'],'xlookup-notfound':[32000,'미등록',54000,21000,'미등록',18000],
'ifs-grade':['A','C','B','D','A','C'],'switch-dept':['영업','개발','마케팅','기타','영업','개발'],'choose-rank':['실버','골드','브론즈','골드','브론즈','실버'],
'rank-basic':[4,1,7,3,6,2,8,5],'countif-concat':[2,4,6],'iferror-rate':[0.8,1.25,'목표없음',0.75,'목표없음',1],
'vlookup-approx':['B','A','F','C','C','A'],'sumifs-score':[153,74,91],'sumifs-rank':[65,62,58],
'days-late':[0,600,0,1400,0,1000],'quotient-time':['2시간 15분','1시간 30분','0시간 45분','3시간 20분','1시간 0분','5시간 5분'],'upper-proper':['KIM Doyun','LEE Seojun','PARK Jiho','CHOI Minjae','JUNG Harin','HAN Yujin'],'blank-array':[1,2,1],
'search-set':[22500,12000,27000,18000,45000,15000],'offset-sum':[383,313,455,260],'concat-fixed':['노트북 2개: 2,500,000원','모니터 3개: 867,000원','키보드 10개: 455,000원','마우스 15개: 283,500원','웹캠 4개: 268,000원'],'dsum-dcount':[61.5],'left-if':['본사','지사','본사','지사','지사','본사'],'round-avg':[82,69,87.7,62.3,79,93],
'cf-high':[0,1,1,0,0,1,0,0],'cf-and':[1,0,1,0,0,0,0,0],'cf-avg':[1,0,1,0,1,1,0,0],'cf-even':[1,0,1,0,1,0,1,0],'cf-or':[0,0,1,0,1,0,1,0],'cf-gap':[0,1,0,0,0,0,0,0],'af-and':[0,0,1,0,1,1,0,0],'af-or':[1,0,1,0,1,0,1,0],'af-sum':[0,0,1,0,0,1,0,0],'af-avg':[0,1,1,0,1,1,0,0],'af-maxmin':[0,0,1,1,0,0,0,0]};
const truthy=v=>v===true||(typeof v==='number'&&v!==0);
let fail=0;
for(const p of problems){const t=rng(p.target);const ast=K.parse(p.solution);const out=[];
 for(let r=t.r1;r<=t.r2;r++)for(let c=t.c1;c<=t.c2;c++){out.push(K.evaluate(ast,p.data,{row:t.r1,col:t.c1,dr:r-t.r1,dc:c-t.c1}).value)}
 if(p.kind==='af'){const rows=[];for(let r=t.r1;r<=t.r2;r++)rows.push(truthy(K.evaluate(ast,p.data,{row:t.r1,col:t.c1,dr:r-t.r1,dc:0}).value)?1:0);out.length=0;out.push(...rows)}else if(p.kind==='cf'){const rows=[];for(let r=t.r1;r<=t.r2;r++){const vals=[];for(let c=t.c1;c<=t.c2;c++)vals.push(truthy(K.evaluate(ast,p.data,{row:t.r1,col:t.c1,dr:r-t.r1,dc:c-t.c1}).value));rows.push(vals.every(x=>x===vals[0])?(vals[0]?1:0):'mixed')}out.length=0;out.push(...rows)}
 const e=expect[p.id];const ok=e&&e.length===out.length&&e.every((x,i)=>K.same(x,out[i]));
 if(!ok){fail++;console.log('FAIL',p.id,JSON.stringify(out.map(v=>K.isErr(v)?v.code:v)))} else console.log('ok',p.id);
 for(const n of p.need) if(!K.functions.includes(n)) console.log('missing fn',n);
}
console.log(fail?fail+' FAILED':'ALL PASS', problems.length,'problems');
