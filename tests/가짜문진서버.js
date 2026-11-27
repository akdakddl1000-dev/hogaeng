// 검사용 — 손님 폰 문진 화면의 서버(Apps Script google.script.run)를 흉내 냅니다.
window.__받은 = {사진:[], 제출:[]};
window.문진서버 = {
  사진: async (세션, b64, 종류, 동의) => { window.__받은.사진.push({세션, 길이:b64.length, 종류, 동의}); await new Promise(r=>setTimeout(r,400));
    return {결과:{요금화면인가:true, 통신사:'KT', 회선:[{요금제이름:'베이직', 월정액:80000, 선택약정:'있음', 약정개월:24, 약정남은개월:15, 할부:'있음', 월할부금:41500, 할부잔액:400000, 할부남은개월:10, 데이터사용GB:12}], 결합:'있음', 결합이름:'KT_총액결합', 인터넷:'있음', 인터넷월요금:33000, 못읽은것:[]}}; },
  제출: async (문) => { window.__받은.제출.push(JSON.parse(JSON.stringify(문))); return {ok:true, receipt_id:'J시험1'}; }
};
