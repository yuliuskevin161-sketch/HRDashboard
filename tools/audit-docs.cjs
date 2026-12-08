#!/usr/bin/env node
'use strict';
// npm run audit:docs — dokumen aktif tidak boleh merujuk path, skrip npm, atau fungsi yang tidak ada. Exit 1 bila ada.
const path = require('node:path');
const { docProblems, DOCS_GLOB_NOTE } = require('./lib/docs-audit.cjs');

const problems = docProblems(path.resolve(__dirname, '..'));
for (const p of problems) console.log('MASALAH  ' + p.file + ': `' + p.ref + '` ' + p.reason);
console.log(problems.length ? problems.length + ' masalah.' : 'Dokumen OK. Cakupan: ' + DOCS_GLOB_NOTE + '.');
process.exit(problems.length ? 1 : 0);
