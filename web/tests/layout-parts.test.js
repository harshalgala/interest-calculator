const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { PARTS } = require('./layout/audit.js');

test('layout audit: GitHub runs every part exactly once', () => {
  const yml = fs.readFileSync(path.join(__dirname, '../../.github/workflows/layout.yml'), 'utf8');
  const jobs = [...yml.matchAll(/parts: ([\w -]+?) \}/g)].map((m) => m[1].split(' '));
  assert.ok(jobs.length > 1);
  for (const part of PARTS) assert.equal(jobs.filter((words) => words.some((w) => part.includes(w))).length, 1, part);
});
