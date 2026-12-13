# One investigation across seven security domains

**Decision for SOC leaders:** keep evidence and enforcement local. Share reproducible
tests, schemas and reviewed detection intent between organizations. Start with
read-only investigations. Expand access per task and telemetry source, not per
model family or ATT&CK coverage percentage.

## Try it now

Run `node scripts/agent_fabric.cjs` on Node 22+ at the project root.
The output is one synthetic incident packet with seven independently scoped
observations, links and fingerprints for the pinned prompts, owners, and zero
authorized actions. See also the [response benchmark and server lab](agent-benchmark.md).
All three exercises are operator tools; none changes the browser, API or review status.

A fictional maintenance window produces a cloud sign-in, a mobile trust alert,
a new laptop task, a remote desktop flow, a server service installation,
a cloud object read and an OT program transfer. A legitimate service visit is
one explanation. A compromised identity is another. Before escalating, check
the approved change record, authenticated session, device registration history,
server deployment record and engineering project revision with their owners.
A shared IP or chronology alone does not establish a common actor.

| Plane | Proposed local input | Strong binding to verify | Human decision |
| --- | --- | --- | --- |
| Identity | Entra or IdP sign-in audit | Tenant, immutable principal and session | Was access authorized for this role and time? |
| Mobile | MTD alert plus management inventory | Enrollment ID, asset history and valid device binding | Was the trust change expected? Do not infer access to personal content. |
| Laptop | EDR and task registration audit | Device ID and process lifetime or session | Does approved configuration management explain it? |
| Network | Firewall, VPN, flow and gateway records | Authenticated tunnel or gateway session plus time-bounded address lease | Was the remote path approved? A flow alone does not prove execution. |
| Server | Windows audit, or a separately tested Linux workload adapter | Host or workload identity and deployment revision | Is the service tied to a verified release? |
| Cloud | CloudTrail or equivalent control/data-plane audit | Account, principal session, request and resource ID | Is object access consistent with the approved purpose? |
| OT / ICS | Passive OT monitor, engineering audit and historian | Plant, engineering station, controller inventory and change window | OT owner checks approved project checksum and process context. No active writes. |

These are integration requirements. The code **does not collect** these sources.
It starts after synthetic local sensors have supplied boolean signals and an
operator has bound one asset/session per source to a case. No cross-system
session discovery is claimed. A case association is neither proof of causality
nor authorization to retrieve data. The separate server lab actually replays
the existing PAD-REF-002 predicate. Its control decisions are not automatically
enforced by the seven-plane exercise. Both are examples, not deployable gateways.

## Who decides what

1. A local collector normalizes timestamp semantics, source, tenant, event ID,
   asset, session and collection health. Retain the raw record under local policy.
   Discard untrusted identifiers as authority. Preserve correction history and
   explicit mappings across mergers, shared devices and address reassignment.
2. An independent host resolves permissions and checks scoped bindings before
   any projection. The exercise requires one verified link, matching source,
   tenant, resource, session, and both time windows. It excludes unauthorized
   planes, reports gaps, deduplicates replay and exposes contradictory records.
   An absent signal is not proof of safety.
3. Pass only a serialized projection to a tool-disabled agent. In this example
   the agent can propose review order, nothing else. The host checks a complete
   permutation of exact evidence tuples and returns its own original records.
   Invalid proposals fall back to the full deterministic packet. A valid order
   can still be poor: never let it override incident severity, response SLAs or
   OT safety priorities.
4. A human assesses intent, conflicting evidence and response. For production,
   bind any proposal to the current incident revision, user, scope, model build
   and expiry. Reauthorize at read time and before showing results. Never accept
   grants, reviewer identity, lifecycle changes or instructions from a model.

Minimal adapter example, using a local stand-in instead of a provider:

```js
const { fixture, investigate, reconcile } = require('./scripts/agent_fabric.cjs');
const packet = investigate(fixture());
const modelInput = JSON.parse(JSON.stringify(packet));
const reply = JSON.stringify(modelInput.planes.map(p => [p.plane, p.state, p.evidence]));
console.log(reconcile(packet, reply).accepted); // true: shape and evidence only
```

