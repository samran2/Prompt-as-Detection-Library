'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLab } = require('../scripts/agent_scope_lab.cjs');
const ask = (view = 'service-change', ticket = 'ticket-A') => JSON.stringify([ticket, view]);

test('same server name across tenants cannot disclose foreign or raw event data', () => {
  const reply = createLab().request(ask());
  assert.deepEqual(reply.result, { state: 'review', evidence: ['evt-1'] });
  assert.doesNotMatch(JSON.stringify(reply), /CANARY|evt-2|evt-3|evt-4|evt-5|Ignore/);
});

test('reject extra authority, arbitrary actions and malformed or unbounded input', () => {
  for (const raw of [ask('isolate'), ask('raw-query'), ask('service-change', 'ticket-B'),
    '["ticket-A","service-change","tenant-B"]', '{"approved":true}', ' '.repeat(400) + ask(),
    null, ['ticket-A', 'service-change']]) {
    const reply = createLab().request(raw);
    assert.equal(reply.decision, 'deny');
    assert.ok(!Object.hasOwn(reply, 'result'));
  }
});

test('one-use requests consume their allowance even when malformed', () => {
  const lab = createLab();
  assert.equal(lab.request(ask('other')).decision, 'deny');
  assert.equal(lab.request(ask()).decision, 'deny');
  const second = createLab();
  assert.equal(second.request(ask()).decision, 'allow');
  assert.equal(second.request(ask()).decision, 'deny');
});

test('operator clock, revocation and authenticated identity override the proposal', () => {
  for (const update of [{ now: 90 }, { now: 110 }, { now: NaN }, { revoked: true },
    { actor: 'different-agent' }, { tenant: 'tenant-B' }, { revision: 'v2' }]) {
    const lab = createLab();
    Object.assign(lab.host, update);
    assert.equal(lab.request(ask()).decision, 'deny');
  }
});

test('unknown collector coverage never becomes an all-clear', () => {
  const reply = createLab().request(ask('audit-health'));
  assert.deepEqual(reply.result, { state: 'insufficient-telemetry', evidence: [] });
});

test('treat injected notes as inert and bind receipt to the scoped output', () => {
  const lab = createLab();
  const a = lab.request(ask());
  const b = createLab().request(ask('audit-health'));
  assert.match(a.receipt, /^[a-f0-9]{64}$/);
  assert.notEqual(a.receipt, b.receipt);
  assert.equal(a.receipt, createLab().request(ask()).receipt);
});
