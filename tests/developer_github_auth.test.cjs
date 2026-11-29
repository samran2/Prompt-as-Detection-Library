'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {setImmediate: nextTurn} = require('node:timers/promises');

const CONFIG = {clientId: 'test-client', clientSecret: 'test-secret', redirectUri: 'http://127.0.0.1:8782/auth/github/callback'};
const LOGIN_ERROR = {message: 'GitHub sign-in could not be completed.'};
const json = (body, options = {}) => new Response(JSON.stringify(body), {
  ...options, headers: {'Content-Type': 'application/json', ...options.headers},
});
const modulePromise = import('../apps/developer-api/src/github-auth.mjs');

async function fixture(options = {}) {
  const {createGithubAuth} = await modulePromise;
  const requests = [];
  const auth = createGithubAuth({...CONFIG,
    fetchImpl: async (url, request) => {
      requests.push({url, ...request});
      return url === 'https://github.com/login/oauth/access_token'
        ? json({access_token: 'test-provider-token', scope: '', token_type: 'bearer'})
        : json({id: 12345, login: 'do-not-return', email: 'do-not-return@example.invalid'});
    }, ...options});
  const begin = auth.begin();
  const authorization = new URL(begin.authorizationUrl);
  const callback = {code: 'test-code', state: authorization.searchParams.get('state'), browserState: begin.browserState};
  return {auth, begin, authorization, callback, requests};
}

test('GitHub authorization uses a browser-bound state and S256 PKCE without private scopes', async () => {
  const {auth, begin, authorization, callback, requests} = await fixture();
  assert.equal(authorization.origin + authorization.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(authorization.searchParams.get('client_id'), CONFIG.clientId);
  assert.equal(authorization.searchParams.get('redirect_uri'), CONFIG.redirectUri);
  assert.equal(authorization.searchParams.get('scope'), '');
  assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
  assert.match(callback.state, /^[A-Za-z0-9_-]{43}$/);
  assert.match(begin.browserState, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(begin.browserState, callback.state);
  assert.equal(authorization.searchParams.has('code_verifier'), false);
  assert.equal(authorization.searchParams.has('client_secret'), false);

  assert.equal(await auth.finish(callback), '12345');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, 'https://github.com/login/oauth/access_token');
  assert.equal(requests[0].method, 'POST');
  const tokenBody = new URLSearchParams(requests[0].body);
  assert.equal(tokenBody.get('client_id'), CONFIG.clientId);
  assert.equal(tokenBody.get('client_secret'), CONFIG.clientSecret);
  assert.equal(tokenBody.get('redirect_uri'), CONFIG.redirectUri);
  assert.equal(tokenBody.get('code'), callback.code);
  assert.equal(tokenBody.get('scope'), null);
  const verifier = tokenBody.get('code_verifier');
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(createHash('sha256').update(verifier).digest('base64url'), authorization.searchParams.get('code_challenge'));
  assert.equal(requests[1].url, 'https://api.github.com/user');
  assert.equal(requests[1].headers.Authorization, 'Bearer test-provider-token');
  for (const request of requests) {
    assert.equal(request.redirect, 'error');
    assert.equal(request.cache, 'no-store');
    assert.equal(request.credentials, 'omit');
    assert.ok(request.signal instanceof AbortSignal);
  }
  await assert.rejects(auth.finish(callback), LOGIN_ERROR);
  assert.equal(requests.length, 2);
});

test('wrong, missing, swapped and malformed browser state never reaches the provider', async () => {
  const {auth, callback, requests} = await fixture();
  const another = auth.begin();
  for (const changed of [
    {...callback, browserState: undefined}, {...callback, browserState: callback.state},
    {...callback, browserState: another.browserState}, {...callback, browserState: 'bad; cookie'},
    {...callback, state: 'x'.repeat(43)}, {...callback, state: ['unexpected']},
    {...callback, browserState: 'x'.repeat(10_000)},
  ]) await assert.rejects(auth.finish(changed), LOGIN_ERROR);
  assert.equal(requests.length, 0);
  assert.equal(await auth.finish(callback), '12345');
});

test('state expires after ten minutes and pending authorization storage has a hard capacity', async () => {
  let time = 1_000;
  const {auth, callback, requests} = await fixture({now: () => time});
  time += 600_000;
  await assert.rejects(auth.finish(callback), LOGIN_ERROR);
  assert.equal(requests.length, 0);
  for (let i = 0; i < 1024; i += 1) auth.begin();
  assert.throws(() => auth.begin(), LOGIN_ERROR);
  time += 600_000;
  assert.ok(auth.begin().authorizationUrl);
});

test('a valid callback is consumed before exchange, including concurrent requests and provider failure', async () => {
  let release;
  let calls = 0;
  const {auth, callback} = await fixture({fetchImpl: async () => {
    calls += 1;
    await new Promise(resolve => { release = resolve; });
    throw new Error('provider-private-detail');
  }});
  const pending = auth.finish(callback);
  await assert.rejects(auth.finish(callback), LOGIN_ERROR);
  assert.equal(calls, 1);
  release();
  await assert.rejects(pending, LOGIN_ERROR);
  await assert.rejects(auth.finish(callback), LOGIN_ERROR);
  assert.equal(calls, 1);
});

test('provider errors, redirects, private scopes and nonnumeric identities fail without leaking content', async () => {
  const scenarios = [
    [json({error: 'bad_verification_code', error_description: 'provider-secret'})],
    [json({access_token: 'provider-secret', scope: 'repo', token_type: 'bearer'})],
    [json({access_token: 'provider-secret', scope: '', token_type: 'mac'})],
    [json({access_token: 'bad\r\ntoken', scope: '', token_type: 'bearer'})],
    [json({error: 'provider-secret'}, {status: 401})],
    [new Response('provider-secret', {status: 302, headers: {Location: 'https://attacker.invalid'}})],
    [new Response('<html>provider-secret</html>', {headers: {'Content-Type': 'text/html'}})],
    [json({access_token: 'test-token', scope: '', token_type: 'bearer'}), json({id: '123'})],
    [json({access_token: 'test-token', scope: '', token_type: 'bearer'}), json({id: Number.MAX_SAFE_INTEGER + 1})],
    [json({access_token: 'test-token', scope: '', token_type: 'bearer'}), json({id: -1})],
  ];
  for (const responses of scenarios) {
    const {auth, callback} = await fixture({fetchImpl: async () => responses.shift()});
    await assert.rejects(auth.finish(callback), error => {
      assert.equal(error.message, LOGIN_ERROR.message);
      assert.equal(error.cause, undefined);
      return true;
    });
  }
});

test('provider replies are capped while streaming and canceled even without Content-Length', async () => {
  for (const stage of ['token', 'user']) {
    let pulls = 0;
    let canceled = false;
    let requests = 0;
    const stream = new ReadableStream({
      pull(controller) {
        pulls += 1;
        controller.enqueue(new Uint8Array(8192).fill(0x61));
      },
      cancel() { canceled = true; },
    });
    const {auth, callback} = await fixture({fetchImpl: async () => {
      requests += 1;
      if (stage === 'user' && requests === 1) return json({access_token: 'test-token', scope: '', token_type: 'bearer'});
      return new Response(stream, {headers: {'Content-Type': 'application/json'}});
    }});
    await assert.rejects(auth.finish(callback), LOGIN_ERROR);
    assert.equal(canceled, true);
    assert.ok(pulls <= (stage === 'token' ? 4 : 10), `${stage} consumed ${pulls} chunks`);
  }
});

test('the exchange deadline aborts stalled provider work and returns only a generic error', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  let signal;
  const {auth, callback} = await fixture({fetchImpl: async (url, request) => {
    signal = request.signal;
    return new Promise(() => {});
  }});
  const pending = auth.finish(callback);
  const rejected = assert.rejects(pending, LOGIN_ERROR);
  await nextTurn();
  t.mock.timers.tick(10_000);
  await rejected;
  assert.equal(signal.aborted, true);
});

