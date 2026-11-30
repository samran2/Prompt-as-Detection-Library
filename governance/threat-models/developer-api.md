# Developer API Beta Threat Model

## Executive summary

The developer beta adds an internet-facing identity and bearer-key boundary to an
otherwise public, read-only catalog. The highest risks are OAuth or session
binding failure, API-key disclosure, unauthenticated login/callback exhaustion,
quota denial of service, SQLite or backup compromise and reverse-proxy logging of
OAuth codes or credentials. The implementation reduces these risks with OAuth
state plus PKCE, same-origin management posts, hashed secrets, atomic quotas,
generic errors, fixed GitHub egress and loopback-only binding. Public safety still
depends on an external HTTPS proxy, per-client limits, redacted logs, private
persistent storage and tested recovery; none is deployed by this repository.

## Scope and assumptions

In scope:

- `apps/developer-api/src/` for the portal, GitHub OAuth, sessions, API keys,
  quotas and server boundary;
- the reused `apps/research-api/src/handler.mjs` catalog handler;
- `tests/developer_*.test.cjs` as control evidence, not production controls;
- the future reverse proxy, TLS endpoint, secret injection, SQLite persistent
  volume, backup/restore and operational logs required by the deployment guide.

The feature brief confirms these assumptions:

- one public origin proxies to one Node.js 24 process bound to `127.0.0.1`;
- the service is an opt-in beta separate from the static workbench, local CLI and
  account-free loopback research API;
- GitHub is the only identity provider and the only permitted runtime egress;
- the catalog is public and read-only; there are no uploads, private collections,
  model runs, commands, samples or user-provided catalog objects;
- the only retained provider identity is the stable numeric GitHub ID;
- one SQLite database on a private persistent volume is authoritative for one
  process; horizontal replication is out of scope;
- A2A is deferred and no public deployment or OAuth app exists in this repository.

Open deployment questions are the hosting provider and region, reverse-proxy
product and rate policy, exact log fields and retention, privacy/support contact,
backup encryption and recovery objectives, monitoring owner and incident rotation.
These unknowns keep the document a design and implementation threat model rather
than a production sign-off.

## System model

### Primary components

- The external HTTPS reverse proxy terminates TLS, forwards only `/developers`
  and `/v1`, applies per-client controls and sanitizes logs. It is required but not
  implemented here.
- `server.mjs` validates origin/configuration, always listens on loopback, routes
  portal and API requests, applies generic errors, security headers, an app-wide
  login-start limit and callback-concurrency cap.
- `github-auth.mjs` holds ten-minute OAuth state and PKCE verifiers in process,
  exchanges a one-use callback with GitHub and returns only a numeric user ID.
- `access-store.mjs` uses synchronous standard-library SQLite with STRICT,
  parameterized tables and transactions for hashed sessions, hashed keys and
  fixed-UTC-day quota counters.
- `portal.mjs` renders same-origin bodyless management forms and escapes all
  dynamic values. It displays a new API key once.
- The existing research handler serves immutable ATT&CK and ATLAS catalog objects
  after developer authentication and quota consumption.
- The runtime secret manager, private volume, backup system and monitoring stack
  are deployment components outside this repository.

### Data flows and trust boundaries

- Developer browser → reverse proxy → Node portal: method, path, `Origin`, cookies
  and OAuth callback query cross public HTTPS then loopback HTTP. The proxy must
  bound requests and strip callback query logging; the app checks exact origin,
  bodyless management requests, cookie shape and route/method allowlists.
- Node portal → GitHub authorization: the browser receives a fixed GitHub HTTPS
  authorization URL with empty scope, state and S256 challenge. A ten-minute
  `HttpOnly`, `SameSite=Lax`, `Secure` cookie at public origins binds the browser.
- GitHub callback → Node OAuth helper → GitHub token/user endpoints: code and state
  enter through the callback; state and PKCE are consumed before fixed-origin,
  no-redirect, bounded, ten-second provider calls. The access token stays in memory
  only long enough to read the numeric user ID.
- Node portal → browser session: a random session token crosses `Set-Cookie`; only
  its SHA-256 digest, numeric account ID and eight-hour expiry reach SQLite.
- Browser management → SQLite: authenticated create/rotate/revoke actions cross an
  exact same-origin POST boundary; the plaintext API key is returned once while
  only its digest and suffix are stored.
