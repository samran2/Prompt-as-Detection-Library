'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { loadSources, pathPrefixes } = require('./build_library.cjs');
const { evidenceFreshness } = require('./verify_reference_pilot.cjs');

const root = path.resolve(__dirname, '..');
const inputDir = 'validation/reference/expansion';
const reportDir = 'validation/results/reference-pilot';
const browserFile = 'demo/reference-pilot-expansion-data.js';
const engineFile = 'scripts/verify_reference_pilot_expansion.cjs';
const composerFile = 'demo/reference-pilot-expansion.js';
const groups = { endpoint: 4, identity: 3, 'cloud-audit': 4 };
const fixtureOutcomes = {
  positive: 'match',
  benign: 'no-match',
  'missing-telemetry': 'insufficient-telemetry',
  'scope-boundary': 'no-match',
};
const engine = { id: 'pad-passive-audit-simulator', version: '1.0.0', runtime: 'Node.js >=22, exact normalized row comparator' };
const native = { status: 'not-run', reason: 'No independently confirmed collection mapping or native test backend for this reference.' };
const namePattern = /^[A-Za-z][A-Za-z0-9_]{0,63}$/u;
const techniquePattern = /^T[0-9]{4}(?:\.[0-9]{3})?$/u;
const caseIdPattern = /^PAD-REF-0(?:0[2-9]|1[0-2])$/u;
const text = (value, limit = 512) => typeof value === 'string' && value.trim() === value && value.length > 0
  && value.length <= limit && !/[\u0000-\u001f\u007f-\u009f]/u.test(value);
const own = (value, key) => Object.hasOwn(value, key);
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const json = value => JSON.stringify(value, null, 2) + '\n';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const hashObject = value => digest(json(value));

function shape(value, keys, label) {
  assert.ok(isRecord(value) && Object.keys(value).length === keys.length
    && keys.every(key => own(value, key)), `Invalid ${label} shape.`);
}

function read(base, relative, limit = 65536) {
  const file = path.join(base, relative);
  for (const prefix of pathPrefixes(file)) {
    const metadata = fs.lstatSync(prefix);
    assert.ok(prefix === file ? metadata.isFile() : metadata.isDirectory(), 'Invalid evidence path.');
  }
  const descriptor = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(descriptor);
    assert.ok(stat.isFile() && stat.nlink === 1 && stat.size <= limit, 'Invalid evidence file size or type.');
    const buffer = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < buffer.length) {
      const count = fs.readSync(descriptor, buffer, length, buffer.length - length, null);
      if (count === 0) break;
      length += count;
    }
    assert.equal(length, stat.size, 'Evidence file changed during capture.');
    return buffer.subarray(0, length);
  } finally {
    fs.closeSync(descriptor);
  }
}

function parse(bytes) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

function vendorLink(value) {
  if (!text(value, 300) || !URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search) return false;
  if (url.hostname === 'learn.microsoft.com' || url.hostname === 'docs.aws.amazon.com') return true;
  return url.hostname === 'github.com'
    && /^\/microsoft\/MSTIC-Sysmon\/blob\/[a-f0-9]{40}\/windows\/schemas\/sysmonv13\.30_4\.81\.xml$/u.test(url.pathname);
}

