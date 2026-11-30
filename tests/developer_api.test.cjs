'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {createHash} = require('node:crypto');
const {once} = require('node:events');
const {mkdtempSync, chmodSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');

const requiresNode24 = Number(process.versions.node.split('.')[0]) < 24 ? 'Developer beta requires Node.js 24.' : false;

test('developer portal issues a one-time key and gates real catalog reads', {skip: requiresNode24}, async t => {
  const {createDeveloperHandler} = await import('../apps/developer-api/src/server.mjs');
  const {createAccessStore} = await import('../apps/developer-api/src/access-store.mjs');
  const {loadResearchCatalog, loadAtlasResearchCatalog} = await import('../apps/research-api/src/catalog-adapter.mjs');
  const {createResearchApiHandler} = await import('../apps/research-api/src/handler.mjs');
  const store = createAccessStore({filename: ':memory:', accountDailyLimit: 3, globalDailyLimit: 4});
  const catalog = createResearchApiHandler({catalog: loadResearchCatalog(), atlasCatalog: loadAtlasResearchCatalog()});
  const browserState = createHash('sha256').update('synthetic OAuth browser').digest('base64url');
  const oauth = {
    begin: () => ({authorizationUrl: 'https://github.com/login/oauth/authorize?state=synthetic', browserState}),
    async finish(values) {
      assert.deepEqual(values, {code: 'local-mock-code', state: 'synthetic', browserState});
      return '101';
    },
  };
  let handler;
  const server = createServer((req, res) => handler(req, res));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    store.close();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  handler = createDeveloperHandler({origin, store, oauth, catalog});
  const get = (path, options) => fetch(`${origin}${path}`, {redirect: 'manual', ...options});
  const post = (path, cookie, requestOrigin = origin) => get(path, {method: 'POST', headers: {origin: requestOrigin, ...(cookie ? {cookie} : {})}});
  const cookie = (response, name) => response.headers.getSetCookie().find(value => value.startsWith(`${name}=`)).split(';')[0];

  assert.equal((await get('/v1/techniques/T1068')).status, 401);
  assert.equal((await get('/v1/techniques/T1068', {method: 'HEAD'})).status, 401);
  assert.equal((await get('/v1/techniques/T1068', {method: 'POST'})).status, 405);
  assert.equal((await post('/developers/login', null, 'https://wrong.example')).status, 403);
  const start = await post('/developers/login');
  assert.equal(start.status, 303);
  assert.match(start.headers.get('location'), /^https:\/\/github\.com\/login\/oauth\/authorize/);
  const callback = await get('/developers/callback?code=local-mock-code&state=synthetic', {headers: {cookie: cookie(start, 'pad_oauth')}});
  assert.equal(callback.status, 303);
  const session = cookie(callback, 'pad_session');
  assert.match(callback.headers.getSetCookie().find(value => value.startsWith('pad_session=')), /HttpOnly; SameSite=Lax/);
  assert.equal((await post('/developers/key', session, 'https://wrong.example')).status, 403);
  assert.equal((await get('/developers/key', {headers: {cookie: session}})).status, 405);
  const issued = await post('/developers/key', session);
  assert.equal(issued.status, 200);
  assert.equal(issued.headers.get('cache-control'), 'no-store');
  const key = (await issued.text()).match(/pad_live_[A-Za-z0-9_-]{43}/)[0];
  const auth = {authorization: `Bearer ${key}`};
  assert.doesNotMatch(await (await get('/developers', {headers: {cookie: session}})).text(), /pad_live_[A-Za-z0-9_-]{43}/);
  assert.equal((await get(`/v1/techniques/T1068?api_key=${key}`)).status, 401);
  const first = await get('/v1/techniques/T1068', {headers: auth});
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'private, no-store');
  assert.equal(first.headers.get('vary'), 'Authorization');
  assert.equal((await first.json()).data.id, 'T1068');
  const atlas = await get('/v1/atlas/techniques/AML.T0051', {method: 'HEAD', headers: auth});
  assert.equal(atlas.status, 200);
  assert.equal(await atlas.text(), '');
  const cached = await get('/v1/techniques/T1068', {headers: {...auth, 'if-none-match': first.headers.get('etag')}});
  assert.equal(cached.status, 304);
  assert.equal(cached.headers.get('cache-control'), 'private, no-store');
  const limited = await get('/v1/techniques/T1068', {headers: auth});
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await limited.json()).error.code, 'quota_exceeded');
  assert.equal((await post('/developers/revoke', session)).status, 303);
  assert.equal((await get('/v1/techniques/T1068', {headers: auth})).status, 401);
  assert.equal((await post('/developers/logout', session)).status, 303);
  assert.equal((await post('/developers/key', session)).status, 401);
});

test('developer service requires private on-disk storage and a secure public origin', {skip: requiresNode24}, async t => {
  const {developerConfiguration} = await import('../apps/developer-api/src/server.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'pad-developer-config.'));
  t.after(() => rmSync(dir, {recursive: true}));
  const env = {PAD_DEVELOPER_DB: join(dir, 'access.sqlite'), GITHUB_OAUTH_CLIENT_ID: 'test-client', GITHUB_OAUTH_CLIENT_SECRET: 'test-only'};
  assert.equal(developerConfiguration(env).origin, 'http://127.0.0.1:8782');
  assert.equal(developerConfiguration({...env, PAD_DEVELOPER_ORIGIN: 'https://developers.example'}).origin, 'https://developers.example');
  assert.throws(() => developerConfiguration({...env, PAD_DEVELOPER_ORIGIN: 'http://developers.example'}), /HTTPS origin/);
  assert.throws(() => developerConfiguration({...env, PAD_DEVELOPER_ORIGIN: 'https://developers.example/callback'}), /HTTPS origin/);
  assert.throws(() => developerConfiguration({...env, PAD_DEVELOPER_DB: ':memory:'}), /absolute/);
  assert.throws(() => developerConfiguration({...env, PAD_DEVELOPER_GLOBAL_DAILY_LIMIT: '0'}), /global limit/);
  chmodSync(dir, 0o755);
  assert.throws(() => developerConfiguration(env), /private directory/);
});
