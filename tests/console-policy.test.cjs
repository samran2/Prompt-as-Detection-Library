// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { createHmac, generateKeyPairSync, randomBytes } = require('node:crypto');
const boundary = require('../demo/boundary.js');
const register = require('../demo/controls.js');
const { run } = require('../scripts/assurance.cjs');
const { check } = require('../scripts/console_integrity.cjs');
const { access, apply, begin } = require('../packages/core/subscription.cjs');
const challenge = require('../demo/challenge.js');
const federation = require('../packages/core/federation.cjs');

test('reference index includes 110 base and the 24 selected enhanced IDs; tests cannot mark them met', () => {
  const { rows } = register;
  assert.equal(new Set(rows.map(r => r.id)).size, 134);
  assert.equal(rows.filter(r => r.level === 2).length, 110);
  assert.deepEqual(rows.filter(r => r.level === 3).map(r => r.id),
    ["AC.L3-3.1.2e","AC.L3-3.1.3e","AT.L3-3.2.1e","AT.L3-3.2.2e","CM.L3-3.4.1e","CM.L3-3.4.2e","CM.L3-3.4.3e","IA.L3-3.5.1e","IA.L3-3.5.3e","IR.L3-3.6.1e","IR.L3-3.6.2e","PS.L3-3.9.2e","RA.L3-3.11.1e","RA.L3-3.11.2e","RA.L3-3.11.3e","RA.L3-3.11.4e","RA.L3-3.11.5e","RA.L3-3.11.6e","RA.L3-3.11.7e","CA.L3-3.12.1e","SC.L3-3.13.4e","SI.L3-3.14.1e","SI.L3-3.14.3e","SI.L3-3.14.6e"]);
  assert.ok(rows.every(r => r.status === 'not-assessed' && r.owner && r.example));
  assert.throws(() => { rows[0].status = 'met'; });
  assert.equal(register.cuiAuthorized, false);
});

test('unsupported classifications fail before local file access, purchase or replay', async () => {
  for (const data of ['CUI', 'cui', 'SPD', 'mixed', 'unknown', '', null, undefined, {}, true]) {
    assert.throws(() => boundary.requireUse('replay', data));
    assert.throws(() => boundary.recommend(1, 1, data));
    await assert.rejects(run(['inspect', data, 'drift']), /Unsupported use/);
  }
  assert.throws(() => boundary.requireUse('upload', 'synthetic'));
  assert.throws(() => boundary.requireUse('replay', 'public-reference'));
  assert.equal(boundary.recommend(1, 1, 'synthetic').monthly, 0);
  assert.equal(boundary.recommend(5, 1, 'synthetic').id, 'team');
  assert.equal(boundary.recommend(5, 2, 'synthetic').id, 'studio');
  assert.equal(boundary.recommend(21, 1, 'synthetic'), null);
});
test('unreviewed data or code changes and attempts to add browser transmission break the asset gate', () => {
  const read = f => fs.readFileSync(join(__dirname, '../demo', f), 'utf8');
  const html = read('console.html');
  check(html, read);
  assert.throws(() => check(html, f => f === 'catalog.js' ? 'changed' : read(f)));
  assert.throws(() => check(html, f => f === 'console.js' ? 'fetch()' : read(f), true));
  assert.throws(() => check(html.replace("connect-src 'none'", "connect-src 'self'"), read));
});

const now = Date.UTC(2026, 9, 15, 14);
const secret = randomBytes(32);
const binding = { tenant: 'demo', plan: 'team', customer: 'ctm_1', transaction: 'txn_1', subscription: 'sub_1',
  price: 'pri_1', classification: 'synthetic', expires: now + 86400000 };
