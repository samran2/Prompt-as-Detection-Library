'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { loadSources, pathPrefixes } = require('./build_library.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIR = 'validation/reference';
const REPORT = 'validation/results/reference-pilot.json';
const BROWSER = 'demo/reference-pilot-data.js';
const PROMPT = 'library/prompts/enterprise/T1136.001.txt';
const COMPOSER = 'demo/reference-pilot.js';
const ENGINE = 'scripts/verify_reference_pilot.cjs';
const BUNDLE = 'raw/enterprise-attack-19.2.json';
const FIELD_PATHS = Object.freeze({
  EventID: 'System/EventID',
  Computer: 'System/Computer',
  TargetDomainName: 'EventData/TargetDomainName',
  TargetUserName: 'EventData/TargetUserName',
  SubjectUserName: 'EventData/SubjectUserName',
});
const FIXTURE_IDS = ['positive', 'benign', 'missing-telemetry', 'scope-boundary'];
const OUTCOMES = new Set(['match', 'no-match', 'insufficient-telemetry']);
const MICROSOFT_EVENT = 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4720';
const FIELD_NAMES = Object.keys(FIELD_PATHS);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const own = (object, key) => Object.hasOwn(object, key);

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value, required, label) {
  check(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === required.length && required.every(key => own(value, key)), label);
}

function text(value, limit = 512) {
  return typeof value === 'string' && value.length <= limit && value.trim().length > 0
    && !/[\x00-\x1f\x7f-\x9f]/u.test(value);
}

