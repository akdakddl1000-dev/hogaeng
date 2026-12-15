// 상담차트 → CRM 「대기 손님」 → 참셈 (2026-12-15) — 보스가 붙이는 CRM 완성본 + 참셈문진.gs 를 가짜 Apps Script에서 그대로 돌립니다.
// 「상담기록」 탭에 상담 한 건(오늘) → munjin_list에 통신사별 묶음 2개 → munjin_done 하면 그 묶음만 빠짐 · 오래된 상담·가입함은 안 뜸
// 결과 rows를 /tmp/상담차트시험/대기손님.json 에 남깁니다 (브라우저 시험이 씀)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..', '..');
const 만들기 = require('../가짜앱스크립트.js');
const 앱 = 만들기({ 속성: { SHEET_ID: 'SHEET1', TOKEN: 'tok' } });
const ctx = vm.createContext(앱.g);
vm.runInContext(fs.readFileSync(path.join(R, 'crm/완성본/호갱약방_대장_캘린더.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(R, 'crm/참셈문진.gs'), 'utf8') + '\n;globalThis.__부르기 = (식) => eval(식);', ctx);
const 포스트 = 몸 => JSON.parse(ctx.__부르기(`doPost({postData:{contents:${JSON.stringify(JSON.stringify(몸))}}}).getContent()`));
let 틀 = 0; const 봐 = (이름, 조건, 값) => { if (!조건) { 틀++; console.log('✘', 이름, JSON.stringify(값)); } else console.log('✔', 이름); };

봐('상담기록 탭이 없어도 목록은 됨', 포스트({ token: 'tok', action: 'munjin_list' }).ok === true);
const 헤드 = ['상담ID', '상담일시', '가족ID', '고객명', '연락처', '상담', '단계', '원하는 것', '지원 방식', '개통 예정일', '매장 조건', '현금선입금', '6개월 프로그램', '동의', '메모', '상담 내용(전체)', '수정일시', '결과', '다시 연락할 날', '상담사'];
const sh = 앱.ss.insertSheet('상담기록'); sh.appendRow(헤드);
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '시험가족.json'), 'utf8'));
const 지금 = new Date(), 글 = x => x.toISOString().slice(0, 10);
const 줄 = (id, 일시, 결과, 내용) => { const r = 헤드.map(() => ''); r[0] = id; r[1] = 일시; r[3] = 내용.people[0].name; r[15] = JSON.stringify(내용); r[17] = 결과; sh.appendRow(r); };
줄('S261215183000abcd', 지금, '진행 중', d);                                            // 오늘 · Date 칸 (시트가 날짜로 바꾼 경우)
줄('S261201100000aaaa', 글(new Date(Date.now() - 10 * 864e5)) + ' 10:00', '진행 중', d);  // 10일 전 → 안 뜸
줄('S261215120000bbbb', 글(지금) + ' 12:00', '가입함', d);                                // 가입함 → 안 뜸
줄('S261215130000cccc', 글(지금) + ' 13:00', '진행 중', Object.assign({}, d, { ver: undefined })); // 예전 판 → 안 뜸

let j = 포스트({ token: 'tok', action: 'munjin_list' }); if (!j.ok) console.log('목록 오류', j.error); else console.log('  목록', j.rows.map(r => r.receipt_id + ' ' + (r.묶음 || '')).join(' | '));
const 차트 = (j.rows || []).filter(r => r.종류 === '상담차트');
봐('오늘 상담 1건 → 통신사별 묶음 2개만', 차트.length === 2 && 차트.every(r => r.receipt_id.startsWith('S261215183000abcd#')), 차트.map(r => r.receipt_id));
봐('날짜 칸(Date)도 읽음 — 큰아들 약정 남은 개월이 계산됨', 차트[0].munjin.답['사람.1.약정'] && 차트[0].munjin.답['사람.1.약정'].값.남은개월 >= 0, 차트[0].munjin.답['사람.1.약정']);
봐('묶음 이름 · 정확도 · 못쓰는칸', /LG 2명/.test(차트[0].묶음) && /SK 1명/.test(차트[1].묶음) && 차트[0].정확도 > 0 && 차트[0].못쓰는칸.length > 0, 차트.map(r => [r.묶음, r.정확도, r.못쓰는칸.length]));
fs.mkdirSync('/tmp/상담차트시험', { recursive: true });
fs.writeFileSync('/tmp/상담차트시험/대기손님.json', JSON.stringify(j.rows));
const 끝 = 포스트({ token: 'tok', action: 'munjin_done', receipt_id: 차트[0].receipt_id, munjin: 차트[0].munjin });
봐('문진 확정 → ok', 끝.ok === true, 끝);
j = 포스트({ token: 'tok', action: 'munjin_list' });
const 남 = j.rows.filter(r => r.종류 === '상담차트');
봐('확정한 LG 묶음만 빠지고 SK 묶음은 남음', 남.length === 1 && /#SK$/.test(남[0].receipt_id), 남.map(r => r.receipt_id));
const 저장 = JSON.parse(sh.getRange(2, 16).getValues()[0][0]);
봐('상담 내용에 참셈확정만 더해짐 (다른 칸 그대로)', 저장.참셈확정 && 저장.참셈확정.LG && 저장.people.length === 3 && 저장.netBill === d.netBill, Object.keys(저장.참셈확정 || {}));
봐('없는 상담ID 확정 → 오류', 포스트({ token: 'tok', action: 'munjin_done', receipt_id: 'S000#LG' }).ok === false);
console.log(틀 ? `✘ ${틀}개 틀림` : '✔ CRM 상담차트 손님 통과'); process.exit(틀 ? 1 : 0);
