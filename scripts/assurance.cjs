// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
const { createPrivateKey, createPublicKey } = require('node:crypto');
const { resolve } = require('node:path');
const engine = require('../demo/assurance.js');
const challenge = require('../demo/challenge.js');
const boundary = require('../demo/boundary.js');
const register = require('../demo/controls.js');
const workload = require('../packages/core/workload-policy.cjs');
const share = require('../packages/core/federation.cjs');
const release = require('../demo/release.js');
const { readBundleBytes } = require('./attack_diff.cjs');
const read = (file, limit = 1048576) => JSON.parse(new TextDecoder('utf-8', { fatal: true })
  .decode(readBundleBytes(resolve(file), limit)));

async function run([cmd, ...args]) {
  if (cmd === 'workload' && !args.length) return workload.exercise();
  if (cmd === 'register' && !args.length) return register;
  if (cmd === 'inspect' && args.length === 2) {
    boundary.requireUse('replay', args[0]);
    const { scope, events } = engine.example(args[1]);
    return engine.assess(scope, events);
  }
  boundary.requireUse('benchmark', 'synthetic');
  const pack = await challenge.prepare();
  if (cmd === 'prepare' && !args.length) return pack.public;
  if (cmd === 'score' && args.length === 1) return challenge.score(pack, read(args[0]));
  if (cmd === 'compare' && args.length === 2) {
    const [before, after] = args.map(file => challenge.score(pack, read(file)));
    const diff = (a, b) => a.failures.filter(f => !b.failures.some(g => g.id === f.id));
    return { before, after, regressions: diff(after, before), recoveries: diff(before, after) };
  }
  if (cmd === 'sign' && args.length === 1) {
    const key = createPrivateKey({ key: Buffer.from(process.env.PAD_SIGNING_PKCS8, 'base64'),
      type: 'pkcs8', format: 'der' });
    return share.issue(pack, read(args[0]), key);
  }
  if (cmd === 'aggregate' && args.length >= 3 && args.length <= 101) {
    const keys = read(args.shift(), 65536);
    if (!Array.isArray(keys) || keys.length > 100) throw Error();
    return share.combine(pack, args.map(f => read(f, 2048)), keys.map(pem => createPublicKey(pem)));
  }
  if (cmd === 'example' && args.length <= 1) return engine.example(args[0]);
  if (cmd === 'prompt' && args.length >= 1 && args.length <= 3) {
    const records = await release.catalog(require('../demo/catalog.js'));
    const record = [...records, ...require('../demo/atlas-catalog.js')].find(r => r.id === args[0]);
    return { prompt: release.prompt(record, args[1], args[2]), notice: require('node:fs').readFileSync(
      require('node:path').join(__dirname, '../demo/', record.framework === 'ATLAS'
        ? 'ATLAS_LICENSE.txt' : 'THIRD_PARTY_LICENSE.txt'), 'utf8') };
  }
  if (cmd === 'verify' && !args.length) {
    const records = await release.catalog(require('../demo/catalog.js'));
    const results = engine.validate();
    const control = challenge.score(pack, challenge.controls(pack));
    const faulty = challenge.score(pack, challenge.controls(pack, true));
    const model = workload.exercise();
    if (model.state !== 'review' || model.changed.join(',') !== 'digest,tool'
      || results.length !== 56 || results.some(r => !r.pass)
      || control.count.exact !== 96 || faulty.count.exact !== 80 || faulty.count.overclaims !== 8)
      throw Error();
    return { attack: records.length, revision: release.current, suite: pack.suite, control: control.count,
      faulty: faulty.count, workload: model.state, syntheticChecks: results.length, modelRuns: 0 };
  }
  throw Error();
}
if (require.main === module) run(process.argv.slice(2)).then(r => console.log(JSON.stringify(r, null, 2)))
  .catch(() => { console.error('Rejected assurance request. Check docs/assurance-console.md.'); process.exitCode = 2; });
module.exports = { run };
