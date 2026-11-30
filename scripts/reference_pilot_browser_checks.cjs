'use strict';
// Exercise the pilot through normal Workbench controls on the existing loopback QA page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CASE = 'PAD-REF-001';
const TECHNIQUE = 'T1136.001';
const TABLE = 'WindowsSecurity4720';
const FIELDS = ['EventID', 'Computer', 'TargetDomainName', 'TargetUserName', 'SubjectUserName'];
const PROFILE_NAME = 'Synthetic Windows environment';
const PROFILE_NOTE = 'SYNTHETIC_PILOT_NOTE_NOT_FOR_PROMPT';

async function loadTechnique(page, base) {
  const view = new URL(base);
  view.searchParams.set('technique', TECHNIQUE);
  await page.goto(view.href);
  await page.locator('#prompt').waitFor();
  assert.equal(await page.locator('#technique-id').textContent(), TECHNIQUE);
}

async function createSelectedProfile(page) {
  await page.getByRole('button', { name: 'New profile', exact: true }).click();
  await page.getByLabel('Profile name', { exact: true }).fill(PROFILE_NAME);
  await page.getByLabel('Profile output target', { exact: true }).selectOption('Platform-neutral');
  await page.getByLabel('Operating environment', { exact: true }).fill(PROFILE_NOTE);
  await page.getByLabel('Available data sources', { exact: true }).fill('Synthetic Windows Security event 4720');
  await page.getByLabel('Tables or log types', { exact: true }).fill(TABLE);
  await page.getByLabel('Field mappings', { exact: true }).fill(FIELDS.join('\n'));
  await page.getByLabel('Known gaps and limitations', { exact: true }).fill('Synthetic QA environment.');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await page.locator('#environment-dialog').waitFor({ state: 'hidden' });

  const selected = page.locator('#environment-select');
  const selectedOption = selected.locator('option').filter({ hasText: PROFILE_NAME });
  const profileId = await selectedOption.getAttribute('value');
  assert.ok(profileId);
  await selected.selectOption(profileId);
  return profileId;
}

async function installSyntheticClipboard(page, deny = false) {
  // Only synthetic output goes to this in-page test sink. The OS clipboard is untouched.
  await page.evaluate(denied => {
    globalThis.referencePilotQaCopy = null;
    navigator.clipboard.writeText = async text => {
      if (denied) throw new Error('Synthetic clipboard permission denial');
      globalThis.referencePilotQaCopy = text;
    };
  }, deny);
}

async function expectClipboard(page, expected) {
  await page.waitForFunction(text => globalThis.referencePilotQaCopy === text, expected);
}

async function measureStandardDraft({page, base}) {
  await loadTechnique(page, base);
  await createSelectedProfile(page);
  await installSyntheticClipboard(page);
  let actions = 0;
  await page.getByRole('button', {name: 'Use selected profile', exact: true}).click();
  actions++;
  await page.waitForFunction(note => document.querySelector('#prompt').value.includes(note), PROFILE_NOTE);
  const generic = await page.locator('#prompt').inputValue();
  await page.locator('#copy').click();
  actions++;
  await expectClipboard(page, generic);
  return {
    actions,
    output: 'generic environment-profile draft',
    pilotEvidenceAvailable: await page.locator('#reference-pilot-open').isVisible(),
  };
}

