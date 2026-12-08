'use strict';
// Penjaga kontrak fungsi publik: setiap fungsi yang dipanggil HTML lewat google.script.run
// harus ada sebagai fungsi tingkat atas di .gs dan tidak berakhiran "_" (privat di Apps Script).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { clientCalls, serverFunctions, publicApiProblems } = require('../lib/public-api.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const mk = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pubapi-'));
  for (const [rel, txt] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), txt);
  }
  return d;
};

test('repo nyata: semua panggilan HTML punya fungsi publik di .gs', () => {
  assert.deepEqual(publicApiProblems(ROOT), []);
});

test('repo nyata: kontrak yang dipakai klien tidak berkurang diam-diam', () => {
  const got = [...clientCalls(ROOT)].sort();
  for (const n of ['getNsContractData', 'getNsHeadcountData', 'getNsManningData', 'getNsRecruitmentData', 'getSessionUserInfo', 'userLogin']) {
    assert.ok(got.includes(n), 'penjelajah tidak menemukan ' + n + '; ditemukan: ' + got.join(','));
  }
});

test('detektor: panggilan rantai google.script.run ditemukan', () => {
  const d = mk({ 'ACTIVE/a.html': 'google.script.run\n  .withSuccessHandler(function(r){})\n  .fooBar(1, 2);' });
  assert.deepEqual([...clientCalls(d)], ['fooBar']);
});

test('detektor: peta fnMap string ikut terbaca', () => {
  const d = mk({ 'ACTIVE/a.html': "const fnMap = {\n a: 'getNsXData',\n b: 'getNsYData'\n};\ngoogle.script.run[handler]" });
  assert.deepEqual([...clientCalls(d)].sort(), ['getNsXData', 'getNsYData']);
});

test('detektor: fungsi hilang atau privat dilaporkan', () => {
  const d = mk({
    'ACTIVE/a.html': 'google.script.run\n  .withSuccessHandler(f)\n  .hilang(1);\ngoogle.script.run\n  .withSuccessHandler(f)\n  .rahasia_(1);\ngoogle.script.run\n  .withSuccessHandler(f)\n  .ada(1);',
    'ACTIVE/x.gs': 'function ada() {}\nfunction rahasia_() {}\n',
  });
  const p = publicApiProblems(d).map((x) => x.name + ':' + x.reason).sort();
  assert.deepEqual(p, ['hilang:tidak ada di .gs', 'rahasia_:privat (akhiran _)']);
});

test('serverFunctions membaca function tingkat atas saja', () => {
  const d = mk({ 'ACTIVE/x.gs': 'function a() {}\n  function dalam() {}\nconst f = 1;\nfunction b_(x) {}\n' });
  assert.deepEqual([...serverFunctions(d)].sort(), ['a', 'b_']);
});