function event(type, status, seconds, extra = {}) {
  const payment = type === 'transaction.completed';
  const event = { event_id: 'evt_' + seconds, event_type: type,
    occurred_at: new Date(now + seconds * 1000).toISOString(),
    data: { id: payment ? binding.transaction : binding.subscription, subscription_id: binding.subscription,
      customer_id: binding.customer, items: [{ price: { id: binding.price }, quantity: 1 }], status, ...extra } };
  const raw = Buffer.from(JSON.stringify(event));
  const ts = now / 1000 + 10;
  const header = 'ts=' + ts + ';h1=' + createHmac('sha256', secret).update(ts + ':').update(raw).digest('hex');
  return [raw, header, secret, ts * 1000];
}
test('access requires both events, no activation by replay, ordering or expired term', () => {
  const start = begin(binding, now);
  const a = event('transaction.completed', 'completed', 2);
  const b = event('subscription.activated', 'active', 3);
  const c = event('subscription.canceled', 'canceled', 5);
  for (const [first, second] of [[a, b], [b, a]]) {
    const partial = apply(start, ...first);
    assert.equal(access(partial, now + 12000).plan, null);
    const paid = apply(partial, ...second);
    assert.deepEqual(access(paid, now + 12000), { tenant: 'demo', plan: 'team', cuiAuthorized: false });
    assert.equal(apply(paid, ...second), paid);
    assert.equal(access(paid, binding.expires).plan, null);
    const canceled = apply(paid, ...c);
    assert.equal(access(apply(canceled, ...event('subscription.updated', 'active', 8)), now + 12000).plan, null);
    const hold = apply(paid, ...event('subscription.updated', 'active', 4, { items: [] }));
    assert.equal(access(hold, now + 12000).plan, null);
  }
  assert.equal(access(apply(apply(apply(start, ...c), ...a), ...b), now + 12000).plan, null);
});
test('rejects invalid MAC, stale signature, oversized payload, unbound order and customer substitution', () => {
  assert.throws(() => begin({ ...binding, classification: 'CUI' }, now));
  const start = begin(binding, now);
  const [raw, header, key, time] = event('transaction.completed', 'completed', 1);
  for (const args of [[Buffer.concat([raw, Buffer.from(' ')]), header, key, time],
    [raw, header, key, time + 6000], [raw, header, key, time - 6000], [raw, header, randomBytes(32), time],
    [Buffer.alloc(65537), header, key, time]]) assert.throws(() => apply(start, ...args));
  for (const extra of [{ customer_id: 'other' }, { subscription_id: 'other' }, { id: 'other' }, { items: [] }])
    assert.throws(() => apply(start, ...event('transaction.completed', 'completed', 1, extra)));
});

test('only fixed replay scenarios are admitted, and the build refuses any controlled target', async () => {
  assert.equal((await run(['inspect', 'synthetic', 'drift'])).length, 8);
  await assert.rejects(run(['inspect', 'synthetic', 'customer.json']));
  const { spawnSync } = require('node:child_process');
  for (const target of ['cui', 'regulated', 'prod', '']) {
    const job = spawnSync(process.execPath, ['scripts/build_demo.cjs'], {
      env: { ...process.env, PAD_DEPLOYMENT: target }, encoding: 'utf8' });
    assert.equal(job.status, 1);
    assert.match(job.stderr, /public-demo/);
  }
});
test('benchmark rejects omissions, duplicate IDs and suite drift; detects planted unsafe conclusions', async () => {
  const pack = await challenge.prepare();
  const response = challenge.controls(pack, true);
  assert.doesNotMatch(JSON.stringify(pack.public), /"answer":/);
  const result = challenge.score(pack, response);
  assert.deepEqual(result.count, { exact: 80, missed: 8, overclaims: 8, falseAlerts: 0, inconsistent: 16 });
  assert.throws(() => challenge.score(pack, { ...response, suite: 'other' }));
  assert.throws(() => challenge.score(pack, { ...response, replies: response.replies.slice(1) }));
  response.replies[0] = response.replies[1];
  assert.throws(() => challenge.score(pack, response));
});
test('federated controls require distinct pinned publishers, intact signatures and current suite and day', async () => {
  const pack = await challenge.prepare();
  const pairs = [0, 1, 2].map(() => generateKeyPairSync('ed25519'));
  const keys = pairs.slice(0, 2).map(p => p.publicKey);
  const [a, b, foreign] = pairs.map((p, i) =>
    federation.issue(pack, challenge.controls(pack, i > 0), p.privateKey, now));
  const result = federation.combine(pack, [a, b], keys, now);
  assert.equal(result.totals.exact, 176);
  assert.doesNotMatch(JSON.stringify(result), /publisher_id|task|model-runner|note/);
  for (const list of [[a], [a, a], [a, foreign]]) assert.throws(() => federation.combine(pack, list, keys, now));
  assert.throws(() => federation.combine(pack, [a, b], keys, now + 86400000));
  assert.throws(() => federation.combine({ ...pack, suite: 'other' }, [a, b], keys, now));
  b[0][4]--;
  assert.throws(() => federation.combine(pack, [a, b], keys, now));
});

