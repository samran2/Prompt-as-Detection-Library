import {createServer} from 'node:http';
import {lstatSync, realpathSync} from 'node:fs';
import {basename, dirname, isAbsolute, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadAtlasResearchCatalog, loadResearchCatalog} from '../../research-api/src/catalog-adapter.mjs';
import {createResearchApiHandler} from '../../research-api/src/handler.mjs';
import {createAccessStore} from './access-store.mjs';
import {createGithubAuth} from './github-auth.mjs';
import {portal, portalStyle} from './portal.mjs';

const cookieToken = /^[A-Za-z0-9_-]{43}$/;
const apiBearer = /^Bearer (pad_live_[A-Za-z0-9_-]{43})$/i;
const portalActions = new Map([
  ['/developers/login', 'login'], ['/developers/key', 'key'],
  ['/developers/revoke', 'revoke'], ['/developers/logout', 'logout'],
]);
const noStore = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self' https://github.com; frame-ancestors 'none'; base-uri 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

function send(req, res, status, body, headers = {}) {
  res.writeHead(status, {...noStore, ...headers});
  res.end(req.method === 'HEAD' ? undefined : body);
}

function error(req, res, status, code, message, headers = {}) {
  send(req, res, status, JSON.stringify({error: {code, message}}), {
    'Content-Type': 'application/json; charset=utf-8', ...headers,
  });
}

function readCookie(req, name) {
  const cookies = (req.headers.cookie ?? '').split(';').map(part => part.trim());
  const values = cookies.filter(part => part.startsWith(`${name}=`));
  const value = values.length === 1 ? values[0].slice(name.length + 1) : '';
  return cookieToken.test(value) ? value : '';
}

