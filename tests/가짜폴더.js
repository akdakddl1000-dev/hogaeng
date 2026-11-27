// 검사용 — 크롬 폴더 손잡이(File System Access)와 단가표 사진을 흉내 냅니다. 화면 코드에는 쓰지 않습니다.
window.가짜폴더 = function(이름, 파일들){
  const 하위 = {};
  const 손 = {kind:'directory', name:이름, 파일들, 하위,
    async *values(){ for(const f of 파일들) yield {kind:'file', name:f.name, getFile: async()=>f}; for(const k in 하위) yield 하위[k]; },
    async getDirectoryHandle(n, o={}){ if(!하위[n]){ if(!o.create) throw new DOMException('없음','NotFoundError'); 하위[n]=가짜폴더(n,[]); } return 하위[n]; },
    async getFileHandle(n, o={}){ return {kind:'file', name:n, getFile: async()=>파일들.find(f=>f.name===n),
      createWritable: async()=>{ let 글=''; return {write: async d=>{글=d}, close: async()=>{ const i=파일들.findIndex(f=>f.name===n); const f=new File([글], n, {type:'application/json', lastModified:Date.now()}); if(i>=0) 파일들[i]=f; else 파일들.push(f); }}; }}; },
    async queryPermission(){ return 'granted'; }, async requestPermission(){ return 'granted'; }};
  return 손;
};
window.표사진 = async function(이름, 글){   // 단가표처럼 보이는 그림 (시험용)
  const c = document.createElement('canvas'); c.width = 1400; c.height = 900; const g = c.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,1400,900); g.fillStyle='#111'; g.font='bold 40px sans-serif'; g.fillText(글, 40, 70);
  g.font='26px sans-serif'; const 열=['기종','115군 신규','MNP','기변','95군 신규','MNP','기변'];
  열.forEach((t,i)=>g.fillText(t, 40+i*190, 140));
  ['S26','S26+','S26 Ultra','플립8-256','폴드8-256','IP17 Pro'].forEach((m,r)=>{ g.fillText(m, 40, 200+r*60); [23,79,58,17,74,49].forEach((v,i)=>g.fillText(String(v), 230+i*190, 200+r*60)); });
  const b = await new Promise(ok=>c.toBlob(ok,'image/png'));
  return new File([b], 이름, {type:'image/png', lastModified: Date.now()});
};
