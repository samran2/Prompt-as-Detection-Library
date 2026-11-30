# ADR-0011: Offer an Opt-In Hosted Developer API Beta

## Status

Accepted for the developer beta implementation. Public deployment acceptance is
separate and requires the controls below.

## Date

2026-11-30

## Context

The static workbench and local research API intentionally need no account or
remote service. Developers also need predictable programmatic catalog access,
self-service credentials and fair-use limits. GitHub Pages cannot provide OAuth,
persistent quotas or secret-bearing API requests.

ADR-0002 excluded accounts from the first read-only research API design, and
ADR-0003 selected PostgreSQL and OCI for a future horizontally scalable service.
A useful beta can remain smaller without weakening the local-first product: a
separate service can authenticate only its key-management portal while leaving
the catalog contract read-only.

## Decision

Add `apps/developer-api/` as an explicit opt-in Node.js 24 service. It always
binds to loopback and, outside local development, runs behind an HTTPS reverse
proxy at the exact `PAD_DEVELOPER_ORIGIN`. The static workbench, CLI and local
reference API do not call it implicitly.

Use GitHub OAuth with browser-bound state and PKCE S256. Request no repository or
email scopes. Read the provider's numeric user ID, use it as the stable account
identifier, then discard the OAuth token. Do not persist username or email.

Use an eight-hour opaque `HttpOnly`, `SameSite=Lax` session cookie, with `Secure`
and the `__Secure-` prefix at HTTPS origins. State-changing management operations
are same-origin, bodyless `POST` requests. The callback is a bounded `GET` with a
ten-minute, one-use OAuth transaction.

Issue one high-entropy `pad_live_` API key per account. Show its plaintext only
in the issuance response, persist only its SHA-256 digest and final four
characters, and atomically invalidate the old key on rotation or revocation.
Protect every `GET` and `HEAD` under `/v1` with the bearer key.

Store account identifiers, session/key digests and fixed-UTC-day counters in a
single standard-library SQLite database on a private persistent volume. Run one
service process and enforce per-account and global quotas atomically. Defaults
are 1,000 requests per account per UTC day and 20,000 across the service. Return
structured `401` and `429` errors; include `Retry-After` for quota exhaustion.

Permit runtime egress only to the fixed GitHub OAuth token and user endpoints.
Do not add model calls, commands, arbitrary URL fetches, uploads, log ingestion,
malware handling or user-submitted catalog content. Defer agent-to-agent protocols
until the REST beta has measured demand, a contract and a revised threat model.

This decision supersedes only ADR-0002's no-account assumption for the separate
hosted developer service. ADR-0002 still governs the account-free local reference
API, and ADR-0003 remains the direction for future horizontal production scale.

## Alternatives considered

### Expose the catalog anonymously

Anonymous reads minimize identity data, but cannot provide per-account usage,
individual revocation or self-service credentials. The local reference service
remains available for account-free use.

### Use the GitHub OAuth token as the catalog credential

That would unnecessarily retain a third-party credential and couple every API
request to GitHub. A project key narrows scope and can be rotated independently.

### Deploy PostgreSQL and multiple replicas immediately

This provides scale but adds migrations, distributed quotas, operational cost and
more failure modes before demand is measured. SQLite is acceptable only with the
explicit single-process constraint and tested backup/restore.

### Put key management in the static workbench

GitHub Pages cannot safely hold an OAuth client secret or persistent server-side
sessions. Mixing the portal into the local workbench would also break its no-
account, no-network default.

### Start with an agent-to-agent protocol

A2A adds discovery, identity and tool-execution semantics that the read-only use
case does not require. A bounded REST contract is smaller and easier to audit.

## Consequences

- The service depends on GitHub OAuth availability for new sign-ins; existing API
  keys continue to use local validation.
- The stable numeric GitHub ID is pseudonymous personal data. The operator must
  publish retention, access, deletion and incident practices before deployment.
- A stolen API key is a bearer credential until rotation or revocation. Proxies,
  logs and client examples must never expose it.
- In-process login limits (60 starts per minute and 10 concurrent callbacks) and
  SQLite quotas are not distributed controls. A public proxy still needs per-
  client limits and abuse monitoring.
- The service cannot be horizontally replicated or safely share the SQLite file.
  Restore can resurrect previously valid credentials and must be treated as a
  security event.
- GitHub Pages links only to documentation. OAuth app registration, HTTPS proxy,
  deployment, secret management, monitoring and recovery remain operator work.
- Any write API, private collection, model action, upload, alternate identity
  provider or A2A surface requires a new decision and threat-model update.

See the [operator and developer guide](../../apps/developer-api/README.md) and
[developer API threat model](../threat-models/developer-api.md).
