'use strict';
// Audit dokumen aktif (dipakai tools/audit-docs.cjs dan tools/tests/docs-audit.test.cjs). Hanya node bawaan.
// Memeriksa rujukan dalam backtick: path berawalan folder proyek, skrip npm, dan nama fungsi (ns*/get*/userLogin).
// Dokumen riwayat (DECISION-*, PORTING-BALIK, log) sengaja tidak dipindai: boleh menyebut hal yang sudah dihapus.
const fs = require('node:fs');
const path = require('node:path');

const DOCS_GLOB_NOTE = 'CLAUDE.md, documentation/*.md, ACTIVE/README-DEPLOY.md (AGENTS.md dan gemini.md identik dengan CLAUDE.md)';
const PATH_ROOTS = ['tools', 'ACTIVE', 'documentation', 'graphify-input'];
const NPM_BUILTIN = new Set(['test', 'install', 'ci', 'start', 'i']);
const CODE_DIRS = ['ACTIVE', 'tools'];
const CODE_EXT = /\.(gs|html|cjs|js|py)$/;

function docFiles(root) {
  const out = [];
  if (fs.existsSync(path.join(root, 'CLAUDE.md'))) out.push('CLAUDE.md');
  const dd = path.join(root, 'documentation');
  if (fs.existsSync(dd)) for (const f of fs.readdirSync(dd)) if (f.endsWith('.md')) out.push('documentation/' + f);
  if (fs.existsSync(path.join(root, 'ACTIVE', 'README-DEPLOY.md'))) out.push('ACTIVE/README-DEPLOY.md');
  return out;
}

function codeText(root) {
  let txt = '';
  const walk = (dir, depth) => {
    if (!fs.existsSync(dir) || depth > 2) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, depth + 1); }
      else if (CODE_EXT.test(e.name)) txt += fs.readFileSync(p, 'utf8') + '\n';
    }
  };
  for (const d of CODE_DIRS) walk(path.join(root, d), 0);
  return txt;
}

function docProblems(root) {
  const pkg = fs.existsSync(path.join(root, 'package.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) : {};
  const scripts = new Set(Object.keys(pkg.scripts || {}));
  const code = codeText(root);
  const defined = new Set();
  for (const m of code.matchAll(/function\s+([A-Za-z_]\w*)\s*\(/g)) defined.add(m[1]);
  for (const m of code.matchAll(/\bconst\s+([A-Za-z_]\w*)\s*=/g)) defined.add(m[1]);
  const out = [];
  const add = (file, ref, reason) => out.push({ file, ref, reason });

  for (const file of docFiles(root)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/```[\s\S]*?```/g, '');
    const seen = new Set();
    for (const m of text.matchAll(/`([^`\n]+)`/g)) {
      const tok = m[1].trim();
      if (seen.has(tok)) continue;
      seen.add(tok);
      if (new RegExp('^(' + PATH_ROOTS.join('|') + ')/[^\\s*<>{}]+$').test(tok)) {
        if (!fs.existsSync(path.join(root, tok.replace(/\/$/, '')))) add(file, tok, 'path tidak ada');
        continue;
      }
      const fn = tok.match(/^((?:ns|get)[A-Z][A-Za-z0-9_]*|userLogin)(?:\(\))?$/);
      if (fn && !defined.has(fn[1])) add(file, fn[1], 'fungsi tidak ada di kode');
    }
    for (const m of text.matchAll(/(?<![\w-])npm (?:run )?([a-z][a-z0-9:_-]*)/g)) {
      const name = m[1];
      if (!NPM_BUILTIN.has(name) && !scripts.has(name) && !seen.has('npm:' + name)) {
        seen.add('npm:' + name);
        add(file, name, 'skrip npm tidak ada di package.json');
      }
    }
  }
  return out;
}

module.exports = { docProblems, DOCS_GLOB_NOTE };
