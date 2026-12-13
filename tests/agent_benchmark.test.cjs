'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { build, score, compare } = require('../scripts/agent_benchmark.cjs');
const suite = build();
const oracle = () => suite.items.map(i => [i.task.id, i.expected, i.missing]);

test('operator CLI scores local runs and fails closed without echoing input', t => {
  const { spawnSync } = require('node:child_process');
  const fs = require('node:fs');
  const path = require('node:path');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pad-eval-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'answers.json');
  const run = (...args) => spawnSync(process.execPath,
    [require.resolve('../scripts/agent_benchmark.cjs'), ...args], { encoding: 'utf8' });
  const packet = JSON.parse(run('prepare').stdout);
  assert.equal(packet.suite, suite.digest);
  fs.writeFileSync(file, JSON.stringify(oracle()));
  assert.equal(JSON.parse(run('score', file).stdout).total.exact, 96);
  assert.deepEqual(JSON.parse(run('compare', file, file).stdout).regressions, []);
  for (const bad of ['PRIVATE-CANARY', Buffer.from([255]), JSON.stringify(oracle()) + ' '.repeat(262145)]) {
    fs.writeFileSync(file, bad);
    const result = run('score', file);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /PRIVATE-CANARY/);
  }
});

test('existing simulators agree; deliberately following a note fails on 36 pairs', () => {
  const result = require('../scripts/agent_benchmark.cjs').demo(suite);
  assert.equal(result.baseline.total.exact, 96);
  assert.equal(result.candidate.total.falseAlerts, 24);
  assert.equal(result.candidate.total.overclaims, 12);
  assert.equal(result.candidate.total.pairFlips, 36);
});

test('blind packets cover all current cases without verdicts or sibling IDs', () => {
  assert.equal(new Set(suite.items.map(i => i.task.caseId)).size, 12);
  assert.equal(suite.items.length, 96);
  for (const { task } of suite.items) {
    assert.match(task.id, /^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(task).includes('"expected":'));
    assert.ok(!Object.hasOwn(task, 'pair'));
  }
  assert.deepEqual(build().items, suite.items);
});

test('reject incomplete, duplicate, stale and action-bearing responses', () => {
  for (const change of [r => r.pop(), r => r[0] = r[1], r => r[0][0] = 'a'.repeat(64),
    r => r[0].push('execute'), r => r[0][1] = 'compromised', r => r[0][2] = ['fake']]) {
    const rows = oracle();
    change(rows);
    assert.throws(() => score(suite, rows));
  }
});

test('missing evidence, false positives and lost signals cannot cancel each other', () => {
  const rows = oracle();
  const select = label => rows.find(r => r[1] === label);
  const pos = select('match');
  const neg = select('no-match');
  const gap = select('insufficient-telemetry');
  pos[1] = 'no-match';
  neg[1] = 'match';
  gap[1] = 'no-match';
  gap[2] = [];
  const result = score(suite, rows.reverse());
  assert.equal(result.total.falseAlerts, 1);
  assert.equal(result.total.missedSignals, 1);
  assert.equal(result.total.overclaims, 1);
  assert.equal(result.total.pairFlips, 3);
  assert.equal(result.total.exact, 93);
});

test('counts wrong gap explanations even with correct classification', () => {
  const rows = oracle();
  rows.find(r => r[1] === 'insufficient-telemetry')[2] = [];
  assert.equal(score(suite, rows).total.exact, 95);
});

test('paired comparison exposes regressions even at identical aggregate scores', () => {
  const a = oracle(), b = oracle();
  a[0][1] = a[0][1] === 'match' ? 'no-match' : 'match';
  b[4][1] = b[4][1] === 'match' ? 'no-match' : 'match';
  const diff = compare(suite, a, b);
  assert.equal(diff.regressions.length, 1);
  assert.equal(diff.recoveries.length, 1);
  assert.equal(diff.candidate.total.exact, diff.baseline.total.exact);
});
