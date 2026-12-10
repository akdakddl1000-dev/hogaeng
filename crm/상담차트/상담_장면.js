/* ================= 상담 (새 판 · 7장면 진맥) =================
   2026-12-08 · 근거 docs/상담차트_새판_설계.md
   - 칸을 채우는 표가 아니라 장면을 차례로 넘기며 손님과 대화하는 흐름. 앞 답에 따라 다음 질문이 바뀜
   - 요금제는 3사 242개(data/carriers.json)에서 고르면 월 요금·데이터·선택약정 할인이 채워짐
   - 저장은 v2와 같음(가족 · 가족구성원 · 상담기록). 화면 값 전체는 상담 내용(전체) JSON에 들어가고 ver = "진맥 v1"
   - 숫자는 이 코드가 표에서 고르기만 함. 사용량에 맞는 요금제 안내는 「참고」이고 정확한 계산은 참셈 진단
*/
var O={topic:['휴대폰','인터넷·TV','둘 다'],via:['지나가다','지인 소개','검색·블로그','당근·SNS','재방문'],
house:['혼자 볼게요','가족 것까지 (대신 왔어요)','가족이 같이 왔어요'],
caps:['요금제·청구 화면','약정·할인 정보 화면','해지하면 내는 돈 화면'],
phonePlan:['새 폰으로 바꿀래요','지금 폰 그대로 쓸래요','아직 모르겠어요'],
months:['24개월','36개월','한 번에','상관없어요'],insure:['폰 보험 들 생각 있음','안 들어요'],cond:['깨끗함','보통','파손·고장'],
type:['번호이동','기기변경','신규','유심 단독'],toCarrier:['SKT','KT','LG U+','알뜰폰'],
netHave:['집에 있음','놓을 생각 있음','가족 집에 있음','없음'],
netCarrier:['SKB','KT','LG U+','케이블·기타'],speed:['100M','200M','500M','1G','2.5G 이상','모름'],tvCount:['TV 없음','1대','2대','3대 이상'],netAge:['가입한 지 1년 안 됨','1년 넘음','모름'],netOwner:['본인 명의','가족 명의','모름'],
netExtra:['집전화','공유기 따로','홈CCTV·IoT'],netQuit:['최근 1년 안에 해지한 적 있음','없음'],
netUse:['식구가 많이 씀','게임','재택·화상회의','TV 많이 봄','와이파이만 조금'],move:['이사 계획 없음','1년 안에 이사','모름'],
when:['오늘 꼭 (쓰던 폰 고장 등)','이번 달 안에','기다려도 돼요'],
need:['매장·대리점 도움 필요','통화 품질·속도 걱정','멤버십 실제로 씀','사업자 명의 회선 있음'],
otts:['넷플릭스','티빙','유튜브 프리미엄','디즈니+','쿠팡플레이','없음'],
card:['매달 카드 쓰는 금액 있음','카드 실적 없음·모름'],
stage:['상담만 (처방전)','가입 (가입안내서)'],support:['공통지원금','선택약정 25%','아직 미정'],
prepay:['없음','고객이 냄','매장이 냄 (매장지원)'],result:['진행 중','가입함','보류 (다시 연락)','안 함']};
var MULTI={caps:1,netExtra:1,netUse:1,need:1,otts:1};
var PO={carrier:['SKT','KT','LG U+','알뜰폰'],age:['19세 이하','20~34세','35~64세','65세 이상'],
contract:['선택약정','공시지원금','무약정','모름'],owner:['본인 명의','다른 가족 명의','모름'],
welfare:['복지할인 받음','안 받음','모름'],phonePlan:['새 폰으로 바꿀래요','지금 폰 그대로 쓸래요','아직 모르겠어요'],months:['24개월','36개월','한 번에','상관없어요'],insure:['폰 보험 들 생각 있음','안 들어요'],cond:['깨끗함','보통','파손·고장'],moveP:['이번에 같이 바꿀 수 있음','이번엔 안 됨','모름'],useq:['3','10','30','70','100']};
/* 가족 화면이 같이 씀 (시트 칸과 1:1) */
var PF=[['name','이름'],['rel','관계'],['phone','연락처'],['carrier','통신사'],['plan','요금제 이름'],['bill','한 달 청구액 (원)'],['use','평균 데이터 사용 (GB)'],['device','기종 · 용량'],['end','약정·할부 끝 (대략)'],['combo','결합 (화면 그대로)'],['welfare','복지할인']];
var SC=[['who','누구 상담인가요'],['now','지금 쓰는 것'],['use','얼마나 쓰세요'],['phone','폰은 어떻게'],['net','집 인터넷·TV'],['need','손님 사정'],['go','진행 · 결과']];
var C={},P=[];

/* ---------- 요금제 (carriers.json에서 만든 PLANS) ---------- */
function ckey(c){c=String(c||'');return /^SK/.test(c)?'sk':/^KT/.test(c)?'kt':/^LG/.test(c)?'lg':''}
function planLabel(x){return x.n+' · '+x.g}
function findPlan(p){var k=ckey(p.carrier);if(!k||!p.plan)return null;var v=String(p.plan).trim();return PLANS.p[k].filter(function(x){return planLabel(x)===v})[0]||PLANS.p[k].filter(function(x){return x.n===v})[0]||null}
function floorOf(carrier,net){var c=PLANS.floor[{sk:'SKT',kt:'KT',lg:'LG'}[ckey(carrier)]];return c?c[net]:null}
function planInfo(p){var x=findPlan(p);if(!x)return p.plan&&ckey(p.carrier)?'목록에 없는 요금제입니다 — 이름을 화면 그대로 적어 두면 됩니다.':'';
  return x.net+' · 월 '+won(x.f)+' · 데이터 '+x.d+(x.s?' · 선택약정 25% 할인 '+won(x.s):'')}
