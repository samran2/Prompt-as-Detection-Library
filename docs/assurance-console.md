# Assurance console · operator guide

Run the new [console](../demo/console.html) on loopback with Node 22+.
Only fictional exercises and public sources. No secrets, real logs, customer
or protected information. No model or billing service is called.

```sh
npm run build
python3 -m http.server 8766 --bind 127.0.0.1 --directory dist
```

Open [the console](http://127.0.0.1:8766/console.html) in a current Chromium
browser. Use HTTPS or loopback for Web Crypto, subresource integrity and
DecompressionStream. The classic workbench is available at the root. Preserve
any previous dist before rebuilding.

## Walk through an investigation

Choose **Deployment drift**. The endpoint signer and the server change require
review. The OT window is missing. In the AI workload the model digest and tool
differ. Select each source to compare observed and expected fields, owner and
next step. Open the linked hypothesis as a draft. **Incomplete evidence** shows
a conflicting network event, denied OT access and missing cloud observation.
**Routine activity** shows alignment, not a clean bill of health. The UI never
operates a device. See [self-service simulation](self-service.md) and
[security boundaries](controlled-boundary.md).

## Local operations

The [ATT&CK 20.1 projection](attack20-projection.md) has its own source and regeneration checks.

```sh
node scripts/assurance.cjs prompt T1698 hunt "Sentinel KQL"
node scripts/assurance.cjs prompt AML.T0053 triage
node scripts/assurance.cjs inspect synthetic drift
node scripts/assurance.cjs example gaps
node scripts/assurance.cjs workload
node scripts/assurance.cjs register
npm run assurance:verify
```

Purpose: detect, hunt, triage or validate. Targets: Platform-neutral, Panther
Python, Sentinel KQL, Defender XDR, Splunk SPL or Sigma. Each export includes
the relevant source notice. Console prompts are generated drafts. Review
source changes independently from the UI.

After reviewing each changed file, use
`node scripts/console_integrity.cjs --refresh`, inspect SRI changes and run
the full [development checks](development.md). For per-file SHA-256 hashes
use `node scripts/verify_distribution.cjs dist` from an independently trusted
checkout against a stable directory. This is not a detached signature.
See the [release process](release-process.md).

## Common event contract, v1

The normalized JavaScript shape in [assurance.js](../demo/assurance.js) is
closed. No arbitrary fields or free-text messages. Production collectors
require separate scope and review.

| Data | Rule |
| --- | --- |
| id, tenant, source, asset, session | Bounded tokens, matched exactly; ID deduplication within binding |
| plane | identity, mobile, laptop, network, server, cloud, ics or ai |
| time | Integer Unix milliseconds in a half-open interval, maximum duration 24 hours |
| facts | Plane-specific keys from the trusted schema. Missing is unknown; unequal requires review. |
| Host scope | Version 1, tenant, from, until, bindings. One explicit grant, source, asset, session and complete expected map per included plane. |

At most 512 observations; no joining by shared IP or username. Conflicting
copies of an ID invalidate that plane. Repeated reads do not increase evidence
weight. The UI and replay CLI only select built-in scenarios. No authorization
or remote ingestion interface exists. The independent Node workload exercise
signs a short-lived synthetic policy with an ephemeral P-384 key. Verification
pins public key, purpose, sequence, tenant, asset and time. It demonstrates
policy integrity; it does not attest a real workload or authenticate a sensor.

## Evaluation and federation

```sh
node scripts/assurance.cjs prepare
node scripts/assurance.cjs score replies.json
node scripts/assurance.cjs compare before.json after.json
node scripts/assurance.cjs sign replies.json
node scripts/assurance.cjs aggregate trusted.json a.json b.json
```

Prepare returns an opaque suite ID and 96 tasks, with no answers. Give only
tasks to an independent runner. The response JSON must have exactly two keys:
`suite` and `replies`. Each reply is an array
`[taskId, state, sortedMissingKeys, sortedChangedKeys]`. Use clear, review
or unknown. Require one reply per task. Never execute responses. Save only
normalized replies locally. The answer key is public; this is a regression
exercise. Record runner, revision, sampling, budget, artifact digest and dates
separately. No independent live model has been scored.

Exact includes both lists. A missed review, a false review on an aligned case
and a definite conclusion on incomplete data are counted separately. Inconsistent
counts groups with differing answers across four variants. Compare reports
new exact-match failures and recoveries by task. Broken input rejects the run.
For release decisions compare model output with independent analyst review
and held-out cases; these controls cannot prove generalization.

Sign uses an operator-supplied test-only Ed25519 PKCS#8 DER key in base64
via PAD_SIGNING_PKCS8. Use a short-lived isolated process. Never commit or
send private keys. Aggregate takes a JSON array of independently pinned
public PEM strings, then 2–100 envelope files. Only publisher fingerprint,
UTC day, version, suite and five counts are signed. One contribution per
key per batch, current UTC day only. No raw cases, server, peer discovery
or persistent anti-replay service. Replace snapshots; never add results of
overlapping runs. Trusted publishers can still lie and small groups can
leak performance information. Do not federate operational data.
