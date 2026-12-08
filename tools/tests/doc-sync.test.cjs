// Menjaga dua hal yang dulu hanya disalin manual (diadopsi dari DT SUMMARY, 8 Des 2026):
//  1. CLAUDE.md, AGENTS.md, dan gemini.md identik (acuan: CLAUDE.md).
//  2. Salinan indeks graphify-input/ identik dengan sumbernya (ACTIVE/ dan documentation/).
// Bila gagal: `npm run sync:docs`. Perhatian: `gitnexus analyze` menulis ulang blok gitnexus di berkas agen; jalankan sync sesudahnya.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const L = require('../lib/doc-sync.cjs');

const REPO = path.resolve(__dirname, '../..');

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hr-docsync-'));
  for (const [rel, body] of Object.entries(files)) {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
  }
  return root;
}

// ------------------------------------------------------------ repo nyata ---
test('repo: CLAUDE.md, AGENTS.md, dan gemini.md identik byte demi byte', () => {
  const d = L.agentDocDiffs(REPO);
  assert.deepEqual(d, [], 'berbeda dari CLAUDE.md: ' + d.map((x) => x.file).join(', ') + '; jalankan npm run sync:docs');
});

test('repo: salinan graphify-input/ identik dengan sumbernya', () => {
  const d = L.parityDiffs(REPO);
  assert.deepEqual(d, [], 'salinan basi/hilang: ' + d.map((x) => x.to).join(', ') + '; jalankan npm run sync:docs');
});

test('repo: CLAUDE.md acuan ada dan berisi', () => {
  assert.ok(fs.statSync(path.join(REPO, 'CLAUDE.md')).size > 300);
});

// ---------------------------------------- uji detektor (kesalahan disuntik) ---
test('detektor: berkas agen yang menyimpang terdeteksi', () => {
  const root = fixture({ 'CLAUDE.md': 'acuan', 'AGENTS.md': 'acuan', 'gemini.md': 'BEDA' });
  assert.deepEqual(L.agentDocDiffs(root).map((x) => x.file), ['gemini.md']);
});

test('detektor: berkas agen yang hilang terdeteksi', () => {
  const root = fixture({ 'CLAUDE.md': 'acuan', 'gemini.md': 'acuan' });
  assert.deepEqual(L.agentDocDiffs(root).map((x) => x.file), ['AGENTS.md']);
});

test('detektor: salinan graphify-input yang basi atau hilang terdeteksi', () => {
  const root = fixture({
    'ACTIVE/ns domain.gs': 'baru', 'graphify-input/active/ns domain.js': 'lama',
    'ACTIVE/ns record.gs': 'sama', 'graphify-input/active/ns record.js': 'sama',
    'documentation/ns_record_architecture.md': 'x',
  });
  const got = L.parityDiffs(root).map((x) => x.to).sort();
  assert.ok(got.includes('graphify-input/active/ns domain.js'), 'salinan basi harus terdeteksi');
  assert.ok(got.includes('graphify-input/documentation/ns_record_architecture.md'), 'salinan hilang harus terdeteksi');
  assert.ok(!got.includes('graphify-input/active/ns record.js'), 'salinan yang sama tidak boleh dilaporkan');
});

test('detektor: sumber yang hilang dilaporkan, bukan dilewati diam-diam', () => {
  const root = fixture({ 'graphify-input/active/ns domain.js': 'x' });
  const d = L.parityDiffs(root).find((x) => x.to === 'graphify-input/active/ns domain.js');
  assert.ok(d && /sumber/i.test(d.reason), 'sumber hilang harus disebut');
});

// ----------------------------------------------------------------- sinkron ---
test('sync: memperbaiki penyimpangan lalu detektor hijau', () => {
  const root = fixture({
    'CLAUDE.md': 'acuan', 'AGENTS.md': 'x', 'gemini.md': 'y',
    'ACTIVE/ns domain.gs': 'baru', 'graphify-input/active/ns domain.js': 'lama',
  });
  L.syncAgentDocs(root);
  L.syncParity(root);
  assert.deepEqual(L.agentDocDiffs(root), []);
  assert.equal(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), 'acuan');
  assert.equal(fs.readFileSync(path.join(root, 'graphify-input/active/ns domain.js'), 'utf8'), 'baru');
});

test('sync: tidak membuat salinan dari sumber yang hilang', () => {
  const root = fixture({ 'CLAUDE.md': 'a' });
  L.syncParity(root);
  assert.ok(!fs.existsSync(path.join(root, 'graphify-input/active/ns domain.js')));
});

test('sync: tidak pernah menulis ke CLAUDE.md (acuan)', () => {
  const root = fixture({ 'CLAUDE.md': 'acuan', 'AGENTS.md': 'x', 'gemini.md': 'y' });
  L.syncAgentDocs(root);
  assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), 'acuan');
});
