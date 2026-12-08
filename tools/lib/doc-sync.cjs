'use strict';
// Logika bersama untuk menjaga salinan tetap sama (dipakai tools/sync-docs.cjs dan tools/tests/doc-sync.test.cjs).
// Diadopsi dari DT SUMMARY (sync-agent-docs + tes paritas), disesuaikan untuk HR. Hanya node bawaan.
const fs = require('node:fs');
const path = require('node:path');

// Acuan = CLAUDE.md. Nama `gemini.md` huruf kecil mengikuti berkas yang sudah ter-track di repo ini (jangan ganti nama:
// perubahan huruf besar-kecil memicu CaseConflict di sinkron Google Drive).
const AGENT_REF = 'CLAUDE.md';
const AGENT_TARGETS = ['AGENTS.md', 'gemini.md'];

// [sumber, salinan] untuk indeks GitNexus/Graphify. Indeks membaca salinan .js, bukan .gs.
const PARITY_PAIRS = [
  ['ACTIVE/ns domain.gs', 'graphify-input/active/ns domain.js'],
  ['ACTIVE/ns record.gs', 'graphify-input/active/ns record.js'],
  ['ACTIVE/index.html', 'graphify-input/active/index.html'],
  ['ACTIVE/TrialFrontendHr.html', 'graphify-input/active/TrialFrontendHr.html'],
  ['documentation/ns_record_architecture.md', 'graphify-input/documentation/ns_record_architecture.md'],
  ['documentation/runtime_dependency_mapping.md', 'graphify-input/documentation/runtime_dependency_mapping.md'],
];

const abs = (root, rel) => path.join(root, rel);
const read = (root, rel) => (fs.existsSync(abs(root, rel)) ? fs.readFileSync(abs(root, rel)) : null);

function agentDocDiffs(root) {
  const ref = read(root, AGENT_REF);
  if (!ref) return [{ file: AGENT_REF, reason: 'acuan tidak ada' }];
  const out = [];
  for (const f of AGENT_TARGETS) {
    const b = read(root, f);
    if (!b) out.push({ file: f, reason: 'berkas tidak ada' });
    else if (!b.equals(ref)) out.push({ file: f, reason: 'berbeda dari ' + AGENT_REF });
  }
  return out;
}

function parityDiffs(root) {
  const out = [];
  for (const [from, to] of PARITY_PAIRS) {
    const a = read(root, from);
    const b = read(root, to);
    if (!a) out.push({ from, to, reason: 'sumber tidak ada' });
    else if (!b) out.push({ from, to, reason: 'salinan tidak ada' });
    else if (!a.equals(b)) out.push({ from, to, reason: 'salinan basi' });
  }
  return out;
}

function syncAgentDocs(root) {
  const ref = read(root, AGENT_REF);
  if (!ref) throw new Error(AGENT_REF + ' tidak ada; tidak ada yang bisa disalin');
  const done = [];
  for (const f of AGENT_TARGETS) {
    const b = read(root, f);
    if (!b || !b.equals(ref)) { fs.writeFileSync(abs(root, f), ref); done.push(f); }
  }
  return done;
}

function syncParity(root) {
  const done = [];
  for (const [from, to] of PARITY_PAIRS) {
    const a = read(root, from);
    if (!a) continue; // sumber hilang: jangan membuat salinan; biarkan detektor melaporkannya
    const b = read(root, to);
    if (!b || !a.equals(b)) {
      fs.mkdirSync(path.dirname(abs(root, to)), { recursive: true });
      fs.writeFileSync(abs(root, to), a);
      done.push(to);
    }
  }
  return done;
}

module.exports = { AGENT_REF, AGENT_TARGETS, PARITY_PAIRS, agentDocDiffs, parityDiffs, syncAgentDocs, syncParity };
