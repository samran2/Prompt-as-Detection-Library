# Verification records

## Local console candidate · 2026-12-13 (Europe/Helsinki)

Local Node 24 checks: 538 Node tests, 16 Python tests, npm run check and
npm run build passed. The allowlisted distribution matched all 51 source files.
The Chromium run used the locked QA tooling with a separate Chromium 152
executable on loopback. 93 workbench and 23 environment checks passed; the six
console views passed at 1440, 390 and 320 px with no external requests or
browser storage writes observed in the console exercise. Inspected desktop
and mobile captures. No independent accessibility assessment.

The 20.1 verifier matched pinned STIX inputs. Policy replay passed 56 cases.
The answer key matched 96/96; the deliberately faulty control matched 80/96,
with eight missed changes and eight unjustified conclusions. No live model
or detection backend, customer system, payment provider, regulated environment,
assessment or hosted deployment is covered by this record. These results do
not carry earlier reviews forward.

## Telemetry-first reference pilot

PAD-REF-001 was built from `main` at `4496045`. The local Node suite passed
492 tests, including 17 pilot tests. The Python tooling suite passed 16 tests.
The reference replay matched 4/4 expected outcomes, and the default comparison
checked 12 scripted responses across six pairs and rejected 4/4 injected
negative controls. The replay verifies pinned sources and the exact case
artifacts. Simulated comparison does not establish a better model answer.

The baseline interaction trial used the same saved, selected Platform-neutral
profile at T1136.001. The prior generic composer took two actions to apply
the profile and copy. The pilot took three to open, confirm the displayed
table and fields, and copy. The baseline offered no equivalent case evidence.
See the [walkthrough and replay command](reference-pilot.md).

PAD-REF-001 remains `generated`. Native execution, real model comparisons
and independent human scoring remain pending. These checks apply to the
checkout and its offline fixtures. The last confirmed Pages workflow used
the earlier [efe5258 deployment](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/35474727465).

## Premium module settings and user guide — 2026-11-14 (Europe/Helsinki)

This local follow-up implements `SPEC-premium-module-settings.md` without changing
the pinned ATT&CK, ATLAS, D3FEND or CAR content, prompt bytes, CLI contract,
workspace schema or export formats. Module visibility is presentation state, not
an authorization boundary or a validation claim.

- **475 Node tests passed**, with no failures, skips or cancellations, on Node
  24.13.0. Focused tests cover the strict four-boolean preference, malformed and
  inaccessible storage, another-tab reconciliation, visible-only tab navigation,
  retained Compare/Flow work, workspace active-tab refresh and populated command
  search Escape/focus behavior.
- **16 Python tests passed**. Foundation selected-pattern checks, Ruff lint and
  Ruff formatting over 96 Python files passed. The selected-pattern scan is not a
  comprehensive credential or history audit.
- `npm run check` and a fresh `npm run build` passed. The builder verified all
  918 ATT&CK prompts, 197 ATLAS prompts, 18,885 documented procedure relations,
  D3FEND relationships, 102 CAR analytics, research mappings, 918 review records
  and 3,672 unassessed native-rule cells. The deny-by-default output contains 35
  files including `.nojekyll` (34 served assets); its filename-sorted manifest
  digest is `461d4e6766bb8307552f2a4b17f3360089970577c9ebe1a20f6d2f56a5df83a2`.
- **80 integrated browser checks per engine passed** on Chromium 151.0.7922.34,
  Firefox 153.0 and WebKit 26.5. **20 environment-profile checks per engine also
  passed**, for 100 checks per engine in total. Coverage includes 320, 768, 1024
  and 1440 px layouts, keyboard/focus behavior, localStorage denial, module
  persistence/reset, mobile guide layout, workspace conflicts/imports, source
  cards and local-file operation. Reports contain zero console failures and zero
  external requests for the integrated 80-check suite.
- After the final Settings spacing and accessible-name corrections, all **19
  focused Premium checks passed again** on Chromium, Firefox and WebKit. This
  rerun covered module persistence, blocked storage, keyboard resizing, workspace
  import/export/conflicts, 320–1440 px reflow and the visible `Color theme`
  accessible name, with zero console failures or external requests.
- The versioned [premium workbench](screenshots/premium-workbench-0.4.0-dev4.png)
  and [module settings](screenshots/module-settings-desktop.png) images were
  generated from the actual local build and visually inspected. The older
  [guided-workflow image](screenshots/environment-guided-desktop.png) remains
  unchanged as evidence for its commit-specific historical section below.
  Chromium and Firefox also captured the 320 px guide. WebKit screenshots remain
  omitted because the locked tool's screenshot preparation conflicts with the
  unchanged CSP; functional, network and console checks remained enabled.
- No model request, account, telemetry, prompt upload or detection execution was
  added. No paid API run occurred. Browser preferences contain only four booleans
  and remain outside URLs, workspace files and exports.

Independent final code, security and UX reviews found no remaining Critical or
Required issue after the documented corrections. Hosted GitHub/Pages verification
remains a separate gate. This evidence does not claim screen-reader testing, WCAG
certification, absence of vulnerabilities, prompt effectiveness or detection
validation.

## Security hardening follow-up — 2026-09-20 (Europe/Helsinki)

Feature-branch follow-up based on `f31485c85817a693e923e05d94ee4ae3b8929bf3`.
This implements the standard audit's Rösti response and browser-QA hardening
recommendations, not a new vulnerability discovery or security certification.

- The explicit Rösti client rejects its credential in decoded JSON strings and
  member names before projection, pagination cursor reuse or output. Synthetic
  literal and JSON-escaped cases exercise nested data, both paginated endpoints
  and the actual CLI dispatch. Rejected responses create no export file. This
  is exact credential-reflection protection, not universal secret detection.
- All three browser QA entry points share plain-loopback directory validation
  and parsed origin/path routing. The main harness additionally permits its
  fixed local demo directory for file-mode checks. Invalid base URLs fail before
  browser setup without echoing the input. Portable reports retain `basePath`
  and fixed diagnostic categories/counts, not free-text errors or request URLs;
  detailed local runner errors must be inspected before sharing.
- **459 Node tests passed**, no failures/skips, on Node 24.13.0; **16 Python tests
  passed**. The nine new tests were observed failing before their respective
  implementations and passing afterward. The 21 focused tests cover the client,
  URL boundary and simulated real-run failure reporting, including cleanup.
  Initial full-suite listener failures were sandbox restrictions; the complete
  passing run had local-listener permission. The system Git shim also hit an
  Xcode license prompt; existing CommandLineTools Git was used without accepting
  a license or changing global configuration.
- **98 checks per engine passed** after the final code change: 78 main/research/
  workbench checks and 20 environment checks on Chrome 153.0.8010.48, Firefox
  153.0 and WebKit 26.5, with locked Playwright 1.62.1. No console errors/warnings
  or unexpected external requests were recorded. The standalone premium Chrome
  runner also passed its 17 checks and emitted `basePath` without a `base` field.
  Browser launch was initially denied by the host sandbox; permitted retries
  used isolated profiles and synthetic local data. Desktop/mobile captures were
  inspected. WebKit screenshots remain omitted for the documented CSP/tool
  limitation; functional and console checks remained enabled.
- `npm run check`, the four QA modules' syntax checks, foundation selected-pattern
  and tracked-file checks, and the final whitespace diff check passed. The
  selected-pattern check is not a comprehensive secret audit.
- An independent ordinary code review found one additional report-bound
  diagnostic leak. A failing synthetic navigation test reproduced it; fixed
  report categories resolved it. Re-review found no remaining Required/Critical
  issues in the code patch. This is not a repeat of the formal security scan.
- The public build passed and its **34 allowlisted files** are byte-identical
  to the pre-change output. Its filename-sorted SHA-256 manifest digest remains
  `12c4012246fff0257f96514a6c5af16a52993a33602975c214128eb8353c7ff6`.
  All 1,115 prompts, pinned MITRE inputs, composer and public UI bytes are unchanged.

The proposed `SECURITY.md` accuracy update is awaiting explicit owner approval
of its separate preview and has **not** been applied. Existing documentation is
therefore not yet fully corrected. This record does not assert a merge, GitHub
setting change, tag, Pages deployment, real provider/model request or historical
audit-artifact rewrite. No WCAG certification or detection validation is claimed.

