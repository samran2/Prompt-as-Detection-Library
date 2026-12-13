// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '../qa/node_modules/playwright');
const { createBrowserBoundary } = require('./browser_qa_boundary.cjs');
const route = createBrowserBoundary(process.env.DEMO_URL || 'http://127.0.0.1:8766/');
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 960 } });
      page.setDefaultTimeout(7500);
      const issues = [];
      await page.route('**/*', req => {
        if (route.allowsRequest(req.request().url())) return req.continue();
        issues.push('network');
        return req.abort();
      });
      page.on('pageerror', e => issues.push(e.name));
      page.on('console', msg => { if (msg.type() === 'error') issues.push('console'); });
      await page.goto(route.base + 'console.html');
      const fit = async () => assert.equal(await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth), true, 'Horizontal overflow: ' + width);
      const click = text => page.getByText(text, { exact: true }).first().click();
      const navigate = async title => {
        await page.locator('nav').getByText(title, { exact: true }).click();
        await page.locator('h1').getByText(title, { exact: true }).waitFor();
        await fit();
      };
      await page.getByText('Model deployment', { exact: true }).waitFor();
      await fit();
      if (process.env.PAD_CAPTURES === '1') {
        fs.mkdirSync('work', { recursive: true });
        await page.screenshot({ path: 'work/console-' + width + '.png', fullPage: true });
      }
      await page.getByLabel('Exercise').selectOption('gaps');
      await page.locator('.detail .badge').getByText('Conflict').waitFor();
      await page.locator('.row').filter({ hasText: 'OT / ICS' }).click();
      assert.equal(await page.locator('.detail code').count(), 0);
      await page.getByLabel('Exercise').selectOption('drift');
      await page.locator('.row').filter({ hasText: 'AI runtime' }).click();
      await page.locator('.detail button').click();
      await page.locator('pre').filter({ hasText: 'AML.T0053' }).waitFor();
      await fit();
      await page.getByRole('searchbox').fill('T1698');
      await page.getByRole('searchbox').fill('');
      assert.ok(await page.locator('.entry').count() <= 25);
      await click('Next →');
      await click('← Previous');
      await page.getByRole('searchbox').fill('T1698');
      await page.getByLabel('Output target').selectOption('Sigma');
      const dl = page.waitForEvent('download');
      await page.locator('.draft button').click();
      const file = JSON.parse(fs.readFileSync(await (await dl).path()));
      assert.match(file.prompt, /20\.1.*T1698/);
      assert.match(file.license, /MITRE/);
      await page.getByRole('searchbox').fill('<unknown>');
      await page.getByText(/No match\./).waitFor();
      await navigate('Agent benchmark');
      await click('Run controls');
      await fit();
      await navigate('Validation');
      await click('Run again');
      assert.equal(await page.locator('tbody tr').count(), 8);
      await navigate('CMMC planning');
      await page.getByLabel('Level', { exact: true }).selectOption('3');
      assert.equal(await page.locator('tbody tr').count(), 24);
      await navigate('Plans & billing');
      await page.getByLabel('People', { exact: true }).selectOption('21');
      assert.equal(await page.locator('.checkout button').count(), 0);
      await page.getByLabel('People', { exact: true }).selectOption('2');
      await click('Review simulation →');
      await click('Confirm simulation');
      await click('End simulation');
      assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
      assert.deepEqual(issues, []);
      await page.close();
      console.log(width, 'px · six views, export, policy and plan flows passed');
    }
  } finally { await browser.close(); }
}
module.exports = { run };
if (require.main === module) run().catch(e => { console.error(e); process.exitCode = 1; });
