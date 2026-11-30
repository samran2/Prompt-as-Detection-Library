const test = require('node:test');
const assert = require('node:assert/strict');
const goal = require('../demo/detection-goal.js');
const core = require('../demo/core.js');
const catalog = [...require('../demo/catalog.js'), ...require('../demo/atlas-catalog.js')];

test('local intent finds the target technique and request type for public English and Finnish scenarios', () => {
  for (const [text, id, mode, target] of [
    ['Haluan havaita paikallisen käyttäjätilin luonnin Sentinelissä', 'T1136.001', 'detect', 'Sentinel KQL'],
    ['Detect local user account creation in Microsoft Sentinel', 'T1136.001', 'detect', 'Sentinel KQL'],
    ['I want to detect the creation of local Windows user accounts in Microsoft Sentinel', 'T1136.001', 'detect', 'Sentinel KQL'],
    ['Hunt PowerShell execution in Splunk', 'T1059.001', 'hunt', 'Splunk SPL'],
    ['Please investigate suspicious PowerShell commands executed in Defender XDR', 'T1059.001', 'triage', 'Defender XDR'],
    ['Testaa ohjaimen ohjelman siirto', 'T0843', 'validate', 'Platform-neutral'],
    ['Test how we detect controller program downloads', 'T0843', 'validate', 'Platform-neutral'],
    ['Triage prompt injection from a retrieved document', 'AML.T0051.001', 'triage', 'Platform-neutral'],
    ['Investigate signs of an indirect prompt injection from a retrieved document', 'AML.T0051.001', 'triage', 'Platform-neutral'],
  ]) {
    const result = goal.suggest(text, catalog);
    assert.equal(result.matches[0], id);
    assert.equal(result.mode, mode);
    assert.equal(result.target, target);
    assert.equal(result.ambiguousTarget, false);
    assert.ok(result.matches.length <= 3);
    assert.ok(result.matches.every(match => catalog.some(record => record.id === match)));
    const draft = core.composePrompt(catalog.find(record => record.id === id), { mode, target });
    assert.match(draft, /DRAFT/);
  }
});

test('exact IDs take precedence, unknown explicit IDs stay unresolved, and alternatives are bounded', () => {
  assert.deepEqual(goal.suggest('Validate t0843 with PowerShell notes.', catalog).matches, ['T0843']);
  assert.deepEqual(goal.suggest('T9999 with PowerShell notes.', catalog).matches, []);
  assert.deepEqual(goal.suggest('AML.T0051.001 and T0843 and T0843', catalog).matches, ['AML.T0051.001', 'T0843']);
  assert.deepEqual(goal.suggest('T0843 T1001 T1003 T1078', catalog).matches, ['T0843', 'T1001', 'T1003']);
});

test('conflicting products and unspecified KQL stay platform-neutral for explicit user selection', () => {
  assert.deepEqual(goal.suggest('Hunt T1059.001 in Sentinel KQL and Defender XDR', catalog), {
    mode: 'hunt', target: 'Platform-neutral', matches: ['T1059.001'], ambiguousTarget: true, allowProfileTarget: false,
  });
  assert.deepEqual(goal.suggest('T1136.001 with KQL', catalog), {
    mode: 'detect', target: 'Platform-neutral', matches: ['T1136.001'], ambiguousTarget: true, allowProfileTarget: false,
  });
  assert.equal(goal.suggest('T1001', catalog).allowProfileTarget, true);
  assert.equal(goal.suggest('T1001 with platform-neutral output', catalog).allowProfileTarget, false);
  assert.equal(goal.suggest('T1001 with Defender XDR', catalog).target, 'Defender XDR');
  assert.equal(goal.suggest('T1001 with Sigma YAML', catalog).target, 'Sigma');
  assert.equal(goal.suggest('T1001 with Panther Python', catalog).target, 'Panther Python');
});

test('blank, oversized, and unrelated text cannot fabricate a recommendation or enter returned metadata', () => {
  assert.equal(goal.suggest(' ', catalog), null);
  assert.equal(goal.suggest('x'.repeat(goal.MAX_GOAL_LENGTH + 1), catalog), null);
  assert.deepEqual(goal.suggest('zxunrelatedstring aardvark', catalog).matches, []);
  assert.deepEqual(goal.suggest('Sentinel', catalog).matches, []);
  const result = goal.suggest('T1001 SYNTHETIC_PRIVATE_CONTEXT', catalog);
  assert.doesNotMatch(JSON.stringify(result), /SYNTHETIC_PRIVATE_CONTEXT/);
});
