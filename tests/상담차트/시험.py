import asyncio
"""상담차트 새 판 시험 — 가짜 시트에서 Code.gs를 그대로 돌리고 7장면을 실제로 눌러 저장·다시 열기까지
    python3 tests/상담차트/시험.py   (화면은 /tmp/상담차트시험/)"""
import pathlib, json, subprocess
R=pathlib.Path(__file__).resolve().parents[2]; T=pathlib.Path('/tmp/상담차트시험'); T.mkdir(exist_ok=True)
subprocess.run(['python3',str(R/'tools/build_상담차트.py')],check=True)
h=(R/'crm/상담차트/Index.html').read_text(); code=(R/'crm/상담차트/Code.gs').read_text(); fake=(pathlib.Path(__file__).parent/'가짜시트.js').read_text()
(T/'page.html').write_text(h.replace('<script>\n(function(){','<script>'+fake+'\n__boot('+json.dumps(code)+');</script>\n<script>\n(function(){',1))
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1200,'height':900})
        errs=[]; pg.on('console',lambda m: m.type=='error' and errs.append(m.text)); pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('file://'+str(T/'page.html')); await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(T/'0_home.png'),full_page=True)
        # 오늘 문진표 손님으로 시작
        await pg.click('#intake li[data-i="0"]'); await pg.wait_for_timeout(400)
        await pg.click('button.c[data-v="가족이 같이 왔어요"]'); await pg.wait_for_timeout(200)
        await pg.click('button[data-pc="age"][data-pi="0"][data-v="35~64세"]'); await pg.click('[data-k="topic"] button[data-v="둘 다"]')
        await pg.click('#bAddP'); await pg.wait_for_timeout(200)
        await pg.fill('[data-pi="1"][data-pk="name"]','시험배우자'); await pg.fill('[data-pi="1"][data-pk="rel"]','배우자'); await pg.fill('[data-pi="1"][data-pk="phone"]','010-9876')
        await pg.screenshot(path=str(T/'1_who.png'),full_page=True)
        await pg.click('button[data-go="1"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-k="caps"] button[data-v="요금제·청구 화면"]')
        await pg.click('button[data-pc="carrier"][data-pi="1"][data-v="LG U+"]')
        await pg.fill('[data-pi="0"][data-pk="plan"]','베이직110GB · 성인')
        await pg.click('button[data-pc="contract"][data-pi="0"][data-v="선택약정"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-pi="0"][data-pk="fee"]','91520')
        await pg.click('button[data-qk="combo"][data-pi="0"][data-fill="없음"]'); await pg.wait_for_timeout(150)
        await pg.click('button[data-pc="age"]') if False else None
        await pg.click('button[data-pc="contract"][data-pi="1"][data-v="모름"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-pi="1"][data-pk="plan"]','5G 프리미어 에센셜 · 5G 성인')
        await pg.click('button.c[data-v="모름"][aria-pressed]') if False else None
        await pg.screenshot(path=str(T/'2_now.png'),full_page=True)
        info0=await pg.text_content('[data-info="0"]'); bill0=await pg.input_value('[data-pi="0"][data-pk="bill"]')
        await pg.click('button[data-go="2"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-pi="0"][data-pk="use"]','15'); await pg.fill('[data-pi="1"][data-pk="use"]','3')
        sg0=await pg.text_content('[data-sugg="0"]')
        await pg.screenshot(path=str(T/'3_use.png'),full_page=True)
        await pg.click('button[data-go="3"]'); await pg.wait_for_timeout(200)
        await pg.click('button[data-pc="phonePlan"][data-pi="0"][data-v="지금 폰 그대로 쓸래요"]'); await pg.wait_for_timeout(200)
        await pg.click('button[data-pc="phonePlan"][data-pi="1"][data-v="새 폰으로 바꿀래요"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-pi="1"][data-pk="want"]','갤럭시 S26')
        await pg.click('button[data-pc="cond"][data-pi="0"][data-v="보통"]')
        await pg.screenshot(path=str(T/'4_phone.png'),full_page=True)
        await pg.click('button[data-go="4"]'); await pg.wait_for_timeout(200)
        await pg.click('button.c[data-v="집에 있음"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-k="netCarrier"] button[data-v="KT"]'); await pg.click('[data-k="speed"] button[data-v="500M"]')
        await pg.click('[data-k="tvCount"] button[data-v="1대"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-k="tvGrade"]','베이직'); await pg.fill('[data-k="settop"]','기가지니4')
        wref=await pg.text_content('#wiredRef'); print('WIRED',wref)
        assert '월 46,200원' in wref, wref
        assert await pg.locator('[data-k="netGift"]').count()==0
        await pg.click('[data-k="netAge"] button[data-v="가입한 지 1년 안 됨"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-k="netGift"]','30만'); assert await pg.locator('[data-k="netStart"]').count()==1
        await pg.fill('[data-k="netBill"]','38500'); await pg.click('[data-k="netUse"] button[data-v="재택·화상회의"]')
        await pg.screenshot(path=str(T/'5_net.png'),full_page=True)
        await pg.click('button[data-go="5"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-k="when"] button[data-v="이번 달 안에"]'); await pg.click('[data-k="otts"] button[data-v="넷플릭스"]'); await pg.click('[data-k="need"] button[data-v="매장·대리점 도움 필요"]'); await pg.click('[data-k="card"] button[data-v="카드 실적 없음·모름"]')
        await pg.click('button[data-go="6"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-k="stage"] button[data-v="상담만 (처방전)"]'); await pg.click('[data-k="result"] button[data-v="보류 (다시 연락)"]'); await pg.wait_for_timeout(150); await pg.click('button[data-next="3"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-k="staff"]','보스')
        await pg.screenshot(path=str(T/'6_go.png'),full_page=True)
        msg=await pg.text_content('#out'); miss=await pg.text_content('#miss')
        await pg.click('#bSave'); await pg.wait_for_timeout(800)
        sh=await pg.evaluate('JSON.stringify({f:__SH["가족"].d,m:__SH["가족구성원"].d,c:__SH["상담기록"].d.map(r=>r.slice(0,15).concat([r[17],r[18],r[19]]))})')
        await pg.screenshot(path=str(T/'7_saved.png'),full_page=True)
        # 다시 열기
        await pg.click('#bBack'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(T/'8_home2.png'),full_page=True)
        await pg.click('#recent li'); await pg.wait_for_timeout(500)
        reopened=await pg.text_content('#out')
        print('INFO0',info0,'| BILL0',bill0); print('SUGG0',sg0); print('MSG\n'+msg); print('MISS',miss)
        d=json.loads(sh); print('FAM',d['f']); print('MEM',d['m']); print('CON',d['c'])
        print('REOPEN SAME',reopened==msg); print('ERRS',errs)
        assert reopened==msg and len(d['m'])==3 and '폰 계획: 지금 폰 그대로 쓸래요' in msg and '원하는 기종: 갤럭시 S26' in msg and '결합: 없음' in msg and bill0=='69000' and not [e for e in errs if 'ERR_FAILED' not in e]
        # 대표 연락처로 가족 찾기 · 제목 줄 무시
        r=await pg.evaluate('''(()=>{var c=__SH["상담기록"];c.d.splice(1,0,c.d[0].slice());var f=__SH["가족"].d[1];f[2]="010-5555-6666";
          return JSON.stringify({by:findByPhone("010-5555-6666"),n:rows_("consult").length})})()''')
        r=json.loads(r); print('FAMPHONE',r); assert r['by'] and r['by']['fid']==d['f'][1][0] and r['n']==1
        assert msg.index('약정: 선택약정')<msg.index('[지금 휴대폰 · 시험배우자') and '오늘 해지하면 내는 돈: 91,520원' in msg and '시험배우자 약정 방식 (고객센터 앱·114)' in miss and '구독: 넷플릭스' in msg and 'TV: 1대 · 베이직 · 셋톱 기가지니4' in msg and '받은 사은품: 30만' in msg
        print('✔ 상담차트 시험 통과')
        await b.close()
asyncio.run(main())