function validateCase(record, category) {
  shape(record, ['id', 'version', 'category', 'title', 'techniqueId', 'strategyId', 'analyticId', 'logSource',
    'channel', 'table', 'fields', 'vendor', 'hypothesis', 'limitations', 'rule', 'fixtures'], 'reference case');
  assert.ok(caseIdPattern.test(record.id) && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/u.test(record.version)
    && record.category === category && own(groups, category) && text(record.title, 120)
    && techniquePattern.test(record.techniqueId) && /^DET[0-9]{4}$/u.test(record.strategyId)
    && /^AN[0-9]{4}$/u.test(record.analyticId) && text(record.logSource, 80)
    && text(record.channel, 180) && namePattern.test(record.table) && text(record.hypothesis),
  'Invalid reference case identity.');
  assert.ok(Array.isArray(record.fields) && record.fields.length >= 2 && record.fields.length <= 5, 'Invalid field count.');
  const fieldNames = new Set();
  for (const field of record.fields) {
    shape(field, ['name', 'source', 'meaning'], 'field mapping');
    assert.ok(namePattern.test(field.name) && !fieldNames.has(field.name) && !own(Object.prototype, field.name)
      && text(field.source, 160) && text(field.meaning), 'Invalid field mapping.');
    fieldNames.add(field.name);
  }
  assert.ok(Array.isArray(record.vendor) && record.vendor.length > 0 && record.vendor.length <= 4, 'Invalid source count.');
  for (const link of record.vendor) {
    shape(link, ['title', 'url'], 'vendor reference');
    assert.ok(text(link.title, 140) && vendorLink(link.url), 'Invalid vendor reference.');
  }
  assert.ok(Array.isArray(record.limitations) && record.limitations.length >= 2 && record.limitations.length <= 6
    && record.limitations.every(limit => text(limit)), 'Invalid case limitations.');
  shape(record.rule, ['match', 'exclude'], 'bounded simulator rule');
  for (const entries of Object.values(record.rule)) {
    assert.ok(isRecord(entries) && Object.keys(entries).length > 0
      && Object.entries(entries).every(([field, value]) => fieldNames.has(field) && text(value, 160)),
    'Rule values must bind mapped fields with exact equality.');
  }

  assert.ok(Array.isArray(record.fixtures) && record.fixtures.length === 4, 'Expected four synthetic fixtures.');
  const ids = Object.keys(fixtureOutcomes);
  for (const [index, fixture] of record.fixtures.entries()) {
    shape(fixture, ['id', 'expected', 'row'], 'fixture');
    assert.ok(fixture.id === ids[index] && fixture.expected === fixtureOutcomes[fixture.id]
      && isRecord(fixture.row) && Object.keys(fixture.row).length === fieldNames.size - Number(index === 2)
      && Object.entries(fixture.row).every(([field, value]) => fieldNames.has(field) && text(value, 160)),
    'Invalid synthetic fixture shape or expectation.');
  }
  const [positive, benign, incomplete, boundary] = record.fixtures.map(fixture => fixture.row);
  assert.ok(allEqual(benign, record.rule.match) && allEqual(benign, record.rule.exclude)
    && allEqual(positive, incomplete)
    && [...fieldNames].filter(field => positive[field] !== boundary[field]).length === 1,
  'Fixtures must isolate exclusion, one missing field and one scope boundary.');
}

function allEqual(row, predicates) {
  return Object.entries(predicates).every(([field, value]) => own(row, field) && row[field] === value);
}

function simulate(fields, rule, row) {
  if (!isRecord(row) || fields.some(({ name }) => !own(row, name) || !text(row[name], 160))) return 'insufficient-telemetry';
  return allEqual(row, rule.match) && !allEqual(row, rule.exclude) ? 'match' : 'no-match';
}

function active(object) {
  return object.revoked !== true && object.x_mitre_deprecated !== true;
}

