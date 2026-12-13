// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const fs = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { strict: assert } = require('node:assert');
const root = join(__dirname, '../demo');
const read = file => fs.readFileSync(join(root, file), 'utf8');
const assets = ['console.css', 'catalog.js', 'atlas-catalog.js', 'environment.js', 'core.js',
  'release20.js', 'release.js', 'assurance.js', 'challenge.js', 'controls.js', 'boundary.js',
  'notices.js', 'console.js'];
function check(html, load, refresh = false) {
  const files = [];
  const updated = html.replace(/(src|href)="\.\/([a-z0-9-]+\.(?:css|js))"(?: integrity="[^"]*")?/g,
    (_, key, name) => {
      assert.ok(assets.includes(name));
      files.push(name);
      const hash = createHash('sha384').update(load(name)).digest('base64');
      return key + '="./' + name + '" integrity="sha384-' + hash + '"';
    });
  assert.deepEqual(files, assets);
  assert.equal((html.match(/<script\b/gi) || []).length, assets.length - 1);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(html, /unsafe-(?:eval|inline)|<form|<iframe|<object|<embed/i);
  for (const name of ['console.js', 'boundary.js', 'assurance.js', 'challenge.js', 'controls.js', 'release.js']) {
    assert.doesNotMatch(load(name), /\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|eval|innerHTML|outerHTML|insertAdjacentHTML|Function|postMessage|cookie)\b/);
  }
  if (!refresh && updated !== html) throw Error('Review changed assets before refreshing console integrity.');
  return updated;
}
if (require.main === module) {
  const update = process.argv[2] === '--refresh';
  const next = check(read('console.html'), read, update);
  if (update) fs.writeFileSync(join(root, 'console.html'), next);
  require('../demo/notices.js');
  assert.equal(globalThis.PadNotices.attack, read('THIRD_PARTY_LICENSE.txt'));
  assert.equal(globalThis.PadNotices.atlas, read('ATLAS_LICENSE.txt'));
  console.log('Console asset integrity, selected interface restrictions and source notices verified.');
}
module.exports = { check };