test('finished package must match a trusted checkout including paths and file types', t => {
  const { audit } = require('../scripts/verify_distribution.cjs');
  const { PUBLIC_FILES } = require('../scripts/build_demo.cjs');
  const root = fs.mkdtempSync(join(require('node:os').tmpdir(), 'pad-check-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const src = join(root, 'demo'), output = join(root, 'dist');
  for (const dir of [src, output]) {
    fs.mkdirSync(dir);
    for (const f of PUBLIC_FILES) fs.writeFileSync(join(dir, f), 'synthetic');
  }
  assert.equal(audit(src, output).cuiAuthorized, false);
  const asset = join(output, 'console.js');
  fs.writeFileSync(asset, 'modified');
  assert.throws(() => audit(src, output));
  fs.unlinkSync(asset);
  assert.throws(() => audit(src, output));
  fs.symlinkSync(join(src, 'console.js'), asset);
  assert.throws(() => audit(src, output));
  fs.unlinkSync(asset);
  fs.writeFileSync(asset, 'synthetic');
  fs.writeFileSync(join(output, 'extra.txt'), 'extra');
  assert.throws(() => audit(src, output));
});

test('workload review pins the key, signature purpose, time window, scope and release sequence', () => {
  const { inspect } = require('../packages/core/workload-policy.cjs');
  const { sign } = require('node:crypto');
  const { scope, events } = require('../demo/assurance.js').example('routine');
  scope.bindings = [scope.bindings.at(-1)];
  const keyPair = () => generateKeyPairSync('ec', { namedCurve: 'secp384r1' });
  const { privateKey, publicKey } = keyPair();
  const pin = { key: publicKey, sequence: 4, tenant: 'demo', asset: 'device-7', now: scope.until - 1 };
  const manifest = { classification: 'synthetic', sequence: 4, scope };
  function seal(obj, tag = 'pad:synthetic-workload-baseline:v1\0') {
    const bytes = Buffer.from(JSON.stringify(obj));
    return [bytes, sign('sha384', Buffer.concat([Buffer.from(tag), bytes]),
      { key: privateKey, dsaEncoding: 'ieee-p1363' })];
  }
  const [bytes, signature] = seal(manifest);
  const input = [events.at(-1)];
  const aligned = inspect(pin, bytes, signature, input);
  assert.equal(aligned.state, 'clear');
  assert.deepEqual(aligned.authorizedActions, []);
  assert.equal(inspect(pin, bytes, signature, []).state, 'unknown');
  for (const change of [{ key: keyPair().publicKey }, { tenant: 'other' }, { asset: 'other' },
    { sequence: 5 }, { now: scope.until }, { now: scope.from - 1 }, { now: scope.from }])
    assert.throws(() => inspect({ ...pin, ...change }, bytes, signature, input));
  assert.throws(() => inspect(pin, ...seal({ ...manifest, classification: 'CUI' }), input));
  assert.throws(() => inspect(pin, ...seal(manifest, 'other'), input));
  bytes[1] ^= 1;
  assert.throws(() => inspect(pin, bytes, signature, input));
});