async function referencePilotChecks({page, base, check, output, screenshot}) {
  const dialog = page.locator('#reference-pilot-dialog');
  const open = page.locator('#reference-pilot-open');
  const profile = page.locator('#reference-pilot-profile');
  const readiness = page.locator('#reference-pilot-readiness');
  const evidence = page.locator('#reference-pilot-evidence');
  const draft = page.locator('#reference-pilot-draft');
  const copy = page.locator('#reference-pilot-copy');
  const confirm = page.locator('#reference-pilot-confirm-all');
  const table = page.locator('#reference-pilot-table');
  const field = name => page.locator('#reference-pilot-field-' + name);
  let previous;
  let actions;
  await page.setViewportSize({width: 1440, height: 1000});

  await check('conventional workflow copies a generic profile draft in two actions', async () => {
    previous = await measureStandardDraft({page, base});
    assert.equal(previous.actions, 2);
  });

  await check('reference pilot explains unknown telemetry to a user without a selected profile', async () => {
    await loadTechnique(page, base);
    await open.click();
    await dialog.waitFor();
    assert.equal(await profile.inputValue(), '');
    assert.match(await readiness.textContent(), /profile|environment/i);
    for (const name of FIELDS) assert.equal(await field(name).inputValue(), 'unknown', name);
    assert.equal(await table.inputValue(), 'unknown');
    assert.equal(await confirm.isDisabled(), true);
    await page.locator('#reference-pilot-close').click();
    await dialog.waitFor({state: 'hidden'});
  });

  await check('reference pilot shows evidence, confirms exact telemetry and copies the draft in three actions', async () => {
    const profileId = await createSelectedProfile(page);
    const previousPrompt = await page.locator('#prompt').inputValue();
    await installSyntheticClipboard(page);
    actions = 0;
    await open.click();
    actions++;
    await dialog.waitFor();
    assert.equal(await profile.inputValue(), profileId);
    assert.equal(await table.inputValue(), 'unknown', 'Free-text profile table is not a telemetry confirmation');
    for (const name of FIELDS) assert.equal(await field(name).inputValue(), 'unknown', name);

    const publicEvidence = await evidence.textContent();
    assert.match(publicEvidence, /structur/i);
    assert.match(publicEvidence, /local.*simulat/is);
    assert.match(publicEvidence, /native.*not (?:yet )?run/is);
    assert.match(await dialog.textContent(), /generated/i);
    assert.ok(await evidence.getByRole('link').count() >= 2, 'Pinned ATT&CK and field documentation are reachable');

    await confirm.click();
    actions++;
    assert.equal(await table.inputValue(), 'confirmed');
    for (const name of FIELDS) assert.equal(await field(name).inputValue(), 'confirmed', name);
    assert.match(await readiness.textContent(), /confirmed for drafting/i);
    const text = await draft.inputValue();
    assert.match(text, new RegExp(CASE));
    assert.match(text, new RegExp(TABLE));
    assert.match(text, /draft/i);
    assert.ok(!text.includes(PROFILE_NOTE) && !text.includes(PROFILE_NAME), 'Copied pilot draft excludes private profile prose');
    if (screenshot) await screenshot({path: path.join(output, 'reference-pilot-desktop.png')});
    await copy.click();
    actions++;
    await expectClipboard(page, text);
    assert.equal(actions, 3);
    assert.equal(await page.locator('#prompt').inputValue(), previousPrompt);
    assert.ok(!page.url().includes(PROFILE_NOTE) && !page.url().includes(profileId), 'Profile data stays out of the view URL');
  });

  await check('reference pilot publishes four expected and observed outcomes with their hash bindings', async () => {
    await evidence.locator('summary').click();
    assert.equal(await evidence.locator('li').filter({hasText: /Expected .* Observed/i}).count(), 4);
    const hashes = await evidence.locator('details code').allTextContents();
    assert.ok(hashes.length >= 6 && hashes.every(digest => /^(?:sha256:)?[a-f0-9]{64}$/.test(digest)));
    await evidence.locator('summary').click();
  });

  await check('reference pilot distinguishes missing and unknown fields and selects the exact draft on copy denial', async () => {
    await dialog.locator('#reference-pilot-field-options > summary').click();
    await field('TargetUserName').selectOption('missing');
    await field('SubjectUserName').selectOption('unknown');
    assert.match(await readiness.textContent(), /TargetUserName/i);
    assert.match(await readiness.textContent(), /SubjectUserName/i);
    const needsInput = await draft.inputValue();
    assert.match(needsInput, /TargetUserName/i);
    assert.match(needsInput, /SubjectUserName/i);
    assert.match(needsInput, /missing/i);
    assert.match(needsInput, /unknown/i);
    assert.match(needsInput, /before|clarif|confirm|insufficien/i);
    await confirm.click();
    await installSyntheticClipboard(page, true);
    const exact = await draft.inputValue();
    await copy.click();
    await page.waitForFunction(() => {
      const target = document.getElementById('reference-pilot-draft');
      return target === document.activeElement && target.selectionStart === 0 && target.selectionEnd === target.value.length;
    });
    assert.equal(await draft.inputValue(), exact);
  });

  await check('reference pilot wraps at 320px and returns keyboard focus on Escape', async () => {
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await page.waitForFunction(() => document.activeElement?.id === 'reference-pilot-open');
    await page.setViewportSize({width: 320, height: 800});
    await open.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute('aria-labelledby'), 'reference-pilot-title');
    assert.match(await dialog.locator('#reference-pilot-title').textContent(), /account/i);
    await page.keyboard.press('Tab');
    assert.equal(await dialog.evaluate(node => node.contains(document.activeElement)), true);
    assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), true);
    if (screenshot) await screenshot({path: path.join(output, 'reference-pilot-mobile.png')});
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await page.waitForFunction(() => document.activeElement?.id === 'reference-pilot-open');
  });

  await check('reference pilot clears confirmations before using a changed profile revision', async () => {
    await page.setViewportSize({width: 1440, height: 1000});
    await page.getByRole('button', {name: 'Edit profile', exact: true}).click();
    await page.getByLabel('Known gaps and limitations', {exact: true}).fill('Synthetic change to the saved profile.');
    await page.getByRole('button', {name: 'Save profile', exact: true}).click();
    await page.locator('#environment-dialog').waitFor({state: 'hidden'});
    await open.click();
    await dialog.waitFor();
    assert.equal(await table.inputValue(), 'unknown');
    for (const name of FIELDS) assert.equal(await field(name).inputValue(), 'unknown', name);
    assert.match(await readiness.textContent(), /needs input/i);
    await page.locator('#reference-pilot-close').click();
    await dialog.waitFor({state: 'hidden'});
  });

  fs.writeFileSync(path.join(output, 'reference-pilot-flow.json'), JSON.stringify({
    technique: TECHNIQUE, referenceCase: CASE,
    startingPoint: 'Existing named Platform-neutral profile selected in the quick composition view; setup excluded.',
    standardWorkflow: previous,
    referencePilot: {actions, steps: ['Open pilot', 'Confirm exact table and fields', 'Copy pilot draft']},
    limits: 'Scripted synthetic scenario. The conventional path measures generic draft copying; it does not produce the structured readiness and evidence briefing.',
  }, null, 2) + '\n');
}

module.exports = referencePilotChecks;
module.exports.measureStandardDraft = measureStandardDraft;