// Every path is a repository constant. Capture bounded regular-file bytes once
// to bind parsing and hashing to the same inputs.
function read(root, relative, max = 32768) {
  const absolute = path.join(root, relative);
  for (const prefix of pathPrefixes(absolute)) {
    const stat = fs.lstatSync(prefix);
    check(prefix === absolute ? stat.isFile() : stat.isDirectory(), 'Invalid reference artifact path.');
  }
  const flags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;
  const descriptor = fs.openSync(absolute, flags);
  try {
    const stat = fs.fstatSync(descriptor);
    check(stat.isFile() && stat.nlink === 1 && stat.size <= max, 'Reference artifact exceeds its file boundary.');
    const buffer = Buffer.alloc(max + 1);
    let offset = 0;
    while (offset <= max) {
      const count = fs.readSync(descriptor, buffer, offset, buffer.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    check(offset === stat.size && offset <= max, 'Reference artifact changed during capture.');
    return buffer.subarray(0, offset);
  } finally {
    fs.closeSync(descriptor);
  }
}

function parse(bytes) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

function active(item) {
  return item.revoked !== true && item.x_mitre_deprecated !== true;
}

function oneReference(objects, type, citation) {
  const matches = objects.filter(item => item.type === type && active(item)
    && item.external_references?.some(ref => ref.source_name === 'mitre-attack'
      && ref.external_id === citation.id && ref.url === citation.url));
  check(matches.length === 1, 'Pinned ATT&CK citation could not be verified.');
  return matches[0];
}

function verifySource(root, record, mapping, promptBytes) {
  const { manifest, bundles } = loadSources(root);
  check(manifest.requested_release === 'v' + record.attackVersion, 'Pilot ATT&CK release mismatch.');
  const bundle = bundles.find(candidate => candidate.objects.some(item => item.type === 'attack-pattern'
    && item.x_mitre_domains?.includes('enterprise-attack')
    && item.external_references?.some(ref => ref.external_id === record.techniqueId)));
  check(bundle, 'Pilot source unavailable.');
  const [techniqueRef, strategyRef, analyticRef] = record.sources;
  const technique = oneReference(bundle.objects, 'attack-pattern', techniqueRef);
  const strategy = oneReference(bundle.objects, 'x-mitre-detection-strategy', strategyRef);
  const analytic = oneReference(bundle.objects, 'x-mitre-analytic', analyticRef);
  const edge = bundle.objects.some(item => item.type === 'relationship' && active(item)
    && item.relationship_type === 'detects' && item.source_ref === strategy.id && item.target_ref === technique.id);
  check(edge && technique.x_mitre_platforms?.includes('Windows') && strategy.x_mitre_analytic_refs?.includes(analytic.id)
    && analytic.x_mitre_log_source_references?.some(item => item.name === mapping.logSource && item.channel === mapping.channel),
  'Pinned ATT&CK strategy and telemetry do not match the case.');
  const registry = parse(read(root, 'content/prompts/index.json', 8 * 1024 * 1024));
  const matches = registry.records?.filter(item => item.key === 'Enterprise:T1136.001') ?? [];
  const entry = matches[0];
  const pin = manifest.files.find(file => file.path === BUNDLE);
  check(matches.length === 1 && entry.stixId === technique.id && entry.attackVersion === record.attackVersion
    && entry.prompt.path === PROMPT && entry.prompt.sha256 === hash(promptBytes) && entry.prompt.bytes === promptBytes.length
    && entry.prompt.generation.target === record.target && entry.prompt.generation.mode === 'detect'
    && entry.source.bundle.sha256 === pin?.sha256, 'Pinned prompt registry does not match the pilot.');
  return { attackVersion: record.attackVersion, revision: manifest.commit_sha,
    bundleSha256: pin.sha256, techniqueStixId: technique.id, strategyStixId: strategy.id, analyticStixId: analytic.id };
}

function validateCase(record, mapping, rule, fixtures) {
  object(record, ['schemaVersion', 'id', 'version', 'techniqueId', 'title', 'domain', 'attackVersion', 'target',
    'table', 'lifecycle', 'sources', 'limits', 'native'], 'Invalid reference case shape.');
  check(record.schemaVersion === 1 && record.id === 'PAD-REF-001'
    && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/u.test(record.version) && record.techniqueId === 'T1136.001'
    && text(record.title, 120) && record.domain === 'Enterprise' && record.attackVersion === '19.2'
    && record.target === 'Platform-neutral' && record.table === 'WindowsSecurity4720'
    && record.lifecycle === 'generated', 'Invalid reference case identity.');
  check(Array.isArray(record.limits) && record.limits.length > 0 && record.limits.length <= 8
    && record.limits.every(entry => text(entry)), 'Invalid reference case limits.');
  object(record.native, ['status', 'reason'], 'Invalid native evidence shape.');
  check(record.native.status === 'not-run' && text(record.native.reason), 'The local pilot cannot claim a native run.');
  const ids = ['T1136.001', 'DET0447', 'AN1235', '4720'];
  check(Array.isArray(record.sources) && record.sources.length === ids.length, 'Invalid pilot source count.');
  record.sources.forEach((item, index) => {
    object(item, ['kind', 'id', 'title', 'url'], 'Invalid pilot citation shape.');
    check(item.id === ids[index] && text(item.title, 120)
      && (index === 3 ? item.kind === 'vendor' && item.url === MICROSOFT_EVENT
        : item.kind === 'attack' && text(item.url) && /^https:\/\/attack\.mitre\.org\/[A-Za-z0-9/#.]+$/u.test(item.url)),
    'Invalid pilot citation.');
  });
  object(mapping, ['schemaVersion', 'table', 'logSource', 'channel', 'fields'], 'Invalid pilot mapping shape.');
  check(mapping.schemaVersion === 1 && mapping.table === record.table && mapping.logSource === 'WinEventLog:Security'
    && mapping.channel === 'EventCode=4720' && Array.isArray(mapping.fields)
    && mapping.fields.length === FIELD_NAMES.length, 'Invalid pilot mapping identity.');
  mapping.fields.forEach((field, index) => {
    object(field, ['name', 'source', 'meaning'], 'Invalid pilot field shape.');
    check(field.name === FIELD_NAMES[index] && field.source === FIELD_PATHS[field.name] && text(field.meaning),
      'Invalid pilot field mapping.');
  });
  object(rule, ['schemaVersion', 'engineId', 'engineVersion', 'kind', 'eventId', 'approvedSyntheticActor'],
    'Invalid simulator rule shape.');
  check(rule.schemaVersion === 1 && rule.engineId === 'pad-reference-simulator'
    && rule.engineVersion === '1.0.0' && rule.kind === 'single-event-hypothesis' && rule.eventId === 4720,
  'Invalid rule identity.');
  object(rule.approvedSyntheticActor, ['host', 'name'], 'Invalid synthetic actor shape.');
  check(text(rule.approvedSyntheticActor.host, 18) && /^PILOT-[A-Z0-9-]{1,12}$/u.test(rule.approvedSyntheticActor.host)
    && text(rule.approvedSyntheticActor.name, 60)
    && /^synthetic-[a-z0-9-]{1,50}$/u.test(rule.approvedSyntheticActor.name), 'Invalid synthetic actor scope.');
  object(fixtures, ['schemaVersion', 'synthetic', 'cases'], 'Invalid fixture envelope.');
  check(fixtures.schemaVersion === 1 && fixtures.synthetic === true
    && Array.isArray(fixtures.cases) && fixtures.cases.length === FIXTURE_IDS.length, 'Expected four synthetic fixtures.');
  fixtures.cases.forEach((entry, index) => {
    object(entry, ['id', 'expected', 'row'], 'Invalid fixture shape.');
    check(entry.id === FIXTURE_IDS[index] && OUTCOMES.has(entry.expected)
      && entry.row && typeof entry.row === 'object' && !Array.isArray(entry.row)
      && Object.entries(entry.row).every(([name, value]) => FIELD_NAMES.includes(name)
        && (name === 'EventID' ? Number.isSafeInteger(value) : text(value, 255))), 'Invalid synthetic fixture.');
    for (const field of ['TargetUserName', 'SubjectUserName']) {
      if (own(entry.row, field)) check(/^synthetic-[a-z0-9-]{1,50}$/u.test(entry.row[field]), 'Expected a synthetic account name.');
    }
    if (own(entry.row, 'Computer')) check(/^pilot-[a-z0-9-]{1,12}(?:\.example\.test)?$/iu.test(entry.row.Computer), 'Expected a synthetic host.');
    if (own(entry.row, 'TargetDomainName')) check(/^PILOT-[A-Z0-9-]{1,16}$/iu.test(entry.row.TargetDomainName), 'Expected a synthetic target domain.');
  });
}

function simulate(row, rule) {
  if (!row || !own(row, 'EventID') || !Number.isSafeInteger(row.EventID) || row.EventID < 1 || row.EventID > 65535
    || FIELD_NAMES.slice(1).some(name => !own(row, name) || !text(row[name], 255) || row[name].trim() === '-')) {
    return 'insufficient-telemetry';
  }
  if (row.EventID !== rule.eventId) return 'no-match';
  const machineName = row.Computer.trim().split('.')[0].toUpperCase();
  if (!/^[A-Z0-9-]{1,63}$/u.test(machineName)) return 'insufficient-telemetry';
  if (row.TargetDomainName.trim().toUpperCase() !== machineName) return 'no-match';
  const approved = rule.approvedSyntheticActor;
  return machineName === approved.host && row.SubjectUserName.trim().toLowerCase() === approved.name ? 'no-match' : 'match';
}

function evidenceFreshness(stored, latest) {
  const keys = [...new Set([...Object.keys(stored.hashes ?? {}), ...Object.keys(latest.hashes)])];
  const changed = keys.filter(key => stored.hashes?.[key] !== latest.hashes[key]);
  for (const key of ['id', 'version']) if (stored[key] !== latest[key]) changed.push(key);
  return { status: changed.length ? 'stale' : 'current', changed };
}

function buildPublication(root = ROOT) {
  const inputs = {
    manifest: read(root, DIR + '/case.json'),
    mapping: read(root, DIR + '/mapping.json'),
    rule: read(root, DIR + '/rule.json'),
    fixtures: read(root, DIR + '/fixtures.json'),
    prompt: read(root, PROMPT),
    engine: read(root, ENGINE),
    composer: read(root, COMPOSER),
  };
  const [record, mapping, rule, fixtures] = ['manifest', 'mapping', 'rule', 'fixtures'].map(key => parse(inputs[key]));
  validateCase(record, mapping, rule, fixtures);
  const source = verifySource(root, record, mapping, inputs.prompt);
  const cases = fixtures.cases.map(({ id, expected, row }) => ({ id, expected, observed: simulate(row, rule) }));
  const passed = cases.filter(item => item.observed === item.expected).length;
  const simulation = { status: passed === cases.length ? 'passed' : 'failed',
    engine: { id: rule.engineId, version: rule.engineVersion, runtime: 'Node.js >=22, local fixture evaluator' },
    cases, passed, total: cases.length };
  const hashes = Object.fromEntries(Object.entries(inputs).map(([name, bytes]) => [name, hash(bytes)]));
  const report = { schemaVersion: 1, id: record.id, version: record.version, techniqueId: record.techniqueId,
    target: record.target, lifecycle: record.lifecycle, source, structural: { status: 'passed' }, simulation,
    native: record.native, hashes };
  const projection = { schemaVersion: 1, id: record.id, version: record.version, techniqueId: record.techniqueId,
    title: record.title, target: record.target, table: record.table, fields: mapping.fields, sources: record.sources,
    lifecycle: record.lifecycle, limits: record.limits,
    evidence: { freshness: 'current', structural: report.structural, simulation, native: report.native, hashes } };
  return { report, projection };
}

function renderReport(report) {
  return JSON.stringify(report, null, 2) + '\n';
}

function renderBrowser(projection) {
  const literal = JSON.stringify(projection, null, 2).replaceAll('<', '\\u003c');
  return '(function (root) {\n  \'use strict\';\n  // Generated by scripts/verify_reference_pilot.cjs. Summary only.\n'
    + '  const summary = ' + literal + ';\n'
    + '  if (typeof module !== \'undefined\' && module.exports) module.exports = summary;\n'
    + '  else root.PAD_REFERENCE_PILOT_DATA = summary;\n})(globalThis);\n';
}

function verifyPublished(root = ROOT, publication = buildPublication(root)) {
  const bytes = read(root, REPORT);
  const stored = parse(bytes);
  const freshness = evidenceFreshness(stored, publication.report);
  check(freshness.status === 'current', 'Published evidence is stale for the current inputs.');
  check(publication.report.simulation.status === 'passed', 'Pilot simulation differs from its fixture expectations.');
  check(bytes.equals(Buffer.from(renderReport(publication.report))), 'Published evidence differs from the local replay.');
  check(read(root, BROWSER).equals(Buffer.from(renderBrowser(publication.projection))), 'Browser evidence projection differs from the local replay.');
  return publication.report;
}

if (require.main === module) {
  try {
    const [flag, ...rest] = process.argv.slice(2);
    check(rest.length === 0 && [undefined, '--candidate-report', '--candidate-browser'].includes(flag),
      'Usage: node scripts/verify_reference_pilot.cjs [--candidate-report|--candidate-browser]');
    if (flag) {
      const { report, projection } = buildPublication();
      check(report.simulation.status === 'passed', 'Pilot simulation differs from its fixture expectations.');
      process.stdout.write(flag === '--candidate-report' ? renderReport(report) : renderBrowser(projection));
    } else {
      process.stdout.write(renderReport(verifyPublished()));
    }
  } catch (error) {
    process.stderr.write('Reference pilot verification failed. ' + error.message + '\n');
    process.exitCode = 1;
  }
}

module.exports = { simulate, evidenceFreshness, buildPublication, verifyPublished, renderBrowser, renderReport, verifySource };
