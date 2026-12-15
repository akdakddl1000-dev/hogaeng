const fs=require('fs'),vm=require('vm'),R='/home/claude/hogaeng';
const 앱=require(R+'/tests/가짜앱스크립트.js')({속성:{SHEET_ID:'S',TOKEN:'tok'}});const ctx=vm.createContext(앱.g);
vm.runInContext(fs.readFileSync(R+'/crm/완성본/호갱약방_대장_캘린더.gs','utf8')+'\n'+fs.readFileSync(R+'/crm/참셈문진.gs','utf8')+'\n;globalThis.__부르기=(식)=>eval(식);',ctx);
const H=['상담ID','상담일시','가족ID','고객명','연락처','상담','단계','원하는 것','지원 방식','개통 예정일','매장 조건','현금선입금','6개월 프로그램','동의','메모','상담 내용(전체)','수정일시','결과','다시 연락할 날','상담사'];
const sh=앱.ss.insertSheet('상담기록');sh.appendRow(H);const d=JSON.parse(fs.readFileSync(''+__dirname+'/가족.json','utf8'));
const r=H.map(()=>'');r[0]='S261215210000gasa';r[1]=new Date().toISOString().slice(0,10)+' 21:00';r[3]='가상엄마';r[15]=JSON.stringify(d);r[17]='진행 중';sh.appendRow(r);
const j=JSON.parse(ctx.__부르기(`doPost({postData:{contents:${JSON.stringify(JSON.stringify({token:'tok',action:'munjin_list'}))}}}).getContent()`));
fs.writeFileSync('/tmp/가상/대기.json',JSON.stringify(j.rows));
j.rows.forEach(x=>console.log(x.receipt_id,'|',x.묶음,'| 정확도',x.정확도,'| 못쓰는칸',x.못쓰는칸.length));