/* 나이대 → 요금제 묶음 (청소년·청년·시니어 요금제가 따로 있음) */
var AGE_RE={'19세 이하':/청소년|스쿨|어린이|키즈/,'20~34세':/청년|유쓰|Y덤|Y군인/,'65세 이상':/시니어|65|어르신|75/};
function groupFor(p,k){var cur=findPlan(p);if(cur&&!(p.age&&AGE_RE[p.age]&&!AGE_RE[p.age].test(cur.g)))return cur.g;
  var re=AGE_RE[p.age];if(re){var g=PLANS.p[k].filter(function(x){return re.test(x.g)&&x.net==='5G'})[0]||PLANS.p[k].filter(function(x){return re.test(x.g)})[0];if(g)return g.g}
  var a=PLANS.p[k].filter(function(x){return /성인/.test(x.g)&&x.net==='5G'})[0];return a?a.g:null}
/* 사용량에 맞는 가장 싼 요금제 (그 사람 나이 묶음 · 하한 이상) — 참고용 한 줄 */
function sugg(p){
  var k=ckey(p.carrier),u=Number(digits(p.use));if(!k||!digits(p.use))return '';
  var cur=findPlan(p),g=groupFor(p,k);
  var c=PLANS.p[k].filter(function(x){return x.g===g&&(x.u||x.gb>=u)&&x.f>=(floorOf(p.carrier,x.net)||0)}).sort(function(a,b){return a.f-b.f})[0];
  if(!c)return '';
  if(cur&&c.f>=cur.f)return '지금 요금제가 이 사용량에 맞는 가장 싼 쪽입니다.';
  return '한 달 '+u+'GB면 「'+c.n+'」('+c.g+', 월 '+won(c.f)+', '+c.d+')로도 충분합니다'+(cur?' — 지금보다 월 '+won(cur.f-c.f)+' 적음':'')+'. (참고 · 정확한 건 참셈 진단)';
}
/* 유선: 표 기준 요금 (레인보우 유선 손님 요금표 · 할인·결합 전 정가, TV 1대 기준) — 참고 */
function wkey(c){return c==='SKB'?'SK':c==='KT'?'KT':c==='LG U+'?'LG':''}
function speedKey(v){return {'100M':'100','200M':'200','500M':'500','1G':'1000','2.5G 이상':'2500'}[v]||''}
function wiredRef(){var wk=wkey(C.netCarrier);if(!wk)return '';var W=PLANS.wired[wk],tv=C.tvCount&&C.tvCount!=='TV 없음',L=[],sum=0,ok=true;
  var n=W.net[speedKey(C.speed)];if(n){var v=tv?n[0]:n[1];L.push('인터넷 '+C.speed+' '+won(v));sum+=v}else ok=false;
  if(tv){var t=W.tv[String(C.tvGrade||'').trim()];if(t){L.push('TV '+C.tvGrade+' '+won(t));sum+=t}else ok=false;
    var st=W.settop[String(C.settop||'').trim()];if(st){L.push('셋톱 '+C.settop+' '+won(st));sum+=st}else ok=false}
  if(!L.length)return '';
  return '표 기준 정가: '+L.join(' + ')+(ok?' = 월 '+won(sum):' (고르지 않은 칸이 있어 합계는 안 냄)')+(C.tvCount==='2대'||C.tvCount==='3대 이상'?' · 2대째부터 요금은 따로':'')+' — 실제 청구액과 다르면 결합·약정 할인 때문입니다.'}
function floorLine(p){var k=ckey(p.carrier);if(!k)return '';var f=PLANS.floor[{sk:'SKT',kt:'KT',lg:'LG'}[k]];return '지원금 받고 개통하면 6개월 뒤 내릴 수 있는 하한: 5G '+won(f['5G'])+' · LTE '+won(f.LTE)}

/* ---------- 새 상담 ---------- */
function newConsult(seed){
  var start=function(fam){
    S.fam=fam;var p0={name:seed.name||'',phone:seed.phone||'',carrier:seed.carrier||'',rel:'본인'};
    var people=[p0];
    if(fam.fid){var m=fam.members.filter(function(x){return digits(x.phone)&&digits(x.phone)===digits(seed.phone)})[0];people=[m?clone(m):p0];if(m&&seed.carrier&&!m.carrier)people[0].carrier=seed.carrier}
    var d={ver:'진맥 v1',name:people[0].name,phone:people[0].phone,intake:seed.intake||'',topic:seed.topic||'',consent:!!seed.consent,ad:!!seed.ad,memo:seed.memoIntake||'',staff:ls('hg-staff')||'',result:'진행 중'};
    openConsultData(null,d,people);
  };
  if(seed.phone&&digits(seed.phone).length>=10){call('findByPhone',seed.phone).then(function(f){if(f){toast('이미 등록된 「'+f.title+'」 가족으로 엽니다');call('getFamily',f.fid).then(start)}else start({members:[],family:{},consults:[],records:[]})})}
  else start({members:[],family:{},consults:[],records:[]});
}
function openConsultData(cid,data,people){S.cid=cid||null;C=clone(data);if(!C.ver)C.ver='진맥 v1';P=clone(people&&people.length?people:[{rel:'본인',name:C.name,phone:C.phone}]);
  /* 예전 판: 약정·남은 할부가 대표 한 사람 칸이었음 → 대표 손님 칸으로 */
  if(P[0]){if(C.contract&&!P[0].contract)P[0].contract=C.contract;if(C.left&&!P[0].left)P[0].left=C.left;
    /* 12-10: 폰 계획이 대표 한 사람 칸이었음 → 대표 손님 칸으로 */
    ['phonePlan','months','insure','cond'].forEach(function(k){if(C[k]&&!P[0][k]){P[0][k]=C[k]}delete C[k]});
    if(C.want&&!P[0].want&&(C.stage||'').indexOf('가입')!==0)P[0].want=C.want}
  S.dirty=false;S.sc=0;renderConsult()}

