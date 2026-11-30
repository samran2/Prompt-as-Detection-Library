'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { buildPublication, validateCase, simulate, verifyPublished } = require('../scripts/verify_reference_pilot_expansion.cjs');
const model = require('../demo/reference-pilot-expansion.js');

test('expanded pilot includes twelve distinct cases and no native claims', () => {
  const publication = buildPublication();
  assert.deepEqual(publication.counts, { endpoint: 4, identity: 4, 'cloud-audit': 4 });
  assert.equal(new Set(publication.reports.map(report => report.techniqueId)).size, 11);
  assert.ok(publication.reports.every(report => report.simulation.passed === 4
    && report.simulation.total === 4 && report.native.status === 'not-run'
    && report.lifecycle === 'generated'));
  assert.equal(verifyPublished().reports.length, 11);
});

test('rule and fixture validation rejects ungrounded fields, hidden operators and weakened evidence', () => {
  const [example] = buildPublication().records;
  for (const mutate of [
    record => { record.rule.match.Unmapped = 'sample'; },
    record => { record.rule.where = 'external call'; },
    record => { record.fixtures[1].expected = 'match'; },
    record => { record.fixtures[2].row = {}; },
    record => { record.vendor[0].url = 'https://learn.microsoft.com.example.test/event'; },
    record => { record.vendor[0].url = 'https://learn.microsoft.com:444/event'; },
  ]) {
    const variant = structuredClone(example);
    mutate(variant);
    assert.throws(() => validateCase(variant, example.category));
  }
});

test('simulation distinguishes positive, maintenance, missing and scope cases', () => {
  for (const record of buildPublication().records) {
    for (const fixture of record.fixtures) {
      assert.equal(simulate(record.fields, record.rule, fixture.row), fixture.expected);
    }
  }
});

test('new mapping or engine bytes cannot reuse prior published evidence', () => {
  for (const artifact of ['mapping', 'engine']) {
    const attempted = buildPublication();
    attempted.reports[0].hashes[artifact] = '0'.repeat(64);
    assert.throws(() => verifyPublished(undefined, attempted), /Stale evidence for PAD-REF-002/);
  }
  assert.equal(verifyPublished().reports[0].simulation.status, 'passed');
});

test('draft requests only clarification when evidence inputs are missing', () => {
  const { projection: [pilot] } = buildPublication();
  const rows = [pilot.table, ...pilot.fields.map(field => field.name)].map(name => ({ name, state: 'unknown' }));
  const draft = model.buildDraft(pilot, { status: 'needs-input', reasons: [pilot.table], rows });
  assert.match(draft, /Return only a clarification request/);
  assert.match(draft, /do not infer fields/);
  const ready = model.buildDraft(pilot, {
    status: 'ready', reasons: [], rows: rows.map(row => ({ ...row, state: 'confirmed' })),
  });
  assert.match(ready, /read-only detection pseudocode/);
  assert.match(ready, /No native validation is recorded/);
  assert.ok(ready.includes(pilot.hypothesis));
});
