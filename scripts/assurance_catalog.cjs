// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2. ATT&CK data: see demo/THIRD_PARTY_LICENSE.txt.
'use strict';
const fs = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { convertBundles } = require('./build_library.cjs');
const { readBundleBytes } = require('./attack_diff.cjs');
const old = require('../demo/catalog.js');
const sha = data => createHash('sha256').update(data).digest('hex');
const commit = 'f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7';
const pins = {
  enterprise: '539a843a7b53ed9749740b2123dddae3726b1a4831841c32aca740b011b910b5',
  mobile: '632e2ec40848394f9873a7a3485fc32f92b861a4e7271f7e88e0cb02f11bb6af',
  ics: '3f6448369f9135ade84ff6437479441530d0b262f910dca991879a7146b524ff',
  'LICENSE.txt': '738144f7fb054722a4ef9d3367c51710341dc12fc574c6ac3a41daaaecd8bf5e',
};
const dir = join(__dirname, '../work/attack20');
async function fetchPins() {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(dir).isSymbolicLink() || fs.lstatSync(join(dir, '..')).isSymbolicLink()) throw Error();
  for (const [name, pin] of Object.entries(pins)) {
    const target = join(dir, name);
    if (fs.existsSync(target)) {
      if (sha(readBundleBytes(target)) !== pin) throw Error();
      continue;
    }
    const path = name === 'LICENSE.txt' ? name : name + '-attack/' + name + '-attack-20.1.json';
    const res = await fetch('https://raw.githubusercontent.com/mitre-attack/attack-stix-data/' + commit + '/' + path,
      { redirect: 'error', signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw Error();
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > 64 * 1024 * 1024) throw Error();
      chunks.push(chunk);
    }
    const data = Buffer.concat(chunks);
    if (sha(data) !== pin) throw Error();
    fs.writeFileSync(target, data, { mode: 0o600, flag: 'wx' });
  }
}
function convert() {
  const sources = Object.entries(pins).map(([name, pin]) => {
    const bytes = readBundleBytes(join(dir, name));
    if (sha(bytes) !== pin) throw Error();
    return bytes;
  });
  if (!sources.pop().equals(fs.readFileSync(join(__dirname, '../sources/attack-19.2/raw/LICENSE.txt'))))
    throw Error('License changed');
  return convertBundles(sources.map(b => JSON.parse(b)), '20.1');
}
function delta(records) {
  const index = new Map(old.map(r => [r.id, r]));
  return records.map(r => [r.id, ...Object.entries(r).filter(([k, v]) =>
    k !== 'attackVersion' && JSON.stringify(index.get(r.id)?.[k]) !== JSON.stringify(v))]);
}

async function run(command, id) {
  if (command === 'fetch') return fetchPins();
  const { records, procedures, domains } = convert();
  const rows = delta(records);
  if (command === 'pack') {
    const compressed = gzipSync(JSON.stringify(rows), { level: 9 }).toString('base64');
    const js = '// ATT&CK v20.1 field delta against 19.2. See THIRD_PARTY_LICENSE.txt.\n'
      + "globalThis.PAD_DELTA = '" + compressed + "';\n";
    fs.writeFileSync(join(__dirname, '../demo/release20.js'), js, { flag: 'wx' });
  } else if (command === 'verify') {
    const catalog = await require('../demo/release.js').catalog(old);
    if (JSON.stringify(records) !== JSON.stringify(catalog)) throw Error('Projection drift');
  } else if (command === 'procedures') {
    if (!records.some(r => r.id === id)) throw Error('Unknown technique');
    console.log(JSON.stringify({ version: '20.1', technique: id, commit, license:
      fs.readFileSync(join(dir, 'LICENSE.txt'), 'utf8'), procedures: procedures.filter(p => p.techniqueId === id) }));
    return;
  } else throw Error('Unknown command');
  console.log({ domains, projection: sha(JSON.stringify(records)), delta: sha(JSON.stringify(rows)) });
}
if (require.main === module) run(...process.argv.slice(2)).catch(() => {
  console.error('ATT&CK 20.1: check command, pinned inputs in work/attack20 and output. Never overwrite.');
  process.exitCode = 1;
});
module.exports = { pins, commit, convert, delta };