- API client → reverse proxy → `/v1`: a bearer key crosses HTTPS in `Authorization`;
  the service hashes it, atomically consumes quota, then calls the local catalog
  handler. Both `GET` and `HEAD` cost one unit.
- Service → SQLite persistent volume: sessions, key digests, numeric IDs and quota
  counters cross a local file boundary protected by ownership, mode and regular-
  file checks. WAL means live file copies are not a valid backup procedure.
- Proxy/service → logs and monitoring: only redacted route templates, status,
  latency and bounded operational signals may cross. OAuth query strings, headers,
  cookies, keys and bodies are prohibited.

#### Diagram

```mermaid
flowchart LR
  Browser["Developer browser"] --> Proxy["HTTPS reverse proxy"]
  Client["API client"] --> Proxy
  Proxy --> Service["Loopback Node service"]
  Service --> Github["GitHub OAuth"]
  Service --> Database["Private SQLite volume"]
  Service --> Catalog["Local public catalog"]
  Proxy --> Monitor["Redacted monitoring"]
  Service --> Monitor
  Operator["Service operator"] --> Secrets["Runtime secrets"]
  Secrets --> Service
  Database --> Backup["Protected backup"]
```

## Assets and security objectives

| Asset | Why it matters | Security objective (C/I/A) |
| --- | --- | --- |
| GitHub OAuth client secret | Enables the service to act as the registered OAuth client. | C, I |
| OAuth code, state and PKCE verifier | Theft or binding failure can compromise sign-in. | C, I |
| Portal sessions | A stolen session can rotate or revoke an account's API key for up to eight hours. | C, I |
| Developer API keys | A stolen bearer key consumes quota and reads the catalog as that account. | C, I |
| Stable GitHub numeric ID | Pseudonymous personal data linking sessions, keys and usage. | C, I |
| SQLite database and backups | Contain hashed credentials, identity links and usage state. | C, I, A |
| Quota counters | Enforce fair use and service availability. | I, A |
| Published catalog | Consumers depend on its provenance and stable read-only behavior. | I, A |
| Service and GitHub availability | Needed for reads and new sign-ins respectively. | A |
| Logs and traces | Can inadvertently capture credentials or identity metadata. | C, I |

## Attacker model

### Capabilities

- An unauthenticated remote attacker can call public portal, callback and API
  routes, set arbitrary non-browser headers and create many GitHub accounts.
- A malicious site can cause top-level navigation and cross-site form requests,
  but cannot read `HttpOnly` cookies or normally forge a browser's exact `Origin`.
- A bearer-key thief can use the key from any client until rotation or revocation.
- A local attacker with service-user or volume access can copy the database,
  backups or OAuth client secret.
- A compromised proxy, observability agent, GitHub account, dependency, maintainer
  or deployment identity can attack a privileged trust boundary.

### Non-capabilities

- A normal API caller cannot write catalog data, upload a file, run a model or
  command, select an outbound URL, obtain another account's plaintext key or query
  private tenant data; none of those surfaces exists.
- Hashes at rest do not protect a key already stolen from a client or proxy.
- GitHub enumeration and catalog reads are not confidentiality violations by
  themselves; abuse matters when it compromises identity, integrity or capacity.
- This model does not assume compromise of GitHub, TLS, the host kernel or SQLite,
  but retains provider, platform and backup compromise as residual risk.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence (repo path / symbol) |
| --- | --- | --- | --- | --- |
| `GET`, `HEAD /developers` | Public HTTPS | Browser → proxy/service | Reads an optional session and renders account/key suffix/usage. | `apps/developer-api/src/server.mjs` / `createDeveloperHandler`; `portal.mjs` / `portal` |
| `POST /developers/login` | Public HTTPS with `Origin` | Browser or scripted client → service | Bodyless; 60 starts/min app-wide, pending-state cap 1024; still needs edge per-client limits. | `server.mjs` / login action; `github-auth.mjs` / `begin` |
| `GET /developers/callback` | GitHub browser redirect | Internet → service → GitHub | Contains secret-like code/state in query; max 10 concurrent exchanges. | `server.mjs` / callback; `github-auth.mjs` / `finish` |
| Key, revoke and logout POSTs | Session-authenticated browser | Browser → service/SQLite | Exact origin, no body; multiple sessions per account are possible until each expires or is revoked. | `server.mjs` / `portalActions`; `access-store.mjs` / session methods |
| `GET`, `HEAD /v1/...` | Public HTTPS with bearer key | API client → service/catalog | Every authorized request consumes quota before catalog work. | `server.mjs` / `/v1`; `access-store.mjs` / `consumeKey` |
| GitHub token and user APIs | Fixed server egress | Service → GitHub | HTTPS only, no redirects, bounded JSON and timeout; access token not persisted. | `github-auth.mjs` / `readProviderJson` |
| SQLite file and WAL | Local persistent volume | Service process → filesystem | One process, private owner/mode checks, synchronous transactions. | `server.mjs` / `developerConfiguration`; `access-store.mjs` / `createAccessStore` |
| Environment configuration | Process startup | Operator/secret manager → service | OAuth secret and public origin are security-critical. | `server.mjs` / `developerConfiguration` |
| Reverse-proxy and service logs | Deployment-specific | Runtime → observability | Repository cannot prove callback query or header redaction. | `apps/developer-api/README.md` / Public reverse proxy requirements |

