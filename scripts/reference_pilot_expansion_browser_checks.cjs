'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const INITIAL_CASE = 'PAD-REF-001';
const INITIAL_TECHNIQUE = 'T1136.001';
const CLOUD_CASE = 'PAD-REF-009';
const CLOUD_TECHNIQUE = 'T1098.001';
const CLOUD_TABLE = 'PadAwsIamCredentialAudit';
const CLOUD_FIELDS = ['eventSource', 'eventName', 'eventCategory', 'recipientAccountId', 'principalId'];
const ENDPOINT_CASE = 'PAD-REF-005';
const SYSMON_SCHEMA = 'https://github.com/microsoft/MSTIC-Sysmon/blob/ad23e3703bd4fbe3d84bc32a46310fa2ae60f996/windows/schemas/sysmonv13.30_4.81.xml';
const PROFILE_NAME = 'Synthetic expansion QA';

async function loadTechnique(page, base, technique) {
  const url = new URL(base);
  url.searchParams.set('technique', technique);
  await page.goto(url.href);
  await page.locator('#prompt').waitFor();
  assert.equal(await page.locator('#technique-id').textContent(), technique);
}

async function referencePilotExpansionChecks({ page, base, check, output, screenshot }) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const open = page.locator('#reference-pilot-open');
  const dialog = page.locator('#reference-pilot-dialog');
  const picker = dialog.getByLabel('Reference case', { exact: true });
  const evidence = dialog.locator('#reference-pilot-evidence');
  const table = dialog.locator('#reference-pilot-table');
  const field = name => dialog.locator('#reference-pilot-field-' + name);
  const draft = dialog.locator('#reference-pilot-draft');
  const readiness = dialog.locator('#reference-pilot-readiness');
  const confirm = dialog.locator('#reference-pilot-confirm-all');

  await check('reference expansion groups twelve cases and keeps the initial pilot selected', async () => {
    await loadTechnique(page, base, INITIAL_TECHNIQUE);
    await page.getByRole('button', { name: 'New profile', exact: true }).click();
    await page.getByLabel('Profile name', { exact: true }).fill(PROFILE_NAME);
    await page.getByLabel('Profile output target', { exact: true }).selectOption('Platform-neutral');
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await page.locator('#environment-dialog').waitFor({ state: 'hidden' });
    const saved = page.locator('#environment-select');
    const profileId = await saved.locator('option').filter({ hasText: PROFILE_NAME }).getAttribute('value');
    await saved.selectOption(profileId);
    await open.click();
    await picker.waitFor();
    assert.equal(await picker.inputValue(), INITIAL_CASE);
    assert.deepEqual(await picker.locator('optgroup').evaluateAll(groups => groups.map(group => [group.label, group.children.length])),
      [['Endpoint', 4], ['Identity', 4], ['Cloud audit', 4]]);
    assert.equal(new Set(await picker.locator('option').evaluateAll(options => options.map(option => option.value))).size, 12);
    assert.equal(await dialog.locator('#reference-pilot-profile').inputValue(), profileId);
    await confirm.click();
    assert.match(await readiness.textContent(), /Confirmed for drafting/);
  });

  await check('changing reference case clears confirmations and selects its own evidence and copy text', async () => {
    await picker.selectOption(CLOUD_CASE);
    assert.match(await dialog.locator('#reference-pilot-title').textContent(), /AWS IAM/i);
    assert.match(await dialog.locator('#reference-pilot-requirements').textContent(), new RegExp(CLOUD_TABLE));
    assert.equal(await table.inputValue(), 'unknown');
    for (const name of CLOUD_FIELDS) assert.equal(await field(name).inputValue(), 'unknown', name);
    assert.equal(await field('TargetUserName').count(), 0);
    assert.match(await readiness.textContent(), /Needs input/);
    assert.match(await draft.inputValue(), /clarification request/i);
    await confirm.click();
    assert.match(await readiness.textContent(), /Confirmed for drafting/);
    const exact = await draft.inputValue();
    for (const literal of [CLOUD_CASE, CLOUD_TABLE, ...CLOUD_FIELDS]) assert.ok(exact.includes(literal), literal);
    assert.match(exact, /Hypothesis:.*IAM access key creation audit record/i);
    assert.match(exact, /read-only detection pseudocode/i);
    assert.match(exact, /No native validation is recorded/);
    assert.doesNotMatch(exact, /PAD-REF-001|Synthetic expansion QA/);
    assert.match(await evidence.textContent(), /Structural check.*Local simulation.*Native engineNot run/is);
    if (screenshot) await screenshot({ path: path.join(output, 'reference-expansion-cloud.png') });
    await evidence.locator('summary').click();
    assert.equal(await evidence.locator('li').filter({ hasText: /Expected .* Observed/ }).count(), 4);
    const hashes = await evidence.locator('details code').allTextContents();
    assert.ok(hashes.length >= 6 && hashes.every(value => /^(?:sha256:)?[a-f0-9]{64}$/.test(value)));
    assert.ok(await evidence.locator('a[href^="https://docs.aws.amazon.com/"]').count() >= 2);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { globalThis.referenceExpansionQaCopy = text; };
    });
    await dialog.locator('#reference-pilot-copy').click();
    await page.waitForFunction(value => globalThis.referenceExpansionQaCopy === value, exact);
    await picker.selectOption(ENDPOINT_CASE);
    const links = await evidence.locator('a').evaluateAll(links => links.map(link => [link.href, link.rel, link.target]));
    assert.ok(links.some(([url]) => url.split('#')[0] === SYSMON_SCHEMA));
    for (const [url, rel, target] of links) {
      assert.ok(['attack.mitre.org', 'learn.microsoft.com', 'github.com'].includes(new URL(url).hostname), url);
      assert.equal(rel, 'noopener noreferrer');
      assert.equal(target, '_blank');
    }
    await picker.selectOption(INITIAL_CASE);
    assert.equal(await table.inputValue(), 'unknown');
    assert.equal(await field('TargetUserName').inputValue(), 'unknown');
    assert.match(await readiness.textContent(), /Needs input/);
  });

  await check('reference expansion opens the case matching the selected technique on a 320px display', async () => {
    await page.setViewportSize({ width: 320, height: 820 });
    await loadTechnique(page, base, CLOUD_TECHNIQUE);
    await open.focus();
    await page.keyboard.press('Enter');
    await picker.waitFor();
    assert.equal(await picker.inputValue(), CLOUD_CASE);
    assert.equal(await table.inputValue(), 'unknown');
    assert.equal(await confirm.isDisabled(), true);
    assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), true);
    const pickerFocused = () => picker.evaluate(node => node === document.activeElement);
    for (let step = 0; step < 3 && !await pickerFocused(); step++) await page.keyboard.press('Tab');
    assert.equal(await pickerFocused(), true);
    if (screenshot) await screenshot({ path: path.join(output, 'reference-expansion-mobile.png') });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'reference-pilot-open');
  });

  await check('the original reference pilot works when expansion data is absent', async () => {
    const dataRequest = '**/reference-pilot-expansion-data.js';
    const emptyData = route => route.fulfill({ contentType: 'application/javascript', body: '' });
    await page.route(dataRequest, emptyData);
    try {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await loadTechnique(page, base, CLOUD_TECHNIQUE);
      await open.click();
      await dialog.waitFor();
      assert.equal(await dialog.getByLabel('Reference case', { exact: true }).isVisible(), false);
      assert.match(await draft.inputValue(), new RegExp(INITIAL_CASE));
      await dialog.locator('#reference-pilot-close').click();
      await dialog.waitFor({ state: 'hidden' });
    } finally {
      await page.unroute(dataRequest, emptyData);
    }
  });
}

module.exports = referencePilotExpansionChecks;
