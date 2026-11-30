'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const MODULE = pathToFileURL(path.join(ROOT, 'apps', 'developer-api', 'src', 'access-store.mjs')).href;
const SUPPORTS_SQLITE = Number(process.versions.node.split('.')[0]) >= 24;
const sqliteTest = (name, fn) => test(name, {skip: SUPPORTS_SQLITE ? false : 'node:sqlite requires Node.js 24+'}, fn);

async function accessStoreModule() {
  return import(MODULE);
}

async function sqliteModule() {
  return import('node:sqlite');
}

function temporaryDatabase(t) {
  const directory = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'pad-access-store-'));
  t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
  return path.join(directory, 'access.sqlite');
}

function openStore(createAccessStore, filename, clock, overrides = {}) {
  return createAccessStore({
    filename,
    accountDailyLimit: 2,
    globalDailyLimit: 10,
    now: () => clock.value,
    ...overrides,
  });
}

sqliteTest('configuration and external identifiers are validated before storage', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  assert.throws(() => createAccessStore({filename: '', accountDailyLimit: 1, globalDailyLimit: 1}), /filename/i);
  assert.throws(() => createAccessStore({filename, accountDailyLimit: 0, globalDailyLimit: 1}), /accountDailyLimit/i);
  assert.throws(() => createAccessStore({filename, accountDailyLimit: 1, globalDailyLimit: 1.5}), /globalDailyLimit/i);
  assert.throws(() => createAccessStore({filename, accountDailyLimit: 1, globalDailyLimit: 1, now: 42}), /now/i);

  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  const store = openStore(createAccessStore, filename, clock);
  t.after(() => store.close());
  for (const accountId of ['', ' padded', 'padded ', 'line\nbreak', 'x'.repeat(256)]) {
    assert.throws(() => store.createSession(accountId), /accountId/i, accountId.length);
    assert.throws(() => store.createKey(accountId), /accountId/i, accountId.length);
  }
  assert.deepEqual(store.consumeKey('not-a-key'), {status: 'invalid'});
  assert.equal(store.getSession('not-a-session'), null);
});

sqliteTest('sessions use hashed 32-byte tokens, persist across restart, expire after eight hours and revoke', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  let store = openStore(createAccessStore, filename, clock);

  const token = store.createSession('github:123');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(store.getSession(token), {accountId: 'github:123'});
  store.close();

  const {DatabaseSync} = await sqliteModule();
  let database = new DatabaseSync(filename, {readOnly: true});
  const stored = database.prepare('SELECT typeof(token_hash) AS type, length(token_hash) AS bytes, hex(token_hash) AS hash FROM sessions').get();
  assert.deepEqual({...stored}, {
    type: 'blob',
    bytes: 32,
    hash: createHash('sha256').update(token).digest('hex').toUpperCase(),
  });
  database.close();

  store = openStore(createAccessStore, filename, clock);
  assert.deepEqual(store.getSession(token), {accountId: 'github:123'});
  store.revokeSession(token);
  assert.equal(store.getSession(token), null);

  const expiring = store.createSession('github:123');
  clock.value += 8 * 60 * 60 * 1000;
  assert.equal(store.getSession(expiring), null);
  store.close();

  database = new DatabaseSync(filename, {readOnly: true});
  assert.equal(database.prepare('SELECT count(*) AS count FROM sessions').get().count, 0);
  assert.equal(fs.readFileSync(filename).includes(Buffer.from(token)), false);
  database.close();
});

