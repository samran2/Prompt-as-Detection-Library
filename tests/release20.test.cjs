// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const release = require('../demo/release.js');
const base = require('../demo/catalog.js');
const atlas = require('../demo/atlas-catalog.js');

test('20.1 materializes exactly, with no inherited review level, and usable draft for every ID', async () => {
  const current = await release.catalog(base);
  assert.equal(current.length, 935);
  assert.equal(new Set(current.map(t => t.id)).size, 935);
  assert.equal(current.reduce((n, r) => n + r.procedureCount, 0), 19482);
  assert.equal(current.filter(x => !base.some(y => x.id === y.id)).length, 19);
  assert.deepEqual(base.filter(x => !current.some(y => x.id === y.id)).map(x => x.id), ['T0807', 'T0853']);
  for (const r of current) {
    assert.equal(r.validation, undefined);
    assert.ok(r.strategies.length);
    assert.match(release.prompt(r), /DRAFT · NOT VALIDATED · ATT&CK 20.1/);
  }
  for (const id of ['T1698', 'AML.T0053']) {
    const row = [...current, ...atlas].find(x => x.id === id);
    assert.throws(() => release.prompt(row, 'execute', 'Sigma'));
    assert.throws(() => release.prompt(row, 'hunt', 'other'));
    assert.match(release.prompt(row, 'detect', 'Sigma'), /Sigma/);
  }
  assert.equal(base[0].attackVersion, '19.2');
  await assert.rejects(release.catalog(base.slice(1)));
  await assert.rejects(release.catalog(base, 'AAAA'));
});
