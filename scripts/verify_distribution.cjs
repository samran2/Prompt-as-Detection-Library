// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
// Run from an independently trusted checkout against a quiescent, read-only build.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { join, resolve } = require('node:path');
const { PUBLIC_FILES } = require('./build_demo.cjs');
const { readBundleBytes } = require('./attack_diff.cjs');
const hash = data => createHash('sha256').update(data).digest('hex');
function audit(root, output) {
  function check(condition) { if (!condition) throw Error('Distribution differs from reviewed sources'); }
  const names = [...PUBLIC_FILES].sort();
  check(new Set(names).size === names.length);
  for (const dir of [root, output]) {
    check(fs.lstatSync(dir).isDirectory());
    check(JSON.stringify(fs.readdirSync(dir).sort()) === JSON.stringify(names));
  }
  const files = names.map(name => {
    const source = readBundleBytes(join(root, name), 16777216);
    const target = readBundleBytes(join(output, name), 16777216);
    check(source.equals(target));
    return { name, bytes: source.length, sha256: hash(source) };
  });
  return { format: 1, use: 'public-demo', cuiAuthorized: false, files, digest: hash(JSON.stringify(files)) };
}
if (require.main === module) {
  try {
    if (process.argv.length > 3) throw Error();
    const result = audit(join(__dirname, '../demo'), resolve(process.argv[2] || join(__dirname, '../dist')));
    if (process.argv[2]) console.log(JSON.stringify(result, null, 2));
    else console.log('Verified public demo against local sources:', result.files.length, 'assets;', result.digest);
  } catch {
    console.error('Cannot verify static distribution against source allowlist.');
    process.exitCode = 1;
  }
}
module.exports = { audit };