## Source-backed research mappings — 2026-09-19 (Europe/Helsinki)

Local follow-up to `4c98c291ce6ab4f680c067d331ef59397034c669` implements
SPEC-research-mappings.md. Exact active ATT&CK 19.2 joins yield 62 LOLBAS records
(334 source links), five GTFOBins records (five links), and two LOLDrivers records
(12 rule-tag links). These counts overlap. The two inactive upstream ID rows
(`T1562`, `T1562.001`) are retained in the exclusion report, not remapped.

- **450 Node tests passed**, no failures/skips, Node 24.13.0. The 17 focused
  research tests cover source-field projection, unsafe provenance URLs, exact
  domains, deduplication with retained locators, missing data, reproducibility
  and literal evidence display. New behavior assertions were observed failing
  before implementation and passing afterward.
- **16 Python tests passed**. An initial attempt used the system Git shim and
  failed six fixture-repository setups due to its Xcode license prompt; rerunning
  with the existing CommandLineTools Git resolved the environment issue. No
  license was accepted or global configuration changed.
- Foundation selected-pattern checks, Ruff lint/format (92 Python files),
  pre-commit configuration, JavaScript syntax, pinned Actions, source/registry
  verifiers and the public build passed. No prompt, CLI, composer, MITRE source
  or catalog bytes changed. All 1,115 prompts remain present and verified.
- **98 checks per engine passed**: 78 main/research/workbench checks and 20
  environment checks on Chrome 153.0.8010.48, Firefox 153.0 and WebKit 26.5,
  using locked Playwright 1.62.1. No console errors/warnings or unexpected external
  requests were observed. New coverage checks exact Mshta links, genuine GTFOBins
  ICS citations, six immutable rule references, private-context isolation,
  draft preservation and populated-card focus/reflow at 320/768/1440 px.
- A new test initially used inactive `T1218.006`; it was corrected to test the
  active `T1218.005` and its absent GTFOBins association. A real 6 px overflow
  in T1068's long telemetry identifier was reproduced and fixed with targeted
  text wrapping; source bytes stay unchanged. The full three-engine suite then
  passed with the overflow assertion intact.
- The public build contains **34 allowlisted files**. Its SHA-256 manifest
  digest is `12c4012246fff0257f96514a6c5af16a52993a33602975c214128eb8353c7ff6`,
  over `JSON.stringify` of filename-sorted `{name, sha256}` entries. New assets
  are the generated mapping index and complete research-source notices. No
  dependencies, sample handling, commands, rule bodies, storage or runtime
  external requests were introduced.
- Official LOLBAS API metadata and pinned LOLDrivers headers were inspected.
  All six LOLDrivers bodies were fetched again transiently: original payload
  hashes and extracted name/ID/URL/line metadata matched the retained projection;
  all six upstream statuses were confirmed `experimental`. No bodies were saved
  or executed. The mutable LOLBAS API identity remains its retrieval timestamp
  and payload hash, not a claimed Git commit or an archived original body.
- A separate ordinary reviewer independently resolved all 30 MITRE citations
  to exact pinned STIX references, including the genuine ICS T0894 citation.
  No Critical/Required findings; both optional improvements were implemented
  and re-reviewed: source-derived rule status and explicit mutable-API timing.
  This is not formal Codex Security approval. Actual desktop/mobile captures
  were inspected; WebKit screenshots remain omitted for the documented CSP/tool
  limitation, while its functional and unfiltered console checks stayed enabled.

The code and screenshots are local. Draft PR #21 remains the separate frozen
snapshot; this work did not push, merge, tag, deploy Pages or dismiss alerts.
The hosted/formal security gates below remain unresolved. No manual screen-reader
audit, WCAG certification, paid model evaluation or detection validation is claimed.

## External research links and draft PR — 2026-09-19 (Europe/Helsinki)

Local follow-up to `04e4472e8a5b7d5c55f598e712e892e7dc0d5092`. Added
LOLBAS, GTFOBins and LOLDrivers link-only cards; no upstream catalogs, commands,
rules, driver samples or runtime requests were added. All 1,115 prompt texts,
MITRE source bundles, catalogs and composition code remain unchanged.

- **439 Node tests passed**, no failures/skips, Node 24.13.0. This includes six
  new source-card tests. Sandbox-only attempts could not open loopback test
  listeners; the complete final run had the necessary local-listener permission.
- **16 Python tests passed**. Foundation text-pattern checks, Ruff lint/format,
  pre-commit configuration, syntax checks, pinned Actions, all four source
  verifiers, review/evaluation registry checks and the static build passed.
- **95 checks per engine passed**: 75 main/research/workbench checks (69 existing
  plus six source checks) and 20 environment checks, on Chrome 153.0.8010.48,
  Firefox 153.0 and WebKit 26.5 with locked Playwright 1.62.1. All report zero
  console errors/warnings and unexpected external requests. New source checks
  cover 320/768/1440 px, light/dark/high-contrast, keyboard focus, ID-only links,
  ATLAS general-only behavior and draft preservation across selection changes.
- New focus assertions were corrected to use actual Tab navigation and the
  mobile list-to-detail interaction rather than programmatic focus on a hidden
  pane. Product behavior was not weakened to satisfy the tests.
- The public build has **32 allowlisted files**. Its SHA-256 manifest digest is
  `354df382b677a8abba412a5183ea1b4ac19559e20fad8579acad1ef1577b42d8`, calculated
  over `JSON.stringify` of filename-sorted `{name, sha256}` entries. No new
  dependency, storage, external script or sensitive-context URL was introduced.
- A separate agent reviewed the source-card implementation and tests for
  correctness, privacy, link boundaries, integration and false evidence claims:
  no required changes found. This ordinary review is **not** the incomplete
  formal Codex Security scan. Desktop/mobile captures were inspected; no manual
  screen-reader audit, WCAG certification or detection validation is claimed.
  WebKit screenshots remain omitted because screenshot preparation conflicts
  with the unchanged CSP; functional tests and console checks remained enabled.
- Official project/license pages were inspected. The research fetcher could not
  retrieve the requested LOLDrivers detections page; its link is retained as
  requested alongside the official repository. Live external page availability
  and GitHub search results are not asserted by the local test suite.

### Hosted snapshot, separate from the local additions