function evidenceFor(base, record, { objects, manifest, registry, engineHash, composerHash }) {
  function lookup(type, id) {
    const results = objects.filter(object => object.type === type
      && object.external_references?.some(ref => ref.source_name === 'mitre-attack' && ref.external_id === id));
    assert.equal(results.length, 1, `Invalid unique pinned citation ${id}.`);
    return results[0];
  }
  const technique = lookup('attack-pattern', record.techniqueId);
  const strategy = lookup('x-mitre-detection-strategy', record.strategyId);
  const analytic = lookup('x-mitre-analytic', record.analyticId);
  assert.ok(strategy.x_mitre_analytic_refs?.includes(analytic.id)
    && analytic.x_mitre_log_source_references?.some(ref => ref.name === record.logSource && ref.channel === record.channel)
    && objects.some(edge => edge.type === 'relationship' && edge.relationship_type === 'detects'
      && edge.source_ref === strategy.id && edge.target_ref === technique.id),
  `Pinned strategy or telemetry mismatch for ${record.id}.`);
  const bundle = manifest.files.find(file => file.path === 'raw/enterprise-attack-19.2.json');
  const promptPath = 'library/prompts/enterprise/' + record.techniqueId + '.txt';
  const prompt = read(base, promptPath);
  const promptDigest = digest(prompt);
  const entries = registry.records.filter(entry => entry.key === 'Enterprise:' + record.techniqueId);
  assert.equal(entries.length, 1, 'Invalid pinned prompt count.');
  const [entry] = entries;
  assert.ok(entry.stixId === technique.id && entry.attackVersion === '19.2' && entry.prompt.path === promptPath
    && entry.prompt.bytes === prompt.length && entry.prompt.sha256 === promptDigest
    && entry.source.bundle.sha256 === bundle.sha256, 'Pinned prompt mismatch.');
  const { rule, fields, table, fixtures, logSource, channel, ...metadata } = record;
  const outcomes = fixtures.map(({ id, expected, row }) => ({ id, expected, observed: simulate(fields, rule, row) }));
  const passed = outcomes.filter(outcome => outcome.expected === outcome.observed).length;
  assert.equal(passed, outcomes.length, `Simulation differs from expectations for ${record.id}.`);
  const simulation = { status: 'passed', engine, cases: outcomes, passed, total: outcomes.length };
  const source = { attackVersion: '19.2', revision: manifest.commit_sha, bundleSha256: bundle.sha256, techniqueStixId: technique.id,
    strategyStixId: strategy.id, analyticStixId: analytic.id, logSource, channel };
  const hashes = { manifest: hashObject(metadata), mapping: hashObject({ table, logSource, channel, fields }),
    rule: hashObject(rule), fixtures: hashObject(fixtures), prompt: promptDigest, engine: engineHash, composer: composerHash };
  const identity = { schemaVersion: 1, id: record.id, version: record.version, techniqueId: record.techniqueId,
    category: record.category, target: 'Platform-neutral', lifecycle: 'generated' };
  const report = { ...identity, source, structural: { status: 'passed' }, simulation, native, hashes };
  const sources = [technique, strategy, analytic].map((object, index) => {
    const id = [record.techniqueId, record.strategyId, record.analyticId][index];
    const reference = object.external_references.find(ref => ref.source_name === 'mitre-attack' && ref.external_id === id);
    assert.match(reference.url, /^https:\/\/attack\.mitre\.org\/[A-Za-z0-9/#.]+$/u);
    return { kind: 'attack', id, title: 'MITRE ATT&CK ' + id, url: reference.url };
  }).concat(record.vendor.map(link => ({ kind: 'vendor', ...link })));
  const projection = { ...identity, title: record.title, hypothesis: record.hypothesis, table, fields, sources,
    limits: record.limitations, evidence: { freshness: 'current', structural: report.structural, simulation, native, hashes } };
  return { report, projection };
}

function buildPublication(base = root) {
  const { manifest, bundles } = loadSources(base);
  assert.equal(manifest.requested_release, 'v19.2');
  const enterprise = bundles.find(bundle => bundle.objects.some(object => object.type === 'attack-pattern'
    && object.x_mitre_domains?.includes('enterprise-attack')));
  const evidenceInputs = {
    objects: enterprise.objects.filter(active), manifest,
    registry: parse(read(base, 'content/prompts/index.json', 8 * 1024 * 1024)),
    engineHash: digest(read(base, engineFile)), composerHash: digest(read(base, composerFile)),
  };
  const counts = { endpoint: 0, identity: 1, 'cloud-audit': 0 };
  const records = [];
  for (const [category, count] of Object.entries(groups)) {
    const group = parse(read(base, `${inputDir}/${category}.json`));
    assert.ok(Array.isArray(group) && group.length === count, `Unexpected ${category} case count.`);
    for (const record of group) {
      validateCase(record, category);
      assert.equal(record.id, 'PAD-REF-' + String(records.length + 2).padStart(3, '0'), 'Unexpected case ID or order.');
      records.push(record);
      counts[category]++;
    }
  }
  const techniques = new Set(records.map(record => record.techniqueId));
  assert.ok(techniques.size === records.length && !techniques.has('T1136.001'), 'Duplicate pilot technique.');
  const evidence = records.map(record => evidenceFor(base, record, evidenceInputs));
  return { counts, records, reports: evidence.map(item => item.report), projection: evidence.map(item => item.projection) };
}

function renderBrowser(projection) {
  const literal = JSON.stringify(projection, null, 2).replaceAll('<', '\\u003c');
  return '(function (root) {\n  \'use strict\';\n  // Generated by scripts/verify_reference_pilot_expansion.cjs. Summaries only.\n'
    + '  const cases = ' + literal + ';\n'
    + '  if (typeof module === \'object\' && module.exports) module.exports = cases;\n'
    + '  else root.PAD_REFERENCE_PILOT_EXPANSION = cases;\n})(globalThis);\n';
}

function verifyPublished(base = root, publication = buildPublication(base)) {
  for (const report of publication.reports) {
    const stored = read(base, `${reportDir}/${report.id}.json`);
    assert.equal(evidenceFreshness(parse(stored), report).status, 'current', `Stale evidence for ${report.id}.`);
    assert.ok(stored.equals(Buffer.from(json(report))), `Published evidence differs for ${report.id}.`);
  }
  assert.ok(read(base, browserFile, 128 * 1024).equals(Buffer.from(renderBrowser(publication.projection))),
    'Published expansion browser evidence differs.');
  return publication;
}

if (require.main === module) {
  try {
    const [command, id, ...extra] = process.argv.slice(2);
    const usage = 'Usage: node scripts/verify_reference_pilot_expansion.cjs [--candidate-browser | --candidate-report PAD-REF-002]';
    if (command === '--candidate-browser' && !id) {
      process.stdout.write(renderBrowser(buildPublication().projection));
    } else if (command === '--candidate-report' && caseIdPattern.test(id) && extra.length === 0) {
      process.stdout.write(json(buildPublication().reports.find(report => report.id === id)));
    } else {
      assert.equal(command, undefined, usage);
      const { counts, reports } = verifyPublished();
      console.log('Reference pilot: ' + JSON.stringify(counts) + '. Verified '
        + reports.length + ' expansion cases × 4 synthetic fixtures. Native runs: 0.');
    }
  } catch (error) {
    console.error('Reference pilot expansion verification failed. ' + error.message);
    process.exitCode = 1;
  }
}

module.exports = { buildPublication, validateCase, simulate, verifyPublished };
