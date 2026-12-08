#!/usr/bin/env node
'use strict';
// npm run audit:headers — audit aturan header dinamis (statis + fixture lokal bila ada). Exit 1 bila ada masalah.
const path = require('node:path');
const fs = require('node:fs');
const { staticHeaderProblems, fixtureHeaderProblems } = require('./lib/headers.cjs');

const root = path.resolve(__dirname, '..');
const hasFixture = fs.existsSync(path.join(root, 'tools', 'sheet_values.json'));
const problems = [...staticHeaderProblems(root), ...fixtureHeaderProblems(root)];
for (const p of problems) console.log('MASALAH  ' + p.field + ': ' + p.reason);
console.log(problems.length ? problems.length + ' masalah.' : 'Header OK (statis' + (hasFixture ? ' + fixture lokal' : ', fixture lokal tidak ada') + ').');
process.exit(problems.length ? 1 : 0);