/* ---------- 조각 ---------- */
function inp(k,label,ph,type,full){return '<div class="f'+(full?' w':'')+'"><span class="l">'+label+'</span><input data-k="'+k+'" type="'+(type||'text')+'" value="'+esc(C[k])+'" placeholder="'+esc(ph||'')+'"'+(/Bill/.test(k)?' inputmode="numeric"':'')+'></div>'}
function ch(k,label,w,opts){return '<div class="f'+(w?' w':'')+'"><span class="l">'+label+'</span>'+chips(k,opts||O[k],C[k],!!MULTI[k])+'</div>'}
function pin(i,k,label,ph,attr){return '<div class="f"><span class="l">'+label+'</span><input data-pi="'+i+'" data-pk="'+k+'" value="'+esc(P[i][k])+'" placeholder="'+esc(ph||'')+'"'+(attr||'')+'></div>'}
function pch(i,k,label,half){var v=P[i][k]||'';return '<div class="f'+(half?'':' w')+'"><span class="l">'+label+'</span><div class="cs">'+PO[k].map(function(o){var on=k==='carrier'?v.indexOf(o)===0:k==='useq'?digits(P[i].use)===o:v===o;return '<button type="button" class="c" data-pi="'+i+'" data-pc="'+k+'" data-v="'+esc(o)+'" aria-pressed="'+on+'">'+esc(k==='useq'?o+(o==='100'?'GB 이상':'GB'):o)+'</button>'}).join('')+'</div></div>'}
/* 칸 옆 빠른 버튼: 손님이 "없어요·끝났어요·몰라요"라고 하면 한 번에 */
function qb(val,opts,attr){return '<div class="cs qk">'+opts.map(function(o){return '<button type="button" class="c sm" '+attr+' data-fill="'+esc(o)+'" aria-pressed="'+(String(val||'')===o)+'">'+esc(o)+'</button>'}).join('')+'</div>'}
function pinq(i,k,label,ph,opts,attr){return '<div class="f"><span class="l">'+label+'</span><input data-pi="'+i+'" data-pk="'+k+'" value="'+esc(P[i][k])+'" placeholder="'+esc(ph||'')+'"'+(attr||'')+'>'+qb(P[i][k],opts,'data-pi="'+i+'" data-qk="'+k+'"')+'</div>'}
function inpq(k,label,ph,opts){return '<div class="f"><span class="l">'+label+'</span><input data-k="'+k+'" value="'+esc(C[k])+'" placeholder="'+esc(ph||'')+'"'+(/Bill/.test(k)?' inputmode="numeric"':'')+'>'+qb(C[k],opts,'data-ck="'+k+'"')+'</div>'}
function filled(v){return hasNum(v)||/^(없음|끝남)$/.test(String(v||'').trim())}
function say(t){return '<p class="say">'+t+'</p>'}
function note(t){return '<p class="warn">'+t+'</p>'}
function who(p,i){return esc(p.name||(i?'가족 '+i:'손님'))+(p.rel?' <small>('+esc(p.rel)+')</small>':'')}
function pp(p){return p.name||p.phone}
function hasNum(v){return /\d/.test(String(v||''))}
function needFee(p){return p.contract==='선택약정'||p.contract==='공시지원금'}