## Top abuse paths

1. Account-binding attack: initiate or steal an OAuth callback → replay it in
   another browser → gain a session for the victim identity → rotate the victim's
   API key. One-use state, browser hash, PKCE and exact callback disrupt this path.
2. Callback-log leak: proxy logs the full callback URL → operator or log consumer
   obtains `code` and `state` → races the real callback. Query stripping and short,
   one-use state are required; repository code cannot sanitize proxy logs.
3. Session theft: steal the portal cookie from an endpoint, browser or backup →
   rotate/revoke the key during its eight-hour lifetime. HttpOnly/Secure/SameSite,
   digest-only storage and no-store responses reduce but do not remove bearer risk.
4. API-key disclosure: key appears in a URL, shell history, access log or support
   transcript → attacker performs catalog reads → consumes the account and global
   quota. Header-only authentication, one-time display and rotation limit exposure.
5. Login exhaustion: script exact-Origin login posts → fill 60 starts/min or 1,024
   pending states → deny sign-in for legitimate users. App-wide limits fail closed,
   but only edge per-client limits distinguish abusive clients.
6. Callback exhaustion: keep ten provider exchanges active or make GitHub slow →
   receive `503` on legitimate callbacks. The concurrency cap protects the process
   while the external proxy must rate-limit clients.
7. Quota denial: use one or many valid accounts to consume the 20,000 global daily
   units → all later keys receive `429` until UTC reset. Atomic accounting prevents
   bypass, not deliberate exhaustion.
8. Restore rollback: restore an older SQLite snapshot → resurrect unexpired session
   or key digests and stale quota counters → invalidate revocation expectations or
   enable extra usage. Stop-the-world restore and credential rotation are required.
9. Proxy/origin misconfiguration: expose loopback upstream without TLS or configure
   the wrong public origin → leak cookies/keys or break OAuth and same-origin checks.
   Startup rejects public HTTP but cannot validate external proxy behavior.
10. Scope expansion: add uploads, commands, model calls, arbitrary egress or A2A
    under the beta's existing controls → create unmodeled SSRF, prompt-injection or
    remote-execution paths. ADR and contract review must precede any such change.
11. Retention failure: keep stable GitHub IDs, expired sessions, usage rows or old
    backups beyond the stated purpose → fail a deletion request or disclose a
    developer's historical use. Opportunistic pruning is not a retention policy.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TM-001 | Remote attacker | Attacker can interfere with or replay the browser OAuth transaction. | Bind a victim identity to an attacker-controlled session or reuse a callback. | Unauthorized key rotation/revocation and account impersonation. | OAuth transaction, session, API key | Random one-use state, separate browser-bound hash, S256 PKCE, ten-minute expiry, exact redirect, no redirects (`github-auth.mjs`). | Public proxy and OAuth app configuration are not verified here. | Register only the exact HTTPS callback; retain state/PKCE regression tests; alert on repeated callback failures and OAuth setting changes. | Count generic callback outcomes by route/status without query values; audit OAuth app changes. | Low | High | Medium |
