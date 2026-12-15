import json, os, sys
from playwright.sync_api import sync_playwright
R='/home/claude/hogaeng'; rows=json.load(open('/tmp/가상/대기.json')); 기록={}
def 돌리기(pg, i, 이름):
    pg.evaluate("탭열기('in')"); pg.click('text=대기 손님 새로 고침'); pg.wait_for_timeout(500)
    pg.locator('#대기손님 button:has-text("불러오기")').nth(i).click(); pg.wait_for_timeout(500)
    남 = pg.evaluate("문_남은()"); 못 = rows[i]['못쓰는칸']
    for k in 남['필수']:
        el=f'[data-m="{k}"]'
        if k=='netOn': pg.select_option(el,'0')
        elif k=='bundle': pg.select_option(el,'')
    칸 = pg.evaluate("({c:$('carrier').value,b:$('bundle').value,n:$('netOn').value,f:$('netFee').value,w:$('want').value,사람:상태.사람.map(p=>({정가:p.요금제정가,이름:p.요금제이름,선약:p.선약,할부:p.월할부금,잔액:p.할부잔액,경과:p.선약경과월,GB:p.월데이터GB,폰:p.지금폰}))})")
    pg.screenshot(path=f'/tmp/가상/{이름}_1_불러오기.png', full_page=False)
    pg.click('#대기손님 button.act'); pg.wait_for_timeout(1200)
    rx = pg.inner_text('#rx')
    pg.screenshot(path=f'/tmp/가상/{이름}_2_진단.png', full_page=True)
    with pg.context.expect_page() as pp: pg.click('text=손님에게 보여주기')
    손 = pp.value; 손.wait_for_timeout(2000); 손.screenshot(path=f'/tmp/가상/{이름}_3_손님화면.png', full_page=True); 손님글 = 손.inner_text('body'); 손.close()
    with pg.context.expect_page() as pp: pg.click('button:has-text("처방전")')
    처 = pp.value; 처.wait_for_timeout(2000); 처.screenshot(path=f'/tmp/가상/{이름}_4_처방전.png', full_page=True); 처방글 = 처.inner_text('body'); 처.close()
    기록[이름] = {'남은필수':남, '칸':칸, '진단':rx[:2500], '손님':손님글[:1500], '처방':처방글[:2000], '못쓰는칸':못}
with sync_playwright() as p:
    b=p.chromium.launch(); cx=b.new_context(viewport={'width':1250,'height':1000}); 보낸=[]
    def CRM(route):
        j=json.loads(route.request.post_data); 보낸.append(j.get('action') or j.get('stage'))
        몸={'ok':True,'rows':rows} if j.get('action')=='munjin_list' else {'ok':True,'status':'확정','receipt_id':'J가상'}
        route.fulfill(status=200,content_type='application/json',body=json.dumps(몸,ensure_ascii=False))
    cx.route('https://script.google.com/**', CRM)
    pg=cx.new_page(); 오류=[]; pg.on('pageerror',lambda e:오류.append(str(e))); pg.on('dialog',lambda d:d.accept())
    pg.goto('file://'+R+'/chamsem/참셈.html'); pg.wait_for_timeout(600)
    pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/T/exec', token:'tok'}))")
    돌리기(pg,0,'KT묶음')
    돌리기(pg,1,'LG묶음')
    기록['CRM에 보낸 것']=보낸; 기록['화면오류']=오류
    b.close()
json.dump(기록,open('/tmp/가상/결과.json','w'),ensure_ascii=False,indent=1)
for k,v in 기록.items():
    if isinstance(v,dict): print('=====',k,'\n남은필수',v['남은필수'],'\n칸',json.dumps(v['칸'],ensure_ascii=False),'\n--- 진단 ---\n',v['진단'][:1800])
print('CRM',기록['CRM에 보낸 것'],'오류',기록['화면오류'])
