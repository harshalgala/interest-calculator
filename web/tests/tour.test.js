const test = require('node:test');
const assert = require('node:assert');
const { STEPS, TEXT } = require('../public/js/tour.js');
const { LANGS } = require('../public/js/guide.js');

test('tour: every step has a title and text in each Guide language', () => {
  assert.deepEqual(Object.keys(TEXT).sort(), [...LANGS].sort());
  const ids = STEPS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [lang, t] of Object.entries(TEXT)) {
    assert.deepEqual(Object.keys(t.steps), ids, lang);
    for (const [id, step] of Object.entries(t.steps)) assert.ok(step.length === 2 && step[0] && step[1], `${lang} ${id}`);
    assert.deepEqual(Object.keys(t), Object.keys(TEXT.en), lang);
  }
});

test('tour: covers every tab in the app', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../public/index.html'), 'utf8');
  const tabs = [...html.matchAll(/data-tab="(\w+)"/g)].map((m) => m[1]);
  assert.ok(tabs.length >= 7);
  for (const tab of tabs) assert.ok(STEPS.some((s) => s.tab === tab), tab);
});