| TM-002 | Proxy, operator or log reader | Callback query, bearer header or cookie enters telemetry. | Recover OAuth code/state, API key or session from logs. | Temporary account management or API-key compromise. | OAuth code, session, key, logs | App emits generic errors and no credential logs; sensitive responses are `no-store` (`server.mjs`). | External proxy/telemetry behavior is unknown. | Strip callback queries; denylist sensitive headers/bodies across logs/traces; test production redaction with synthetic canaries; restrict and expire log access. | Secret-scanner alerts on telemetry samples; access audit for log stores. | Medium | High | High |
| TM-003 | Remote scripted client | Login and callback routes are public; `Origin` is forgeable outside browsers. | Fill pending states or callback slots and deny new sign-ins. | GitHub sign-in unavailable while API keys still work. | Login availability, process capacity | 60 login starts/min, 10 callbacks, 1,024 pending states, ten-second provider deadline (`server.mjs`, `github-auth.mjs`). | Limits are app-wide, in-memory and not per-client. | Mandatory edge per-client burst/sustained limits; bound connections; monitor GitHub latency; return generic `429`/`503`. | Alert on `login_busy`, callback saturation, pending-state capacity and provider timeout rate. | High | Medium | High |
| TM-004 | Stolen client credential | Attacker obtains a live API key from client storage or transport. | Read the catalog and consume account/global quota. | Account attribution abuse and service denial; catalog is already public. | API key, quota, availability | HTTPS required publicly; header-only bearer pattern; one-time display; digest-only storage; immediate rotate/revoke (`server.mjs`, `access-store.mjs`). | No client binding or per-key secondary factor; bearer semantics are intentional. | Provide safe client guidance; never accept query keys; rate-limit at edge; make rotation easy; notify on unusual usage when privacy-compatible. | Per-account usage anomaly and repeated invalid-key rate without logging key material. | Medium | Medium | Medium |
| TM-005 | Valid users or bot accounts | Enough keys can reach the global quota before UTC reset. | Exhaust per-account or global daily units. | All catalog reads blocked with `429` until reset. | Availability, quota state | Atomic `BEGIN IMMEDIATE` check/increment; per-account 1,000 and global 20,000 defaults; limited calls not charged (`access-store.mjs`). | Fixed daily buckets permit front-loaded exhaustion and have no edge identity. | Add edge burst limits and abuse policy; alert before global saturation; review quotas from measured demand; preserve a tested emergency rollback/limit procedure. | Track remaining global capacity, rate by hashed account identifier and concentration without key values. | Medium | Medium | Medium |
| TM-006 | Host or backup attacker | Attacker gains service-user, volume or backup access. | Copy SQLite or OAuth client secret; roll state backward or tamper with counters. | Identity/usage disclosure, credential verification attempts, revocation rollback or outage. | OAuth secret, DB, backups, quota integrity | Private owner/mode and regular-file checks; process umask; hashed tokens; STRICT parameterized DB; FULL sync (`server.mjs`, `access-store.mjs`). | Backup encryption, retention and host hardening are deployment-specific. | Isolate service account; encrypt and restrict backups; stop for consistent backup; checksum/test restore; rotate secrets/keys after rollback; monitor file ownership/mode. | File-integrity and backup-access audit; alert on database replacement or startup permission failure. | Low | High | Medium |
| TM-007 | Malicious website or cross-origin client | Victim has a valid portal session. | Trigger key rotation, revoke or logout through CSRF. | API access disruption or secret replacement. | Session, API key | Bodyless POST only; exact `Origin`; `SameSite=Lax` HttpOnly cookie; form action CSP (`server.mjs`). | Compromised same-origin content or proxy origin rewriting defeats the boundary. | Keep the origin isolated from untrusted apps; preserve exact-origin checks; never add GET mutations or wildcard CORS; review all same-origin content. | Count rejected origins without storing full attacker-controlled values. | Low | Medium | Low |
| TM-008 | Malicious content or account data | Attacker-controlled value reaches portal HTML. | Inject markup/script and steal the one-time key or session actions. | Credential theft or unauthorized management. | API key, session, portal integrity | Dynamic values are escaped. CSP denies scripts and frames, limits styles to the portal origin and allows GitHub in `form-action` for the sign-in redirect (`portal.mjs`, `server.mjs`). | Future UI dependencies or inline script exceptions could weaken CSP. | Retain literal escaping and hostile-value tests; forbid third-party scripts; keep key page no-store and minimal. | CSP reports only if deployed without capturing sensitive URLs; static sink review. | Low | High | Medium |
| TM-009 | Operator error or multiple replicas | More than one process shares state or a live WAL file is copied incorrectly. | Split in-memory OAuth/limits, create inconsistent backup or cause lock contention. | Failed sign-ins, quota anomalies, unusable restore or availability loss. | SQLite, OAuth state, quotas | Loopback single process; atomic SQLite transactions; documented stop-and-copy backup. | No distributed coordination or online backup implementation. | Enforce one replica in deployment; persistent-volume fencing; health check; tested stopped backup/restore; migrate to shared store before scale-out. | Alert on unexpected instance count, SQLite busy errors and restore hash mismatch. | Medium | Medium | Medium |
| TM-010 | Contributor or compromised supply chain | Scope or runtime code changes pass review. | Add arbitrary egress, write route, command/model action or malicious dependency. | SSRF, data leakage, remote execution or catalog corruption. | Service, secrets, catalog, users | No third-party runtime dependency; fixed GitHub URLs; read-only `/v1`; method tests; architecture decision and threat model. | Policy does not enforce deployment review by itself. | CODEOWNERS/two reviews for auth and workflows; diff checks for network clients and write routes; SBOM, signing and provenance; revise model before scope expansion. | CI alerts on dependency, egress host, route method and workflow permission changes. | Low | High | Medium |
| TM-011 | Service operator | Retention and deletion operations are not defined before collecting stable GitHub IDs. | Retain identity-linked session, key, usage or backup records beyond purpose or claim deletion prematurely. | Privacy harm, inability to honor a deletion request and loss of user trust. | GitHub ID, database, backups | Minimal fields; no username/email/token; expired sessions and old usage are pruned opportunistically (`access-store.mjs`). | No self-service deletion route or deployed retention/backup policy exists. | Publish retention; provide a verified support deletion procedure covering live rows, sessions and backups; audit it with synthetic accounts. | Periodic age/field inventory and deletion-drill evidence without exposing identifiers. | Medium | Medium | Medium |

