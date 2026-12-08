/* ================= 상담 (새 판 · 7장면 진맥) =================
   2026-12-08 · 근거 docs/상담차트_새판_설계.md
   - 칸을 채우는 표가 아니라 장면을 차례로 넘기며 손님과 대화하는 흐름. 앞 답에 따라 다음 질문이 바뀜
   - 요금제는 3사 242개(data/carriers.json)에서 고르면 월 요금·데이터·선택약정 할인이 채워짐
   - 저장은 v2와 같음(가족 · 가족구성원 · 상담기록). 화면 값 전체는 상담 내용(전체) JSON에 들어가고 ver = "진맥 v1"
   - 숫자는 이 코드가 표에서 고르기만 함. 사용량에 맞는 요금제 안내는 「참고」이고 정확한 계산은 참셈 진단
*/
var O={intake:['QR로 작성함','같이 작성함','안 씀'],topic:['휴대폰','인터넷·TV','둘 다'],via:['지나가다','지인 소개','검색·블로그','당근·SNS','재방문'],
house:['혼자 볼게요','가족 것까지 (대신 왔어요)','가족이 같이 왔어요'],
proof:['앱 요금 화면 보여 줌','청구서 있음','자료 없음 (물어봄)'],
contract:['선택약정','공시지원금','무약정','모름'],
phonePlan:['새 폰으로 바꿀래요','지금 폰 그대로 쓸래요','아직 모르겠어요'],
type:['번호이동','기기변경','신규','유심 단독'],toCarrier:['SKT','KT','LG U+','알뜰폰','상관없음'],
prio:['기기값 싸게','월 요금 낮게','현금 사은품','빠른 개통','가족 다 같이','요금제 나중에 내리기'],
netHave:['집에 있음','놓을 생각 있음','가족 집에 있음','없음'],
netCarrier:['SKB','KT','LG U+','케이블·기타'],speed:['100M','500M','1G','모름'],
netUse:['식구가 많이 씀','게임','재택·화상회의','TV 많이 봄','와이파이만 조금'],move:['이사 계획 없음','1년 안에 이사','모름'],
need:['통신사 못 바꾸는 사정 있음','번호 꼭 유지','매장·대리점 도움 필요','6개월마다 옮겨도 괜찮음','옮기는 건 귀찮음'],
card:['매달 카드 쓰는 금액 있음','카드 실적 없음·모름'],pay:['일시불','할부','모름'],
stage:['상담만 (처방전)','가입 (가입안내서)'],support:['공통지원금','선택약정 25%','아직 미정'],
prepay:['없음','고객이 냄','매장이 냄 (매장지원)'],result:['진행 중','가입함','보류 (다시 연락)','안 함']};
var PO={carrier:['SKT','KT','LG U+','알뜰폰'],age:['10대','20대','30~50대','60대','70대 이상']};
/* 가족 화면이 같이 씀 (시트 칸과 1:1) */
var PF=[['name','이름'],['rel','관계'],['phone','연락처'],['carrier','통신사'],['plan','요금제 이름'],['bill','한 달 청구액 (원)'],['use','평균 데이터 사용 (GB)'],['device','기종 · 용량'],['end','약정·할부 끝 (대략)'],['combo','결합 (화면 그대로)'],['welfare','복지할인']];
var SC=[['who','누구 상담인가요'],['now','지금 쓰는 것'],['use','얼마나 쓰세요'],['phone','폰은 어떻게'],['net','집 인터넷·TV'],['need','꼭 지킬 것'],['go','진행 · 결과']];
var C={},P=[];

