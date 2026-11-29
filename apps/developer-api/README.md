# Developer API beta

The developer API is an opt-in, self-hosted Node.js service for programmatic
access to the same read-only ATT&CK and ATLAS catalog exposed by the local
research API. It adds a small developer portal, GitHub OAuth sign-in, one API key
per account and persistent daily quotas. It does not change the static workbench,
local CLI or loopback research API.

This repository contains the service and operator guidance. It does **not**
create a GitHub OAuth app, provision infrastructure or deploy a public endpoint.
GitHub Pages cannot run this service; the Pages workbench links to this guide
only.

## Security and privacy boundary

- The service always listens on `127.0.0.1`. A public deployment requires an
  HTTPS reverse proxy on the same declared origin.
- GitHub authorization uses `state`, browser binding and PKCE S256. It requests
  no repository or email scopes.
- After the callback, the service keeps only the stable numeric GitHub user ID.
  It never stores a GitHub username, email address or OAuth access token.
- The eight-hour portal session and the API key are random 32-byte secrets.
  SQLite stores only their SHA-256 digests; the full API key is displayed once.
- Each account has at most one active API key. Rotation or revocation
  immediately invalidates the previous key but does not reset quota usage.
- Catalog requests are `GET` or `HEAD` only. The service has no uploads, model
  calls, command execution, log ingestion, malware handling or user content.
- Runtime egress is limited to the fixed GitHub OAuth token and user endpoints.
  Redirects are rejected and provider replies are size- and time-bounded.
- Agent-to-agent protocols are deferred. The beta is deliberately REST-first.

The numeric GitHub ID, session/key digests and quota counters are still
security-sensitive data. Treat the SQLite volume and its backups as private.
Read the [threat model](../../governance/threat-models/developer-api.md) before
an internet-facing deployment.

## Requirements

- Node.js 24 or newer. The service uses the Node standard-library SQLite API and
  has no third-party runtime package.
- A GitHub OAuth app with this exact callback URL:
  `<PAD_DEVELOPER_ORIGIN>/developers/callback`.
- A persistent, pre-created directory owned by the service account with mode
  `0700`, containing the SQLite file with mode `0600` when it already exists.
- For public use, an HTTPS reverse proxy with TLS, per-client rate limits,
  request bounds and redacted access logs.

The OAuth app needs no requested scopes. Configure its homepage for the public
developer portal and its authorization callback to the exact external HTTPS
origin. Do not register the static GitHub Pages URL as the callback unless that
URL actually proxies to this service; Pages alone cannot do so.

## Configuration

| Variable | Required | Meaning |
| --- | --- | --- |
| `PAD_DEVELOPER_ORIGIN` | No | Exact bare external origin. Defaults to `http://127.0.0.1:<port>`. Plain HTTP is accepted only for loopback development; public origins must be HTTPS. |
| `PAD_DEVELOPER_DB` | Yes | Absolute `.sqlite` filename in a pre-created private, service-owned directory. |
| `GITHUB_OAUTH_CLIENT_ID` | Yes | GitHub OAuth app client identifier. |
| `GITHUB_OAUTH_CLIENT_SECRET` | Yes | GitHub OAuth app secret, injected by the runtime secret manager. |
| `PAD_DEVELOPER_PORT` | No | Loopback listener port; default `8782`. |
| `PAD_DEVELOPER_ACCOUNT_DAILY_LIMIT` | No | Per-account fixed UTC-day quota; default `1000`, maximum `1000000`. |
| `PAD_DEVELOPER_GLOBAL_DAILY_LIMIT` | No | Whole-service fixed UTC-day quota; default `20000`, maximum `10000000`. |

`PAD_DEVELOPER_ORIGIN` must contain no path, query, fragment or credentials. The
service always binds to `127.0.0.1` even when the declared origin is public.
Changing a quota variable requires a process restart. The new limit applies to
the next request after restart; the current day's persisted counters remain.

Never put the OAuth client secret, API key, cookies or database file in the
repository, a command argument, a container image or shell history. Use a
service manager or secret store to inject the secret at process start.

## Local development

Create the private state directory first. Use an absolute path outside the
repository:

```console
mkdir -p /absolute/private/pad-developer
chmod 700 /absolute/private/pad-developer
```

Set the non-secret configuration, inject the GitHub secret from a trusted secret
manager, then start the service from the repository root:

```console
export PAD_DEVELOPER_ORIGIN=http://127.0.0.1:8782
export PAD_DEVELOPER_DB=/absolute/private/pad-developer/access.sqlite
export GITHUB_OAUTH_CLIENT_ID=your-oauth-client-id
npm run api:developer
```

The direct command is:

```console
node apps/developer-api/src/server.mjs
```

Open `http://127.0.0.1:8782/developers`. Local HTTP is a development exception;
the public configuration requires HTTPS and receives `Secure` cookies.

## Portal and API routes

| Method and route | Authentication | Behavior |
| --- | --- | --- |
| `GET`, `HEAD /developers` | Optional eight-hour session | Show sign-in or key management. |
| `GET`, `HEAD /developers/style.css` | None | Serve the portal stylesheet. |
| `POST /developers/login` | Exact same-origin `Origin`; no body | Start a ten-minute GitHub OAuth transaction. |
| `GET /developers/callback` | OAuth state cookie, `state` and `code` | Complete GitHub sign-in and create a session. |
| `POST /developers/key` | Session plus exact same origin; no body | Create or rotate the one active key and display it once. |
| `POST /developers/revoke` | Session plus exact same origin; no body | Revoke the active key. |
| `POST /developers/logout` | Session plus exact same origin; no body | Revoke the current session and clear cookies. |
| `GET`, `HEAD /v1/...` | `Authorization: Bearer <PAD_KEY>` | Read the existing catalog contract. |

