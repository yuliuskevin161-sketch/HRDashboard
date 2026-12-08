// Menyamakan salinan dengan sumbernya. Pakai: npm run sync:docs   (atau: node tools/sync-docs.cjs [agent|graphify])
//  agent    : gemini.md dan AGENTS.md disalin dari CLAUDE.md (acuan; edit CLAUDE.md saja).
//  graphify : graphify-input/ disalin dari ACTIVE/ dan documentation/ (dibaca indeks GitNexus/Graphify).
// Jalankan sesudah `gitnexus analyze` (menulis ulang blok di berkas agen) dan sesudah mengubah ACTIVE/ atau documentation/.
const path = require('node:path');
const L = require('./lib/doc-sync.cjs');

const root = path.resolve(__dirname, '..');
const what = process.argv[2] || 'all';
if (!['all', 'agent', 'graphify'].includes(what)) {
  console.error('argumen tidak dikenal: ' + what + ' (pakai agent | graphify)');
  process.exit(2);
}
const show = (label, done) => console.log(label + ': ' + (done.length ? 'disalin -> ' + done.join(', ') : 'sudah sama'));
if (what !== 'graphify') show('berkas agen', L.syncAgentDocs(root));
if (what !== 'agent') show('graphify-input', L.syncParity(root));
const left = [...(what !== 'graphify' ? L.agentDocDiffs(root) : []), ...(what !== 'agent' ? L.parityDiffs(root) : [])];
if (left.length) {
  console.error('MASIH BERBEDA: ' + left.map((x) => (x.file || x.to) + ' (' + x.reason + ')').join('; '));
  process.exit(1);
}
