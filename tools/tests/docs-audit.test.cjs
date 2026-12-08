'use strict';
// Penjaga dokumen: path, skrip npm, dan nama fungsi yang dirujuk dokumen aktif harus benar-benar ada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { docProblems, DOCS_GLOB_NOTE } = require('../lib/docs-audit.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const mk = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  for (const [rel, txt] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), txt);
  }
  return d;
};
const BASE = {
  'package.json': JSON.stringify({ scripts: { test: 'x', 'sync:docs': 'x' } }),
  'ACTIVE/a.gs': 'function nsAda() {}\nfunction getNsData(x) {}\nfunction nsPriv_() {}\n',
  'tools/ada.cjs': '// x\n',
  'CLAUDE.md': '',
};
const withDoc = (txt) => mk({ ...BASE, 'CLAUDE.md': txt });

test('repo nyata: dokumen aktif tidak merujuk path, skrip, atau fungsi yang hilang', () => {
  assert.deepEqual(docProblems(ROOT), []);
});

test('detektor: rujukan benar tidak dilaporkan', () => {
  const d = withDoc('Lihat `tools/ada.cjs`, jalankan `npm run sync:docs` dan `nsAda()` serta `nsPriv_`.');
  assert.deepEqual(docProblems(d), []);
});

test('detektor: path hilang dilaporkan', () => {
  const p = docProblems(withDoc('Lihat `tools/tidak-ada.cjs`.'));
  assert.deepEqual(p.map((x) => x.ref + ':' + x.reason), ['tools/tidak-ada.cjs:path tidak ada']);
});

test('detektor: skrip npm hilang dilaporkan, "pnpm dlx" bukan skrip', () => {
  const p = docProblems(withDoc('Jalankan npm run audit:lama. Atau pnpm dlx gitnexus.'));
  assert.deepEqual(p.map((x) => x.ref + ':' + x.reason), ['audit:lama:skrip npm tidak ada di package.json']);
});

test('detektor: nama fungsi hilang dilaporkan', () => {
  const p = docProblems(withDoc('Fungsi `nsHilang()` dan `getNsLama` dipakai.'));
  assert.deepEqual(p.map((x) => x.ref).sort(), ['getNsLama', 'nsHilang']);
});

test('detektor: blok kode berpagar dan placeholder diabaikan', () => {
  const d = withDoc('```\nnpm run tidakada\n`tools/x.cjs`\n```\nLihat `tools/<nama>.cjs` dan `ACTIVE/*.gs`.');
  assert.deepEqual(docProblems(d), []);
});

test('cakupan dokumen disebut eksplisit', () => {
  assert.match(DOCS_GLOB_NOTE, /CLAUDE\.md/);
});
