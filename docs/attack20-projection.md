# ATT&CK 20.1 · independent projection

The classic CLI, 918 default records and prior prompt fingerprints remain on
19.2. This change adds a separate projection from the official
[20.1 STIX snapshot](https://github.com/mitre-attack/attack-stix-data/tree/f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7):
706 Enterprise, 125 Mobile and 104 ICS techniques and subtechniques. Nineteen
active IDs enter; T0807 and T0853 leave. Inactive records are excluded.
The projection counts 19,482 active procedure relationships, retaining up
to three examples per record. Fifteen source analytics lack a link under
this policy, and some techniques have no mapped procedure. No missing link
is inferred. ATLAS 2026.08 (197) remains a distinct framework. Coverage of
records is not a detection rate or a new validation status.

Optional verification downloads four public files from one pinned GitHub
revision into ignored work/attack20. Check the commit independently; SHA-256
pins are not a publisher signature. Default build and test are offline.

```sh
node scripts/assurance_catalog.cjs fetch
node scripts/assurance_catalog.cjs verify
node scripts/assurance_catalog.cjs procedures T1078
```

The verifier reconstructs the projection using the existing STIX parser and
checks it byte for byte against the decoded delta. The pack command writes
only when release20.js is absent. The public release20.js is the compressed
field delta, not the original STIX. Validate the projection against pinned
inputs, not gzip bytes that may depend on the local zlib implementation.

The [converter](../scripts/assurance_catalog.cjs) pins exact bytes including the
MITRE license, which matches the retained [notice](../demo/THIRD_PARTY_LICENSE.txt).
The 20.1 parser requires a matching collection version, 249 excluded technique
objects, exact ID uniqueness, 2,271 linked analytics and the domain counts above.
Active relationships are scoped to active, same-domain actors or software and
techniques. No official signature is inferred from a Git tag.

The separate [composer](../demo/release.js) exposes draft prompts for all 935
records, with detection, hunt, triage and validation purposes. Run
`node --test tests/release20.test.cjs` to check reconstruction, drift rejection,
counts and draft generation. No default composer, prompt files, maturity status,
review registry or backend evidence is upgraded here. This source lane must
be reviewed separately before integration.
