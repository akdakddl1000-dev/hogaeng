/* 새 주소(http://localhost)에서 처음 열릴 때, 파일로 열던 때의 설정을 한 번 받아 옵니다 (2026-12-23 · 옮기기.html과 짝).
   다른 스크립트보다 먼저 돌아야 하므로 일부러 기다렸다가(동기) 받습니다. 이미 있는 값은 덮어쓰지 않습니다. */
(function(){
  if(typeof location === "undefined" || location.protocol !== "http:") return;
  if(!/[?&]moved=1/.test(location.search)){
    // 막 켠 크롬이 저장된 설정을 「없음」으로 읽는 때가 있어, 비었으면 딱 한 번 새로 고침 (2026-12-26 — 새로 고치면 보임)
    try { if(window.top === window && !localStorage.length && !sessionStorage.getItem("참셈_다시읽음")){ sessionStorage.setItem("참셈_다시읽음", "1"); location.reload(); } } catch(e){}
    return;
  }
  try {
    var x = new XMLHttpRequest(); x.open("GET", "/_move", false); x.send();
    var 짐 = x.status === 200 ? JSON.parse(x.responseText || "{}") : {}, n = 0;
    for(var k in 짐){ if(/^(참셈|브리핑_)/.test(k) && typeof 짐[k] === "string" && localStorage.getItem(k) === null){ localStorage.setItem(k, 짐[k]); n++; } }
    document.documentElement.dataset.옮김 = String(n);
  } catch(e){ document.documentElement.dataset.옮김 = "오류"; }
  try { history.replaceState(null, "", location.pathname); } catch(e){}
})();
