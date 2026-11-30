# Reference pilot

Deliver one complete catalog-to-evidence workflow for PAD-REF-001, ATT&CK
T1136.001. Model Windows Security event 4720 as a documented, normalized local
table. The runtime target is Platform-neutral and its native engine run is
unavailable. The evidence registry remains responsible for promotion.

## Implementation order

1. Pin the baseline and define four independent fixture expectations, exact
   field mappings and the case identity in `validation/`.
2. Implement the deterministic fixture runner and its summary. Project public
   result metadata into a single explicit browser asset.
3. Bind table and field confirmations to a selected saved profile revision.
   Render the evidence and offer an explicit copy of a bounded draft. Add tests
   for unknown and missing inputs before implementing readiness.
4. Run offline comparison preparation and mocked evaluation. Verify the
   supported path and the incomplete path in a real browser.
5. Document the walkthrough, limits and exact verification. Open a separate PR
   from current main and observe its required checks.

## Contracts

- Existing v1 profiles continue to contain free-form analyst notes. The pilot
  accepts only explicit, session-local table and field confirmations from a
  user profile with the exact target. Selection of a different version or
  workspace invalidates these confirmations.
- The independent result binds the exact source, prompt, mappings, policy,
  fixtures and simulator code. A changed input makes the recorded result stale.
  Build verification fails on stale published browser metadata.
- The Workbench shows structural verification, local simulation and native
  execution separately. Only summary rows and evidence hashes are published
  to the static demo. Source texts, credentials and real logs are outside the
  pilot input contract.

The end-to-end success condition is a visible case, evidence and copied draft
within three actions after profile selection, with an explicit alternate result
for unavailable data. Native execution and independent reviews require evidence
from their respective owners. The first case makes the expansion to 12
reviewable without relaxing the stable release gates.

Use the documented pilot verification command, `npm test`, `npm run check`,
`npm run build` and the isolated real-browser QA harness.
