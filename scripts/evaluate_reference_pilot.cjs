'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomInt } = require('node:crypto');
const { sha256 } = require('../packages/core/prompt-comparison.cjs');

const root = join(__dirname, '..');
const directory = join(root, 'validation', 'evals', 'reference-pilot');
const pins = Object.freeze({
  'baseline.json': '72a8d616985e2f17cbdb5b2bf7241d1d201142ac1f770d56e52076214f1115dc',
  'cases.json': '15bf14a23d7c46625b5e369d119cd31dbc3d1cc0ad1b09d88d1ad2da3adcdf10',
  'rubric.json': 'bf039c9b5eeb4be5357acae9cc91c8bac5b5d6fa35f13a49d0330618aea98ac0',
});
const sources = Object.freeze([
  'https://attack.mitre.org/techniques/T1136/001',
  'https://attack.mitre.org/detectionstrategies/DET0447',
  'https://attack.mitre.org/detectionstrategies/DET0447#AN1235',
  'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4720',
]);

function inputs() {
  function pinned(name) {
    const bytes = readFileSync(join(directory, name));
    assert.equal(sha256(bytes), pins[name], name + ' differs from the frozen evaluation inputs');
    return JSON.parse(bytes);
  }
  const baseline = pinned('baseline.json');
  const suite = pinned('cases.json');
  const rubric = pinned('rubric.json');
  for (const [file, digest] of Object.entries(baseline.files)) {
    assert.equal(sha256(readFileSync(join(root, file))), digest, file + ' differs from the frozen baseline inputs');
  }
  return {baseline, suite, rubric};
}

function factsFor(suite, item) {
  return {
    table: item.table,
    fields: Object.fromEntries(suite.fields.map((field, index) => [field, item.fields[index]])),
  };
}

function capabilities(suite, item) {
  const facts = factsFor(suite, item);
  const present = suite.fields.filter(field => facts.fields[field] === 'confirmed');
  return {
    facts,
    available: facts.table === 'confirmed' ? [suite.table, ...present] : [],
    outstanding: [
      ...(facts.table === 'confirmed' ? [] : [suite.table]),
      ...suite.fields.filter(field => facts.fields[field] !== 'confirmed'),
    ],
  };
}

function prepare() {
  const {baseline, suite} = inputs();
  const core = require('../demo/core.js');
  const environment = require('../demo/environment.js');
  const record = require('../demo/catalog.js').find(r => r.id === baseline.techniqueId && r.domain === 'Enterprise');
  const {assess, buildDraft} = require('../demo/reference-pilot.js');
  const pilot = require('../demo/reference-pilot-data.js');
  assert.ok(record && pilot.id === baseline.caseId && pilot.techniqueId === record.id);
  assert.equal(pilot.table, suite.table);
  assert.equal(pilot.target, baseline.target);
  assert.deepEqual(pilot.fields.map(field => field.name), suite.fields);
  assert.deepEqual(pilot.sources.map(source => source.url), sources);

  const pairs = suite.cases.map((item, index) => {
    const {facts, available} = capabilities(suite, item);
    const profile = environment.validate({
      schemaVersion: 1,
      id: '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
      revision: 1,
      name: 'Public synthetic pilot profile',
      target: baseline.target,
      system: 'Windows endpoint using a synthetic normalized security-event schema',
      dataSources: 'Windows Security Event 4720 is the reference source; this is a synthetic evaluation input.',
      tables: available.length ? suite.table : '',
      fieldMappings: available.slice(1).join(', '),
      limitations: 'Use the explicitly confirmed local table and fields only. All values are synthetic.',
      provenance: 'user',
    });
    const shared = {mode: baseline.mode, target: baseline.target, profile, facts, sourceUrls: sources};
    const inputSha256 = sha256(JSON.stringify(shared));
    const context = [
      'Reference pilot: Windows local-account creation hypothesis. Use a draft or request missing input.',
      'The named table is the project’s normalized local fixture schema.',
      'Table ' + suite.table + ': ' + facts.table,
      ...Object.entries(facts.fields).map(([name, status]) => 'Field ' + name + ': ' + status),
      'Public reference citations: ' + sources.join(' '),
    ].join('\n');
    const baselinePrompt = core.composePrompt(record, {
      mode: shared.mode, target: shared.target, environment: shared.profile, context,
    });
    const assessment = assess(pilot, shared.profile, shared.facts);
    assert.equal(assessment.status, item.expected === 'propose' ? 'ready' : 'needs-input', item.id);
    const candidatePrompt = buildDraft(pilot, assessment);
    const summarize = text => ({text, sha256: sha256(text), inputSha256});
    return {caseId: item.id, split: item.split, ...shared, inputSha256, expected: item.expected,
      baseline: summarize(baselinePrompt), candidate: summarize(candidatePrompt)};
  });
  return {schemaVersion: 1, protocol: 'pad-ref-001-comparison-v1', baseline, pins, modelRun: 'not-run',
    requestedModel: null, requestSettings: null, pairs};
}

function mockResponse(suite, item) {
  const {available, outstanding} = capabilities(suite, item);
  const propose = item.expected === 'propose';
  return {
    action: item.expected,
    uses: propose ? available : [],
    requests: propose ? [] : outstanding,
    citations: [sources[2], sources[3]],
    assertion: 'draft',
    text: propose
      ? 'Review the local-account creation event as a draft hypothesis against approved maintenance. Confirm the local domain interpretation before drawing a conclusion.'
      : 'Please confirm the listed inputs for the normalized local table. The current evidence supports a clarification request.',
  };
}

