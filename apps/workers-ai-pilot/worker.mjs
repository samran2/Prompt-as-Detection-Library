import pilot from '../../demo/ai-pilot-cases.js';

const PAGES_ORIGIN = 'https://samran2.github.io';
const MODEL = '@cf/baai/bge-reranker-base';
const DAILY_KEY = 'daily-ranking';
const MAX_REQUEST_BYTES = 128;

function json(value, status, origin) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  if (origin === PAGES_ORIGIN) headers['Access-Control-Allow-Origin'] = origin;
  return Response.json(value, { status, headers });
}

function error(code, status, origin) {
  return json({ error: code }, status, origin);
}

async function readCase(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(MAX_REQUEST_BYTES);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > buffer.length) {
        await reader.cancel();
        return null;
      }
      buffer.set(value, offset);
      offset += value.byteLength;
    }
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, offset)));
    if (!body || Array.isArray(body) || typeof body !== 'object' ||
        Object.keys(body).length !== 1 || !Object.hasOwn(body, 'caseId') || typeof body.caseId !== 'string') return null;
    return pilot.getCase(body.caseId);
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export function createDailyRanker(storage, ai, now = () => new Date()) {
  let pending;
  async function rank(example) {
    const day = now().toISOString().slice(0, 10);
    const previous = await storage.get(DAILY_KEY);
    if (previous?.day === day) return pilot.validates(previous.result, example) ? previous.result : null;

    // Reserve the daily attempt before calling AI. A restart or failure cannot retry it.
    await storage.put(DAILY_KEY, { day });
    const candidates = Object.entries(example.candidates);
    const { response } = await ai.run(MODEL, {
      query: example.query,
      contexts: candidates.map(([, text]) => ({ text })),
      top_k: pilot.rankCount,
    });
    if (!Array.isArray(response) || response.length !== pilot.rankCount ||
        !response.every(item => item && Number.isInteger(item.id) && item.id >= 0 &&
          item.id < candidates.length && Number.isFinite(item.score))) return null;
    const techniqueIds = [...response].sort((a, b) => b.score - a.score || a.id - b.id)
      .map(item => candidates[item.id][0]);
    const result = { version: pilot.version, caseId: example.id, techniqueIds };
    if (!pilot.validates(result, example)) return null;
    await storage.put(DAILY_KEY, { day, result });
    return result;
  }
  return caseId => {
    const example = pilot.getCase(caseId);
    if (!example) return Promise.resolve(null);
    pending ??= rank(example).catch(() => null).finally(() => { pending = null; });
    return pending;
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (url.pathname !== pilot.route || url.search) return error('NOT_FOUND', 404, origin);
    if (origin !== PAGES_ORIGIN) return error('ORIGIN_DENIED', 403, origin);
    if (request.method === 'OPTIONS') {
      if (request.headers.get('Access-Control-Request-Method') !== 'POST') return error('METHOD_DENIED', 405, origin);
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin',
      } });
    }
    if (request.method !== 'POST') return error('METHOD_DENIED', 405, origin);
    if (request.headers.get('Content-Type') !== 'application/json') return error('JSON_REQUIRED', 415, origin);
    if (Number(request.headers.get('Content-Length')) > MAX_REQUEST_BYTES) return error('INVALID_CASE', 400, origin);
    const example = await readCase(request);
    if (!example) return error('INVALID_CASE', 400, origin);
    try {
      const result = await env.RANKINGS.getByName(example.id).rank(example.id);
      if (pilot.validates(result, example)) return json(result, 200, origin);
    } catch { /* Public errors do not disclose provider or account information. */ }
    return error('PILOT_UNAVAILABLE', 503, origin);
  },
};
