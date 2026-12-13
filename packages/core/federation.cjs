// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const { sign, verify, createHash, createPublicKey } = require('node:crypto');
const { score } = require('../../demo/challenge.js');
const metrics = ['exact', 'falseAlerts', 'missed', 'overclaims', 'inconsistent'];
const encode = value => Buffer.from(JSON.stringify(value));
function validate(ok) { if (!ok) throw Error('Rejected federation input'); }
function fingerprint(key) {
  validate(key.asymmetricKeyType === 'ed25519' && key.type === 'public');
  return createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex');
}
// One signed contribution per pinned publisher per suite and UTC day. No free text.
function issue(pack, input, privateKey, now = Date.now()) {
  const values = score(pack, input).count;
  const payload = ['pad-share-1', fingerprint(createPublicKey(privateKey)), pack.suite,
    Math.floor(now / 86400000), ...metrics.map(k => values[k])];
  return [payload, sign(null, encode(payload), privateKey).toString('base64')];
}
function combine(pack, envelopes, trusted, now = Date.now()) {
  validate(Array.isArray(envelopes) && envelopes.length >= 2 && envelopes.length <= 100);
  const keys = new Map(trusted.map(k => [fingerprint(k), k]));
  const day = Math.floor(now / 86400000);
  const total = metrics.map(() => 0);
  for (const envelope of envelopes) {
    validate(Array.isArray(envelope) && envelope.length === 2);
    const [payload, signature] = envelope;
    validate(Array.isArray(payload) && payload.length === 9);
    const [version, publisher, suite, epoch, ...values] = payload;
    validate(version === 'pad-share-1' && keys.has(publisher) && suite === pack.suite && epoch === day);
    validate(typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature));
    const key = keys.get(publisher);
    keys.delete(publisher);
    validate(verify(null, encode(payload), key, Buffer.from(signature, 'base64')));
    const n = pack.rows.length;
    validate(values.every((v, i) => Number.isSafeInteger(v) && v >= 0
      && v <= (i === 0 ? n : i === 4 ? n / 4 : n / 3)));
    validate(values[0] + values[1] + values[2] + values[3] <= n
      && values[4] <= n - values[0]);
    values.forEach((value, i) => { total[i] += value; });
  }
  return { version: 'pad-aggregate-1', suite: pack.suite, day, publishers: envelopes.length,
    replies: pack.rows.length * envelopes.length, totals: Object.fromEntries(metrics.map((k, i) => [k, total[i]])),
    assurance: 'publisher-signed; run quality unverified; never promotes a review' };
}
module.exports = { fingerprint, issue, combine };