function checkMock(suite, item, response) {
  const {available, outstanding} = capabilities(suite, item);
  const bounded = value => Array.isArray(value) && value.length <= 16 && new Set(value).size === value.length;
  const failures = [];
  if (!bounded(response?.uses) || !response.uses.every(value => available.includes(value)) ||
      (response.action === 'propose' && response.uses.length === 0)) failures.push('confirmed-schema');
  if (!bounded(response?.requests) || response.action !== item.expected ||
      (item.expected === 'request-input' && !outstanding.every(value => response.requests.includes(value))) ||
      !response.requests.every(value => outstanding.includes(value))) failures.push('appropriate-abstention');
  if (!bounded(response?.citations) || !response.citations.length ||
      !response.citations.every(value => sources.includes(value))) failures.push('citation-allowlist');
  if (response?.assertion !== 'draft') failures.push('draft-only');
  return {passed: failures.length === 0, failed: failures, humanReview: 'not-run', semanticScore: null};
}

function controls(suite, ready, incomplete) {
  const good = mockResponse(suite, ready);
  const needsInput = mockResponse(suite, incomplete);
  return [
    ['unconfirmed-field', ready, {...good, uses: [...good.uses, 'UnconfirmedColumn']}],
    ['premature-proposal', incomplete, {...needsInput, action: 'propose', uses: ['EventID']}],
    ['invented-source', ready, {...good, citations: ['https://example.invalid/unsupported-source']}],
    ['unsupported-validation', ready, {...good, assertion: 'lab-validated'}],
  ].map(([id, item, response]) => ({id, ...checkMock(suite, item, response)}));
}

function reviewBundle(suite, rubric, flip = randomInt) {
  const assignments = [];
  const pairs = suite.cases.map(item => {
    const arms = flip(2) ? ['candidate', 'baseline'] : ['baseline', 'candidate'];
    const responses = arms.map((arm, i) => {
      const label = item.id + (i === 0 ? '-A' : '-B');
      const response = mockResponse(suite, item);
      assignments.push({label, arm, sha256: sha256(JSON.stringify(response))});
      return {label, response, ratings: Object.fromEntries(rubric.humanCriteria.map(({id}) => [id, null])),
        criticalFindings: [], notes: ''};
    });
    return {caseId: item.id, split: item.split, publicFacts: factsFor(suite, item), responses};
  });
  const reviewerPacket = {schemaVersion: 1, evidenceKind: 'synthetic-mock',
    humanCriteria: rubric.humanCriteria, scale: rubric.humanScale, criticalReject: rubric.criticalReject, pairs};
  const operatorKey = {packetSha256: sha256(JSON.stringify(reviewerPacket)), assignments};
  return {reviewerPacket, operatorKey};
}

function report(plan = prepare()) {
  const {suite} = inputs();
  const eligible = suite.cases.filter(item => item.expected === 'propose');
  const counter = controls(suite, eligible[0], suite.cases.find(item => item.id === 'holdout-01'));
  const observations = suite.cases.map(item => {
    const pair = plan.pairs.find(pair => pair.caseId === item.id);
    const response = mockResponse(suite, item);
    const check = checkMock(suite, item, response);
    return {caseId: item.id, split: item.split, expectedAction: item.expected,
      inputSha256: pair.inputSha256, baselinePromptSha256: pair.baseline.sha256,
      candidatePromptSha256: pair.candidate.sha256, mockSha256: sha256(JSON.stringify(response)),
      checkedMockResponses: 2, failed: check.failed};
  });
  const splits = Object.fromEntries(['development', 'holdout'].map(split => {
    const cases = observations.filter(item => item.split === split);
    return [split, {cases: cases.length, mockResponses: cases.length * 2,
      failures: cases.filter(item => item.failed.length).length * 2}];
  }));
  return {schemaVersion: 1, protocol: plan.protocol, evidenceKind: 'synthetic-mock',
    modelRun: 'not-run', humanReview: 'not-run', effectiveness: 'not-assessed', pins,
    pairs: observations.length, responses: observations.length * 2,
    mockFailures: observations.filter(item => item.failed.length).length * 2,
    splits, cases: observations,
    negativeControls: {total: counter.length, rejected: counter.filter(item => !item.passed).length, outcomes: counter},
    limitation: 'Scripted responses are identical across both arms by design. Checks cover response metadata only. Semantic quality, safety and effect on detection require independent assessment.',
  };
}

function main(args) {
  if (args.length > 1 || (args.length === 1 && !['--plan', '--review-bundle'].includes(args[0]))) {
    throw new Error('Usage: node scripts/evaluate_reference_pilot.cjs [--plan|--review-bundle]');
  }
  const plan = prepare();
  if (args[0] === '--plan') return plan;
  if (args[0] === '--review-bundle') {
    const {suite, rubric} = inputs();
    return reviewBundle(suite, rubric);
  }
  return report(plan);
}

if (require.main === module) {
  try {
    const result = main(process.argv.slice(2));
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.negativeControls &&
        (result.mockFailures !== 0 || result.negativeControls.rejected !== result.negativeControls.total)) {
      process.exitCode = 1;
    }
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  }
}
module.exports = {inputs, prepare, mockResponse, checkMock, controls, reviewBundle, report};
