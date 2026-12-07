const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const read = (f) => fs.readFileSync(path.resolve(__dirname, '../../active trial/' + f), 'utf8');

test('tier "watch" (61-90 hari) punya kolom kanban, filter, dan hitungan', () => {
  const html = read('TrialFrontendHr.html');
  assert.match(html, /hr-kanban-col col-watch/);
  assert.match(html, /setContractTier\(\\'watch\\'\)/);
  assert.match(html, /const countWatch/);
});

test('kolom kosong tidak lagi berlabel "Aman"', () => {
  assert.doesNotMatch(read('TrialFrontendHr.html'), /Tidak ada karyawan di tier ini \(Aman\)/);
});

test('karyawan tanpa tanggal kontrak dihitung backend dan diperingatkan di UI', () => {
  assert.match(read('trial_hr_domain.gs'), /tanpaTanggalKontrak:\s*records\.filter/);
  assert.match(read('TrialFrontendHr.html'), /belum punya tanggal akhir kontrak/);
});