/* ---------- 요금제 (carriers.json에서 만든 PLANS) ---------- */
function ckey(c){c=String(c||'');return /^SK/.test(c)?'sk':/^KT/.test(c)?'kt':/^LG/.test(c)?'lg':''}
function planLabel(x){return x.n+' · '+x.g}
function findPlan(p){var k=ckey(p.carrier);if(!k||!p.plan)return null;var v=String(p.plan).trim();return PLANS.p[k].filter(function(x){return planLabel(x)===v})[0]||PLANS.p[k].filter(function(x){return x.n===v})[0]||null}
function floorOf(carrier,net){var c=PLANS.floor[{sk:'SKT',kt:'KT',lg:'LG'}[ckey(carrier)]];return c?c[net]:null}
function planInfo(p){var x=findPlan(p);if(!x)return p.plan&&ckey(p.carrier)?'목록에 없는 요금제입니다 — 이름을 화면 그대로 적어 두면 됩니다.':'';
  return x.net+' · 월 '+won(x.f)+' · 데이터 '+x.d+(x.s?' · 선택약정 25% 할인 '+won(x.s):'')}
/* 사용량에 맞는 가장 싼 요금제 (같은 나이 묶음 · 하한 이상) — 참고용 한 줄 */
function sugg(p){
  var k=ckey(p.carrier),u=Number(digits(p.use));if(!k||!digits(p.use))return '';
  var cur=findPlan(p),g=cur?cur.g:null;
  var c=PLANS.p[k].filter(function(x){return (g?x.g===g:/성인/.test(x.g))&&(x.u||x.gb>=u)&&x.f>=(floorOf(p.carrier,x.net)||0)}).sort(function(a,b){return a.f-b.f})[0];
  if(!c)return '';
  if(cur&&c.f>=cur.f)return '지금 요금제가 이 사용량에 맞는 가장 싼 쪽입니다.';
  return '한 달 '+u+'GB면 「'+c.n+'」(월 '+won(c.f)+', '+c.d+')로도 충분합니다'+(cur?' — 지금보다 월 '+won(cur.f-c.f)+' 적음':'')+'. (참고 · 정확한 건 참셈 진단)';
}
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
function openConsultData(cid,data,people){S.cid=cid||null;C=clone(data);if(!C.ver)C.ver='진맥 v1';P=clone(people&&people.length?people:[{rel:'본인',name:C.name,phone:C.phone}]);S.dirty=false;S.sc=0;renderConsult()}

/* ---------- 조각 ---------- */
function inp(k,label,ph,type,full){return '<div class="f'+(full?' w':'')+'"><span class="l">'+label+'</span><input data-k="'+k+'" type="'+(type||'text')+'" value="'+esc(C[k])+'" placeholder="'+esc(ph||'')+'"'+(/budget|netBill/.test(k)?' inputmode="numeric"':'')+'></div>'}
function ch(k,label,w,multi){return '<div class="f'+(w?' w':'')+'"><span class="l">'+label+'</span>'+chips(k,O[k],C[k],multi||k==='prio')+'</div>'}
function pin(i,k,label,ph,attr){return '<div class="f"><span class="l">'+label+'</span><input data-pi="'+i+'" data-pk="'+k+'" value="'+esc(P[i][k])+'" placeholder="'+esc(ph||'')+'"'+(attr||'')+'></div>'}
function pch(i,k,label){var v=P[i][k]||'';return '<div class="f w"><span class="l">'+label+'</span><div class="cs">'+PO[k].map(function(o){return '<button type="button" class="c" data-pi="'+i+'" data-pc="'+k+'" data-v="'+esc(o)+'" aria-pressed="'+(k==='carrier'?v.indexOf(o)===0:v===o)+'">'+esc(o)+'</button>'}).join('')+'</div></div>'}
function say(t){return '<p class="say">'+t+'</p>'}
function note(t){return '<p class="warn">'+t+'</p>'}
function who(p,i){return esc(p.name||(i?'가족 '+i:'손님'))+(p.rel?' <small>('+esc(p.rel)+')</small>':'')}
function pp(p){return p.name||p.phone}