sqliteTest('API key rotation keeps exactly one hashed key and exposes only its public suffix', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  const store = openStore(createAccessStore, filename, clock);

  const first = store.createKey('github:123');
  assert.match(first, /^pad_live_[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(store.getAccount('github:123'), {
    keyLastFour: first.slice(-4),
    used: 0,
    dailyLimit: 2,
    resetAt: '2026-09-09T00:00:00.000Z',
  });

  const second = store.createKey('github:123');
  assert.notEqual(second, first);
  assert.deepEqual(store.consumeKey(first), {status: 'invalid'});
  assert.deepEqual(store.consumeKey(second), {status: 'ok'});
  assert.equal(store.getAccount('github:123').keyLastFour, second.slice(-4));
  store.close();

  const {DatabaseSync} = await sqliteModule();
  const database = new DatabaseSync(filename, {readOnly: true});
  const row = database.prepare(`
    SELECT count(*) AS count, typeof(key_hash) AS hashType,
           length(key_hash) AS hashBytes, key_suffix AS suffix
      FROM api_keys WHERE account_id = ?
  `).get('github:123');
  assert.deepEqual({...row}, {count: 1, hashType: 'blob', hashBytes: 32, suffix: second.slice(-4)});
  assert.equal(database.prepare('SELECT hex(key_hash) AS hash FROM api_keys').get().hash,
    createHash('sha256').update(second).digest('hex').toUpperCase());
  assert.equal(fs.readFileSync(filename).includes(Buffer.from(first)), false);
  assert.equal(fs.readFileSync(filename).includes(Buffer.from(second)), false);
  database.close();
});

sqliteTest('per-account quota survives rotation and restart and resets at a fixed UTC day boundary', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  let store = openStore(createAccessStore, filename, clock);

  const first = store.createKey('github:123');
  assert.deepEqual(store.consumeKey(first), {status: 'ok'});
  const second = store.createKey('github:123');
  assert.deepEqual(store.consumeKey(second), {status: 'ok'});
  assert.deepEqual(store.consumeKey(second), {status: 'limited', retryAfter: 43_200});
  assert.equal(store.getAccount('github:123').used, 2);
  store.close();

  store = openStore(createAccessStore, filename, clock);
  assert.equal(store.getAccount('github:123').used, 2);
  assert.deepEqual(store.consumeKey(second), {status: 'limited', retryAfter: 43_200});

  clock.value = Date.parse('2026-09-09T00:00:00.000Z');
  assert.deepEqual(store.getAccount('github:123'), {
    keyLastFour: second.slice(-4),
    used: 0,
    dailyLimit: 2,
    resetAt: '2026-09-10T00:00:00.000Z',
  });
  assert.deepEqual(store.consumeKey(second), {status: 'ok'});
  store.close();

  const {DatabaseSync} = await sqliteModule();
  const database = new DatabaseSync(filename, {readOnly: true});
  assert.deepEqual(database.prepare('SELECT day, used FROM account_usage').all().map(row => ({...row})), [
    {day: '2026-09-09', used: 1},
  ]);
  assert.deepEqual(database.prepare('SELECT day, used FROM global_usage').all().map(row => ({...row})), [
    {day: '2026-09-09', used: 1},
  ]);
  database.close();
});

sqliteTest('global quota is enforced atomically across accounts without charging a rejected request', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T23:59:58.500Z')};
  const store = openStore(createAccessStore, filename, clock, {accountDailyLimit: 10, globalDailyLimit: 2});
  t.after(() => store.close());

  const alice = store.createKey('github:alice');
  const bob = store.createKey('github:bob');
  assert.deepEqual(store.consumeKey(alice), {status: 'ok'});
  assert.deepEqual(store.consumeKey(bob), {status: 'ok'});
  assert.deepEqual(store.consumeKey(alice), {status: 'limited', retryAfter: 2});
  assert.equal(store.getAccount('github:alice').used, 1);
  assert.equal(store.getAccount('github:bob').used, 1);
});

sqliteTest('revoking a key invalidates it without deleting account quota history', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  const store = openStore(createAccessStore, filename, clock);
  t.after(() => store.close());

  const key = store.createKey('github:123');
  assert.deepEqual(store.consumeKey(key), {status: 'ok'});
  store.revokeKey('github:123');
  assert.deepEqual(store.consumeKey(key), {status: 'invalid'});
  assert.deepEqual(store.getAccount('github:123'), {
    keyLastFour: null,
    used: 1,
    dailyLimit: 2,
    resetAt: '2026-09-09T00:00:00.000Z',
  });
});

sqliteTest('closing is idempotent and all later operations fail closed', async t => {
  const {createAccessStore} = await accessStoreModule();
  const filename = temporaryDatabase(t);
  const clock = {value: Date.parse('2026-09-08T12:00:00.000Z')};
  const store = openStore(createAccessStore, filename, clock);
  store.close();
  store.close();
  for (const operation of [
    () => store.createSession('github:123'),
    () => store.getSession('x'.repeat(43)),
    () => store.createKey('github:123'),
    () => store.getAccount('github:123'),
    () => store.consumeKey(`pad_live_${'x'.repeat(43)}`),
  ]) assert.throws(operation, /closed/i);
});
