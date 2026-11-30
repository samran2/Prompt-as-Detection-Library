'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { simulate, evidenceFreshness, buildPublication, verifyPublished, verifySource } = require('../scripts/verify_reference_pilot.cjs');
const { cases } = require('../validation/reference/fixtures.json');
const rule = require('../validation/reference/rule.json');
const root = path.resolve(__dirname, '..');

test('simulates four independently specified fixture expectations', () => {
  assert.deepEqual(cases.map(({ id, row }) => [id, simulate(row, rule)]), [
    ['positive', 'match'], ['benign', 'no-match'],
    ['missing-telemetry', 'insufficient-telemetry'], ['scope-boundary', 'no-match'],
  ]);
});

test('checks actor and machine scope together and requires typed telemetry', () => {
  const row = cases.find(entry => entry.id === 'benign').row;
  assert.equal(simulate({ ...row, Computer: 'PILOT-PC2', TargetDomainName: 'PILOT-PC2' }, rule), 'match');
  assert.equal(simulate({ ...row, TargetDomainName: 'PILOT-PC1-NONLOCAL' }, rule), 'no-match');
  assert.equal(simulate({ ...row, TargetUserName: ' ' }, rule), 'insufficient-telemetry');
  assert.equal(simulate({ ...row, TargetUserName: '-' }, rule), 'insufficient-telemetry');
  assert.equal(simulate({ ...row, EventID: '4720' }, rule), 'insufficient-telemetry');
  assert.equal(simulate({ ...row, EventID: 4726 }, rule), 'no-match');
});

test('enforces the bounded local artifact contract before parsing', t => {
  const sandbox = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'pad-reference-'));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const dir = path.join(sandbox, 'validation/reference');
  fs.mkdirSync(dir, { recursive: true });
  const input = path.join(dir, 'case.json');
  fs.symlinkSync(path.join(root, 'validation/reference/case.json'), input);
  assert.throws(() => buildPublication(sandbox), /Invalid reference artifact path/);
  fs.unlinkSync(input);
  fs.writeFileSync(input, Buffer.alloc(32769, 0x20));
  assert.throws(() => buildPublication(sandbox), /exceeds its file boundary/);
});

test('rejects a real pinned analytic that is unrelated to the selected strategy', () => {
  const original = require('../validation/reference/case.json');
  const sources = [...original.sources];
  sources[2] = { ...sources[2], id: 'AN0110', url: 'https://attack.mitre.org/detectionstrategies/DET0039#AN0110' };
  const mapping = require('../validation/reference/mapping.json');
  const bytes = fs.readFileSync(path.join(root, 'library/prompts/enterprise/T1136.001.txt'));
  assert.throws(() => verifySource(root, { ...original, sources }, mapping, bytes), /Pinned ATT&CK strategy and telemetry/);
});

test('marks an older evidence record as stale on each provenance change', () => {
  const hashes = { manifest: 'a', prompt: 'b', fixtures: 'c', rule: 'd', mapping: 'e', engine: 'f', composer: 'g' };
  const evidence = { id: 'PAD-REF-001', version: '1.0.0', hashes };
  assert.deepEqual(evidenceFreshness(evidence, evidence), { status: 'current', changed: [] });
  for (const key of Object.keys(hashes)) {
    const latest = { ...evidence, hashes: { ...hashes, [key]: 'edited' } };
    assert.deepEqual(evidenceFreshness(evidence, latest), { status: 'stale', changed: [key] });
    assert.equal(evidence.hashes[key], hashes[key]);
  }
  assert.deepEqual(evidenceFreshness(evidence, { ...evidence, version: '2.0.0' }), { status: 'stale', changed: ['version'] });
});

test('bundles a verified, minimal projection of local evidence and preserves native scope', () => {
  const publication = buildPublication(root);
  const { report, projection } = publication;
  assert.equal(report.lifecycle, 'generated');
  assert.equal(report.native.status, 'not-run');
  assert.equal(report.simulation.passed, 4);
  assert.equal(report.simulation.total, 4);
  assert.equal(report.source.attackVersion, '19.2');
  for (const key of ['manifest', 'prompt', 'fixtures', 'rule', 'mapping', 'engine', 'composer']) {
    assert.match(report.hashes[key], /^[a-f0-9]{64}$/);
  }
  assert.deepEqual(require('../demo/reference-pilot-data.js'), projection);
  assert.doesNotMatch(JSON.stringify(projection), /"row"|synthetic-maintenance|synthetic-new-user/);
  assert.equal(verifyPublished(root, publication).id, 'PAD-REF-001');
});

test('replays the checked-in results using the public, read-only verifier command', () => {
  const result = JSON.parse(execFileSync(process.execPath, ['scripts/verify_reference_pilot.cjs'], { cwd: root, encoding: 'utf8' }));
  assert.equal(result.id, 'PAD-REF-001');
  assert.equal(result.simulation.passed, 4);
  assert.equal(result.native.status, 'not-run');
});
