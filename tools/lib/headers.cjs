'use strict';
// Audit aturan header dinamis (dipakai tools/audit-headers.cjs dan tools/tests/headers.test.cjs). Hanya node bawaan.
// Statis: field wajib punya alias; field yang dibaca nsCell_ terdaftar. Fixture: header sheet nyata (baris 1 saja,
// tanpa membaca data PII) harus menyelesaikan semua field wajib. Gagal tertutup bila tabel alias tidak ditemukan.
const fs = require('node:fs');
const path = require('node:path');

const SRC = 'ACTIVE/ns domain.gs';
const FIXTURE = 'tools/sheet_values.json';

const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Ambil literal `const NAME = <objek/array>;` (penutup `];`/`};` di akhir baris) lalu evaluasi sebagai data murni.
function literal(src, name) {
  const m = src.match(new RegExp('^\\s*const ' + name + ' = ([\\[{][\\s\\S]*?[\\]}]);[ \\t]*$', 'm'));
  if (!m) throw new Error('Tabel ' + name + ' tidak ditemukan di ' + SRC + ' (format berubah? audit gagal tertutup).');
  return new Function('return (' + m[1] + ');')();
}

function readSrc(root) {
  return fs.readFileSync(path.join(root, SRC), 'utf8');
}

function loadAliasTables(root) {
  const src = readSrc(root);
  return {
    columns: literal(src, 'NS_COLUMN_ALIASES'),
    required: literal(src, 'NS_REQUIRED_FIELDS'),
    manning: literal(src, 'NS_MANNING_COLUMN_ALIASES'),
  };
}

function staticHeaderProblems(root) {
  const t = loadAliasTables(root);
  const out = [];
  for (const f of t.required) {
    if (!t.columns[f] || !t.columns[f].length) out.push({ field: f, reason: 'wajib tapi tidak punya alias' });
  }
  const used = new Set();
  for (const m of readSrc(root).matchAll(/nsCell_\(\s*\w+\s*,\s*\w+\s*,\s*'([A-Za-z0-9_]+)'\s*\)/g)) used.add(m[1]);
  for (const f of used) {
    if (!t.columns[f]) out.push({ field: f, reason: 'dibaca kode tapi tidak ada di alias' });
  }
  return out;
}

// Indeks kolom untuk satu field: cocok persis (tanpa peka huruf besar), lalu cocok tag. -1 bila tidak ada.
function resolveField(headerRow, aliases) {
  const lower = headerRow.map((h) => String(h == null ? '' : h).trim().toLowerCase());
  for (let i = 0; i < lower.length; i++) {
    if (lower[i] && aliases.some((a) => a.toLowerCase() === lower[i])) return i;
  }
  const tags = headerRow.map(norm);
  for (const a of aliases) {
    const at = norm(a);
    const i = at ? tags.indexOf(at) : -1;
    if (i !== -1) return i;
  }
  return -1;
}

function fixtureHeaderProblems(root) {
  const file = path.join(root, FIXTURE);
  if (!fs.existsSync(file)) return [];
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const header = Array.isArray(rows) && Array.isArray(rows[0]) ? rows[0] : null;
  if (!header) return [{ field: '(fixture)', reason: 'baris header tidak terbaca' }];
  const t = loadAliasTables(root);
  const out = [];
  for (const f of t.required) {
    if (resolveField(header, t.columns[f] || []) === -1) out.push({ field: f, reason: 'header wajib tidak ada di sheet fixture' });
  }
  return out;
}

module.exports = { loadAliasTables, staticHeaderProblems, fixtureHeaderProblems, resolveField };
