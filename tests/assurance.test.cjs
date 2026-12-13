// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../demo/assurance.js');
const release = require('../demo/release.js');
const base = require('../demo/catalog.js');
const atlas = require('../demo/atlas-catalog.js');

test('all eight policy hypotheses reference an active technique', async () => {
  const current = await release.catalog(base);
  for (const plane of engine.planes)
    assert.ok([...current, ...atlas].some(x => x.id === plane.technique));
});

test('eight sources use the same normalized event shape; the host controls scope', () => {
  const { scope, events } = engine.example('drift');
  assert.equal(events.length, 8);
  assert.equal(new Set(events.map(e => Object.keys(e).sort().join())).size, 1);
  assert.equal(engine.assess(scope, events).find(r => r.key === 'ai').state, 'review');
  assert.throws(() => engine.assess(scope, [{ ...events[0], note: 'secret' }]));
  assert.throws(() => engine.assess(scope, Array(513).fill(events[0])));
  assert.throws(() => engine.assess(scope, [{ ...events[0], time: 'now' }]));
  assert.throws(() => engine.assess(scope, [{ ...events[0], action: 'isolate' }]));
});

test('no actor or IP-only joins, no claims on telemetry gaps and no foreign evidence', () => {
  for (const field of ['tenant', 'asset', 'session', 'source']) {
    const { scope, events } = engine.example('drift');
    events[0][field] = 'unrelated';
    const result = engine.assess(scope, events);
    assert.equal(result[0].state, 'unknown');
    assert.doesNotMatch(JSON.stringify(result), /unrelated/);
  }
  const { scope, events } = engine.example('drift');
  scope.bindings[0].allowed = false;
  assert.equal(engine.assess(scope, events)[0].state, 'restricted');
  assert.deepEqual(engine.assess(scope, events), engine.assess(scope, events.slice(1)));
});

test('workload trust is independent of model answers and incomplete evidence', () => {
  for (const key of ['digest', 'identity', 'tool', 'egress', 'grant']) {
    const { scope, events } = engine.example('routine');
    const ai = events.at(-1);
    assert.equal(engine.assess(scope, events).at(-1).state, 'clear');
    ai.facts[key] = key === 'digest' ? 'b'.repeat(64) : 'unapproved';
    assert.equal(engine.assess(scope, events).at(-1).state, 'review');
    delete ai.facts[key];
    assert.equal(engine.assess(scope, events).at(-1).state, 'unknown');
  }
});

test('recurring validation checks all control families and a forced regression fails', () => {
  const results = engine.validate();
  assert.ok(results.length >= 40);
  assert.ok(results.every(t => t.pass));
  assert.ok(engine.validate(() => []).some(t => !t.pass));
});