Management actions reject query parameters and request bodies. The application
uses an app-wide limit of 60 login starts per minute and at most 10 concurrent
OAuth callbacks. These protect one process from accidental or coarse abuse;
they do not identify clients and do not replace edge limits.

Every authorized `/v1` request consumes one unit, including `HEAD` and a
conditional request that returns `304`. Per-account and global counters are
claimed atomically before the catalog handler runs. Limits reset at `00:00:00`
UTC. A rejected over-limit request does not consume another unit.

Missing or invalid API keys receive:

```json
{"error":{"code":"invalid_api_key","message":"Supply a valid developer API key in the Authorization header."}}
```

The status is `401` with `WWW-Authenticate`. An exhausted account or global
quota receives `429`, error code `quota_exceeded`, and `Retry-After` equal to the
remaining seconds until the next UTC day. API responses are private and
non-cacheable and vary on `Authorization`.

Example after loading the saved key into `PAD_API_KEY` through a trusted secret
store or hidden-input workflow:

```console
printf 'Authorization: Bearer %s\n' "$PAD_API_KEY" | \
  curl --fail-with-body --header @- \
  'https://developers.example.test/v1/techniques/T1068'
```

Do not put a key in a URL, query parameter, committed config file or shared
terminal transcript. Supplying the header through standard input keeps the key
out of the curl argument list; the environment still needs normal process and
host protection. Unset the variable when the client session ends. The complete
catalog and pagination contract remains in the [research API guide](../research-api/README.md).

## Public reverse proxy requirements

The Node process does not terminate TLS and must not be bound directly to a
public interface. The trusted proxy must:

1. terminate modern TLS, redirect HTTP to HTTPS and add an appropriate HSTS
   policy after the domain is ready;
2. forward only the intended `/developers` and `/v1` routes to
   `127.0.0.1:<PAD_DEVELOPER_PORT>`;
3. preserve the original `Origin` header and use exactly
   `PAD_DEVELOPER_ORIGIN` as the public origin;
4. apply per-IP or otherwise per-client burst and sustained limits, with stricter
   limits for login and callback routes, in addition to application quotas;
5. cap URI, header and body sizes, connection counts and upstream timeouts;
6. allow egress from the service only to GitHub's fixed OAuth hosts over HTTPS;
7. avoid adding permissive CORS headers; API keys are intended for explicit
   clients, not ambient cross-origin browser use.

The proxy and every observability layer must omit `Authorization`, `Cookie`,
`Set-Cookie`, OAuth client secrets, API keys and request/response bodies. For
`/developers/callback`, log only the route template: strip the full query string
so the OAuth `code` and `state` never enter access logs, traces, error reports or
metrics. Bound retention and access to remaining IP and request metadata.

## Retention and account deletion

The database has no profile or account table. The stable numeric GitHub ID is
present only alongside session hashes, the active key hash and daily usage rows.
The service does not store username, email or GitHub OAuth tokens.

Logout revokes only the current browser session; other sessions for the same
GitHub ID remain valid until individually logged out or their eight-hour expiry.
Expired session rows are removed opportunistically during later session activity,
not by a background timer. Revocation deletes the active API key but intentionally
preserves the current UTC day's usage. Older usage days are pruned during later
account or API activity; future-dated rows caused by clock drift are retained so
clock correction cannot silently erase them.

This beta has no self-service account-deletion route. Before public deployment,
the operator must publish retention periods and a support-driven deletion process
that covers the live database, remaining sessions and backups. A deletion request
must not be described as complete until applicable backups have expired or been
cryptographically deleted under that published policy.

## SQLite operations

The service is intentionally **single-process and single-replica**. OAuth state,
login limits and callback concurrency are in memory, while sessions, key digests
and quotas use one SQLite database with WAL and synchronous durable writes. Do
not point multiple processes at the file and do not copy the file into ephemeral
container storage.

For a consistent backup:

1. stop the Node process cleanly and confirm it has closed the database;
2. snapshot or copy the database from the private persistent volume;
3. encrypt and access-control the backup, record its checksum and test restoration;
4. restart the service and verify sign-in, key validation and quota state.

Do not copy only the main database during a live WAL write. Online backup needs a
SQLite-aware snapshot procedure that captures the database and WAL consistently;
that procedure is deployment-specific and is not supplied here.

Restore with the process stopped, into a private service-owned directory and
regular `0600` file, then start exactly one process. A restored old snapshot can
resurrect sessions or keys that were valid at snapshot time, so treat restore as
a security event, announce the rollback window and revoke or rotate credentials
when appropriate.

Horizontal scale, shared rate limits and multi-region failover require a new
storage design; the planned PostgreSQL service remains a separate future step.

## Verification and release boundary

Run the focused contract tests with Node.js 24 or newer:

```console
node --test \
  tests/developer_access_store.test.cjs \
  tests/developer_github_auth.test.cjs \
  tests/developer_api.test.cjs
```

Before public beta, additionally verify the real reverse proxy, TLS, OAuth app,
callback-log redaction, edge limits, persistent-volume backup/restore, secret
rotation, monitoring and incident rollback in the intended environment. None of
those deployment facts is proven by this repository alone.