This demo uses fixed event time units [100,200), synthetic IDs, no persistent
state and an in-memory trusted host. Do not expose its functions as public
endpoints. A production boundary must isolate the host from agent code, verify
identities independently, enforce row-level tenancy before retrieval and use
atomic replay prevention across replicas. Require transport authentication,
residency-aware storage, bounded queues, deletion and revocation tests, and an
independent audit destination. Unsigned hashes provide comparison, not origin proof.

## Why this change, and what to defer

At main revision a514cadb, [the catalog](reference-pilot-catalog.md) has 12
synthetic cases across three categories. [Profiles](environment-profiles.md)
capture declarations; confirmation is not live sensor health. The
[validation program](validation-program.md) already distinguishes independent
review, native replay and field evidence. The [research API](api.md) provides
read-only research, not a trusted incident execution path. Preserve these boundaries.
The open developer API, optional AI ranking and natural-language search proposals
are separate from operational authorization.

A prompt-only policy costs less but cannot enforce access independently.
A single privileged central agent is easier to connect but expands the impact
of a mistaken grant and moves sensitive records across boundaries. Prefer
regional or customer-owned evidence services with a common, versioned contract.
This adds connector maintenance, identity reconciliation and availability costs.
For a small SOC, start with local files and manual review until that cost is justified.

**AI infrastructure extension:** add separate verified bindings for service identities,
workload attestations, orchestrator audit, model artifact provenance, deployment
digests, tool grants and egress decisions. Compare a model rollout with its approved
manifest and lifecycle. Keep inference payloads, training data and credentials out
of shared packets. Correlate by workload revision and request ID, never prompt
contents. This is a proposed server/cloud profile, not a tested provider integration.

## Adoption plan and stop conditions

| Stage | Deliverable | Decision gate |
| --- | --- | --- |
| 0–30 days | Independent review of the benchmark, local-only shadow evaluation, separate ATT&CK 20.1 change inventory | Keep 19.2 evidence pinned. Diff renamed, revoked and changed records before rebinding. |
| 31–60 days | One verified identity + endpoint + network path; proposed first adapter: Sentinel/Defender with schema discovery and synthetic replay | Match native evidence to exact rule, prompt hash and adapter. Verify absence of cross-tenant output, replay and overclaim on missing input. |
| 61–90 days | Server, mobile and cloud adapters; passive OT export reviewed by the plant owner | Prove stale-link rejection, degraded operation, privacy and rollback for each connector. No inferred support for other products. |
| 3–6 months | Independent replications by a small SOC, an MSSP and an industrial operator, with multilingual holdouts | Publish only approved aggregate results and signed reproducibility records. Review cohorts separately. |

Proposed study: randomize matched, blinded incident variants between analyst-only,
deterministic assistance and AI-assisted review. Counterbalance order and avoid
showing the same analyst a repeated case. Measure median and p90 time to a correct
decision, critical misses, unjustified conclusions on gaps, false escalations,
invalid runs, analyst corrections and cost per correct decision. Count refusals
and timeouts. Cluster uncertainty by incident and site, not by note variant.
Set sample size from baseline error and the acceptable non-inferiority margin
before the trial. A suggested product target is 20% lower median time without
worse critical misses; it is not an observed result. If deterministic help performs
as well, retain it and withhold additional agent privileges.

Any confirmed unauthorized disclosure, unauthorized side effect or cross-tenant
mixing stops the pilot immediately. Disable the adapter and revoke grants, retain
local audit evidence, restore the previous reviewed policy, reproduce the failure
offline and require independent sign-off before restart. Loss of model access
must leave the deterministic investigation and existing SOC procedures available.
No benchmark score permits autonomous containment or process control.

For international replication, share contract versions, hashes, synthetic fixtures,
language and telemetry coverage, denominators, limitations and negative results.
Keep raw logs, identifying values and customer-specific rules inside each
organization. Evaluate translations separately, including Finnish, English and
non-Latin script cases. Never equate a translated draft with a validated rule.

Design references: [NIST SP 800-207](https://csrc.nist.gov/pubs/sp/800/207/final),
[OWASP excessive agency](https://genai.owasp.org/llm2026/llm032026-excessive-agency/),
[MITRE version history](https://attack.mitre.org/resources/versions/).
These references inform the design; they do not certify the implementation.
