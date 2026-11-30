'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const environment = require('../demo/environment.js');
const { assess, buildDraft } = require('../demo/reference-pilot.js');

const pilot = { id: 'PAD-REF-001', version: '1.0.0', techniqueId: 'T1136.001',
  target: 'Platform-neutral', table: 'WindowsSecurity4720', fields: [
    { name: 'EventID' }, { name: 'Computer' }, { name: 'TargetDomainName' },
    { name: 'TargetUserName' }, { name: 'SubjectUserName' },
  ], sources: [{ id: 'DET0447', url: 'https://attack.mitre.org/detectionstrategies/DET0447' }] };
const fields = Object.fromEntries(pilot.fields.map(({ name }) => [name, 'confirmed']));
const profile = environment.create('Synthetic <private>');
const confirmed = { table: 'confirmed', fields };

test('profile target and literal notes do not attest table or field availability', () => {
  const result = assess(pilot, { ...profile, tables: pilot.table, fieldMappings: Object.keys(fields).join(' ') }, {});
  assert.equal(result.status, 'needs-input');
  assert.deepEqual(result.rows.map(row => row.state), Array(6).fill('unknown'));
  assert.doesNotMatch(buildDraft(pilot, result), /Synthetic <private>/);
});

test('a fully confirmed profile enables a bounded draft with exact sources', () => {
  const result = assess(pilot, profile, confirmed);
  assert.equal(result.status, 'ready');
  const prompt = buildDraft(pilot, result);
  assert.match(prompt, /Confirmed table: WindowsSecurity4720/);
  assert.match(prompt, /Confirmed fields: EventID, Computer, TargetDomainName, TargetUserName, SubjectUserName/);
  assert.match(prompt, /https:\/\/attack\.mitre\.org\/detectionstrategies\/DET0447/);
  assert.match(prompt, /unvalidated/);
});

test('missing, unknown and unknown-parent states produce specific non-executable gap requests', () => {
  const result = assess(pilot, profile, { table: 'confirmed', fields: { ...fields,
    TargetUserName: 'missing', Computer: 'unknown' } });
  assert.deepEqual(result.rows.filter(row => row.state !== 'confirmed'), [
    { name: 'Computer', state: 'unknown' }, { name: 'TargetUserName', state: 'missing' },
  ]);
  assert.match(buildDraft(pilot, result), /Computer \(unknown\).*TargetUserName \(missing\)/);
  assert.match(buildDraft(pilot, result), /Return only a clarification/);
  assert.equal(assess(pilot, profile, { table: 'missing', fields }).rows[1].state, 'unknown');
});

test('no profile, an example, and an incompatible target cannot become ready', () => {
  for (const rejected of [null, { ...profile, provenance: 'example' }, { ...profile, target: 'Sentinel KQL' }]) {
    const result = assess(pilot, rejected, confirmed);
    assert.equal(result.status, 'needs-input');
    assert.ok(result.rows.every(row => row.state === 'unknown'));
  }
});