Risk ranks assume one replica, a public catalog, correct GitHub behavior and an
HTTPS proxy that implements the deployment guide. Missing log redaction or edge
limits raises TM-002 or TM-003 to high likelihood. Adding private data, writes,
uploads, commands, model execution or A2A materially changes this model.

## Criticality calibration

- **Critical:** pre-auth remote code execution in the Node process, compromise of
  the deployment/signing identity with active malicious publication, or OAuth
  client/host compromise enabling mass account takeover with no effective control.
- **High:** systematic API-key or session disclosure through production logs,
  authentication bypass across accounts, theft of the OAuth client secret plus a
  practical impersonation path, or prolonged total outage without recovery.
- **Medium:** bounded login/callback or global-quota denial, theft of one API key,
  database/backup disclosure of pseudonymous IDs and hashes, or restore-based
  revocation rollback.
- **Low:** rejected malformed requests, logout CSRF with no key exposure, public
  catalog enumeration within quotas, or short GitHub sign-in failure while issued
  keys remain usable.

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
| --- | --- | --- |
| `apps/developer-api/src/server.mjs` | Central routing, cookie/origin boundary, API authentication, request bounds and app-wide limits. | TM-001, TM-003, TM-004, TM-007 |
| `apps/developer-api/src/github-auth.mjs` | Holds OAuth state/PKCE and the only runtime network integration. | TM-001, TM-003, TM-010 |
| `apps/developer-api/src/access-store.mjs` | Persists hashed credentials and atomically enforces quotas. | TM-004, TM-005, TM-006, TM-009, TM-011 |
| `apps/developer-api/src/portal.mjs` | Renders the one-time key and management forms. | TM-007, TM-008 |
| `apps/research-api/src/handler.mjs` | Serves the catalog after authentication and must remain read-only/bounded. | TM-004, TM-010 |
| `tests/developer_api.test.cjs` | Exercises end-to-end route, cookie, key and quota boundaries. | TM-001, TM-004, TM-007 |
| `tests/developer_github_auth.test.cjs` | Exercises PKCE, state, provider failure, bounds and fixed egress. | TM-001, TM-003 |
| `tests/developer_access_store.test.cjs` | Exercises secret hashing, rotation, expiry and atomic fixed-day quotas. | TM-004, TM-005, TM-006, TM-009 |
| `apps/developer-api/README.md` | Defines required external TLS, logging, rate-limit and recovery controls. | TM-002, TM-003, TM-006, TM-009 |
| Deployment proxy, storage and secret configuration | Determines real TLS, callback logging, client limits, retention and secret exposure; absent from this repository. | TM-002, TM-003, TM-006, TM-011 |

The model covers every implemented route, provider call, database boundary,
catalog transition and required deployment edge. Runtime behavior is separated
from tests and from undeployed infrastructure. The open operational questions in
scope must be resolved and verified before public launch.
