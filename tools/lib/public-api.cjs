'use strict';
// Kontrak fungsi publik: yang dipanggil HTML lewat google.script.run harus ada di .gs (dipakai tools/tests/public-api.test.cjs).
// Diadopsi dari DT SUMMARY (tes penjaga fungsi publik), disesuaikan untuk HR. Hanya node bawaan.
const fs = require('node:fs');
const path = require('node:path');

// Folder yang dipindai: akar ACTIVE/ saja (kode produksi NS RECORD 2.0). Modul DEPT KPI/OPR/EMA project terpisah.
const ACTIVE = 'ACTIVE';

const listFiles = (root, ext) => {
  const dir = path.join(root, ACTIVE);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(ext))
    .map((e) => path.join(dir, e.name));
};

// Nama yang dipanggil klien: (1) panggilan terakhir pada rantai google.script.run (.namaFungsi(...)
// setelah withSuccessHandler/withFailureHandler), (2) nilai string peta handler (fnMap: 'getNsXData').
function clientCalls(root) {
  const out = new Set();
  for (const f of listFiles(root, '.html')) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    let lastRun = -Infinity;
    lines.forEach((line, i) => {
      if (/google\.script\.run\s*$/.test(line.trimEnd()) || /google\.script\.run\s*\.\s*with/.test(line)) lastRun = i;
      if (i - lastRun <= 40) {
        const m = line.match(/^\s*\.(?!with)([A-Za-z_]\w*)\s*\(/);
        if (m) out.add(m[1]);
      }
      const s = line.match(/^\s*\w+\s*:\s*'((?:get|ns|user|save|submit)[A-Za-z0-9_]*)'\s*,?\s*$/);
      if (s) out.add(s[1]);
    });
  }
  return out;
}

// Fungsi tingkat atas (tanpa indentasi) di semua .gs.
function serverFunctions(root) {
  const out = new Set();
  for (const f of listFiles(root, '.gs')) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^function\s+([A-Za-z_]\w*)\s*\(/gm)) out.add(m[1]);
  }
  return out;
}

function publicApiProblems(root) {
  const fns = serverFunctions(root);
  const out = [];
  for (const name of clientCalls(root)) {
    if (name.endsWith('_')) out.push({ name, reason: 'privat (akhiran _)' });
    else if (!fns.has(name)) out.push({ name, reason: 'tidak ada di .gs' });
  }
  return out;
}

module.exports = { clientCalls, serverFunctions, publicApiProblems };
