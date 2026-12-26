// 참셈 엔진을 node에서 불러오는 도구 — 브라우저와 같은 파일을 같은 순서로 읽습니다.
// 사용: const 참셈 = require('./chamsem/load.js')();  참셈.run('골든실행()')
const fs = require('fs'), path = require('path'), vm = require('vm');

const 순서 = ['engine.js', 'data/창고.js', 'data/단가표.js', 'data/단가표_자동.js', 'data/공시.js', 'data/요금제.js', 'data/중고.js', 'data/알뜰매장.js', '공개정보.js', '단가표넣기.js', '엑셀단가표.js', '고객데이터.js', '가족설계표.js', 'golden.js'];

module.exports = function 불러오기(추가 = []) {
  const ctx = vm.createContext({ console, Date, Math, JSON, Intl, TextDecoder, Uint8Array, require, setTimeout });   // require·TextDecoder = 엑셀단가표.js(zip 풀기)
  for (const f of [...순서, ...추가]) {
    const p = path.isAbsolute(f) ? f : path.join(__dirname, f);
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
  }
  return { ctx, run: code => vm.runInContext(code, ctx) };
};
