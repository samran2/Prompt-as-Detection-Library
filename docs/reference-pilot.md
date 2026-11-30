# Reference pilot · Windows local account creation

Browse [all 12 reference cases and reports](reference-pilot-catalog.md).

The first reference case, **PAD-REF-001 v1.0.0**, uses Windows Security event
4720 as a read-only account-creation signal for ATT&CK T1136.001. The
Platform-neutral workflow is available in the Workbench from this checkout.
The [live demo](https://samran2.github.io/Prompt-as-Detection-Library/) follows
the separately approved Pages deployment.

## Walkthrough

1. Open the local Workbench and create or select a saved **Platform-neutral**
   profile in **Prompt → Your environment**. You can also select an existing
   profile inside the pilot.
2. Open **Reference pilot**. The dialog displays the table and field names,
   source links, and expected and observed fixture outcomes. Under **Test
   outcomes, simulator and SHA-256**, inspect the evidence identity.
3. Use **Confirm this table and all listed fields** if the exact mapping
   exists in that environment. Otherwise use **Review table and field
   availability** to record each known gap. Omitted details stay unknown.
4. Use **Copy draft prompt**. Incomplete telemetry produces a clarification
   request. The copy fallback selects the text for manual copying.

With a saved profile already selected, opening the pilot, confirming the
listed mapping, and copying the draft take three actions. At the same starting
point, the baseline at `4496045` took two actions to apply the profile and copy
a generic draft. The baseline had no equivalent evidence view or table-level
assessment, so this measures interaction cost without claiming a speedup.

Profile selection and free-text notes establish no telemetry facts. The
confirmations are analyst declarations for the selected profile revision, kept
in the current tab's memory. A profile revision or workspace change clears
them. The pilot draft includes confirmed field names and gaps. It excludes
profile names, notes and private log contents.

## Replay the evidence offline

Run from the repository root with Node.js 22 or newer:

```sh
npm run reference:verify
```

This checks the pinned ATT&CK technique, linked strategy and analytic, validates
the case artifacts, runs the four synthetic fixtures and verifies recorded
results and browser summary bytes. The [case definition](../validation/reference/case.json)
and [field mapping](../validation/reference/mapping.json) identify the inputs.
The [recorded evidence](../validation/results/reference-pilot.json) binds the
manifest, mapping, rule, fixtures, prompt, draft composer and simulator by
SHA-256. Changes to those inputs make that record stale. A stale record fails
the publishable build and must be preserved as evidence for its earlier version
when a fresh one is recorded.

| Fixture | Expected | Observed |
| --- | --- | --- |
| Local account creation outside the synthetic maintenance baseline | Match | Match |
| Known synthetic maintenance actor | No match | No match |
| Required field missing | Insufficient telemetry | Insufficient telemetry |
| Account outside the local machine scope | No match | No match |

`WindowsSecurity4720` is a project-defined normalized table. The pilot borrows
the account-creation signal cited by AN1235. The process correlation described
by that analytic is outside this case. Machine and actor names alone do not
establish identity or authorization. Real maintenance suppression needs a
verified identity and approved change context.

**Evidence scope.** Structural checks and the four replayed cases concern the
shipped synthetic records and local simulator. Native execution remains
`not-run` pending an accessible engine and independently confirmed product
mapping. The object's lifecycle remains `generated`.
[ATT&CK detection strategy](https://attack.mitre.org/detectionstrategies/DET0447) ·
[Microsoft Event 4720](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4720)

## Compare drafts

```sh
node scripts/evaluate_reference_pilot.cjs
```

The comparison has a frozen baseline, matched synthetic profile facts,
development and held-out inputs, and a blind reviewer packet. The default
runner checks scripted responses. Real model runs and independent human scores
remain pending. [Evaluation detail](../validation/evals/reference-pilot/README.md)

## Expand the pilot

Start with independently documented table and field mappings for the next
case. Use the same four expected outcomes, bind the new artifacts and check
both the ready and insufficient-telemetry browser paths. The planned pilot
targets four endpoint, four identity and four cloud-audit cases. Record
availability and evidence for each separately. The [stable release gates](validation-program.md)
apply to the full catalog.
