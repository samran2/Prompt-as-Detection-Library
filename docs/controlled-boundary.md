# Controlled data: engineering acceptance criteria

**Decision: public demo only. CUI, FCI, security protection data (SPD), real
logs and customer inputs are excluded.** This is a threat model and acceptance
contract, not an assessment, SSP, compliance score, authorization or a product
certification. No release flag, model, contract purchase or customer declaration
converts this demo to a controlled environment.

## Scope before implementation

Use the solicitation, applicable clauses, data owner instructions, and contract
modifications to decide the required assessment and data rights. Check the
[current program notices](https://business.defense.gov/cmmc/) instead of relying
on a universal rollout date. The following engineering baseline is intentional
even when an individual contract is less restrictive.

- [32 CFR 170.14](https://www.law.cornell.edu/cfr/text/32/170.14) identifies
  Level 2 with NIST SP 800-171 **Rev. 2**, and Level 3 with 24 selected
  SP 800-172 (February 2021) enhancements and DoD parameters. Do not silently
  substitute 171 Rev. 3, 172 revisions or a general NIST checklist.
- Review [Level 2 self](https://www.law.cornell.edu/cfr/text/32/170.16) and
  [Level 2 certification](https://www.law.cornell.edu/cfr/text/32/170.17)
  requirements as applicable. Before [Level 3](https://www.law.cornell.edu/cfr/text/32/170.18)
  assessment by DCMA DIBCAC, the applicable Level 3 scope needs **Final Level 2
  (C3PAO)**. Schedule reassessments and required affirmations with an accountable
  official. The subject is the organization and assessed systems.
- [Scoping](https://www.law.cornell.edu/cfr/text/32/170.19) includes external
  providers, cloud services and security protection assets. Security data such
  as detection content, audit logs, configurations and investigation summaries
  may be sensitive even when raw CUI stays local. Document service descriptions,
  customers' and providers' responsibilities and evidence for inherited controls.
  Evaluate specialized assets separately for each level, including OT, IoT and
  test equipment. Excluding a log field is not a scope decision.

Run `node scripts/assurance.cjs register` for the **110 + 24** planning rows.
The example evidence and role proposals are original shorthand. Use the actual
[assessment guide](https://dodcio.defense.gov/Portals/0/Documents/CMMC/AssessmentGuideL2v2.pdf)
and program materials for objectives. Keep the populated register outside Git,
inside the assessed environment. For each objective record boundary version,
asset, accountable owner, examination/interview/test method, artifact identifier
and hash, collection date, independent reviewer, result, deficiencies, due date,
retest and retention policy. Record an authorized rationale for any exclusion.
The built-in register has no edit or promotion path.

## Three distinct systems

| System | Permitted design | Prohibited flows |
| --- | --- | --- |
| Public console (implemented) | Immutable public sources, built-in fictional events, local draft and report download | Operational ingestion, customer secrets, sessions, remote inference, actions, regulated inputs |
| Commerce (offline reference only) | Separate identity and billing service; opaque order, tenant, product, payment status | Telemetry, prompts, device inventory, case links, unrestricted access to the customer's tenant or enclave |
| Customer enclave (required, absent) | Dedicated boundary and administrators, customer-governed keys, local sensors and model, approved import path for reviewed signed content | Direct trust of SaaS, external AI, vendor analytics, crash dumps, shared caches, uncontrolled exports or remote diagnostics |

The classic workbench supports optional local profiles/files and storage. It is
a research tool outside the controlled boundary. Never ship it, the public demo,
billing module, benchmark signing keys or portable draft exports as an enclave.
The restricted product requires a **separate artifact, trust root and deployment**.
A public distribution may be used for training with synthetic inputs only.

## Secure engineering contract

Use [NIST SSDF 1.1](https://csrc.nist.gov/pubs/sp/800/218/final) to organize
development and assurance work. These are engineering cross-references, not
claims that a test satisfies a CMMC assessment objective.

| Risk and control reference | Implemented check | Required acceptance evidence before controlled use |
| --- | --- | --- |
| Release substitution · CM 3.4.1/3, SI 3.14.1e | Pinned dataset hashes, SHA-384 SRI for console CSS/scripts, byte comparison against the trusted source allowlist, no linked folders or extras | Isolated build system, protected refs and signing keys, reviewed SBOM, provenance and detached signature checked at deployment against pinned identity, freshness and rollback exercise |
| Tenant confusion · AC 3.1.1/2/3/5 | Exact tenant, plane, asset, source, session, interval and grant. Deny missing grant. Ignore unrelated events. | Server-side authentication and resource authorization per request. Separate storage, search indexes, caches, queues, backups and keys. Test attempted cross-tenant access and revoked sessions. |
| Identity · IA 3.5.3, 3.5.1e, 3.5.3e | Signed baseline exercise rejects unpinned keys, altered bytes, wrong asset and stale revision | Phishing-resistant MFA, distinct admin roles, short-lived device and workload credentials, mutual replay-resistant authentication and managed-device admission |
| Model confusion · SC 3.13.1/6, RA 3.11.3e | Compare digest, identity, grant, tool and egress with policy. Model output never grants access. Untrusted instructions challenged in multiple languages. | Verify actual artifact measurements and provenance at admission; restrict connectors outside the model, default-deny egress, isolate inference, restrict context by purpose and tenant, protect vectors, traces, training data and output |
| Disclosure · SC 3.13.8/10/11/16 | No operational data path; CSP denies console connections; no built-in browser persistence in the console | Verify approved cryptographic modules for CUI confidentiality against the [CMVP](https://csrc.nist.gov/projects/cryptographic-module-validation-program/validated-modules/search), exact certificate, version, mode and operating environment. Include backups, recovery, key revocation, transit and storage. Algorithm names and browser crypto do not demonstrate validation. |
| Audit and response · AU 3.3.1/2/8, IR 3.6.1e/2e | Synthetic evidence identifiers and deterministic report exports only | Access-controlled tamper-evident logging, trusted clocks, collection failure alarms, retention and restore tests, 24/7 SOC capability and exercised 24-hour response team deployment for Level 3 |
| Industrial impact · SI 3.14.3e, SC 3.13.4e | Passive comparison only. Missing evidence remains a gap. | Confirm OT network segregation or inclusion, one-way or explicitly approved acquisition, operator review, no autonomous controller writes, safety change and recovery exercise |
| Supplier and incident risk · RA 3.11.6e/7e, CA 3.12.1e | Immutable action policy and deterministic exercises | Maintain supplier plan and risk reviews, independent testing, finding disposition, control effectiveness reassessment and an authorized release decision |

## Release decision

1. **Before merging**: map changed boundaries and threats, perform negative
   tests, inspect package contents, resolve findings and obtain independent
   approvals under the [release process](release-process.md). Retain source
   revision and verification evidence. Block unresolved material risks.
2. **Before any commercial pilot**: complete abuse, privacy, access, recovery
   and support reviews; run isolation and lifecycle tests against actual
   identities, storage and billing. Restrict pilots to public/synthetic inputs
   until separately authorized.
3. **Before controlled deployment**: inventory data flows and suppliers, confirm
   personnel, physical access, training, media and maintenance controls, finalize
   SSP, responsibility matrix and applicable contractual/assessment evidence.
   Test loss of identity, policy, key, logging and network dependencies. Verify
   deny-by-default behavior and restore a known-good release. No evidence means
   no authorization. Exceptions need formal treatment under applicable rules.
4. **During operation**: monitor controls, incidents and changes. Where
   [DFARS 252.204-7012](https://www.acquisition.gov/dfars/252.204-7012-safeguarding-covered-defense-information-and-cyber-incident-reporting.)
   applies, verify the specific cloud offering and FedRAMP Moderate or applicable
   equivalency evidence, contractual flow-down and reporting cooperation. For
   covered incidents plan for reporting within 72 hours of discovery and
   preservation of applicable images and monitoring data for at least 90 days
   from report submission. Exercise escalation and evidence handling with the
   customer. Reopen scope and approval after material changes.

No live customer, assessor approval, FIPS validation, penetration test, monitoring
operation or regulated cloud authorization is represented by this repository.