The publication agent pushed exact commit `04e4472` and opened
[draft PR #21](https://github.com/samran2/Prompt-as-Detection-Library/pull/21).
Main remained `1a5c39ba051ac64583c2855110a10d733e36124d`; no Pages deployment,
tag, release or security-rule suppression was performed.

Repository CI, all three CodeQL analysis jobs, dependency review, container scan
and fuzz smoke passed. Acceptance remains blocked by:

- Gitleaks matching the synthetic privacy fixture marker in the PR history.
- CodeQL alert 9 (`js/bad-tag-filter`) on the test's lowercase-only HTML regex.
- The additional AI code-scanning run failing because its requested model was
  unsupported, plus the previously documented incomplete formal security scan.

The two test-only corrections are local: rename the marker variable without
changing its synthetic value/privacy assertions; check full literal preview
strings including lower/upper/mixed-case tags. The latter strengthens the test,
not runtime sanitization. No alert was dismissed. Gitleaks scans the full PR
range, so a follow-up commit alone may still report the historical fixture.
No history was rewritten. Source cards and these corrections are **not** part of
the frozen draft PR; they require a separately accepted candidate and hosted
checks before main/Pages publication. No paid model requests were made.

## Environment workflows — local verification 2026-09-13 (Europe/Helsinki)

Development candidate `0.4.0.dev4`, application commit
`9071f06b914085cb1994c4d7b0efdfadeca220e7`, compared with
`1a5c39ba051ac64583c2855110a10d733e36124d`. These are local results;
hosted CI and Pages acceptance must be recorded separately.

- **433 Node tests passed**, with no failures or skips, using Node 24.13.0.
  The complete run had loopback permission for local API listeners. All provider
  tests used in-memory mocks; no paid model requests were made.
- **16 Python tests passed** on Python 3.13.7. Ruff 0.16.4 lint/format,
  pre-commit 4.6.2 configuration, JavaScript syntax, pinned Actions and foundation
  artifact/credential-pattern checks passed. Signature checks are limited, not
  proof that all possible secrets are absent.
- **89 checks per browser passed**: 69 existing and 20 environment-workflow
  checks on Chrome 152.0.7977.84, Firefox 153.0 and WebKit 26.5, using locked
  Playwright 1.62.1. Each reported zero console errors/warnings and unexpected
  external requests. Layouts covered 320, 768, 1024 and 1440 px. The optional
  storage suite also passed 15 tests, including three native IndexedDB checks
  across these engines (the other 12 are already in the ordinary Node count).
- Tests cover profile import/export and cancellation, rejected hostile files,
  v1-to-v2 import/new identity, separate legacy storage, applied profile snapshots,
  reopening old edited drafts after profile deletion, context-drift warnings,
  stale asynchronous application, quota/blocked storage and cross-tab conflicts.
  WebKit's pointer-click focus difference exposed an actual dialog-return bug;
  explicit invoker restoration fixed it and all three browsers were rerun.
- All **26,760** record/target/task combinations generated with synthetic
  profiles. The same 26,760 no-profile combinations exactly matched the
  SHA-pinned dev3 composer. The 1,115 readable TXT prompts, source bundles and
  catalogs did not change. Generated registry diffs only update application
  content-version labels; no review status or evidence was promoted.
- The offline comparison prepares 40 public/synthetic cases and 160 requests;
  eight hypothetical supplied-input cases cover all six targets, while 32 remain
  unconfirmed examples. Twenty-four mocked comparison tests passed, including
  deadlines, oversized replies, escaped credential echoes, malformed journals,
  budget exhaustion and refusing uncertain retries. Human scores and syntax/
  semantic/effectiveness assessment remain unfilled, not inferred from keywords.
- Source, ATLAS, D3FEND, CAR, review and static-eval verifiers passed. The fresh
  public build contains 31 allowlisted files (30 served content files plus
  `.nojekyll`). No runtime dependency was added. Root and locked QA npm audits
  reported zero known vulnerabilities at verification time.
- A separate agent exported the frozen commit with `git archive`, built it
  without installed runtime packages and compared all 31 files byte-for-byte.
  Every file matched; all 1,555 archived source files matched their Git blobs.
  The [build manifest](environment-build-verification.json) records exact hashes.
  The archive inventory contained no private artifacts, installed QA packages or
  matches for the six selected credential-pattern families.
- [Guided desktop](screenshots/environment-guided-desktop.png),
  [applied synthetic profile](screenshots/environment-applied-desktop.png) and
  [mobile profile dialog](screenshots/environment-profile-mobile.png) screenshots
  were visually inspected. WebKit screenshots are intentionally omitted because
  the screenshot helper's inline stylesheet conflicts with the unchanged CSP;
  functional console assertions were not weakened.

The final Node count includes comparison-report fix
`7b4be6054f9497b4042fb29497bc88410e8d70e9` after the frozen application commit
above. Two large recorded-text cases exceeded a five-second
subprocess deadline before the fix. Both passed afterward, together with ordinary
formatting, newline, inline-fence and unmatched-fence controls. Only the provider
transport was mocked; actual journal validation and report generation ran. The
fix does not change the 31 public build files or any catalog/prompt bytes.
The fresh read-only patch reviewer found no required changes, ran all 24 focused
tests, and matched old/new observations across 100,009 deterministic samples.
Those observations test compatibility, not response quality or a complete audit.

Independent agent correctness reviews verified the implemented import, snapshot,
asynchronous state and comparison boundaries and regression fixes. The separate
immutable Codex Security scan is **incomplete and is not publication acceptance**:
its comparison worker stopped at an account access limit, and its generated
changed-file inventory omitted `.cjs` runtime files. Attempting to record the
comparison finding returned `locations: expected at least one in-scope file`.
The partial scan and missing coverage were retained; no false location, clean
report or completed-review claim was substituted. The local performance fix and
its separate patch review do not complete that formal scan. GitHub push, hosted
CI acceptance and Pages deployment for dev4 have therefore **not been performed**.
The previous public build remains unchanged. See the
[publication status](environment-publication-status.json) for the pending gates.

This is local implementation and regression evidence, not independent human review of every
prompt, measured model-answer improvement, native-rule validation, a manual
VoiceOver/NVDA audit, WCAG certification or field Core Web Vitals evidence.

Rollback preserves the original version 1 files and browser database. A reviewed
revert and deliberate Pages redeployment can restore the previous application;
dev3 cannot read v2 workspaces, so retain v2 exports separately. No destructive
database downgrade or live rollback rehearsal was performed.

## Prompt clarity v3 — hosted verification 2026-09-10 UTC

Development version `0.4.0.dev3` was merged through
[PR #18](https://github.com/samran2/Prompt-as-Detection-Library/pull/18) as
[`2fb30a089ed54a6834f308724c327edc5fccdfa6`](https://github.com/samran2/Prompt-as-Detection-Library/commit/2fb30a089ed54a6834f308724c327edc5fccdfa6).
The merged tree exactly matches reviewed candidate
`ee44cd8944fc88c79263a1028121f5260688562e`. All five PR workflows passed;
the merged revision also passed Repository CI, CodeQL, supply-chain security,
container security, fuzz smoke and Scorecard. Run identities and results are in
[the publication evidence](prompt-clarity-publication.json).

[Pages run 34465703130](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34465703130)
was deliberately dispatched for the merged revision and succeeded.
All 28 served assets returned HTTPS 200 and exactly matched the local build's
SHA-256 values. The remaining allowlisted file, `.nojekyll`, is a publication
marker rather than served application content.

An isolated live Chrome session confirmed the version label, OT T0800 link,
v3 prompt profile, Triage/Sentinel selection, ICS safety text, exact TXT download
and no horizontal overflow at 320 px. Desktop/mobile screenshots were inspected.
No console warnings/errors or unexpected external requests were observed.
This bounded hosted smoke is separate from the local 69-check browser suite;
it is not model-response evaluation, independent accessibility certification or
detection validation. Prompt statuses remain generated.

At publication, GitHub reported no effective main-branch rules and
`protected: false`; no settings were weakened or changed. The update used a
public PR, passing checks and the existing interim sole-maintainer procedure.
The Pages workflow succeeded with non-blocking Node 20 deprecation annotations
for pinned deployment/artifact actions; dependency upgrades remain separate work.
No stable tag, GitHub Release, package or container was published.

## Prompt clarity v3 — local verification 2026-09-10

Application `0.4.0.dev3`, prompt profile `PAD-v0.4.0-dev3`.
This record describes local working-tree checks, not a hosted deployment.

- Regenerated and verified 918 ATT&CK and 197 ATLAS TXT prompts. The complete
  pinned source descriptions and references remain literal; source versions did
  not change. Review records and static scorecards were rebound to new hashes
  without promoting any validation status.
- Added four clarity tests. Three failed against the preceding template and
  passed after implementation; the literal-context regression already passed.
  The format test covers all 26,760 record/mode/target combinations.
- Full Node suite: 360 passed, zero failures/skips. The first sandboxed attempt
  could not open loopback test listeners; the complete rerun with local-server
  permission passed. Snapshot hashes were deliberately updated for changed text.
- Python foundation suite: 16 passed. Foundation file/credential-pattern checks
  and JavaScript syntax checks passed. These are not a comprehensive security audit.
- Clean static build and all library, ATLAS, D3FEND, CAR, review and eval
  verification steps passed. Previous dist was preserved in ignored local work.
- Browser smoke: 69 passed using Chrome 152.0.7977.83 in an isolated profile,
  loopback-only preview. Drafts, mode/target selection, exports and workspaces
  passed; no console errors or unexpected external requests. Viewports included
  320, 768, 1024 and 1440 px. The default bundled Chromium was unavailable;
  installed Chrome was used explicitly. Firefox/WebKit were not rerun.
- A separate agent reviewed the composer and clarity tests. It found no blocking
  template regression. Follow-ups applied: shortest-complete-answer wording and
  explicit UI/docs that platform filtering does not configure prompt scope.
  This is an agent code review, not independent human review of 1,115 prompts.

Default prompt input totals changed from 17,189,451 to 16,690,203 JavaScript
string characters (about 2.9% shorter), including unchanged source text.
The main change is the requested answer structure: four sections instead of
eight/nine, one task-specific deliverable and inline citations. Input character
counts do not measure model quality, output length, token savings or detection
performance. No model-response A/B test or laboratory validation was performed.

## Premium Workbench — hosted verification 2026-09-10 UTC

The `0.4.0.dev1` application revision
[`1b228938a1f41ea9bd985a470155f5c9a66176d7`](https://github.com/samran2/Prompt-as-Detection-Library/commit/1b228938a1f41ea9bd985a470155f5c9a66176d7)
was merged through [PR #16](https://github.com/samran2/Prompt-as-Detection-Library/pull/16)
after all five final PR workflows passed. Its tree exactly matches the reviewed
local tree `6eab2da64d01eaf5bde5decb1282602401337ab6`.

The merged revision passed
[Repository CI](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984631),
[CodeQL](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984251),
[supply-chain security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984284),
[container security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984286),
[fuzz smoke](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984254)
and [Scorecard](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34459984259).

[Pages run 34460101776](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34460101776)
was deliberately dispatched on the merged revision and completed successfully.
All **28 served content assets** returned HTTPS success and matched the reviewed
build's bytes and SHA-256 values. The twenty-ninth file, `.nojekyll`, is a
publishing marker. Exact evidence is in
[premium-publication.json](premium-publication.json).

A fresh live browser showed `Workbench 0.4.0-dev.1`, the four expected tabs and
the OT technique T0800 through the preserved `domain=OT` link. Workspaces opened
with the plaintext warning, autosave unchecked and memory-only status. Closing
returned focus to the opener; no browser warning/error was observed. No user
storage was enabled or erased. This bounded hosted smoke is separate from the
full local three-engine and CI regression suites described below. It is not
independent accessibility certification or detection-effectiveness evidence.

## Premium Workbench — local verification 2026-09-10

Candidate `0.4.0.dev1` adds the unified technique desk and portable private
workspaces relative to `c4865827cfc99aecd99ee454e544a6121554047f`.

- **359 Node tests passed**, zero failures or skips: the ordinary 356-test suite
  plus three explicitly enabled native IndexedDB tests. Node 24.13.0 ran the
  loopback API and isolated browser tests with the required local permissions.
- **16 Python tests passed**. JavaScript syntax, Ruff lint/format, pinned skill
  integrity and foundation credential/artifact-pattern checks passed. Pattern
  checks are not a comprehensive secret audit.
- **69 checks per browser passed** on Chromium 152.0.7977.83, Firefox 153.0 and
  WebKit 26.5, including existing research workflows, 320–1440 px layouts,
  keyboard focus, command search, mobile return context, draft preservation,
  preview/cancellation, stale-source imports, consent/reload, blocked storage,
  quota failure and cross-tab conflicts. Each run recorded zero unexpected
  external requests and zero main-page console warnings/errors.
- WebKit on macOS used Option+Tab to reach links, matching the host's native
  full-keyboard-navigation setting. WebKit screenshots were omitted because
  Playwright's screenshot implementation injects an inline stylesheet rejected
  by the unchanged CSP; console assertions were not filtered or weakened.
  [Desktop](screenshots/premium-desktop.png),
  [workspace](screenshots/premium-workspace.png) and
  [mobile](screenshots/premium-mobile.png) viewport screenshots were captured in
  Chromium and visually inspected.
- Independent scoped correctness/security reviews found and verified fixes for
  prototype validation, asynchronous file selection and focus restoration.
  No confirmed release-blocking findings remained in the reviewed modules.
  Workspace size/shape limits, template integrity, original-text preservation,
  CAS writes, aborted transactions and deletion epochs have regression coverage.
  Listing all stored snapshots at the storage maximum remains a scalability
  follow-up; this is not a full repository-wide security scan.
- Fresh allowlisted static build and all source/review verifiers passed:
  918 ATT&CK prompts / 18,885 procedure relationships, 197 ATLAS prompts,
  D3FEND relationships for 369 records, and 102 CAR analytics. The public build
  contains 29 files, including the `.nojekyll` marker. Pinned sources, catalogs,
  composer and detection prompt bytes have no diff; registry changes only advance
  the application content-version label, not evidence status.
- Root and isolated QA dependency audits found zero known vulnerabilities.

The first PR Linux browser run exposed a test synchronization error after all
356 hosted Node tests passed: it treated the cleared file input as completion
of an asynchronous rejection. Three deterministic delayed-read reproductions
confirmed the race. The test now waits for the rejection's terminal status;
the analogous deletion test waits for committed deletion. Existing assertions
remain and production code is unchanged. Hosted acceptance requires a fresh
successful run, not a retry that conceals a failed assertion.

This is a development software acceptance record, not human prompt review,
native-rule lab validation, field performance evidence, independent WCAG
certification or stable v1.0 readiness. Hosted CI and Pages outcomes must be
verified separately after deliberate publication.

## Research tools — hosted verification 2026-09-09 UTC

The application revision
[`aea3c30a7276fa56081b145377d8f584aea4daa4`](https://github.com/samran2/Prompt-as-Detection-Library/commit/aea3c30a7276fa56081b145377d8f584aea4daa4)
was merged through [PR #14](https://github.com/samran2/Prompt-as-Detection-Library/pull/14).
Its tree exactly matches the reviewed local tree
`e9ff01115d1a6fc1029a0d152b51822644b359bd`. All five PR workflows passed;
the hosted library log confirms 308 Node tests and 52 Chrome checks.

The merged revision passed
[Repository CI](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405166080),
[CodeQL](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405165703),
[supply-chain security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405165702),
[container security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405165660),
[fuzz smoke](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405165763)
and [Scorecard](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405165671).

[Pages run 34405297123](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34405297123)
was deliberately dispatched after review and PR checks; check/build/deploy jobs
all succeeded. All **22 served content assets** returned HTTPS success and matched
the reviewed build's bytes and SHA-256 values. The twenty-third file, `.nojekyll`,
is a publishing marker. Exact evidence is in [research-publication.json](research-publication.json).

The [live research page](https://samran2.github.io/Prompt-as-Detection-Library/research.html)
displayed 697 Enterprise and 97 ICS generated records, with zero reviewed or
lab-validated claims. The ICS Navigator download action reported success. Opening
CAR-2014-04-003 showed literal hypothesis/pseudocode, telemetry and a commit-pinned
source link; no browser warning/error was observed. Hosted downloaded-file bytes
were not separately inspected; the full local and PR browser suites verified
export contents. This publication is development software, not certified detection
effectiveness, a full security scan or independent accessibility certification.

## Research tools — local verification 2026-09-09

This development update adds six scoped offline capabilities. It preserves all
ATT&CK/ATLAS prompts, the shared composer and pinned ATT&CK/ATLAS/D3FEND source
bytes relative to `6460746dbd30010eb5de402e805b8a1b116735ad`. It retains version
`0.4.0.dev0`; software checks do not change review or validation evidence.

- Final Node regression run: **308 tests passed**, zero failures. API tests used
  explicit loopback permission; unprivileged agent attempts with EPERM are not
  counted as successful runs.
- Python foundation: **16 tests passed**; foundation artifact/credential-pattern
  check and existing/new JavaScript syntax checks passed.
- **52 Chrome 152.0.7977.83 checks passed**, including exact Navigator domain
  exports, CAR hypotheses and unmapped ICS, Flow reorder/remove and STIX export,
  literal manual assessment text, plan/template hashes, incomplete/foreign lab
  envelope rejection, successful unverified import, input invalidation, local-file
  loading, themes and 320/768/1024/1440 px layouts. No unexpected external request
  or main-page console error/warning was observed. Screenshots were inspected.
- Seven controller regressions cover stale asynchronous imports/exports, invalid
  CAR startup, enabled focus after reordering and local file bounds. Restoring
  previous unsafe patterns in memory caused the expected failures.
- Independent feature reviews verified Navigator/Flow, CAR/lab and STIX-diff
  boundaries. Required asynchronous-state, identifier-coercion, prototype-key and
  multiplicative-traversal issues were fixed and regression-tested. No concrete
  blockers remained in those reviewed scopes.
- CAR's 102 raw YAMLs match the official pinned commit; independent safe-decoder
  parity and join recomputation confirmed 117 active Enterprise IDs and five
  excluded obsolete IDs, without inherited mappings. Full notices are retained.
- An additional independent local full JSON Schema validation checked all six
  objects of a two-step Attack Flow export against official schema/core references.
  Ordinary Node tests verify format structure and source pins; they are not a full
  schema engine. No upstream Navigator/Flow interactive import is claimed.
- Root and isolated QA dependency audits reported zero known vulnerabilities.
  Build verification passed for ATT&CK, ATLAS, D3FEND, CAR, review registry and
  static evals, with the narrow public allowlist unchanged in principle.

This is scoped software verification, not a repository-wide Codex Security scan,
independent WCAG certification, real Caldera run, native-rule lab validation,
human review of prompts or production effectiveness proof. Hosted CI/Pages results
must be recorded after publication; this entry alone asserts no deployment.

## D3FEND development demo — hosted verification 2026-09-09

The application/content revision is
[`d7c53b6c18bdcec900cf0f04577ba052c884c7d9`](https://github.com/samran2/Prompt-as-Detection-Library/commit/d7c53b6c18bdcec900cf0f04577ba052c884c7d9),
merged through [PR #12](https://github.com/samran2/Prompt-as-Detection-Library/pull/12).
The remote tree matched the independently reviewed local tree exactly. All five
PR workflows completed successfully, including 240 Node tests, 41 Chrome checks
and Python 3.11–3.14 foundation checks (including pre-commit configuration).

The merged commit also passed
[Repository CI](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354756),
[CodeQL](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354452),
[supply-chain security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354388),
[container security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354455),
[fuzz smoke](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354319)
and [Scorecard](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399354309).

[Pages run 34399403251](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34399403251)
was deliberately dispatched on that commit after PR checks and completed
successfully. All 13 public content assets returned HTTPS success and matched
the reviewed local bytes and SHA-256 values. The fourteenth file, `.nojekyll`,
is a publishing marker, not part of HTTP asset verification.

The live browser displayed the unchanged 1,115-record catalog and the new
D3FEND 1.6.0 tab. `T0800` showed six countermeasures; expanding Remote Firmware
Update Monitoring exposed both artifact relations and source rows 867, 3055
and 14205. The TXT download action reported success, with no browser warnings
or errors observed. Hosted downloaded-file bytes were not separately inspected;
exact TXT/JSON bytes and license retention passed in the local and PR-loopback
browser suites. This bounded live smoke is not independent WCAG certification
or detection-effectiveness evidence. The source/validation limits below remain.

## D3FEND 1.6.0 supplement — local verification 2026-09-09

The D3FEND addition retains application version `0.4.0.dev0` and all 918 ATT&CK
and 197 ATLAS prompt bytes. It adds inferred defensive research context, not
human-reviewed detections or validated controls. The following checks were run
locally before publication; hosted outcomes must be recorded separately.

| Check | Observed result |
| --- | --- |
| Node regression suite | 240 tests passed, zero failures/skips. The initial sandboxed attempt could not bind local API test servers; the complete rerun passed with loopback permission. |
| Foundation | 16 Python tests passed; foundation credential/artifact patterns, Ruff lint/format and JavaScript syntax passed. The local pre-commit module is unavailable; no local pre-commit success is claimed. |
| Data integrity | ATT&CK, ATLAS, D3FEND, review-registry and static-evaluation read-only verification passed. D3FEND preserves 14,830 matching source rows as 10,892 distinct paths for 369 exact local IDs, with 154 relation-bearing defensive techniques. |
| Browser | 41 Chrome checks passed: existing workbench regressions plus D3FEND paths, separate exact-byte TXT/JSON exports including notices, private-context exclusion, unmapped/unavailable states, literal hostile text, allowed links, keyboard tabs and 320/1440 px layouts. Screenshots were visually inspected. No unexpected external requests or main-page console errors/warnings were observed. |
| Independent review | A separate agent reconciled every accepted source row and reviewed data, UI, helper and CLI boundaries. One required detached-export license issue was corrected and verified; no required findings remained in that scope. This was not a new full Codex Security scan or human domain validation. |
| Static payload | A fresh fourteen-file allowlisted build passed. Original ATT&CK/ATLAS inputs, catalogs, composer and text prompts have no diff. Raw ontology/mapping inputs and private working files remain outside the public build. |

The D3FEND catalog adds approximately 5.58 MB uncompressed. Local smoke timing
is not field Core Web Vitals evidence. Firefox/WebKit, independent accessibility,
real expert/lab review and stable-release evidence remain incomplete gates.
Historical reports and screenshots below do not validate these newer changes.

## ATLAS development demo — 2026-09-09 verification

The application and content revision is
[`c2b1c7167a180aed3a7ae6f929575e6da2d0bd41`](https://github.com/samran2/Prompt-as-Detection-Library/commit/c2b1c7167a180aed3a7ae6f929575e6da2d0bd41),
merged through [PR #10](https://github.com/samran2/Prompt-as-Detection-Library/pull/10).
The version remains `0.4.0.dev0` / `0.4.0-dev.0`. This record supersedes earlier
deployment status, not the scope of historical tests or security reviews.

| Check | Observed result |
| --- | --- |
| Local Node suite | 215 tests passed with zero failures. Localhost binding was permitted for API and ATLAS server contracts. |
| Local foundation checks | 16 Python tests and 17 subtests passed; JavaScript syntax, the four pinned-skill tests and tracked-file foundation checks passed. The current follow-up environment did not have the pre-commit Python module; no new pre-commit result is claimed. |
| Content and build | Read-only build verification passed for 918 ATT&CK prompts, 18,885 ATT&CK procedure relationships and 197 ATLAS prompts with 1,318 source relationships. The fresh static payload contains ten allowlisted files, including both framework notices and the `.nojekyll` publishing marker. |
| Hosted CI | [Repository CI](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394820210), [CodeQL](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394819939), [supply-chain security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394819919), [container security](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394819988), [fuzz smoke](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394819955) and [Scorecard](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394819986) completed successfully for this commit. Workflow success is not proof of complete coverage or perfect repository settings. |
| Pages and browser suite | [Pages run 34394863019](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34394863019) passed checks, build and deployment. Its logs record 215 passing Node tests and 34 passing Chromium browser checks, including AI filtering, source attribution, literal context, exact TXT/JSONL/research downloads, mixed-framework comparison and 320/1440 px AI layouts. These browser tests ran against the built payload on loopback in GitHub Actions. |
| Hosted asset integrity | All nine public content assets returned HTTPS success and matched the local reviewed source bytes and SHA-256 values. The tenth file, `.nojekyll`, is a publishing marker and was excluded from HTTP asset comparison. |
| Live browser smoke check | The public workbench displayed 1,115 records and the correct pinned versions. OT filtering returned 97 ICS records; ATLAS filtering returned 197 AI records; exact search for `AML.T0051.001` opened its parent-linked subtechnique. This is a bounded hosted smoke check, separate from the 34 automated checks. |

The committed [browser report](browser-report.json) remains the earlier
26-check, 918-record pre-ATLAS 0.4 run; it is not the current ATLAS browser
report. Current hosted evidence is linked above. The screenshots are illustrative
records of their respective runs, not independent accessibility certification.

This is an owner-authorized development demo. Stable v1.0 still requires the
real independent prompt reviews, native-product laboratory evidence,
framework-aware ATLAS review contracts, independent accessibility assessment,
field performance evidence and verified signed release/rollback evidence in the
[release process](release-process.md). No generated prompt is promoted to
reviewed, lab-validated or field-confirmed by these software checks.

## Project engineering skills — GitHub integration follow-up

The first [PR #9](https://github.com/samran2/Prompt-as-Detection-Library/pull/9)
CI run at `f391a8c2bfabb250d415878fa010e33dca8df144` passed library/browser,
CodeQL, dependency, secret, fuzz and container checks. All four Python jobs
failed at Ruff formatting because Ruff 0.16.4 also formats Python examples in
Markdown and proposed changes to the upstream `code-simplification` skill.

The failure reproduced locally with `python3 -m ruff format --check --no-cache .`.
The follow-up excludes only the imported skill/reference directories from Ruff
formatting; lint, source hashes and credential checks remain enabled. The
upstream snapshot is unchanged. Local Ruff lint/format, four skill-integrity
tests, seven documentation tests, foundation and whitespace checks passed after
the correction. Hosted results for the corrected commit must be
read from the PR checks; this record does not imply they have completed.

## Project engineering skills — 2026-09-09 local verification

The development-only agent-skills integration pins Addy Osmani's upstream
commit `6ca0cd7db39b41b1c37e26d335c507ee92382c6d`. All 38 imported Git blobs and
file modes matched that upstream tree before commit, including 25 skills,
seven shared references, supporting skill files and the original MIT notice.

- `npm test`: 185 tests passed, including four new skill-package checks.
  Local API tests ran with loopback binding permitted.
- `python3 -m pytest -q`: 16 tests and 17 subtests passed.
- `npm run check`, foundation checks including tracked paths, and staged
  whitespace checks passed. No credential-pattern exclusions were added.
- Integrity checks verify the complete imported inventory, SHA-256 values,
  executable bits on POSIX, skill frontmatter and shared reference resolution.
  The static and OCI build boundaries continue to exclude development skills.

Application, CLI, browser assets and ATT&CK content were unchanged. No new
browser interaction, hosted CI, deployment or skill-picker refresh is claimed
for this integration. See [the guide](agent-skills.md) for project-root discovery
and host-specific tool prerequisites. The earlier application evidence follows.

## Historical pre-ATLAS 0.4.0.dev0 candidate — local verification

Observed locally on 2026-09-09 (Europe/Helsinki). This is development-candidate
evidence, not a stable release, human detection review, independent WCAG
certification, or proof of hosted GitHub settings.

| Check | Actual result |
| --- | --- |
| Full Node suite | 181 tests passed with zero failures or skips. This includes the exhaustive 22,032 prompt-composition matrix, schema/evidence graph, CLI, API, Rösti, supply-chain, workbench, maturity-gate and generated-content checks. |
| Python foundation suite | 16 tests passed. The tracked-file foundation and selected credential/artifact checks also passed. |
| Prompt and source integrity | Read-only verification passed for 918 prompts, 18,885 procedure relationships, 918 review-registry records, 3,672 explicitly unassessed native-rule cells and 918 automated static scorecards. No human review or lab maturity was inferred. |
| Static build | A fresh eight-file workbench build succeeded after removing the prior ignored build directory. |
| Real-browser workbench | 26 Chromium checks passed in the delegated isolated run: clean console/network, accessibility tree, skip/focus behavior, light/dark/high-contrast action contrast, 44 px touch targets, reduced motion, empty/download flows, 320/768/1024/1440 layouts and 200% text. Desktop and mobile screenshots were visually inspected. |
| Security | Codex Security scan `4745032c-8b30-4540-8337-831913f7976c` found three Medium and three Low issues in immutable revision `343103d4a3f615969f29122678317a634d5983cf`; no Critical or High issue was reported. All six received code and regression fixes. Complete zero-finding diff reviews then covered the 0.4 changes in contiguous ranges: `c3d5048b-f033-4114-879b-04a8d5b92e2f`, `624e59e8-c7c8-45ba-9ea6-4b4db7aebf1d`, `38aba521-dfb3-405d-899e-3938f15fe2a8`, `80114560-87d6-40e4-b965-bedfbff6462e` and final scan `b9655d59-de04-4118-8806-3a866c11250a`. The last scan reviewed all 12 authoritative changed paths despite a two-row generated inventory. These local reviews do not replace the blocking hosted container scan or guarantee absence of vulnerabilities. |
| Remaining browser evidence | Firefox, WebKit, manual VoiceOver/NVDA, an independent WCAG 2.2 AA audit and field Core Web Vitals remain release gates rather than completed claims. |

## Current prompt-quality update — 0.3.0.dev3

Observed locally on 2026-09-08 (Europe/Helsinki). The
[semantic review](prompt-quality-review.md) examined 30 risk-stratified prompts
and the shared composer; it was not manual semantic evaluation of all 918
records. The [external comparison](external-detection-review.md) used public
descriptions only, not registration-gated rule code. No external rules were
imported. The original v0.2.0 archive remains unavailable.

| Check | Actual result |
| --- | --- |
| Test-first regressions | The initial 12 new contract tests failed before implementation and passed afterward. The subsequent corroboration test also failed before its clarification and passed afterward: 13 new tests total. |
| Full Node suite | 91 tests passed, zero failures or skips. Includes CLI/export boundaries and the exhaustive 22,032-composition matrix; those compositions are not additional test cases or model evaluations. |
| Source and generated integrity | Read-only regeneration verification passed for all 918 TXT prompts and coverage evidence. Raw sources, source manifest, catalog and complete procedure JSONL remained byte-identical to the preceding committed version. The 697 Enterprise, 124 Mobile and 97 ICS records, 18,885 procedure relationships and 2,053 analytics are unchanged. |
| Foundation tests and checks | All 14 Python tests passed; required-file/version and selected credential/artifact checks passed. |
| Syntax and tooling | JavaScript syntax, Ruff lint/format and pre-commit configuration validation passed. Root/QA dependency versions were unchanged; locked optional QA installation reported zero known vulnerabilities. |
| Static build | A fresh verified eight-file build succeeded. No backend, external model call or new runtime dependency was added. |
| Real-browser integration | All 22 checks passed against the final built dev3 site using isolated Chrome: filtering, source context, modes, draft handling, inert input, copy denial, exact TXT/JSONL downloads, keyboard/dialog behavior, reload clearing and direct local-file launch. |
| Visual and responsive review | Final desktop and mobile screenshots were visually inspected. Automated checks found no horizontal overflow at 320, 768, 1024 or 1440 pixels or 200% text scaling; reduced-motion checks passed. |
| Browser network/errors | No unexpected external requests, console warnings/errors or page errors in the tested HTTP flows. |
| Secret scan | Maintained Gitleaks 8.30.1 directory scan, default rules with full redaction and a 128 MB per-file ceiling, scanned approximately 135.45 MB with no leaks reported. This is a directory result, not proof about unknown secret formats or all Git history. |
| Independent review | Domain and shared-contract reviews approved the bounded composer change and its tests. A final separate review approved the corroboration clarification, its regression and the external-source limitations. |

Local tools: Node.js 24.13.0, Python 3.13.7, Ruff 0.16.4 and Playwright 1.62.1
with an isolated installed Chrome. Task-local caches and test output are excluded
from publication. The dev3 browser report and screenshots remain available in
Git history and their original delivery archives. Shared evidence paths have
since advanced; see the current verification record above for their scope.

These checks establish the reported structural behavior, not detection
effectiveness, model compliance, product compatibility, complete accessibility
or absence of vulnerabilities. The prior immutable Codex Security audit below
does **not** cover the changed dev3 composer and regenerated prompts. Hosted
outcomes are recorded separately from local checks.

## Dev3 hosted publication

Observed on 2026-09-08 (Europe/Helsinki), at the owner-approved repository and
demo destination. These hosted checks are separate from the older offline audit.

| Item | Observed result |
| --- | --- |
| Reviewed update | Published to `main` as [`bf113bd9c62c94103470bd0277b4044ab8cba1b1`](https://github.com/samran2/Prompt-as-Detection-Library/commit/bf113bd9c62c94103470bd0277b4044ab8cba1b1). |
| Repository CI | [Run 34167768740](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34167768740) succeeded in all five jobs, including the built-site browser checks and Python 3.11–3.14 foundation checks. |
| CodeQL | [Run 34167768534](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34167768534) succeeded. The open code-scanning alert API returned an empty list after this run; no alerts were dismissed or suppressed. |
| Repository discovery | A real browser confirmed the prominent **Try it in your browser / Open the live demo** link, dev3 version and both review-guide links on the public repository homepage. |
| Pages deployment | [Run 34167896352](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34167896352) succeeded through checks, build and deployment on the same reviewed `bf113bd9c62c94103470bd0277b4044ab8cba1b1` commit, deliberately dispatched with `publish_demo: true` after CI and CodeQL passed. |
| Live browser | The [public workbench](https://samran2.github.io/Prompt-as-Detection-Library/) showed dev3 and 918 records. Confirmed PowerShell search, Hunt/Sigma formatting, readiness/corroboration clauses, analytic references, source panel, ICS offline validation, Mobile collection prerequisites, and page 19 with 18 records. No console warnings/errors or horizontal overflow at the observed 837-pixel viewport. |
| Live exports | TXT and filtered JSONL actions were exercised; the app reported a one-record JSONL export. Hosted downloaded-file bytes were not independently inspected. Exact downloaded bytes were checked by the local and hosted-loopback browser suites. |
| Hosted asset integrity | Independent verification found all seven content assets returned HTTPS 200 with expected MIME types and exact bytes/SHA-256 matching the reviewed commit and local sources. Both license notices remained intact. `.nojekyll` returned 404 and was treated separately as a publishing marker. |

Pages emitted nonblocking Node.js 20 deprecation warnings for the pinned
deployment action and the upload action's nested artifact action; GitHub ran
them under Node.js 24 and all jobs succeeded. These workflow warnings are not
browser console errors. The subsequent publication-evidence documentation commit
does not change the seven deployed content assets and requires no new deployment.

## Historical independent full library — 0.3.0.dev2

Current source and output scope is described in
[provenance](source-provenance.md) and [coverage](../library/coverage.json).
This is a new implementation snapshot. Earlier sample/foundation test and
security-review results below do not transfer to its generator, CLI, full
catalog or updated browser workbench.

The documentation/build slice has run eight static-builder boundary tests on
Node.js 24.13.0: all passed. The new larger-catalog regression failed under the
old 2 MiB limit before the catalog-only 16 MiB allowance was implemented.
The suite also checks the unchanged limits for other public assets, exact file
allowlisting, literal bytes, symlink/binary/credential rejection and overwrite
refusal. This does not establish full-library or detection validation.

Additional checks completed locally for the documentation/build integration:

| Check | Actual result |
| --- | --- |
| `npm run library:verify` | Passed: 918 technique prompts and 18,885 documented procedure relationships; expected generated bytes matched. |
| `npm run check` | Passed JavaScript syntax checks for core, catalog, UI, generator, CLI and static builder. |
| `npm run library:help` | Passed; documented Node CLI help is available. |
| Root and QA metadata | Package names and all dev2 version spellings agree. |
| Local Markdown links | 42 relative file links resolved. |
| Workflow YAML parsing | All four workflows parsed successfully with Ruby's YAML parser; this is local syntax validation, not hosted execution. |
| Foundation checker | Passed required-file/version and selected text-pattern checks. |
| Optional QA dependency audit | `npm audit --prefix qa --audit-level=high` reported zero vulnerabilities on 2026-09-07. The first attempt lacked network resolution; the network-enabled retry succeeded. No dependency versions changed. |

Final integration checks used macOS, Node.js 24.13.0, Python 3.13.7,
Ruff 0.16.4, Playwright 1.62.1 and an isolated Chrome 152.0.7977.82:

| Check | Actual result |
| --- | --- |
| Full Node suite | 77 tests passed, no failures or skipped tests. Includes 13 generator, 13 independent coverage, 14 CLI and 8 static-builder tests. |
| Foundation regression suite | 14 tests passed. This tests repository tooling, not the unavailable original application. |
| Independent source oracle | Exact 918 active source/catalog/text ID sets, 378 parents, 540 subtechniques, 18,885 complete procedures, 918 strategies and 2,053 linked analytics matched. All 248 historical exclusions and 13 unlinked analytics reconciled. |
| Prompt matrix | All 22,032 technique/mode/target compositions checked for distinct, complete, literal, traceable draft output. This matrix is exercised within the Node suite, not 22,032 extra test cases. |
| Generated output integrity | All 920 catalog/procedure/prompt file hashes and byte counts matched coverage evidence. Read-only verification also checked coverage.json itself. Source and composer hashes matched. |
| Static build | Fresh verified eight-file build passed. The 8,310,689-byte catalog remained under its 16 MiB cap. Public assets matched source bytes. |
| Real-browser integration | 22 checks passed against the built site under /Prompt-as-Detection-Library/: pagination, domains/filters, full source guidance, modes, draft/context handling, inert markup, copy denial, TXT and JSONL downloads, keyboard tabs/dialog and reload clearing. |
| Responsive review | No horizontal overflow at 320, 768, 1024 or 1440 pixels or with 200% text scaling; reduced-motion emulation passed. Desktop and mobile screenshots were visually inspected. |
| Browser network/errors | No unexpected external requests, HTTP-page console warnings/errors or page errors during the tested flows. Direct local-file launch also worked. |
| Python lint/format | Passed. Immutable upstream raw files are excluded from formatting only; source integrity and credential-pattern checks still inspect them. |
| Hook configuration | pre-commit 4.6.2 validation passed in a task-local tool environment; dependency consistency passed. Hooks were not installed into a Git repository. |
| Final workflow YAML | All four workflows parsed after aligning CI with the built-site repository prefix. Hosted execution is not claimed. |
| Focused independent code review | Reviewed generator, core and static builder trust boundaries. Found and fixed Windows drive/UNC root duplication; three path regressions added. No Windows OS run or filesystem-race simulation was performed. |

The browser report and desktop/mobile screenshots at that historical revision
describe this full-library build, not the earlier sample. The ZIP is paired
with a SHA-256 file and a delivery verification manifest recording exact archive
membership, file hashes, byte comparisons and integrity checks. Local QA tools,
caches, Git history, private work and dist are not part of that repository ZIP.

The old sample test's mandatory trailing URL slash and the browser test's
unbounded result-count assumption were corrected against actual pinned source
and pagination behavior. Source URLs and records were not altered to fit tests.
The default sandbox blocked local browser/server launch; scoped local-test
permission allowed the successful isolated run.

### Publication review — 2026-09-08 (Europe/Helsinki)

- New standard Codex Security scan: `3c7390d6-d292-4985-bf83-88443b9b2db7`,
  completed with zero reportable findings. Target was the immutable 991-file
  full-library snapshot; its snapshot digest was
  `codex-security-snapshot/v1:sha256:64c9aec6738eee22ced24767c5aa33da5e1d1495189b3dc623cfff54f24ec001`.
- Independent baseline and architecture reviews, focused publication-pipeline
  investigation and parent validation fully reviewed 58 application, tooling,
  workflow, test, policy and documentation files. All 169 threat-model source
  citations resolved. Bulk generated/vendored narratives were not individually
  manually security-reviewed; their generators and literal consumers were.
- The audit was offline and did not execute application code. External action
  implementations, live hosting, downstream models/detections, Windows ACLs and
  hostile shared-directory race guarantees were not established.
- Separate publication preflight verified all six workflow action SHA pins
  against official upstream tag references. QA lockfile advisory review reported
  zero vulnerabilities; it used package-lock-only and disabled install scripts.
- Maintained Gitleaks 8.30.1 directory scan passed with no leaks, full redaction,
  default rules and a 128 MB per-file ceiling. The official Darwin arm64 archive
  digest matched the official release checksum and asset metadata. No pre-existing
  Git history existed in the publication copy. Unknown secret formats remain
  outside any scanner's guarantee.
- The publication copy added the approved MIT project-code license, licensing
  metadata and documentation. Full MITRE and project MIT notices are included in
  the existing public notice file. Runtime, generated library/source bytes
  and the original four workflows remain unchanged from the audited snapshot.
  The later `.github/workflows/codeql.yml` addition and test-fixture correction
  are outside that immutable audit; their verification is recorded separately below.
- Publication-copy recheck: all 77 Node tests and 14 Python foundation tests
  passed again, as did generated-library verification, JavaScript syntax,
  foundation checks and Ruff lint/format. A fresh eight-file static build matched
  its demo sources, including both complete license notices.

No model or detection-platform validation, screen-reader audit, complete WCAG
audit or absence-of-vulnerabilities guarantee is claimed. Earlier sample audits
remain historical and were not used as approval for this implementation.

### Hosted publication status

Observed on 2026-09-08 (Europe/Helsinki). The owner approved the public repository
and public demo. Repository setup and hosted execution are separate from the
earlier offline audit.

| Item | Observed result |
| --- | --- |
| Full-library push | Succeeded to public [samran2/Prompt-as-Detection-Library](https://github.com/samran2/Prompt-as-Detection-Library), `main` commit [`225812b9367931e75736908187b8eb854e047374`](https://github.com/samran2/Prompt-as-Detection-Library/commit/225812b9367931e75736908187b8eb854e047374). |
| Initial Repository CI | [Run 34164977469](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34164977469) succeeded in all five jobs, including Python 3.11–3.14 and browser checks. |
| Initial CodeQL | [Run 34164976981](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34164976981) succeeded in all three language jobs but reported alert 1, `js/double-escaping`, in `tests/ui_state.test.cjs`. Successful analysis does not mean no alerts. |
| Test-fixture correction | Static triage located repeated HTML-entity decoding in a test-only fake DOM parser; it is absent from the runtime, CLI and eight-file demo. Decoded values remain fake text. A focused regression failed before the correction; all nine focused tests and the full 78-test Node suite passed afterward. Independent review approved the bounded change, published as [`441053ebc19f3fae136f84543137f64fb2b23141`](https://github.com/samran2/Prompt-as-Detection-Library/commit/441053ebc19f3fae136f84543137f64fb2b23141). |
| Correction Repository CI | [Run 34165241762](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34165241762) succeeded on the correction commit. |
| Correction CodeQL | [Run 34165241593](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34165241593) succeeded in all three jobs. The open-alert API returned an empty list; alert 1 changed to `fixed` automatically at `2026-09-07T22:03:01Z`, with no dismissal or suppression. |
| Private vulnerability reporting | Enabled and verified on the public repository. |
| Security policy history | The GitHub initialization template history was retained while preserving the reviewed substantive root policy; no new exclusions or accepted risks were introduced. |
| Pages configuration | Workflow source, HTTPS enforced, and the `github-pages` environment restricted to `main`. No environment reviewer is configured. |
| Pages deployment | [Run 34165337041](https://github.com/samran2/Prompt-as-Detection-Library/actions/runs/34165337041) succeeded through checks, build and deployment on `441053ebc19f3fae136f84543137f64fb2b23141`, dispatched with `publish_demo: true`. The [public workbench](https://samran2.github.io/Prompt-as-Detection-Library/) loaded successfully in a real browser. |
| Live browser verification | Confirmed 918 records; exact PowerShell search `T1059.001`; Hunt/Sigma composition and source panel; Mobile 124 and ICS 97; last page 19 of 19 with 18 records. Desktop was visually reviewed; the 390-pixel mobile view had no horizontal overflow. No console warnings or errors were observed. |
| Hosted exports | The app reported a TXT request and a one-record JSONL export. The native browser automation download-event hook timed out, so hosted downloaded-file bytes were not validated. The existing 22 loopback browser checks, including download validation, passed in CI. |
| Hosted asset integrity | All seven content assets returned HTTPS 200 with expected MIME types and SHA-256 values matching the reviewed source. `.nojekyll` returned 404; it is a publishing marker rather than an interactive asset. |

The Pages workflow emitted a nonblocking Node.js 20 deprecation warning from
the upstream upload-pages-artifact action's nested upload-artifact action; the
runner automatically used Node.js 24. Action pins were retained. This workflow
warning is separate from the live browser's clean console result.

## Historical static demo 0.3.0-dev.1

This section covers the newly built 12-record sample, not the original application.
Local checks used macOS, Node.js 24.13.0, Python 3.13.7, Playwright 1.62.1 and
an isolated installed Chrome. The machine ran out of disk space during an early
QA dependency-lock operation; only the task-created, reinstallable foundation
tool environment was removed. Tests failing solely from unavailable temporary
storage were rerun successfully after that cleanup.

- 17 Node tests: filtering, catalog IDs, literal input, invalid options, JSONL,
  all 288 composition combinations, and five static-builder boundary tests.
- 20 real-browser checks: search/empty state, domains/filters, modes/targets,
  edited-draft preservation, explicitly applied context, inert markup, clipboard
  denial, exact text download, filtered JSONL, keyboard tabs/dialog, reload clearing,
  widths 320/768/1024/1440, 200% text scaling, reduced motion, no unexpected
  requests/HTTP-page console errors, and local-file launch.
- 14 foundation regression tests rerun. Python lint and formatting passed before
  removing the temporary tool environment; Python source was not modified afterward.
- Independent read-only review found no blocking issues in the static demo and
  builder. Context-application clarity and keyboard panel access were improved.
- The locked optional browser-QA dependency tree returned zero reported
  vulnerabilities from `npm audit` on 2026-09-07. The browser runtime has no npm
  dependencies. This advisory lookup is not proof of absence of vulnerabilities.

The historical browser report and desktop/mobile screenshots remain in the
separate sample delivery. Files at docs/browser-report.json and
docs/screenshots/desktop.png and mobile.png have now been replaced by actual
full-library browser renders. Neither version is an AI-generated concept image.
JavaScript checks are syntax and behavior checks, not a comprehensive style lint.
No full WCAG/screen-reader audit, cross-browser certification, model evaluation,
detection-platform validation, hosted Pages run or original application test was
performed. The earlier Codex Security scan covered the 29-file foundation only;
it is **not** a security approval for this new demo. Limited credential signature
checks and review do not replace a maintained secret scanner before publication.

## Historical foundation 0.3.0.dev0 verification

The remainder records the previously delivered 29-file foundation, before this
demo was added. Its statements about absent UI apply to that earlier artifact.

## Scope

This record covers the repository foundation only. The original v0.2.0 archive
was unavailable. No application code, ATT&CK data, prompts, browser UI, or original
tests are included or verified in this package. The requested complete project
continuation remains unfinished.

## Checks performed

Local environment: macOS, Python 3.13.7, an isolated development environment,
Ruff 0.16.4 and pre-commit 4.6.2. Dependency installation used binary wheels.

| Check | Result |
| --- | --- |
| Foundation checker unit tests | 14 passed. |
| New tracked-file gate regression tests | 5 failed before implementation and passed afterward, included in the 14 above. |
| Required foundation files and VERSION | Passed. |
| Selected credential patterns and local artifact checks | No findings in the scanned foundation files. |
| Python lint and formatting | Passed. |
| pre-commit configuration validation | Passed, with cache directed to a task-local directory. |
| Dependency consistency (`pip check`) | No broken requirements found; this does not check vulnerability advisories. |
| YAML parsing and workflow structure checks | Passed for both workflows and the hook configuration. |
| Local Markdown links | 23 existing cross-file links checked and resolved before this report was added. |
| Independent review | One archive-file selection issue found and corrected; focused re-review confirmed resolution. |
| Foundation delivery ZIP | 29 files checked against the source folder byte for byte; ZIP integrity passed; no Git history, virtual environment, or cache directories included. |

The tracked-file gate was exercised in temporary Git repositories. No Git
repository was initialized in the delivered foundation. The archive workflow
now rejects excluded tracked paths and symlinks before packaging and uploads
only its newly generated ZIP and checksum from a fresh temporary directory.

The secret checker covers selected private-key, GitHub-token, OpenAI-project-key,
and AWS-access-key patterns. It does not scan excluded directories, binary or
non-UTF-8 content, or Git history; the tracked-file gate rejects excluded paths
and symlinks rather than scanning their contents. This is not a comprehensive
credential audit.

## Not performed

- Original application tests, CLI compatibility, bulk exports, and response evaluation.
- ATT&CK 19.2 source identity, exact technique coverage, prompt quality, or procedure preservation.
- Browser, accessibility, responsive-layout, or runtime performance checks.
- Wheel/source package builds or clean application installations; package metadata is deferred.
- Tests on Python versions other than 3.13.7 or other operating systems.
- GitHub-hosted CI execution, branch protection, or an actual release workflow run.
- A complete dependency vulnerability audit or external secret-scanner run.
- License selection, Git initialization, committing, remote creation, or publication.

These remain integration/release tasks in ROADMAP.md and docs/publishing.md.
