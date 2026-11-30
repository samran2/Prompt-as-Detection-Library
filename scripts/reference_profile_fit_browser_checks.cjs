'use strict';

const assert = require('node:assert/strict');

module.exports = async function referenceProfileFitChecks({ page, base, check }) {
  await check('one reviewed mapping set drives case readiness and is withdrawn on profile revision', async () => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto(new URL('?technique=T1136.001', base).href);
    await page.getByRole('button', { name: 'New profile', exact: true }).click();
    const name = 'Synthetic mapping QA';
    await page.getByLabel('Profile name', { exact: true }).fill(name);
    await page.getByLabel('Profile output target', { exact: true }).selectOption('Platform-neutral');
    await page.getByLabel('Tables or log types', { exact: true }).fill(
      'WindowsSecurity4720 = SampleSecurity\nPadAwsIamCredentialAudit = SampleCloudAudit');
    await page.getByLabel('Field mappings', { exact: true }).fill(
      ['EventID', 'Computer', 'TargetDomainName', 'TargetUserName', 'SubjectUserName']
        .map(key => 'WindowsSecurity4720.' + key + ' = Local' + key)
        .concat('!PadAwsIamCredentialAudit.principalId').join('\n'));
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await page.locator('#environment-dialog').waitFor({ state: 'hidden' });
    const profiles = page.locator('#environment-select');
    const id = await profiles.locator('option').filter({ hasText: name }).getAttribute('value');
    await profiles.selectOption(id);
    const open = page.locator('#reference-pilot-open');
    const dialog = page.locator('#reference-pilot-dialog');
    const fit = dialog.locator('#reference-pilot-fit');
    const count = fit.locator('#reference-pilot-fit-count');
    const draft = dialog.locator('#reference-pilot-draft');
    const accept = fit.getByRole('button', { name: 'Confirm these mappings for this tab' });
    await open.click();
    assert.match(await dialog.locator('#reference-pilot-evidence').textContent(), /npm run reference:verify/);
    await fit.getByText('What can I detect with this profile?', { exact: true }).click();
    assert.match(await count.textContent(), /^0 of 12/);
    assert.doesNotMatch(await draft.inputValue(), /SampleSecurity/);
    await accept.click();
    assert.match(await count.textContent(), /^1 of 12/);
    assert.equal(await fit.locator('#reference-pilot-fit-review').evaluate(node => node.open), false);
    assert.match(await draft.inputValue(), /WindowsSecurity4720 = SampleSecurity/);
    await fit.getByRole('button', { name: /IAM access key creation audit/i }).click();
    assert.match(await dialog.locator('#reference-pilot-readiness').textContent(), /principalId \(Missing\)/);
    assert.match(await draft.inputValue(), /clarification request/);
    assert.doesNotMatch(await draft.inputValue(), /SampleSecurity/);
    assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), true);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
    await page.getByLabel('Known gaps and limitations', { exact: true }).fill('Synthetic inventory review');
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await page.locator('#environment-dialog').waitFor({ state: 'hidden' });
    await open.click();
    assert.equal(await accept.isVisible(), true);
    assert.equal(await accept.isEnabled(), true);
    assert.match(await count.textContent(), /^0 of 12/);
    assert.doesNotMatch(await draft.inputValue(), /SampleCloudAudit/);
    assert.doesNotMatch(page.url(), /SampleSecurity|SampleCloudAudit/);
    await page.keyboard.press('Escape');
  });
};