/* ---------- 장면 ---------- */
var SCENE={
who:function(){
  var F=S.fam,fam=F.family||{},isNew=!F.fid;
  var others=(F.members||[]).filter(function(m){return !P.some(function(p){return (p.mid&&p.mid===m.mid)||(digits(p.phone)&&digits(p.phone)===digits(m.phone))})});
  var fam3=C.house&&C.house!=='혼자 볼게요';
  return say('"오늘은 손님 것만 볼까요, 가족 것까지 같이 볼까요?"')+'<div class="g">'+ch('house','누구 것을 보나요',1)+ch('topic','오늘 오신 일',1)+'</div>'+
   (isNew?'<p class="mut" style="margin:10px 0">처음 오신 손님입니다. 저장하면 「대표 이름+네」 가족이 자동으로 만들어집니다 (이름은 가족 화면에서 바꿀 수 있음).</p>':'')+
   '<div id="people">'+P.map(function(p,i){return '<div class="person"><div class="row sp" style="margin-bottom:8px"><b>'+who(p,i)+(i===0?' <span class="badge red">대표</span>':'')+'</b>'+(i>0?'<button type="button" class="btn txt sm" data-rm="'+i+'">빼기</button>':'')+'</div><div class="g">'+
     pin(i,'name','이름'+(i?'':' *'))+pin(i,'rel','관계','',' list="rels"')+pin(i,'phone','연락처'+(i?' (앞자리만 적어도 됨)':' *'),'010-',' inputmode="numeric"')+pch(i,'age','나이대 — 청소년·청년·시니어 요금제와 결합 조건')+
     (i?pch(i,'moveP','이번에 같이 바꿀 수 있나요'):'')+'</div>'+(f_dup(p,i)?note(esc(f_dup(p,i))):'')+'</div>'}).join('')+'</div>'+
   (fam3||others.length?'<div class="row">'+(others.length?'<span class="l">등록된 가족:</span>'+others.map(function(m){return '<button type="button" class="c" data-add="'+esc(m.mid)+'">+ '+esc(m.name)+(m.rel?' ('+esc(m.rel)+')':'')+'</button>'}).join(''):'')+'<button type="button" class="btn sm" id="bAddP">+ 가족 한 명 더</button></div>':'')+
   (fam3&&P.length<2?note('가족 이름과 번호 앞자리만 적어 두셔도 됩니다. 내용이 부족하면 있는 만큼으로 처방하고, 더 주시면 가족분들까지 처방해 드린다고 안내하세요.'):'');
},
now:function(){
  return say('"통신사 앱에서 이 세 화면만 보여 주세요. 묻는 것보다 정확해요."')+'<div class="g">'+ch('caps','받은 화면 (사람마다 같은 세 화면)',1)+'</div>'+
   ((C.caps||[]).length?note('화면에 적힌 그대로 옮기고, 손님에게는 "이렇게 읽었는데 맞나요?"만 확인하세요. 화면이 없는 칸만 물어봅니다.'):'')+
   P.map(function(p,i){if(!pp(p))return '';var k=ckey(p.carrier),alt=(p.carrier||'').indexOf('알뜰폰')===0;
    return '<div class="person"><b>'+who(p,i)+'</b><div class="g" style="margin-top:8px">'+pch(i,'carrier','통신사')+
     (alt?'<div class="f"><span class="l">어느 알뜰폰 · 무슨 망</span><input data-pi="'+i+'" data-pk="mvno" value="'+esc(p.mvno||(p.carrier||'').replace(/^알뜰폰\s*·?\s*/,''))+'" placeholder="헬로모바일 · LG망"></div>':'')+
     '<div class="f"><span class="l">요금제 '+(k?'(이름 일부를 쳐서 고르세요)':'')+'</span><input data-pi="'+i+'" data-pk="plan" value="'+esc(p.plan)+'"'+(k?' list="pl-'+k+'"':'')+' placeholder="'+(k?'예: 베이직':'요금제 이름')+'"><small class="pinfo" data-info="'+i+'">'+esc(planInfo(p))+'</small></div>'+
     pin(i,'bill','실제 한 달 청구액 (원)','',' inputmode="numeric"')+pch(i,'contract','약정 방식')+
     (p.contract==='무약정'?'':pinq(i,'end','약정 끝나는 때','2027-05',['끝남','모름']))+pinq(i,'left','남은 할부금','월 4만 · 잔액 60만',['없음','모름'])+
     (needFee(p)||p.contract==='모름'?pinq(i,'fee','오늘 해지하면 내는 돈 (앱 화면, 원)','',['없음','모름'],' inputmode="numeric"'):'')+
     pinq(i,'combo','결합 (화면 그대로)','추측 금지',['없음','모름'])+pin(i,'device','지금 기종 · 용량','갤럭시 S24 256GB')+pch(i,'owner','명의')+pch(i,'welfare','복지할인 (종류는 묻지 않음)')+'</div>'+
     (p.contract==='모름'?note('고객센터 앱 또는 114로 약정 방식과 해지하면 내는 돈을 확인해 주세요. 모르면 그 길은 「확인 필요」로 남습니다.'):'')+
     (p.owner==='다른 가족 명의'?note('명의자가 따로면 바꿀 때 명의자 동행이나 위임이 필요합니다 — 처방의 「준비할 것」에 들어갑니다.'):'')+'</div>'}).join('');
},
use:function(){
  return say('"한 달에 데이터를 얼마나 쓰세요? 앱 화면에 지난달 사용량이 있어요."')+
   P.map(function(p,i){if(!pp(p))return '';var s=sugg(p),f=floorLine(p);
    return '<div class="person"><b>'+who(p,i)+'</b> <small>'+esc([p.carrier,p.plan,p.age].filter(Boolean).join(' · '))+'</small><div class="g" style="margin-top:8px">'+pin(i,'use','평균 데이터 사용 (GB)','예: 15',' inputmode="numeric"')+pch(i,'useq','빠르게 고르기',1)+'</div>'+
     '<p class="hint" data-sugg="'+i+'">'+esc(s)+'</p>'+(f?'<small class="mut">'+esc(f)+'</small>':'')+'</div>'}).join('');
},
phone:function(){
  return say('"폰은 새로 바꾸실 생각이세요, 지금 폰 그대로 쓰실 생각이세요?" — 한 분씩 여쭤보세요.')+
   P.map(function(p,i){if(!pp(p))return '';var pl=p.phonePlan||'';
    return '<div class="person"><b>'+who(p,i)+'</b> <small>'+esc(p.device||'')+'</small><div class="g" style="margin-top:8px">'+pch(i,'phonePlan','폰 계획')+
     (pl==='새 폰으로 바꿀래요'||pl==='아직 모르겠어요'?pin(i,'want','원하는 기종 · 용량','갤럭시 S26 256GB')+pch(i,'months','새 폰값 내는 방식')+pch(i,'insure','폰 보험'):'')+
     (pl?pch(i,'cond','지금 폰 상태 — 중고 참고값'):'')+'</div>'+
     (pl==='지금 폰 그대로 쓸래요'?note('폰을 안 바꿔도 통신사를 옮기면 매장 지원금을 드릴 수 있습니다 (3사 유심 단독 정책 있음). 요금제만 내리는 길도 같이 계산합니다.'):'')+
     (pl==='아직 모르겠어요'?note('새 폰 길과 지금 폰 그대로 길을 참셈이 둘 다 계산합니다.'):'')+'</div>'}).join('')+
   note('고른 기종과 출고가가 비슷한 5개는 참셈이 늘 같이 비교합니다. 통신사·자급제·알뜰 어느 쪽이 싼지는 묻지 않고 계산으로 보여 줍니다.');
},
net:function(){
  var h=C.netHave||'',have=h==='집에 있음'||h==='가족 집에 있음',fam=(S.fam&&S.fam.family)||{},wk=wkey(C.netCarrier),tv=C.tvCount&&C.tvCount!=='TV 없음';
  var area='<div class="f"><span class="l">사는 곳 (동까지만)</span><input id="famArea" value="'+esc(fam.area||'')+'"></div>';
  var tvBox=tv?(wk?'<div class="f"><span class="l">TV 상품 (이름 일부를 쳐서 고르세요)</span><input data-k="tvGrade" list="tv-'+wk+'" value="'+esc(C.tvGrade)+'" placeholder="'+esc(Object.keys(PLANS.wired[wk].tv).slice(0,3).join(' / '))+'"></div>'+
      '<div class="f"><span class="l">셋톱박스 (TV 1대째)</span><input data-k="settop" list="st-'+wk+'" value="'+esc(C.settop)+'" placeholder="'+esc(Object.keys(PLANS.wired[wk].settop).slice(0,3).join(' / '))+'"></div>'
     :inp('tvGrade','TV 상품 이름 (화면 그대로)')+inp('settop','셋톱박스 (화면 그대로)')):'';
  return say('"집에 인터넷이나 TV 쓰고 계세요?" — 휴대폰만 보러 오신 손님에게도 꼭 묻습니다.')+'<div class="g">'+ch('netHave','집 인터넷',1)+'</div>'+
   (have?'<div class="g" style="margin-top:10px">'+ch('netCarrier','어느 통신사',1)+ch('speed','인터넷 속도',1)+ch('tvCount','TV 대수',1)+tvBox+
     '<p class="hint w" id="wiredRef">'+esc(wiredRef())+'</p>'+
     inpq('netBill','실제 한 달 청구액 (인터넷+TV, 할인 후 · 원)','',['모름'])+inpq('netEnd','약정 끝나는 때','2027-03',['끝남','모름'])+ch('netAge','인터넷 가입한 지',1)+(C.netAge==='가입한 지 1년 안 됨'?inp('netStart','가입일','','date')+inp('netGift','가입할 때 받은 사은품 (금액)','현금 30만 / 상품권 10만'):'')+
     ch('netOwner','인터넷 명의',1)+ch('netExtra','같이 쓰는 것 (여러 개)',1)+ch('netUse','어떻게 쓰나요 (여러 개) — 속도 고르는 기준',1)+ch('move','이사 계획',1)+area+'</div>'+(C.netAge==='가입한 지 1년 안 됨'?note('1년 안에 옮기면 받은 사은품을 쓴 날수만큼 빼고 돌려줘야 합니다 (사은품 × (365 − 쓴 날수) ÷ 365). 1년이 넘었으면 0원이라 묻지 않습니다.'):'')+
     (C.tv&&!C.tvCount?note('예전에 적은 TV: '+esc(C.tv)):''):'')+
   (h==='놓을 생각 있음'?'<div class="g" style="margin-top:10px">'+ch('tvCount','TV도 놓을 건가요',1)+ch('netUse','어떻게 쓸 건가요 (여러 개)',1)+ch('netQuit','최근 인터넷 해지',1)+area+inp('installDay','희망 설치일','','date')+'</div>':'')+
   (h==='가족 집에 있음'?note('가족 집 인터넷도 휴대폰 결합에 쓸 수 있습니다. 명의를 꼭 확인하세요.'):'');
},
need:function(){
  return say('"언제까지 바꾸셔야 해요? 그리고 저희가 알고 있어야 할 사정이 있을까요?"')+'<div class="g">'+ch('when','언제',1)+'</div>'+
   (C.when==='오늘 꼭 (쓰던 폰 고장 등)'?note('오늘 개통되는 길을 표시하고, 매장 임대폰을 빌려 드리고 더 좋은 조건을 기다리는 길도 같이 보여 줍니다.'):'')+
   '<div class="g" style="margin-top:10px">'+ch('otts','돈 내고 보는 구독 (여러 개) — 요금제에 들어 있으면 그만큼 빠짐',1)+ch('need','손님 사정 (여러 개)',1)+
   ((C.need||[]).indexOf('멤버십 실제로 씀')>=0?inp('memberUse','멤버십으로 한 달에 아끼는 금액','예: 영화·편의점 월 1만'):'')+ch('card','제휴카드',1)+'</div>'+
   (C.card==='매달 카드 쓰는 금액 있음'?note('지금 카드에서 통신비 할인을 제대로 못 받고 있을 때만 제휴카드를 권합니다. 총액에는 넣지 않고 「카드를 쓰시면 ○원 더」로 따로 보여 줍니다.'):'')+
   '<p class="mut" style="margin:10px 0 0">통신사·번호 바꾸기 싫음, 통신사에서만 사기, 6개월마다 옮기기 싫음은 미리 묻지 않습니다. 모든 길을 보여 드린 뒤 손님이 빼면 다시 순위를 냅니다 (가이드라인 9-3).</p>';
},
go:function(){
  var signup=(C.stage||'').indexOf('가입')===0;
  return '<div class="g">'+ch('stage','단계',1)+'</div>'+
   (signup?'<div class="g" style="margin-top:10px">'+ch('type','개통 유형',1)+ch('toCarrier','가입할 통신사')+inp('want','가입할 기종 · 용량 · 색상','아이폰 18 Pro 512GB 실버')+ch('support','지원 방식')+inp('openDay','개통(설치) 예정일','','date')+inp('gift','매장 지원 · 사은품 조건','현금 20만 · 12/31 입금')+ch('prepay','견적서 현금선입금')+
     '<div class="f w"><label class="chk"><input type="checkbox" data-k="six"'+(C.six?' checked':'')+'> 6개월 유지 프로그램 가입 확인 (프리미엄패스·심플코스·식스플랜)</label></div></div>':'')+
   '<div class="g" style="margin-top:10px"><div class="f w"><label class="chk"><input type="checkbox" data-k="consent"'+(C.consent?' checked':'')+'> 개인정보 동의 (고객이 직접)</label><label class="chk"><input type="checkbox" data-k="ad"'+(C.ad?' checked':'')+'> 혜택 안내(광고) 동의 (고객이 직접)</label></div></div>'+
   '<div class="g" style="margin-top:14px">'+ch('result','결과',1)+(C.result==='보류 (다시 연락)'||C.next?'<div class="f"><span class="l">다시 연락할 날 — 홈 「연락할 고객」에 뜸</span><input data-k="next" type="date" value="'+esc(C.next)+'"><div class="cs"><button type="button" class="c" data-next="1">내일</button><button type="button" class="c" data-next="3">3일 뒤</button><button type="button" class="c" data-next="7">1주 뒤</button><button type="button" class="c" data-next="30">한 달 뒤</button></div></div>':'')+inp('staff','상담사')+ch('via','방문 계기')+inp('ref','소개해 준 분')+
    '<div class="f w"><span class="l">상담 메모</span><textarea data-k="memo" placeholder="고객이 한 말, 걱정하는 점">'+esc(C.memo)+'</textarea></div><p class="mut w" style="margin:0">주민등록번호 · 카드번호 · 계좌번호는 적지 않습니다.</p></div>';
}};
function f_dup(p,i){var d=digits(p.phone);if(i&&d.length<10)return '';return d&&d.length!==11?'번호가 '+d.length+'자리입니다. 한 번 더 확인해 주세요.':''}
function sceneDone(id){
  var ps=P.filter(pp);
  if(id==='who')return !!(P[0]&&P[0].name&&digits(P[0].phone)&&C.house&&C.topic);
  if(id==='now')return ps.every(function(p){return p.carrier&&p.contract&&(!needFee(p)||filled(p.fee)||p.end==='끝남')});
  if(id==='use')return ps.every(function(p){return digits(p.use)});
  if(id==='phone')return ps.every(function(p){return p.phonePlan});if(id==='net')return !!C.netHave;if(id==='need')return !!C.when;
  if(id==='go')return !!C.result;return false;
}

