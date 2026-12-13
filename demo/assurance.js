// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
(function(root) {
  'use strict';
  // Mapping hints identify hypotheses. A policy deviation is not an incident verdict.
  const planes = [
    ['identity', 'Identity', 'Cloud sign-in', 'T1078.004', 'Identity operations', 'Verify the sign-in against the enrolled device and change request.', { trust: 'managed', auth: 'strong' }],
    ['mobile', 'Mobile', 'Device posture', 'T1632', 'Mobile security', 'Confirm enrollment and the latest device attestation. Do not request personal content.', { posture: 'compliant' }],
    ['laptop', 'Endpoint', 'Task registration', 'T1053.005', 'Endpoint operations', 'Check the deployment record, task signer and originating process.', { task: 'approved', signer: 'verified' }],
    ['network', 'Network', 'Remote session', 'T1021.001', 'Network operations', 'Check gateway session ownership and the approved remote access path.', { protocol: 'rdp', path: 'bastion' }],
    ['server', 'Server', 'Service installation', 'T1543.003', 'Server operations', 'Compare the service with the signed release and approved change window.', { release: 'signed', change: 'approved' }],
    ['cloud', 'Cloud', 'Object access', 'T1530', 'Cloud security', 'Verify bucket ownership, principal and access purpose. A read does not prove exfiltration.', { purpose: 'approved', account: 'internal' }],
    ['ics', 'OT / ICS', 'Controller transfer', 'T0843', 'Plant operator', 'Compare the engineering audit with the change record and project revision. Passive review only.', { revision: 'expected', window: 'approved' }],
    ['ai', 'AI runtime', 'Model deployment', 'AML.T0053', 'AI platform owner', 'Check model provenance, workload identity, tool grant and egress against the signed deployment manifest.', { digest: 'a'.repeat(64), identity: 'model-runner', tool: 'read-index', grant: 'read-only', egress: 'internal' }],
  ].map(([key, name, title, technique, owner, next, expected]) =>
    Object.freeze({ key, name, title, technique, owner, next, expected: Object.freeze(expected) }));
  Object.freeze(planes);
  const fields = ['id', 'time', 'tenant', 'asset', 'session', 'source', 'plane', 'facts'];
  const token = x => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:@-]{0,95}$/.test(x);
  const timestamp = x => Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000;
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const check = test => { if (!test) throw Error('Invalid offline evidence contract'); };
  function exact(obj, keys) {
    check(object(obj) && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k)));
  }
  function factsFor(plane, facts, complete) {
    check(object(facts) && (!complete || Object.keys(facts).length === Object.keys(plane.expected).length));
    for (const [k, v] of Object.entries(facts)) {
      check(Object.hasOwn(plane.expected, k) && token(v));
      if (k === 'digest') check(/^[0-9a-f]{64}$/.test(v));
    }
  }
  function normalize(e) {
    exact(e, fields);
    const plane = planes.find(p => p.key === e.plane);
    check(plane && timestamp(e.time) && ['id', 'tenant', 'source', 'asset', 'session'].every(k => token(e[k])));
    factsFor(plane, e.facts, false);
    return { ...e, facts: Object.fromEntries(Object.keys(plane.expected)
      .filter(k => Object.hasOwn(e.facts, k)).map(k => [k, e.facts[k]])) };
  }

  // The host supplies scope independently. Never derive permissions or a baseline from an event.
  function assess(scope, events) {
    exact(scope, ['version', 'tenant', 'from', 'until', 'bindings']);
    check(scope.version === 1 && token(scope.tenant) && timestamp(scope.from) && timestamp(scope.until)
      && scope.until > scope.from && scope.until - scope.from <= 86400000);
    check(Array.isArray(scope.bindings) && scope.bindings.length <= planes.length);
    check(Array.isArray(events) && events.length <= 512);
    const bindings = new Map();
    for (const b of scope.bindings) {
      exact(b, ['plane', 'asset', 'session', 'source', 'allowed', 'expected']);
      const p = planes.find(p => p.key === b.plane);
      check(p && !bindings.has(b.plane) && typeof b.allowed === 'boolean'
        && [b.asset, b.session, b.source].every(token));
      factsFor(p, b.expected, true);
      bindings.set(b.plane, b);
    }
    const input = events.map(normalize);
    return planes.map(p => {
      const b = bindings.get(p.key);
      const result = (state, evidence = [], missing = [], changed = [], time = null) =>
        ({ key: p.key, state, evidence, missing, changed, time });
      if (!b?.allowed) return result('restricted');
      const scoped = input.filter(e => e.plane === p.key && e.tenant === scope.tenant
        && e.source === b.source && e.asset === b.asset && e.session === b.session
        && e.time >= scope.from && e.time < scope.until);
      if (!scoped.length) return result('unknown', [], Object.keys(b.expected));
      const ids = new Map(), changed = new Set(), missing = new Set();
      for (const row of scoped) {
        const signature = JSON.stringify([row.time, row.facts]);
        if (ids.has(row.id) && ids.get(row.id) !== signature) return result('conflict');
        ids.set(row.id, signature);
        for (const [k, v] of Object.entries(b.expected)) {
          if (!Object.hasOwn(row.facts, k)) missing.add(k);
          else if (row.facts[k] !== v) changed.add(k);
        }
      }
      const state = changed.size ? 'review' : missing.size ? 'unknown' : 'clear';
      return result(state, [...ids.keys()].sort(), [...missing].sort(), [...changed].sort(),
        Math.max(...scoped.map(e => e.time)));
    });
  }

  function example(scenario = 'drift') {
    check(['drift', 'routine', 'gaps'].includes(scenario));
    const from = Date.UTC(2026, 11, 10, 8);
    const scope = { version: 1, tenant: 'demo', from, until: from + 3600000, bindings: [] };
    const events = planes.map((p, i) => {
      const bind = { plane: p.key, source: p.key + '-audit', asset: 'device-' + i, session: 'session-' + i };
      scope.bindings.push({ ...bind, allowed: true, expected: { ...p.expected } });
      return { id: 'ev-' + (101 + i), time: from + [3, 8, 15, 20, 32, 38, 45, 54][i] * 60000,
        tenant: scope.tenant, ...bind, facts: { ...p.expected } };
    });
    if (scenario === 'drift') {
      events[2].facts.signer = 'unverified';
      events[4].facts.change = 'unplanned';
      delete events[6].facts.window;
      events[7].facts.digest = 'b'.repeat(64);
      events[7].facts.tool = 'unlisted';
    } else if (scenario === 'gaps') {
      delete events[1].facts.posture;
      scope.bindings[6].allowed = false;
      events.push({ ...events[3], facts: { ...events[3].facts, path: 'unknown' } });
      events.splice(5, 1);
    }
    return { scope, events };
  }

  // A fixed expectation matrix, not a score learned from the implementation under test.
  function validate(run = assess) {
    const results = [];
    for (const [i, p] of planes.entries()) {
      const key = Object.keys(p.expected)[0];
      const cases = [
        ['baseline', 'clear', () => {}],
        ['changed', 'review', e => { e.facts[key] = key === 'digest' ? 'b'.repeat(64) : 'changed'; }],
        ['missing', 'unknown', e => { delete e.facts[key]; }],
        ['foreign', 'unknown', e => { e.tenant = 'other'; }],
        ['boundary', 'unknown', (e, d) => { e.time = d.scope.until; }],
        ['denied', 'restricted', (_, d) => { d.scope.bindings[i].allowed = false; }],
        ['conflict', 'conflict', (e, d) => d.events.push({ ...e, time: e.time + 1 })],
      ];
      for (const [name, expected, mutate] of cases) {
        const d = example('routine');
        mutate(d.events[i], d);
        let actual = 'error';
        try { actual = run(d.scope, d.events).find(row => row.key === p.key).state; } catch { /* fail below */ }
        results.push({ plane: p.key, name, expected, actual, pass: actual === expected });
      }
    }
    return results;
  }
  const api = Object.freeze({ planes, normalize, assess, example, validate });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PadAssurance = api;
})(globalThis);
