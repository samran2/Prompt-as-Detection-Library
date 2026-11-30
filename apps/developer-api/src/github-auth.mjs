import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';

const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const USER_URL = 'https://api.github.com/user';
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1024;
const EXCHANGE_TIMEOUT_MS = 10_000;
const NONCE = /^[A-Za-z0-9_-]{43}$/;
const LOGIN_ERROR = 'GitHub sign-in could not be completed.';

function failure() {
  return new Error(LOGIN_ERROR);
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function validateConfiguration({clientId, clientSecret, redirectUri, fetchImpl, now}) {
  try {
    if (typeof clientId !== 'string' || !/^[A-Za-z0-9._-]{1,256}$/.test(clientId)
        || typeof clientSecret !== 'string' || !/^[\x21-\x7e]{1,512}$/.test(clientSecret)
        || typeof redirectUri !== 'string' || redirectUri.length > 2048
        || typeof fetchImpl !== 'function' || typeof now !== 'function') throw failure();
    const redirect = new URL(redirectUri);
    const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(redirect.hostname);
    if (redirect.username || redirect.password || redirect.hash || redirect.search
        || (redirect.protocol !== 'https:' && !(redirect.protocol === 'http:' && loopback))) throw failure();
  } catch {
    throw new Error('GitHub sign-in configuration is invalid.');
  }
}

async function readProviderJson(fetchImpl, url, request, maximumBytes, aborted) {
  const response = await Promise.race([fetchImpl(url, request), aborted]);
  let reader;
  try {
    if (response.status !== 200 || response.redirected || (response.url && response.url !== url)
        || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw failure();
    const declaredLength = response.headers.get('content-length');
    if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maximumBytes)) throw failure();
    if (!response.body) throw failure();
    reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    for (;;) {
      const {done, value} = await Promise.race([reader.read(), aborted]);
      if (done) break;
      if (!(value instanceof Uint8Array)) throw failure();
      bytes += value.byteLength;
      if (bytes > maximumBytes) throw failure();
      chunks.push(value);
    }
    const text = new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks, bytes));
    const result = JSON.parse(text);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw failure();
    return result;
  } catch {
    // Cancellation is best effort: a stalled provider must not extend the deadline.
    const cancellation = reader ? reader.cancel() : response.body?.cancel();
    cancellation?.catch(() => {});
    throw failure();
  } finally {
    reader?.releaseLock();
  }
}

/** Single-instance login helper. The HTTP layer owns secure cookies and rate limits. */
export function createGithubAuth({clientId, clientSecret, redirectUri, fetchImpl = globalThis.fetch, now = Date.now}) {
  validateConfiguration({clientId, clientSecret, redirectUri, fetchImpl, now});
  const pending = new Map();

  function prune() {
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw failure();
    for (const [state, entry] of pending) {
      if (timestamp >= entry.expiresAt || timestamp < entry.createdAt) pending.delete(state);
    }
    return timestamp;
  }

  function begin() {
    const timestamp = prune();
    if (pending.size >= MAX_PENDING_STATES) throw failure();
    const state = randomBytes(32).toString('base64url');
    const browserState = randomBytes(32).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    pending.set(state, {browserHash: digest(browserState), verifier, createdAt: timestamp, expiresAt: timestamp + STATE_TTL_MS});
    const authorization = new URL(AUTHORIZE_URL);
    authorization.search = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri, scope: '', state,
      code_challenge: digest(verifier).toString('base64url'), code_challenge_method: 'S256',
    }).toString();
    return {authorizationUrl: authorization.href, browserState};
  }

  async function finish(input = {}) {
    let controller;
    let timer;
    try {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw failure();
      const {code, state, browserState} = input;
      prune();
      if (typeof state !== 'string' || !NONCE.test(state)
          || typeof browserState !== 'string' || !NONCE.test(browserState)) throw failure();
      const entry = pending.get(state);
      if (!entry || !timingSafeEqual(entry.browserHash, digest(browserState))) throw failure();
      // Consume before any await; concurrent callbacks cannot exchange the same state.
      pending.delete(state);
      if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{1,512}$/.test(code)) throw failure();
      controller = new AbortController();
      const aborted = new Promise((resolve, reject) => {
        controller.signal.addEventListener('abort', () => reject(failure()), {once: true});
      });
      timer = setTimeout(() => controller.abort(), EXCHANGE_TIMEOUT_MS);
      timer.unref?.();
      const options = {
        redirect: 'error', cache: 'no-store', credentials: 'omit',
        referrerPolicy: 'no-referrer', signal: controller.signal,
      };
      const token = await readProviderJson(fetchImpl, TOKEN_URL, {...options,
        method: 'POST',
        headers: {Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({client_id: clientId, client_secret: clientSecret,
          redirect_uri: redirectUri, code, code_verifier: entry.verifier}).toString(),
      }, 16 * 1024, aborted);
      if (token.error || typeof token.access_token !== 'string' || !/^[A-Za-z0-9_-]{1,256}$/.test(token.access_token)
          || token.token_type !== 'bearer' || token.scope !== '') throw failure();
      const user = await readProviderJson(fetchImpl, USER_URL, {...options,
        method: 'GET', headers: {Accept: 'application/json', Authorization: `Bearer ${token.access_token}`,
          'User-Agent': 'Prompt-as-Detection-Developer-API'},
      }, 64 * 1024, aborted);
      if (!Number.isSafeInteger(user.id) || user.id <= 0) throw failure();
      return String(user.id);
    } catch {
      throw failure();
    } finally {
      clearTimeout(timer);
      controller?.abort();
    }
  }

  return Object.freeze({begin, finish});
}