test('the same deadline cancels a response body that stalls after headers', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  let canceled = false;
  const {auth, callback} = await fixture({fetchImpl: async () => new Response(new ReadableStream({
    cancel() { canceled = true; },
  }), {headers: {'Content-Type': 'application/json'}})});
  const rejected = assert.rejects(auth.finish(callback), LOGIN_ERROR);
  await nextTurn();
  t.mock.timers.tick(10_000);
  await rejected;
  assert.equal(canceled, true);
});

test('oversized declared responses and invalid UTF-8 fail before accepting identity', async () => {
  let canceled = false;
  const body = new ReadableStream({cancel() { canceled = true; }});
  const declared = await fixture({fetchImpl: async () => new Response(body, {
    headers: {'Content-Type': 'application/json', 'Content-Length': '16385'},
  })});
  await assert.rejects(declared.auth.finish(declared.callback), LOGIN_ERROR);
  assert.equal(canceled, true);
  const malformed = await fixture({fetchImpl: async () => new Response(new Uint8Array([0xff]), {
    headers: {'Content-Type': 'application/json'},
  })});
  await assert.rejects(malformed.auth.finish(malformed.callback), LOGIN_ERROR);
});

test('malformed callback objects produce generic errors without provider requests', async () => {
  const {auth, requests} = await fixture();
  for (const input of [null, false, [], {get state() { throw new Error('private-detail'); }}]) {
    await assert.rejects(auth.finish(input), LOGIN_ERROR);
  }
  assert.equal(requests.length, 0);
});

test('unsafe redirect configuration and malformed codes are rejected before sending secrets', async () => {
  const {createGithubAuth} = await modulePromise;
  for (const redirectUri of [
    'http://public.example/auth/github/callback', 'https://user:secret@example.test/callback',
    'https://example.test/callback#fragment', 'javascript:alert(1)',
  ]) assert.throws(() => createGithubAuth({...CONFIG, redirectUri}), /configuration/i);
  for (const code of ['', 'x'.repeat(513), 'bad\r\ncode', ['code']]) {
    const {auth, callback, requests} = await fixture();
    await assert.rejects(auth.finish({...callback, code}), LOGIN_ERROR);
    assert.equal(requests.length, 0);
    await assert.rejects(auth.finish(callback), LOGIN_ERROR);
  }
});