function renderConsult(){
  var F=S.fam,fam=F.family||{},isNew=!F.fid,i=S.sc||0,id=SC[i][0];
  bar('<button class="btn" id="bCopy2">메시지 복사</button><button class="btn pri" id="bSave">상담 저장</button>');
  $('#app').innerHTML='<div class="top"><div class="row"><button class="btn sm" id="bBack">← 홈</button>'+(isNew?'':'<button class="btn sm" id="bFam">'+esc(fam.title||'가족')+' 보기</button>')+'<h1>'+(S.cid?'상담 고치기':'새 상담')+'</h1></div>'+(S.cid?'<button class="btn txt sm" id="bDel">이 상담 삭제</button>':'')+'</div>'+
  '<div class="steps">'+SC.map(function(s,j){return '<button type="button" class="st'+(j===i?' on':'')+(sceneDone(s[0])?' ok':'')+'" data-sc="'+j+'"><span>'+(j+1)+'</span>'+esc(s[1])+'</button>'}).join('')+'</div>'+
  '<div class="two"><div class="card" id="cf"><h2>'+(i+1)+'. '+esc(SC[i][1])+'</h2>'+SCENE[id]()+
   '<div class="row sp" style="margin-top:18px">'+(i?'<button type="button" class="btn" data-go="'+(i-1)+'">← 이전</button>':'<span></span>')+(i<SC.length-1?'<button type="button" class="btn pri" data-go="'+(i+1)+'">다음: '+esc(SC[i+1][1])+' →</button>':'<button type="button" class="btn pri" id="bSave3">상담 저장</button>')+'</div></div>'+
  '<div class="stick"><div class="card"><h2>클로드에게 보낼 메시지</h2><pre id="out"></pre><ul class="miss" id="miss"></ul><button class="btn pri" id="bCopy" style="width:100%;margin-top:10px">메시지 복사</button><p class="mut" style="margin:8px 0 0">접수화면 캡처와 함께 보내 주세요.</p></div></div></div>';
  $('#bBack').onclick=function(){leave(home)};
  if($('#bFam'))$('#bFam').onclick=function(){leave(function(){openFamily(F.fid)})};
  if($('#bDel'))$('#bDel').onclick=function(){var b=this;armed(b,'정말 삭제',function(){call('deleteConsult',S.cid).then(function(){toast('삭제했습니다');S.dirty=false;openFamily(F.fid)})})};
  $('.steps').onclick=function(e){var b=e.target.closest('[data-sc]');if(b){readP();S.sc=+b.dataset.sc;renderConsult();scrollTo(0,0)}};
  var cf=$('#cf');
  cf.onclick=function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.dataset.go!==undefined){readP();S.sc=+b.dataset.go;renderConsult();scrollTo(0,0);return}
    if(b.id==='bSave3'){saveC();return}
    if(b.dataset.rm!==undefined){readP();P.splice(+b.dataset.rm,1);touch(true);return}
    if(b.dataset.add){readP();var m=F.members.filter(function(x){return x.mid===b.dataset.add})[0];if(m)P.push(clone(m));touch(true);return}
    if(b.id==='bAddP'){readP();P.push({});touch(true);return}
    if(b.dataset.next){C.next=plusDays(+b.dataset.next);if(!C.result||C.result==='진행 중')C.result='보류 (다시 연락)';touch(true);return}
    if(b.dataset.fill!==undefined){readP();var fv=b.dataset.fill;
      if(b.dataset.qk){var pq=P[+b.dataset.pi],kq=b.dataset.qk;pq[kq]=pq[kq]===fv?'':fv;if(kq==='end'&&pq.end==='끝남'&&!pq.fee)pq.fee='없음'}
      else{var kc=b.dataset.ck;C[kc]=C[kc]===fv?'':fv}
      touch(true);return}
    if(b.dataset.pc){readP();var p=P[+b.dataset.pi],k=b.dataset.pc,v=b.dataset.v;
      if(k==='carrier'){var was=ckey(p.carrier);p.carrier=(p.carrier||'').indexOf(v)===0?'':v;if(ckey(p.carrier)!==was&&findPlan(p)===null)p.plan=p.plan&&was?'':p.plan;p.mvno=''}
      else if(k==='useq')p.use=digits(p.use)===v?'':v;
      else p[k]=p[k]===v?'':v;touch(true);return}
    if(!b.classList.contains('c'))return;
    var g=b.parentElement,k2=g.dataset.k;if(!k2)return;
    if(g.dataset.multi){var a=C[k2]||[];var j=a.indexOf(b.dataset.v);if(j>=0)a.splice(j,1);else a.push(b.dataset.v);C[k2]=a}else C[k2]=C[k2]===b.dataset.v?'':b.dataset.v;
    if(k2==='house'&&C.house==='혼자 볼게요')P=P.slice(0,1);
    touch(true)};
  cf.oninput=function(e){var t=e.target;if(t.dataset.k){C[t.dataset.k]=t.type==='checkbox'?t.checked:t.value}
    if(t.dataset.pk){readP();var i2=+t.dataset.pi;if(t.dataset.pk==='mvno'){P[i2].carrier='알뜰폰'+(t.value.trim()?' · '+t.value.trim():'')}
      if(t.dataset.pk==='plan'){var x=findPlan(P[i2]);var inf=$('[data-info="'+i2+'"]');if(inf)inf.textContent=planInfo(P[i2]);if(x&&!digits(P[i2].bill)){P[i2].bill=String(x.f);var bi=$('[data-pi="'+i2+'"][data-pk="bill"]');if(bi)bi.value=P[i2].bill}}
      if(t.dataset.pk==='use'){var sg=$('[data-sugg="'+i2+'"]');if(sg)sg.textContent=sugg(P[i2])}}
    if(/^(tvGrade|settop)$/.test(t.dataset.k||'')){var wr=$('#wiredRef');if(wr)wr.textContent=wiredRef()}
    if(t.id==='famArea'||t.id==='famTitle'){S.fam.family=S.fam.family||{};S.fam.family[t.id==='famArea'?'area':'title']=t.value}touch()};
  cf.addEventListener('focusout',function(e){var t=e.target;if(t.dataset.pk==='phone'){var f=fmtPhone(t.value);if(f!==t.value){t.value=f;readP();touch()}
    if(!S.fam.fid&&t.dataset.pi==='0'&&digits(f).length>=10)call('findByPhone',f).then(function(x){if(x){toast('이 번호는 「'+x.title+'」 가족에 있습니다. 그 가족으로 바꿉니다');call('getFamily',x.fid).then(function(fam){var keep=clone(C);S.fam=fam;var m=fam.members.filter(function(mm){return digits(mm.phone)===digits(f)})[0];if(m){var cur=P[0];P[0]=clone(m);Object.keys(cur).forEach(function(k){if(cur[k]&&!P[0][k])P[0][k]=cur[k]})}C=keep;renderConsult()})}})}});
  $('#bCopy').onclick=copy;$('#bCopy2').onclick=copy;$('#bSave').onclick=saveC;
  update();
}
function readP(){$$('#cf [data-pk]').forEach(function(el){var p=P[+el.dataset.pi];if(p&&el.dataset.pk!=='mvno')p[el.dataset.pk]=el.value.trim()});if(P[0]){C.name=P[0].name;C.phone=P[0].phone}}
function touch(rerender){S.dirty=true;ls('hg-draft',{at:new Date().toLocaleString('ko-KR'),cid:S.cid,data:C,people:P,fam:S.fam});if(rerender)renderConsult();else update()}
function misses(){
  var tp=C.topic||'',signup=(C.stage||'').indexOf('가입')===0,miss=[],p0=P[0]||{},phone=tp!=='인터넷·TV';
  if(!p0.name)miss.push('대표 고객 이름');if(!digits(p0.phone))miss.push('대표 고객 번호');
  P.forEach(function(p){if(!pp(p))return;var n=p.name||'가족';
    if(!p.carrier)miss.push(n+' 지금 통신사');
    if(phone&&!p.contract)miss.push(n+' 약정 방식');
    if(p.contract==='모름')miss.push(n+' 약정 방식 (고객센터 앱·114)');
    if(needFee(p)&&!filled(p.fee)&&p.end!=='끝남')miss.push(n+' 오늘 해지하면 내는 돈 (앱 화면)');
    if(phone&&!p.phonePlan)miss.push(n+' 폰 계획');
    if(phone&&!digits(p.use))miss.push(n+' 데이터 사용량');});
  if(!C.netHave)miss.push('집 인터넷 있는지 (모든 손님)');
  if(signup){if(!C.type)miss.push('개통 유형');if(tp!=='인터넷·TV'&&!C.toCarrier)miss.push('가입할 통신사');if(!C.support||C.support==='아직 미정')miss.push('지원 방식');if(!C.openDay)miss.push('개통 예정일');if(tp!=='인터넷·TV'&&!C.six)miss.push('6개월 유지 프로그램 가입 확인');if(!C.prepay)miss.push('현금선입금 누가 냈는지');if(!C.consent)miss.push('개인정보 동의')}
  if(C.result==='보류 (다시 연락)'&&!C.next)miss.push('다시 연락할 날');
  return miss;
}
function update(){
  $('#out').textContent=msg();
  $('#miss').innerHTML=misses().map(function(m){return '<li>· '+esc(m)+' 확인 필요</li>'}).join('');
  $$('.steps [data-sc]').forEach(function(b){b.classList.toggle('ok',sceneDone(SC[+b.dataset.sc][0]))});
}
function msg(){
  var s=C,tp=s.topic||'',signup=(s.stage||'').indexOf('가입')===0,L=[],fam=(S.fam&&S.fam.family)||{};
  function add(k,v){if(v&&String(v).trim())L.push(k+': '+v)}
  function wonOr(v){return /^\d[\d,]*$/.test(String(v||'').trim())?won(v):v}
  var p0=P[0]||{},nm=p0.name||'(이름)';
  if(signup){var h=[nm+' 가입'];if(s.gift)h.push(s.gift);if(s.openDay)h.push(s.openDay.slice(5).replace('-','/')+' 개통');L.push(h.join(' · '))}else L.push(nm+' 처방전');
  add('연락처',fmtPhone(p0.phone));add('상담',tp);add('누구',s.house);add('문진표',s.intake);add('받은 화면',(s.caps||[]).join(', '));
  P.forEach(function(p,i){if(!pp(p))return;var x=findPlan(p);L.push('','[지금 휴대폰 · '+(p.name||'')+(p.rel?' ('+p.rel+')':'')+']');if(i)add('연락처',fmtPhone(p.phone));
    add('나이대',p.age);add('명의',p.owner);add('통신사',p.carrier);add('요금제',p.plan+(x?' (정가 '+won(x.f)+' · '+x.d+')':''));add('월 청구',won(p.bill));add('평균 사용',p.use?digits(p.use)+'GB':'');
    add('약정',p.contract);add('약정·할부 끝',p.end);add('남은 할부',p.left);add('오늘 해지하면 내는 돈',wonOr(p.fee));add('결합',p.combo);add('복지할인',p.welfare);add('기종',p.device);if(i)add('이번에 같이',p.moveP);
    if(tp!=='인터넷·TV'&&p.phonePlan){add('폰 계획',p.phonePlan);add('원하는 기종',p.want);add('새 폰값',p.months);add('폰 보험',p.insure);add('지금 폰 상태',p.cond)}});
  if(tp!=='인터넷·TV'&&signup){L.push('','[원하는 것]');add('개통유형',s.type==='유심 단독'?'무선 · 유심단독':s.type);add('기종',s.want);add('통신사',s.toCarrier)}
  if(s.netHave||tp==='인터넷·TV'||tp==='둘 다'){L.push('','[인터넷·TV]');add('집 인터넷',s.netHave);add('지금 통신사',s.netCarrier);add('속도',s.speed);add('TV',s.tvCount?[s.tvCount,s.tvGrade,s.settop?'셋톱 '+s.settop:''].filter(Boolean).join(' · '):s.tv);add('월 요금',wonOr(s.netBill));add('약정 만료',s.netEnd);add('가입한 지',s.netAge);add('가입일',s.netStart);add('받은 사은품',s.netGift);add('명의',s.netOwner);add('같이 쓰는 것',(s.netExtra||[]).join(', '));add('최근 해지',s.netQuit);add('쓰는 방식',(s.netUse||[]).join(', '));add('이사',s.move);add('지역',fam.area);add('희망 설치일',s.installDay)}
  L.push('','[손님 사정]');add('언제',s.when);add('구독',(s.otts||[]).join(', '));add('사정',(s.need||[]).join(', '));add('멤버십',s.memberUse);add('제휴카드',s.card);
  L.push('','[진행]');add('단계',s.stage);if(signup){add('지원 방식',s.support);add('개통 예정일',s.openDay);add('매장 조건',s.gift);add('현금선입금',s.prepay)}
  if(tp!=='인터넷·TV'&&signup)add('6개월 유지 프로그램',s.six?'가입 확인':'확인 안 됨');
  add('동의',[s.consent?'개인정보 Y':'',s.ad?'광고 Y':''].filter(Boolean).join(' · ')||(signup?'확인 필요':''));
  add('방문 계기',[s.via,s.ref].filter(Boolean).join(' · '));add('상담사',s.staff);add('메모',s.memo);
  return L.filter(function(l,i,a){return !(/^\[/.test(l)&&(a[i+1]===undefined||a[i+1]===''))}).join('\n').replace(/\n{3,}/g,'\n\n').replace(/\n+$/,'');
}
function copy(){readP();var t=msg();
  function sel(){var r=document.createRange();r.selectNodeContents($('#out'));var s=getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');toast('복사했습니다')}catch(e){toast('선택했습니다. 길게 눌러 복사하세요')}}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('복사했습니다. 클로드 대화에 붙여넣으세요')},sel);else sel()}
function saveC(){
  readP();var p0=P[0]||{};
  if(!p0.name||!digits(p0.phone)){toast('대표 고객 이름과 번호를 적어 주세요');S.sc=0;renderConsult();return}
  var bad=P.filter(function(p,i){var d=digits(p.phone);return d&&d.length!==11&&!(i&&d.length<10)})[0];
  var btn=$('#bSave');
  var go=function(){
    P.forEach(function(p){p.phone=fmtPhone(p.phone)});C.name=p0.name;C.phone=p0.phone;C.ver='진맥 v1';if(C.staff)ls('hg-staff',C.staff);
    btn.disabled=true;var fam=S.fam.family||{};
    call('saveConsult',{cid:S.cid,fid:S.fam.fid,data:C,people:P,family:{title:fam.title,area:fam.area,net:[C.netCarrier,C.speed,C.tvCount==='TV 없음'?'':C.tvCount,C.tvGrade].filter(Boolean).join(' · ')}}).then(function(r){
      S.dirty=false;ls('hg-draft',null);toast('저장했습니다');var sc=S.sc;
      call('getFamily',r.fid).then(function(fam){S.fam=fam;var c=fam.consults.filter(function(x){return x.cid===r.cid})[0];openConsultData(r.cid,c?c.data:C,c&&c.data.people||P);S.sc=sc;renderConsult()});
    }).catch(function(){btn.disabled=false});
  };
  if(bad)armed(btn,(bad.name||'')+' 번호 '+digits(bad.phone).length+'자리 · 그래도 저장',go);else go();
}

