# Reference pilot evidence

The [reference catalog](../../docs/reference-pilot-catalog.md) links the eleven
expansion cases and their individual results. Run `npm run reference:verify`
to replay both the first case and the expansion without network access.

PAD-REF-001 is a platform-neutral detection hypothesis for Windows local user
creation in Enterprise ATT&CK T1136.001. The offline runner verifies the
technique, DET0447, AN1235 and the Security 4720 source relationship against
the pinned ATT&CK 19.2 bundle. Microsoft's Windows Security Event 4720
documentation supplies the five XML field paths. The pilot covers the
single-event signal. AN1235 also describes process-event correlation, which
would require a separate rule and evidence.

Run from the repository root:

    node scripts/verify_reference_pilot.cjs

The fixed inputs are case.json, mapping.json, rule.json, and fixtures.json.
The runner validates their shapes, replays four synthetic rows and checks
exact byte parity with the published result and the static browser summary.
The browser summary contains case metadata and expected and observed outcomes.
The fixture rows stay in the repository.

The rule compares the short event computer name to the target account domain.
Only the fixture's explicit host and maintenance actor pair is suppressed.
Production identity and authorization would require qualified identity,
confirmed host mapping, and independent review. WindowsSecurity4720 is a
fixture table name, so deployments need an explicit field mapping.

The published result binds the case, mapping, rule, fixtures, pinned baseline
prompt, Workbench composer, and versioned simulator to SHA-256 checksums.
Changing any bound artifact makes the checked-in result stale. The verifier
keeps it intact and fails verification. After review, publish fresh evidence
under the appropriate case version, retaining the previous result in Git
history. Maintainers can inspect the fresh result with the read-only
--candidate-report and --candidate-browser options.

The simulator evaluates synthetic data with no network or native backend.
The result records lifecycle generated and native run not-run.
