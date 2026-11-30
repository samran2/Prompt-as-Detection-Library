# PAD-REF-001 prompt comparison

This offline evaluation exercises the prompt comparison protocol for the Windows
local-account creation pilot. The corpus holds three development cases and three
separately designated holdout cases. Each case receives the same synthetic
profile, explicit table and column availability, sources, Detect mode and
Platform-neutral target in both arms. The suite records the expected proposal
or request for input before composition.

## Reproduce

From the repository root:

~~~sh
node scripts/evaluate_reference_pilot.cjs
~~~

The default command prepares both actual prompt texts and returns their hashes
with the mock report. Use `--plan` to inspect the prompts and shared case facts.
The baseline is the existing Workbench composer from the commit recorded in
[baseline.json](baseline.json). The verifier checks the committed composer,
environment module, catalog and published prompt bytes against their pinned
hashes before it composes any prompts. It also verifies the case and rubric
files. A new baseline or changed case set needs a deliberate protocol revision
and new hashes. The existing forty-case comparison is independent.

## Review packet

~~~sh
node scripts/evaluate_reference_pilot.cjs --review-bundle
~~~

The output contains two keys. Give the reviewer only `reviewerPacket` and keep
`operatorKey` with the person administering the exercise. The packet omits
variant names and prompt text. It includes case facts, randomized A/B response
labels, blank ratings and the [rubric](rubric.json). The operator key binds the
unblinding map to the unedited packet and each original response. Keep the
unmodified packet before collecting ratings. Keep holdout examples out of
development and use a fresh holdout when making a later change informed by
these holdout cases.

Review each criterion independently. Check that the source text supports the
response's claim, every used field is confirmed for the named table, missing
inputs cause a specific clarification, and a second analyst can review the
hypothesis. Mark any critical rejection with a reason. A critical failure
rejects a result regardless of its mean rubric score. The current example
packet contains synthetic responses for exercising this review process.

## Scope of the result

The script checks structured mock metadata for declared fields, the expected
proposal or abstention, canonical source URLs and draft-only claims. It reports
counts, split denominators and per-case failures. Four negative controls verify
rejection of an unsupported field, a proposal with missing telemetry, an
invented citation and an unsupported validation claim. The structural checks
cannot prove that prose accurately cites a source, avoids all unsupported
assertions or gives a usable detection. Those judgments require human review.

The scripted mock responses are identical between arms, so their pass rates
describe the evaluator and provide no evidence of prompt improvement.
The current run checked 12 scripted responses across six paired cases and
reported zero mock failures. Development and holdout each contributed three
cases and six responses. All three holdout cases require clarification, so the
holdout split exercises abstention rather than the complete-telemetry path.
All four injected negative controls were rejected.

No model requests, real logs, API credentials, executions of suggested actions
or human ratings enter this run. Human review and model execution remain
marked `not-run`; effectiveness remains `not-assessed`.