/* ---------- 장면 ---------- */
var SCENE={
who:function(){
  var F=S.fam,fam=F.family||{},isNew=!F.fid;
  var others=(F.members||[]).filter(function(m){return !P.some(function(p){return (p.mid&&p.mid===m.mid)||(digits(p.phone)&&digits(p.phone)===digits(m.phone))})});
  var fam3=C.house&&C.house!=='혼자 볼게요';
  return say('"오늘은 손님 것만 볼까요, 가족 것까지 같이 볼까요?"')+'<div class="g">'+ch('house','누구 것을 보나요',1)+'</div>'+
   (isNew?'<p class="mut" style="margin:10px 0">처음 오신 손님입니다. 저장하면 가족이 자동으로 만들어집니다.</p>':'')+
   '<div id="people">'+P.map(function(p,i){return '<div class="person"><div class="row sp" style="margin-bottom:8px"><b>'+who(p,i)+(i===0?' <span class="badge red">대표</span>':'')+'</b>'+(i>0?'<button type="button" class="btn txt sm" data-rm="'+i+'">빼기</button>':'')+'</div><div class="g">'+
     pin(i,'name','이름'+(i?'':' *'))+pin(i,'rel','관계','',' list="rels"')+pin(i,'phone','연락처'+(i?' (앞자리만 적어도 됨)':' *'),'010-','  inputmode="numeric"')+pch(i,'age','나이대 (결합·나이별 요금제)')+'</div>'+(f_dup(p,i)?note(esc(f_dup(p,i))):'')+'</div>'}).join('')+'</div>'+
   (fam3||others.length?'<div class="row">'+(others.length?'<span class="l">등록된 가족:</span>'+others.map(function(m){return '<button type="button" class="c" data-add="'+esc(m.mid)+'">+ '+esc(m.name)+(m.rel?' ('+esc(m.rel)+')':'')+'</button>'}).join(''):'')+'<button type="button" class="btn sm" id="bAddP">+ 가족 한 명 더</button></div>':'')+
   (fam3&&P.length<2?note('가족 이름과 번호 앞자리만 적어 두셔도 됩니다. 내용이 부족하면 있는 만큼으로 처방하고, 더 주시면 가족분들까지 처방해 드린다고 안내하세요.'):'')+
   '<div class="g" style="margin-top:12px">'+(isNew?'<div class="f"><span class="l">가족 이름 (비우면 「이름+네」)</span><input id="famTitle" value="'+esc(fam.title||'')+'"></div>':'')+ch('topic','오늘 상담')+ch('intake','문진표')+ch('via','방문 계기')+inp('ref','소개해 준 분 / 메모')+'</div>';
},
now:function(){
  var ask=C.proof==='자료 없음 (물어봄)';
  return say('"지금 쓰시는 통신사 앱 요금 화면을 보여 주실 수 있나요?"')+'<div class="g">'+ch('proof','자료',1)+'</div>'+
   (C.proof&&!ask?note('화면에 적힌 그대로 옮기고, 손님에게는 "이렇게 읽었는데 맞나요?"만 확인하세요.'):'')+
   P.map(function(p,i){if(!pp(p))return '';var k=ckey(p.carrier),alt=(p.carrier||'').indexOf('알뜰폰')===0;
    return '<div class="person"><b>'+who(p,i)+'</b><div class="g" style="margin-top:8px">'+pch(i,'carrier','통신사')+
     (alt?'<div class="f"><span class="l">어느 알뜰폰 · 무슨 망</span><input data-pi="'+i+'" data-pk="mvno" value="'+esc(p.mvno||(p.carrier||'').replace(/^알뜰폰\s*·?\s*/,''))+'" placeholder="헬로모바일 · LG망"></div>':'')+
     '<div class="f"><span class="l">요금제 '+(k?'(이름 일부를 쳐서 고르세요)':'')+'</span><input data-pi="'+i+'" data-pk="plan" value="'+esc(p.plan)+'"'+(k?' list="pl-'+k+'"':'')+' placeholder="'+(k?'예: 베이직':'요금제 이름')+'"><small class="pinfo" data-info="'+i+'">'+esc(planInfo(p))+'</small></div>'+
     pin(i,'bill','실제 한 달 청구액 (원)','',' inputmode="numeric"')+pin(i,'device','기종 · 용량','갤럭시 S24 256GB')+pin(i,'end','약정·할부 끝나는 때','2027-05 / 모름')+pin(i,'combo','결합 (화면 그대로)','추측 금지')+pin(i,'welfare','받는 할인 (복지·카드·장기)')+'</div></div>'}).join('')+
   '<div class="g" style="margin-top:12px">'+ch('contract','지금 약정 (대표)',1)+inp('left','남은 할부금 · 위약금','예: 할부 21만 · 위약금 4만')+'</div>'+
   (C.contract==='모름'?note('고객센터 앱 또는 114로 위약금과 남은 약정 기간을 같이 확인해 주세요. 모르면 계산이 「확인 필요」로 남습니다.'):'');
},
use:function(){
  return say('"한 달에 데이터를 얼마나 쓰세요? 앱 화면에 지난달 사용량이 있어요."')+
   P.map(function(p,i){if(!pp(p))return '';var s=sugg(p),f=floorLine(p);
    return '<div class="person"><b>'+who(p,i)+'</b> <small>'+esc([p.carrier,p.plan].filter(Boolean).join(' · '))+'</small><div class="g" style="margin-top:8px">'+pin(i,'use','평균 데이터 사용 (GB)','예: 15',' inputmode="numeric"')+'</div>'+
     (s?'<p class="hint" data-sugg="'+i+'">'+esc(s)+'</p>':'<p class="hint" data-sugg="'+i+'"></p>')+(f?'<small class="mut">'+esc(f)+'</small>':'')+'</div>'}).join('');
},
phone:function(){
  var pl=C.phonePlan||'';
  return say('"폰은 새로 바꾸실 생각이세요, 지금 폰 그대로 쓰실 생각이세요?"')+'<div class="g">'+ch('phonePlan','폰 계획',1)+'</div>'+
   (pl==='지금 폰 그대로 쓸래요'?note('폰을 안 바꿔도 통신사를 옮기면 매장 지원금을 드릴 수 있습니다 (3사 유심 단독 정책 있음). 개통 유형은 「유심 단독」, 메시지에는 「무선 · 유심단독」으로 나갑니다.')+'<div class="g" style="margin-top:10px">'+ch('toCarrier','옮길 통신사')+inp('budget','희망 월 요금 (원)')+ch('prio','중요한 것 (여러 개)',1)+'</div>':'')+
   (pl==='새 폰으로 바꿀래요'||pl==='아직 모르겠어요'?'<div class="g" style="margin-top:10px">'+chips2('type',pl==='새 폰으로 바꿀래요'?['번호이동','기기변경','신규']:O.type,'개통 유형')+inp('want','원하는 기종 · 용량 · 색상','아이폰 18 Pro 512GB 실버')+ch('toCarrier','옮길 통신사')+inp('budget','희망 월 요금 (원)')+ch('pay','기기값 내는 방식')+ch('prio','중요한 것 (여러 개)',1)+'</div>'+
    (pl==='아직 모르겠어요'?note('정하지 않았으면 새 폰 길과 지금 폰 그대로 길을 참셈이 둘 다 계산합니다.'):''):'');
},
net:function(){
  var h=C.netHave||'',have=h==='집에 있음'||h==='가족 집에 있음',fam=(S.fam&&S.fam.family)||{};
  return say('"집에 인터넷이나 TV 쓰고 계세요?" — 휴대폰만 보러 오신 손님에게도 꼭 묻습니다.')+'<div class="g">'+ch('netHave','집 인터넷',1)+'</div>'+
   (have?'<div class="g" style="margin-top:10px">'+ch('netCarrier','어느 통신사',1)+ch('speed','속도')+inp('tv','TV · 셋톱 (등급·대수)','TV 2대 · 기본형')+inp('netBill','인터넷+TV 월 요금 (원)')+inp('netEnd','약정 끝나는 때','2027-03 / 모름')+inp('netGift','가입할 때 받은 사은품','현금 30만 등')+ch('netUse','어떻게 쓰나요 (여러 개)',1,true)+ch('move','이사 계획')+'<div class="f"><span class="l">사는 곳 (동까지만)</span><input id="famArea" value="'+esc(fam.area||'')+'"></div></div>':'')+
   (h==='놓을 생각 있음'?'<div class="g" style="margin-top:10px">'+ch('netUse','어떻게 쓸 건가요 (여러 개)',1,true)+'<div class="f"><span class="l">사는 곳 (동까지만)</span><input id="famArea" value="'+esc(fam.area||'')+'"></div>'+inp('installDay','희망 설치일','','date')+'</div>':'')+
   (h==='가족 집에 있음'?note('가족 집 인터넷도 휴대폰 결합에 쓸 수 있습니다. 명의자가 누구인지 메모해 주세요.'):'');
},
need:function(){
  return say('"이건 꼭 지켜야 한다는 게 있으세요?"')+'<div class="g">'+ch('need','손님 사정 (여러 개)',1,true)+inp('ott','실제로 보는 OTT · 쓰는 멤버십','넷플릭스, 유튜브 프리미엄')+ch('card','제휴카드',1)+'</div>'+
   (C.card==='매달 카드 쓰는 금액 있음'?note('지금 카드에서 통신비 할인을 제대로 못 받고 있을 때만 제휴카드를 권합니다.'):'');
},
go:function(){
  return '<div class="g">'+ch('stage','단계',1)+ch('support','지원 방식')+inp('openDay','개통(설치) 예정일','','date')+inp('gift','매장 지원 · 사은품 조건','현금 20만 · 12/31 입금')+ch('prepay','견적서 현금선입금')+
    '<div class="f w"><label class="chk"><input type="checkbox" data-k="six"'+(C.six?' checked':'')+'> 6개월 유지 프로그램 가입 확인 (프리미엄패스·심플코스·식스플랜)</label><label class="chk"><input type="checkbox" data-k="consent"'+(C.consent?' checked':'')+'> 개인정보 동의 (고객이 직접)</label><label class="chk"><input type="checkbox" data-k="ad"'+(C.ad?' checked':'')+'> 혜택 안내(광고) 동의 (고객이 직접)</label></div></div>'+
   '<div class="g" style="margin-top:14px">'+ch('result','결과',1)+'<div class="f"><span class="l">다시 연락할 날</span><input data-k="next" type="date" value="'+esc(C.next)+'"><div class="cs"><button type="button" class="c" data-next="1">내일</button><button type="button" class="c" data-next="3">3일 뒤</button><button type="button" class="c" data-next="7">1주 뒤</button><button type="button" class="c" data-next="30">한 달 뒤</button></div></div>'+inp('staff','상담사')+
    '<div class="f w"><span class="l">상담 메모</span><textarea data-k="memo" placeholder="고객이 한 말, 걱정하는 점">'+esc(C.memo)+'</textarea></div><p class="mut w" style="margin:0">주민등록번호 · 카드번호 · 계좌번호는 적지 않습니다.</p></div>';
}};
function chips2(k,opts,label){return '<div class="f w"><span class="l">'+label+'</span>'+chips(k,opts,C[k])+'</div>'}
function f_dup(p,i){var d=digits(p.phone);if(i&&d.length<10)return '';return d&&d.length!==11?'번호가 '+d.length+'자리입니다. 한 번 더 확인해 주세요.':''}
function sceneDone(id){
  if(id==='who')return !!(P[0]&&P[0].name&&digits(P[0].phone));
  if(id==='now')return P.every(function(p){return !pp(p)||p.carrier});
  if(id==='use')return P.every(function(p){return !pp(p)||digits(p.use)});
  if(id==='phone')return !!C.phonePlan;if(id==='net')return !!C.netHave;if(id==='need')return !!((C.need||[]).length||C.card);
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
    if(b.dataset.pc){readP();var p=P[+b.dataset.pi],k=b.dataset.pc,v=b.dataset.v;
      if(k==='carrier'){var was=ckey(p.carrier);p.carrier=(p.carrier||'').indexOf(v)===0?'':v;if(ckey(p.carrier)!==was&&findPlan(p)===null)p.plan=p.plan&&was?'':p.plan;p.mvno=''}
      else p[k]=p[k]===v?'':v;touch(true);return}
    if(!b.classList.contains('c'))return;
    var g=b.parentElement,k2=g.dataset.k;if(!k2)return;
    if(g.dataset.multi){var a=C[k2]||[];var j=a.indexOf(b.dataset.v);if(j>=0)a.splice(j,1);else a.push(b.dataset.v);C[k2]=a}else C[k2]=C[k2]===b.dataset.v?'':b.dataset.v;
    if(k2==='phonePlan'){if(C.phonePlan==='지금 폰 그대로 쓸래요')C.type='유심 단독';else if(C.type==='유심 단독')C.type=''}
    if(k2==='house'&&C.house==='혼자 볼게요')P=P.slice(0,1);
    touch(true)};
  cf.oninput=function(e){var t=e.target;if(t.dataset.k){C[t.dataset.k]=t.type==='checkbox'?t.checked:t.value}
    if(t.dataset.pk){readP();var i2=+t.dataset.pi;if(t.dataset.pk==='mvno'){P[i2].carrier='알뜰폰'+(t.value.trim()?' · '+t.value.trim():'')}
      if(t.dataset.pk==='plan'){var x=findPlan(P[i2]);var inf=$('[data-info="'+i2+'"]');if(inf)inf.textContent=planInfo(P[i2]);if(x&&!digits(P[i2].bill)){P[i2].bill=String(x.f);var bi=$('[data-pi="'+i2+'"][data-pk="bill"]');if(bi)bi.value=P[i2].bill}}
      if(t.dataset.pk==='use'){var sg=$('[data-sugg="'+i2+'"]');if(sg)sg.textContent=sugg(P[i2])}}
    if(t.id==='famArea'||t.id==='famTitle'){S.fam.family=S.fam.family||{};S.fam.family[t.id==='famArea'?'area':'title']=t.value}touch()};
  cf.addEventListener('focusout',function(e){var t=e.target;if(t.dataset.pk==='phone'){var f=fmtPhone(t.value);if(f!==t.value){t.value=f;readP();touch()}
    if(!S.fam.fid&&t.dataset.pi==='0'&&digits(f).length>=10)call('findByPhone',f).then(function(x){if(x){toast('이 번호는 「'+x.title+'」 가족에 있습니다. 그 가족으로 바꿉니다');call('getFamily',x.fid).then(function(fam){var keep=clone(C);S.fam=fam;var m=fam.members.filter(function(mm){return digits(mm.phone)===digits(f)})[0];if(m){var cur=P[0];P[0]=clone(m);Object.keys(cur).forEach(function(k){if(cur[k]&&!P[0][k])P[0][k]=cur[k]})}C=keep;renderConsult()})}})}});
  $('#bCopy').onclick=copy;$('#bCopy2').onclick=copy;$('#bSave').onclick=saveC;
  update();
}
function readP(){$$('#cf [data-pk]').forEach(function(el){var p=P[+el.dataset.pi];if(p&&el.dataset.pk!=='mvno')p[el.dataset.pk]=el.value.trim()});if(P[0]){C.name=P[0].name;C.phone=P[0].phone}}
function touch(rerender){S.dirty=true;ls('hg-draft',{at:new Date().toLocaleString('ko-KR'),cid:S.cid,data:C,people:P,fam:S.fam});if(rerender)renderConsult();else update()}
function misses(){
  var tp=C.topic||'',signup=(C.stage||'').indexOf('가입')===0,miss=[],p0=P[0]||{};
  if(!p0.name)miss.push('대표 고객 이름');if(!digits(p0.phone))miss.push('대표 고객 번호');
  if(tp!=='인터넷·TV'){P.forEach(function(p){if(p.name&&!p.carrier)miss.push(p.name+' 지금 통신사')});if(tp&&!C.type)miss.push('개통 유형')}
  if(C.contract==='모름')miss.push('위약금·남은 약정 (고객센터 앱·114)');
  if(!C.netHave)miss.push('집 인터넷 있는지 (모든 손님)');
  if(signup){if(!C.support||C.support==='아직 미정')miss.push('지원 방식');if(!C.openDay)miss.push('개통 예정일');if(tp!=='인터넷·TV'&&!C.six)miss.push('6개월 유지 프로그램 가입 확인');if(!C.prepay)miss.push('현금선입금 누가 냈는지');if(!C.consent)miss.push('개인정보 동의')}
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
  var p0=P[0]||{},nm=p0.name||'(이름)';
  if(signup){var h=[nm+' 가입'];if(s.gift)h.push(s.gift);if(s.openDay)h.push(s.openDay.slice(5).replace('-','/')+' 개통');L.push(h.join(' · '))}else L.push(nm+' 처방전');
  add('연락처',fmtPhone(p0.phone));add('상담',tp);add('누구',s.house);add('문진표',s.intake);add('자료',s.proof);
  if(tp!=='인터넷·TV'){
    P.forEach(function(p,i){if(!p.name&&!p.phone)return;var x=findPlan(p);L.push('','[지금 휴대폰 · '+(p.name||'')+(p.rel?' ('+p.rel+')':'')+']');if(i)add('연락처',fmtPhone(p.phone));add('나이대',p.age);add('통신사',p.carrier);add('요금제',p.plan+(x?' (정가 '+won(x.f)+' · '+x.d+')':''));add('월 청구',won(p.bill));add('평균 사용',p.use?digits(p.use)+'GB':'');add('기종',p.device);add('약정·할부 끝',p.end);add('결합',p.combo);add('복지할인',p.welfare);if(i===0){add('지금 약정',s.contract);add('남은 할부·위약금',s.left)}});
    L.push('','[원하는 것]');add('폰 계획',s.phonePlan);add('개통유형',s.type==='유심 단독'?'무선 · 유심단독':s.type);add('기종',s.want);add('통신사',s.toCarrier);add('희망 월 요금',won(s.budget));add('기기값',s.pay);add('중요',(s.prio||[]).join(', '))}
  if(s.netHave||tp==='인터넷·TV'||tp==='둘 다'){L.push('','[인터넷·TV]');add('집 인터넷',s.netHave);add('지금 통신사',s.netCarrier);add('속도',s.speed);add('TV',s.tv);add('월 요금',won(s.netBill));add('약정 만료',s.netEnd);add('받은 사은품',s.netGift);add('쓰는 방식',(s.netUse||[]).join(', '));add('이사',s.move);add('지역',fam.area);add('희망 설치일',s.installDay)}
  L.push('','[손님 사정]');add('사정',(s.need||[]).join(', '));add('OTT·멤버십',s.ott);add('제휴카드',s.card);
  L.push('','[진행]');add('단계',s.stage);add('지원 방식',s.support);add('개통 예정일',s.openDay);add('매장 조건',s.gift);add('현금선입금',s.prepay);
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
    call('saveConsult',{cid:S.cid,fid:S.fam.fid,data:C,people:P,family:{title:fam.title,area:fam.area,net:[C.netCarrier,C.speed,C.tv].filter(Boolean).join(' · ')}}).then(function(r){
      S.dirty=false;ls('hg-draft',null);toast('저장했습니다');var sc=S.sc;
      call('getFamily',r.fid).then(function(fam){S.fam=fam;var c=fam.consults.filter(function(x){return x.cid===r.cid})[0];openConsultData(r.cid,c?c.data:C,c&&c.data.people||P);S.sc=sc;renderConsult()});
    }).catch(function(){btn.disabled=false});
  };
  if(bad)armed(btn,(bad.name||'')+' 번호 '+digits(bad.phone).length+'자리 · 그래도 저장',go);else go();
}

