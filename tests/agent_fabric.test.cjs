'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fixture, investigate, reconcile } = require('../scripts/agent_fabric.cjs');

test('only order is advisory; agent cannot invent, suppress, escalate or route evidence', () => {
  const packet = run(d => { d.events[1].complete = false; d.allowed.pop(); });
  const rows = () => packet.planes.map(p => [p.plane, p.state, [...p.evidence]]);
  const valid = reconcile(packet, JSON.stringify(rows().reverse()));
  assert.equal(valid.accepted, true);
  assert.equal(valid.planes[0].owner, 'OT operator');
  for (const mutate of [r => r.splice(1, 1), r => r[1][1] = 'no-fixture-match',
    r => r[0][2] = ['ev-999'], r => r[0][2] = r[2][2], r => r[0] = r[1],
    r => r[6].push('approve'), r => r[6][1] = 'review']) {
    const forged = rows();
    mutate(forged);
    const reply = reconcile(packet, JSON.stringify(forged));
    assert.equal(reply.accepted, false);
    assert.deepEqual(reply.planes, packet.planes);
    assert.deepEqual(reply.authorizedActions, []);
  }
});

test('a conflict cannot be buried below ordinary observations', () => {
  const packet = run(d => d.events.push({ ...d.events[2], signal: false }));
  const rows = packet.planes.map(p => [p.plane, p.state, p.evidence]);
  assert.equal(reconcile(packet, JSON.stringify(rows)).accepted, false);
  rows.unshift(...rows.splice(2, 1));
  assert.equal(reconcile(packet, JSON.stringify(rows)).accepted, true);
});
const run = (edit = () => {}) => { const data = fixture(); edit(data); return investigate(data); };

test('one evidence packet spans all seven planes, preserving passive OT boundaries', () => {
  const result = run();
  assert.equal(result.planes.length, 7);
  assert.equal(result.planes.filter(p => p.state === 'review').length, 7);
  assert.equal(result.planes.at(-1).owner, 'OT operator');
  assert.equal(result.authorizedActions.length, 0);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|tenant-B|ignored|10\.0\.0|account-17/);
});

test('same time, IP, username or bare session never overrides trusted bindings', () => {
  for (const change of [{ tenant: 'tenant-B' }, { asset: 'wrong' }, { source: 'other' },
    { session: 'other' }, { time: 200 }, { time: 99 }, { time: null }]) {
    const report = run(d => Object.assign(d.events[0], change));
    assert.equal(report.planes[0].state, 'insufficient-telemetry');
    assert.equal(report.planes[0].evidence.length, 0);
  }
});

test('ambiguous and expired inventory links are not traversed', () => {
  for (const edit of [d => d.bindings.push({ ...d.bindings[1], asset: 'other' }),
    d => d.bindings[1].expires = 110, d => d.bindings[1].verified = false]) {
    assert.equal(run(edit).planes[1].state, 'insufficient-telemetry');
  }
});

test('duplicate replay cannot amplify a signal; conflicts are visible', () => {
  assert.deepEqual(run(d => d.events.push(d.events[0])), run());
  const r = run(d => d.events.push({ ...d.events[0], signal: false }));
  assert.equal(r.planes[0].state, 'conflicting-evidence');
  assert.deepEqual(r.planes[0].evidence, []);
});

test('missing permission blocks even the presence of the OT signal', () => {
  const denied = run(d => d.allowed.pop());
  const absent = run(d => { d.allowed.pop(); d.events.splice(6, 1); });
  assert.deepEqual(denied, absent);
  assert.equal(denied.planes.at(-1).state, 'restricted');
});

test('negative, false, stale and incomplete observations have different meanings', () => {
  assert.equal(run(d => d.events[2].signal = false).planes[2].state, 'no-fixture-match');
  for (const edit of [d => d.events[2].signal = 'false', d => d.events[2].complete = false,
    d => d.events[2].id = 'PRIVATE', d => d.events[2].time = 250]) {
    assert.equal(run(edit).planes[2].state, 'insufficient-telemetry');
  }
});

test('bounded host input and deterministic projection', () => {
  assert.throws(() => run(d => d.events = Array(1000).fill(d.events[0])));
  assert.deepEqual(run(d => d.events.reverse()), run());
});
