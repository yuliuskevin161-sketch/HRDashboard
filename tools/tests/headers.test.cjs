'use strict';
// Penjaga aturan header dinamis: kolom dicari lewat nama header (alias), field wajib harus punya alias,
// field yang dibaca kode harus terdaftar, dan (bila fixture lokal ada) header sheet nyata harus terselesaikan.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadAliasTables, staticHeaderProblems, fixtureHeaderProblems, resolveField } = require('../lib/headers.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const mk = (src) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hdr-'));
  fs.mkdirSync(path.join(d, 'ACTIVE'));
  fs.writeFileSync(path.join(d, 'ACTIVE', 'ns domain.gs'), src);
  return d;
};
const GOOD = `(function(){
  const NS_COLUMN_ALIASES = {
    nik: ['NIK', 'No NIK'],
    nama: ['NAMA']
  };
  const NS_REQUIRED_FIELDS = ['nik', 'nama'];
  const NS_MANNING_COLUMN_ALIASES = { periode: ['Periode'] };
  function x(row, index) { return nsCell_(row, index, 'nik') + nsCell_(row, index, 'nama'); }
})();
`;

test('repo nyata: tabel alias terbaca dan tidak ada masalah statis', () => {
  const t = loadAliasTables(ROOT);
  assert.ok(Object.keys(t.columns).length > 30, 'alias kolom NS terbaca');
  assert.ok(t.required.includes('nik'));
  assert.deepEqual(staticHeaderProblems(ROOT), []);
});

test('repo nyata: header sheet fixture lokal menyelesaikan semua field wajib', (t) => {
  if (!fs.existsSync(path.join(ROOT, 'tools', 'sheet_values.json'))) return t.skip('fixture lokal tidak ada (gitignored)');
  assert.deepEqual(fixtureHeaderProblems(ROOT), []);
});

test('detektor: sumber baik tidak menghasilkan masalah', () => {
  assert.deepEqual(staticHeaderProblems(mk(GOOD)), []);
});

test('detektor: field wajib tanpa alias dilaporkan', () => {
  const p = staticHeaderProblems(mk(GOOD.replace("['nik', 'nama']", "['nik', 'nama', 'status']")));
  assert.deepEqual(p.map((x) => x.field + ':' + x.reason), ['status:wajib tapi tidak punya alias']);
});

test('detektor: field dibaca kode tapi tidak terdaftar dilaporkan', () => {
  const p = staticHeaderProblems(mk(GOOD.replace("'nama');", "'nama') + nsCell_(row, index, 'liar');")));
  assert.deepEqual(p.map((x) => x.field + ':' + x.reason), ['liar:dibaca kode tapi tidak ada di alias']);
});

test('detektor: tabel alias hilang = gagal tertutup, bukan 0 masalah', () => {
  assert.throws(() => staticHeaderProblems(mk('function a() {}')), /NS_COLUMN_ALIASES/);
});

test('resolveField: cocok persis tanpa peka huruf besar, lalu cocok tag', () => {
  assert.equal(resolveField(['x', 'Nik'], ['NIK']), 1);
  assert.equal(resolveField(['x', 'No. KTP'], ['NO KTP']), 1);
  assert.equal(resolveField(['x', 'lain'], ['NIK']), -1);
});

test('fixtureHeaderProblems: header wajib hilang dilaporkan (fixture sintetis)', () => {
  const d = mk(GOOD);
  fs.mkdirSync(path.join(d, 'tools'));
  fs.writeFileSync(path.join(d, 'tools', 'sheet_values.json'), JSON.stringify([['No', 'NIK']]));
  assert.deepEqual(fixtureHeaderProblems(d).map((x) => x.field), ['nama']);
});
