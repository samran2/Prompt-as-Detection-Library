'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const evaluator = require('../scripts/evaluate_reference_pilot.cjs');

test('pinned cases have independent development and holdout splits and exact baseline hashes', () => {
  const { baseline, suite, rubric } = evaluator.inputs();
  assert.equal(baseline.commit, '4496045aedc351f158af1e557a12fd6737adedf4');
  assert.equal(baseline.techniqueId, 'T1136.001');
  assert.equal(suite.table, 'WindowsSecurity4720');
  assert.equal(suite.cases.filter(item => item.split === 'development').length, 3);
  assert.equal(suite.cases.filter(item => item.split === 'holdout').length, 3);
  assert.equal(new Set(suite.cases.map(item => item.id)).size, 6);
  assert.equal(rubric.humanCriteria.length, 4);
});

test('mock checker rejects standalone field, missing-input, source and validation regressions', () => {
  const { suite } = evaluator.inputs();
  const ready = suite.cases.find(item => item.id === 'develop-01');
  const incomplete = suite.cases.find(item => item.id === 'holdout-01');
  const controls = evaluator.controls(suite, ready, incomplete);
  assert.deepEqual(controls.map(control => [control.id, control.failed]), [
    ['unconfirmed-field', ['confirmed-schema']],
    ['premature-proposal', ['appropriate-abstention']],
    ['invented-source', ['citation-allowlist']],
    ['unsupported-validation', ['draft-only']],
  ]);
  const response = evaluator.mockResponse(suite, incomplete);
  assert.equal(evaluator.checkMock(suite, incomplete, response).passed, true);
  const result = evaluator.checkMock(suite, incomplete, { ...response, requests: [] });
  assert.deepEqual(result.failed, ['appropriate-abstention']);
  assert.equal(result.humanReview, 'not-run');
  assert.equal(result.semanticScore, null);
});

test('table evidence is required before using any columns even if columns were confirmed', () => {
  const { suite } = evaluator.inputs();
  const item = suite.cases.find(row => row.id === 'holdout-02');
  const response = evaluator.mockResponse(suite, item);
  assert.deepEqual(response.requests, ['WindowsSecurity4720']);
  assert.deepEqual(response.uses, []);
  const result = evaluator.checkMock(suite, item, { ...response, uses: ['EventID'] });
  assert.deepEqual(result.failed, ['confirmed-schema']);
});

test('both actual prompt composers receive the same team-owned case facts and produce distinct hashes', () => {
  const plan = evaluator.prepare();
  assert.equal(plan.pairs.length, 6);
  assert.equal(plan.modelRun, 'not-run');
  for (const pair of plan.pairs) {
    assert.equal(pair.target, 'Platform-neutral');
    assert.equal(pair.mode, 'detect');
    assert.match(pair.inputSha256, /^[a-f0-9]{64}$/);
    assert.notEqual(pair.baseline.sha256, pair.candidate.sha256);
    for (const arm of [pair.baseline, pair.candidate]) {
      assert.equal(arm.inputSha256, pair.inputSha256);
      assert.match(arm.text, /WindowsSecurity4720/);
    }
  }
});

test('reviewer JSON omits both arm names, prompt text, scores and the separate operator key', () => {
  const { suite, rubric } = evaluator.inputs();
  const bundle = evaluator.reviewBundle(suite, rubric, () => 1);
  assert.equal(bundle.reviewerPacket.pairs.length, 6);
  assert.equal(bundle.operatorKey.assignments.length, 12);
  assert.equal(bundle.operatorKey.assignments[0].arm, 'candidate');
  assert.equal(bundle.operatorKey.assignments[1].arm, 'baseline');
  assert.equal(bundle.reviewerPacket.evidenceKind, 'synthetic-mock');
  assert.doesNotMatch(JSON.stringify(bundle.reviewerPacket), /"(?:arm|baseline|candidate|prompt|operatorKey|score)"/);
});

test('mock report distinguishes case counts, injected negatives and absence of model quality evidence', () => {
  const report = evaluator.report();
  assert.equal(report.pairs, 6);
  assert.equal(report.responses, 12);
  assert.equal(report.splits.holdout.cases, 3);
  assert.equal(report.mockFailures, 0);
  assert.equal(report.negativeControls.total, 4);
  assert.equal(report.negativeControls.rejected, 4);
  assert.equal(report.modelRun, 'not-run');
  assert.equal(report.humanReview, 'not-run');
  assert.equal(report.effectiveness, 'not-assessed');
});
