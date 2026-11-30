const test = require('node:test');
const assert = require('node:assert/strict');
const pilot = require('../demo/ai-pilot-cases.js');
const core = require('../demo/core.js');
const records = [...require('../demo/catalog.js'), ...require('../demo/atlas-catalog.js')];

const origin = 'https://samran2.github.io';
const url = 'https://assistant.example.test' + pilot.route;
const example = pilot.getCase('local-account');
const ranked = { response: [{ id: 2, score: 0.6 }, { id: 1, score: 0.9 }, { id: 0, score: 0.3 }] };
const expected = { version: 1, caseId: example.id, techniqueIds: ['T1136.001', 'T1136', 'T1098'] };

function request(body, headers = {}, method = 'POST', endpoint = url) {
  return new Request(endpoint, {
    method, headers: { 'Content-Type': 'application/json', Origin: origin, ...headers }, body,
  });
}

function makeStorage(data = new Map()) {
  return {
    get: async key => data.get(key),
    put: async (key, value) => data.set(key, structuredClone(value)),
  };
}

test('the three public scenarios resolve every candidate to its pinned domain and compose a draft', () => {
  assert.deepEqual(pilot.cases.map(item => item.domain), ['Enterprise', 'ICS', 'ATLAS']);
  for (const item of pilot.cases) {
    for (const id of Object.keys(item.candidates)) assert.equal(records.find(record => record.id === id)?.domain, item.domain, id);
    const record = records.find(itemRecord => itemRecord.id === item.fallback);
    const draft = core.composePrompt(record, { mode: 'detect', target: item.target, context: item.telemetry });
    assert.match(draft, /DRAFT/);
    assert.ok(draft.includes(item.telemetry));
  }
});

test('the Worker forwards only an allowlisted case ID and returns a bounded result with exact CORS', async () => {
  const { default: worker } = await import('../apps/workers-ai-pilot/worker.mjs');
  let calls = 0;
  const env = { RANKINGS: { getByName(name) {
    assert.equal(name, example.id);
    return { rank: async id => { assert.equal(id, example.id); calls++; return expected; } };
  } } };
  const response = await worker.fetch(request(JSON.stringify({ caseId: example.id })), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(response.headers.get('Access-Control-Allow-Credentials'), null);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), expected);
  assert.equal(calls, 1);

  const preflight = await worker.fetch(request(undefined, { 'Access-Control-Request-Method': 'POST' }, 'OPTIONS'), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal(calls, 1);
});

test('private fields, unknown IDs, oversized streams and nonpilot routes stop before inference', async () => {
  const { default: worker } = await import('../apps/workers-ai-pilot/worker.mjs');
  const env = { get RANKINGS() { assert.fail('Invalid input reached the ranking binding'); } };
  for (const [incoming, status] of [
    [request('{"caseId":"local-account","profile":"SYNTHETIC_PRIVATE_DATA"}'), 400],
    [request('{"caseId":"constructor"}'), 400],
    [request(' '.repeat(128) + '{}'), 400],
    [request('{"caseId":"local-account"}', { 'Content-Length': '130' }), 400],
    [request('{"caseId":"local-account"}', { Origin: 'https://unknown.example.test' }), 403],
    [request('{"caseId":"local-account"}', { 'Content-Type': 'text/plain' }), 415],
    [request(undefined, {}, 'GET'), 405],
    [request(undefined, {}, 'POST', url + '?caseId=local-account'), 404],
    [request(undefined, {}, 'POST', 'https://assistant.example.test/v1/profile'), 404],
  ]) {
    const result = await worker.fetch(incoming, env);
    assert.equal(result.status, status);
    assert.doesNotMatch(await result.text(), /SYNTHETIC_PRIVATE_DATA/);
    if (status === 403) assert.equal(result.headers.get('Access-Control-Allow-Origin'), null);
  }
});

test('concurrent requests and refreshed instances use one inference attempt per example each UTC day', async () => {
  const { createDailyRanker } = await import('../apps/workers-ai-pilot/worker.mjs');
  const storage = makeStorage();
  let time = new Date('2026-11-30T23:59:59Z');
  let calls = 0;
  const ai = { async run(model, payload) {
    calls++;
    assert.equal(model, '@cf/baai/bge-reranker-base');
    assert.deepEqual(payload, {
      query: example.query,
      contexts: Object.values(example.candidates).map(text => ({ text })),
      top_k: 3,
    });
    return ranked;
  } };
  const rank = createDailyRanker(storage, ai, () => time);
  assert.deepEqual(await Promise.all(Array.from({ length: 10 }, () => rank(example.id))), Array(10).fill(expected));
  assert.deepEqual(await createDailyRanker(storage, ai, () => time)(example.id), expected);
  assert.equal(calls, 1);
  time = new Date('2026-12-01T00:00:00Z');
  assert.deepEqual(await rank(example.id), expected);
  assert.equal(calls, 2);
});

test('failed, malformed or unpersisted inferences fail closed without retry or provider detail', async () => {
  const { createDailyRanker, default: worker } = await import('../apps/workers-ai-pilot/worker.mjs');
  for (const value of [new Error('SYNTHETIC_NEVER_EXPOSE'), { response: [{ id: 1, score: 0.4 }, { id: 1, score: 0.6 }, { id: 2, score: 0.9 }] }]) {
    const storage = makeStorage();
    let calls = 0;
    const ai = { async run() { calls++; if (value instanceof Error) throw value; return value; } };
    for (let count = 0; count < 2; count++) {
      const rank = createDailyRanker(storage, ai);
      const env = { RANKINGS: { getByName: () => ({ rank }) } };
      const response = await worker.fetch(request(JSON.stringify({ caseId: example.id })), env);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'PILOT_UNAVAILABLE' });
    }
    assert.equal(calls, 1);
  }
  const rank = createDailyRanker({
    get: async () => undefined,
    put: async () => { throw new Error('SYNTHETIC_STORAGE_FAILURE'); },
  }, { run: () => assert.fail('The attempt must be reserved first') });
  assert.equal(await rank(example.id), null);
});
