// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
// A synthetic policy verification exercise. Never execute, connect to or authorize a workload.
const { verify, sign, generateKeyPairSync } = require('node:crypto');
const { requireUse } = require('../../demo/boundary.js');
const { assess, example } = require('../../demo/assurance.js');
const purpose = Buffer.from('pad:synthetic-workload-baseline:v1\0');
const message = bytes => Buffer.concat([purpose, bytes]);
function must(ok) { if (!ok) throw Error('Rejected workload evidence'); }

// The caller pins a key and current policy sequence out of band. No key from the signed body.
function inspect({ key, tenant, asset, sequence, now }, bytes, signature, events) {
  must(key?.type === 'public' && key.asymmetricKeyType === 'ec'
    && key.asymmetricKeyDetails?.namedCurve === 'secp384r1');
  must(Buffer.isBuffer(bytes) && bytes.length <= 8192);
  must(Buffer.isBuffer(signature) && signature.length === 96);
  must(verify('sha384', message(bytes), { key, dsaEncoding: 'ieee-p1363' }, signature));
  const policy = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  must(policy && Object.keys(policy).length === 3 && Object.hasOwn(policy, 'classification')
    && Object.hasOwn(policy, 'scope') && Object.hasOwn(policy, 'sequence'));
  requireUse('replay', policy.classification);
  must(Number.isSafeInteger(sequence) && sequence > 0 && sequence === policy.sequence);
  const scope = policy.scope;
  must(scope.tenant === tenant && Number.isSafeInteger(now) && now >= scope.from && now < scope.until);
  must(Array.isArray(scope.bindings) && scope.bindings.length === 1);
  const [binding] = scope.bindings;
  must(binding.plane === 'ai' && binding.allowed === true && binding.asset === asset);
  must(Array.isArray(events) && events.length <= 512 && events.every(e => e.time <= now));
  const row = assess(scope, events).find(r => r.key === 'ai');
  return { ...row, sequence, authorizedActions: [], cuiAuthorized: false };
}

function exercise() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'secp384r1' });
  const { scope, events } = example('drift');
  scope.bindings = scope.bindings.filter(b => b.plane === 'ai');
  const bytes = Buffer.from(JSON.stringify({ classification: 'synthetic', sequence: 1, scope }));
  const signature = sign('sha384', message(bytes), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return inspect({ key: publicKey, sequence: 1, tenant: 'demo', asset: 'device-7', now: scope.until - 1 },
    bytes, signature, events.filter(e => e.plane === 'ai'));
}
module.exports = { inspect, exercise };
