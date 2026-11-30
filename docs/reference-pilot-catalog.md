# Telemetry reference catalog

The Workbench **Reference pilot** dialog contains four endpoint, four identity
and four cloud-audit cases. Select a case and a saved **Platform-neutral**
environment. Confirm the listed table and fields against your actual collector,
then open **Published evidence** and copy the draft. Each table label describes
a project-defined normalized schema. Confirmations stay in the current tab.

## Check one profile against the catalog

In an existing Platform-neutral user profile, put explicit normalized-to-local
table bindings in **Tables or log types** and scoped field bindings in **Field
mappings**. For the first case, put `WindowsSecurity4720 = SecurityEvent` in
the tables box and `WindowsSecurity4720.EventID = EventCode` in the mappings
box. Use one declaration per line and the exact normalized names shown by
the case. For a known gap, enter `!WindowsSecurity4720.EventID` instead.
Local names may have dot-separated identifier segments. Prose and ambiguous
duplicate declarations leave availability unknown.

Open **What can I detect with this profile?** to inspect the declarations and
confirm them once for the selected profile in this tab. The case list shows
ready, missing and unknown inputs. Click a case to inspect the requirements,
published evidence and draft. A changed profile revision requires another
confirmation. You can still override availability for the open case. The
draft includes the applicable confirmed local identifiers for copying.

| ID | Area | Passive audit signal | Expected and observed results |
| --- | --- | --- | --- |
| PAD-REF-001 | Identity | Windows 4720, local account creation | [JSON](../validation/results/reference-pilot.json) |
| PAD-REF-002 | Endpoint | Windows 4697, service installation | [JSON](../validation/results/reference-pilot/PAD-REF-002.json) |
| PAD-REF-003 | Endpoint | Windows 4698, scheduled task registration | [JSON](../validation/results/reference-pilot/PAD-REF-003.json) |
| PAD-REF-004 | Endpoint | Windows 1102, Security audit log clear receipt | [JSON](../validation/results/reference-pilot/PAD-REF-004.json) |
| PAD-REF-005 | Endpoint | Sysmon 13, scoped registry value-set observation | [JSON](../validation/results/reference-pilot/PAD-REF-005.json) |
| PAD-REF-006 | Identity | Windows 4732, scoped group membership change | [JSON](../validation/results/reference-pilot/PAD-REF-006.json) |
| PAD-REF-007 | Identity | Windows 4625, scoped single-account failed sign-in | [JSON](../validation/results/reference-pilot/PAD-REF-007.json) |
| PAD-REF-008 | Identity | Windows 4740, scoped account lockout signal | [JSON](../validation/results/reference-pilot/PAD-REF-008.json) |
| PAD-REF-009 | Cloud audit | CloudTrail IAM access key creation request metadata | [JSON](../validation/results/reference-pilot/PAD-REF-009.json) |
| PAD-REF-010 | Cloud audit | CloudTrail IAM user creation request metadata | [JSON](../validation/results/reference-pilot/PAD-REF-010.json) |
| PAD-REF-011 | Cloud audit | CloudTrail S3 object-read request metadata | [JSON](../validation/results/reference-pilot/PAD-REF-011.json) |
| PAD-REF-012 | Cloud audit | CloudTrail stop-logging request receipt | [JSON](../validation/results/reference-pilot/PAD-REF-012.json) |

The [input records](../validation/reference/expansion/) contain the vendor field
paths, exact pin-checked ATT&CK analytic references, fixture-only predicates
and collection requirements. The simulator applies bounded equality checks on
inert rows. A matching audit event records an observability signal. Establishing
intent, approval, outcome and end-to-end collector coverage requires additional
evidence. Each result records `generated` and `native: not-run`.

From the repository root, run:

```sh
npm run reference:verify
```

The command replays 48 fixtures covering an expected match, a benign
lookalike, a missing required field and a scope boundary for each case.
It compares the resulting evidence and Workbench summary to the published
bytes. Changes to a bound input make the report stale. Preserve the old
version in history, review the new contract and replay it before replacing
the published report. The first case's [walkthrough](reference-pilot.md)
also links the frozen offline comparison and details its scope.