function setCookie(name, value, age, secure) {
  return `${name}=${value}; Path=/developers; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

const render = (req, res, data) => send(req, res, 200, portal(data), {
  'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'same-origin',
});
const redirect = (req, res, location, cookies = []) => send(req, res, 303, '', {
  Location: location, ...(cookies.length > 0 ? {'Set-Cookie': cookies} : {}),
});

export function createDeveloperHandler({origin, store, oauth, catalog}) {
  const secure = new URL(origin).protocol === 'https:';
  const sessionCookie = secure ? '__Secure-pad_session' : 'pad_session';
  const oauthCookie = secure ? '__Secure-pad_oauth' : 'pad_oauth';
  const sessionAge = 8 * 60 * 60;
  const oauthAge = 10 * 60;
  let loginWindowEnd = 0;
  let loginStarts = 0;
  let activeCallbacks = 0;

  return async function developerHandler(req, res) {
    try {
      if (typeof req.url !== 'string' || req.url.length > 2048) {
        return error(req, res, 414, 'uri_too_long', 'The request URI is too long.');
      }
      if (!req.url.startsWith('/') || req.url.startsWith('//') || /[\\#]/.test(req.url)) {
        return error(req, res, 400, 'invalid_request', 'The request URI is invalid.');
      }
      const url = new URL(req.url, origin);
      const path = url.pathname;
      const method = req.method;
      const read = method === 'GET' || method === 'HEAD';

      if (path === '/v1' || path.startsWith('/v1/')) {
        if (!read) return error(req, res, 405, 'method_not_allowed', 'This API is read-only.', {Allow: 'GET, HEAD'});
        const token = (req.headers.authorization ?? '').match(apiBearer)?.[1];
        const access = token ? store.consumeKey(token) : {status: 'invalid'};
        if (access.status === 'limited') {
          return error(req, res, 429, 'quota_exceeded', 'The daily request quota has been reached.', {'Retry-After': String(access.retryAfter)});
        }
        if (access.status !== 'ok') {
          return error(req, res, 401, 'invalid_api_key', 'Supply a valid developer API key in the Authorization header.', {
            'WWW-Authenticate': 'Bearer realm="Prompt-as-Detection"',
          });
        }
        // Enforce the quota before conditional responses and prevent shared cache hits.
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Vary', 'Authorization');
        return catalog(req, res);
      }

      if (path !== '/developers/callback' && url.search) {
        return error(req, res, 400, 'invalid_request', 'This route does not accept query parameters.');
      }
      if (path === '/developers/style.css' && read) {
        return send(req, res, 200, portalStyle, {'Content-Type': 'text/css; charset=utf-8'});
      }
      if (path === '/developers' && read) {
        const session = store.getSession(readCookie(req, sessionCookie));
        return render(req, res, {account: session ? store.getAccount(session.accountId) : null, origin});
      }
      if (path === '/developers/callback' && method === 'GET') {
        const cleared = setCookie(oauthCookie, '', 0, secure);
        const states = url.searchParams.getAll('state');
        const codes = url.searchParams.getAll('code');
        if (states.length !== 1 || codes.length !== 1) {
          return error(req, res, 400, 'login_failed', 'GitHub sign-in could not be completed.', {'Set-Cookie': cleared});
        }
        if (activeCallbacks >= 10) {
          return error(req, res, 503, 'login_busy', 'Try signing in again shortly.', {'Retry-After': '5'});
        }
        let accountId;
        activeCallbacks += 1;
        try {
          accountId = await oauth.finish({code: codes[0], state: states[0], browserState: readCookie(req, oauthCookie)});
        } catch {
          return error(req, res, 400, 'login_failed', 'GitHub sign-in could not be completed.', {'Set-Cookie': cleared});
        } finally {
          activeCallbacks -= 1;
        }
        store.revokeSession(readCookie(req, sessionCookie));
        const session = store.createSession(accountId);
        return redirect(req, res, '/developers', [cleared, setCookie(sessionCookie, session, sessionAge, secure)]);
      }

      const action = portalActions.get(path);
      if (!action) return error(req, res, 404, 'not_found', 'The requested route was not found.');
      if (method !== 'POST') return error(req, res, 405, 'method_not_allowed', 'Use POST for this route.', {Allow: 'POST'});
      if (req.headers.origin !== origin) return error(req, res, 403, 'origin_required', 'Submit this action from the developer portal.');
      if (req.headers['transfer-encoding'] || ![undefined, '0'].includes(req.headers['content-length'])) {
        return error(req, res, 400, 'invalid_request', 'This action does not accept a request body.');
      }
      if (action === 'login') {
        const now = performance.now();
        if (now >= loginWindowEnd) {
          loginWindowEnd = now + 60_000;
          loginStarts = 0;
        }
        if (loginStarts >= 60) {
          return error(req, res, 429, 'login_busy', 'Try signing in again shortly.', {
            'Retry-After': String(Math.ceil((loginWindowEnd - now) / 1000)),
          });
        }
        loginStarts += 1;
        const transaction = oauth.begin();
        return redirect(req, res, transaction.authorizationUrl, [setCookie(oauthCookie, transaction.browserState, oauthAge, secure)]);
      }
      const sessionToken = readCookie(req, sessionCookie);
      const session = store.getSession(sessionToken);
      if (!session) return error(req, res, 401, 'session_required', 'Sign in again to manage your API key.');
      const {accountId} = session;
      if (action === 'logout') {
        store.revokeSession(sessionToken);
        return redirect(req, res, '/developers', [setCookie(sessionCookie, '', 0, secure), setCookie(oauthCookie, '', 0, secure)]);
      }
      if (action === 'revoke') {
        store.revokeKey(accountId);
        return redirect(req, res, '/developers');
      }
      const issuedKey = store.createKey(accountId);
      return render(req, res, {account: store.getAccount(accountId), origin, issuedKey});
    } catch {
      if (res.headersSent) return res.destroy();
      return error(req, res, 500, 'internal_error', 'The request could not be completed.');
    }
  };
}

function integer(raw, fallback, max, name) {
  const value = raw ?? String(fallback);
  if (!/^[1-9][0-9]{0,7}$/.test(value) || Number(value) > max) throw new Error(`Invalid ${name}.`);
  return Number(value);
}

export function developerConfiguration(env = process.env) {
  const port = integer(env.PAD_DEVELOPER_PORT, 8782, 65_535, 'PAD_DEVELOPER_PORT');
  const location = new URL(env.PAD_DEVELOPER_ORIGIN ?? `http://127.0.0.1:${port}`);
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const dnsName = /^(?=.{1,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(location.hostname);
  if (location.username || location.password || location.pathname !== '/' || location.search || location.hash ||
      !(dnsName || loopback) || !(location.protocol === 'https:' || (location.protocol === 'http:' && loopback))) {
    throw new Error('PAD_DEVELOPER_ORIGIN must be a bare HTTPS origin or loopback development origin.');
  }
  const db = env.PAD_DEVELOPER_DB;
  if (!db || !isAbsolute(db) || !/\.sqlite$/.test(db)) throw new Error('PAD_DEVELOPER_DB must name an absolute .sqlite file.');
  const parent = realpathSync(dirname(db));
  const directory = lstatSync(parent);
  if (!directory.isDirectory() || (directory.mode & 0o077) !== 0 || (process.getuid && directory.uid !== process.getuid())) {
    throw new Error('PAD_DEVELOPER_DB needs a private directory owned by the service user.');
  }
  const filename = join(parent, basename(db));
  const current = lstatSync(filename, {throwIfNoEntry: false});
  if (current && (!current.isFile() || current.nlink !== 1 || (current.mode & 0o077) !== 0 || (process.getuid && current.uid !== process.getuid()))) {
    throw new Error('PAD_DEVELOPER_DB must be a private regular file owned by the service user.');
  }
  if (!env.GITHUB_OAUTH_CLIENT_ID || !env.GITHUB_OAUTH_CLIENT_SECRET) throw new Error('GitHub OAuth credentials are required.');
  return {
    port, origin: location.origin, filename,
    clientId: env.GITHUB_OAUTH_CLIENT_ID, clientSecret: env.GITHUB_OAUTH_CLIENT_SECRET,
    accountDailyLimit: integer(env.PAD_DEVELOPER_ACCOUNT_DAILY_LIMIT, 1000, 1_000_000, 'account limit'),
    globalDailyLimit: integer(env.PAD_DEVELOPER_GLOBAL_DAILY_LIMIT, 20_000, 10_000_000, 'global limit'),
  };
}

export async function startDeveloperServer() {
  const config = developerConfiguration();
  const oauth = createGithubAuth({clientId: config.clientId, clientSecret: config.clientSecret, redirectUri: `${config.origin}/developers/callback`});
  const catalog = createResearchApiHandler({catalog: loadResearchCatalog(), atlasCatalog: loadAtlasResearchCatalog()});
  const store = createAccessStore(config);
  const server = createServer({maxHeaderSize: 16 * 1024, requestTimeout: 5_000, headersTimeout: 5_000},
    createDeveloperHandler({origin: config.origin, store, oauth, catalog}));
  server.maxRequestsPerSocket = 1_000;
  server.maxConnections = 200;
  server.once('close', () => store.close());
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(config.port, '127.0.0.1', resolve);
    });
  } catch (failure) {
    store.close();
    throw failure;
  }
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.umask(0o077);
    const server = await startDeveloperServer();
    process.stdout.write(`Developer API bound to 127.0.0.1:${server.address().port}.\n`);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
  } catch {
    process.stderr.write('Developer API could not start. Check the origin, private SQLite path, GitHub OAuth configuration, and port.\n');
    process.exitCode = 1;
  }
}
