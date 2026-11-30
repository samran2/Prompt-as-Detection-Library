'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const profileFit = require('../demo/reference-profile-fit.js');
const environment = require('../demo/environment.js');

const reference = { table: 'WindowsSecurity4720', fields: [{ name: 'EventID' }, { name: 'TargetUserName' }] };
const profile = {
  ...environment.create('My source'),
  tables: 'WindowsSecurity4720 = SecurityEvent',
  fieldMappings: 'WindowsSecurity4720.EventID = EventCode\n!WindowsSecurity4720.TargetUserName',
};

test('recognizes exact scoped declarations with concrete local names and an explicit gap', () => {
  const declared = profileFit.read(profile);
  const result = profileFit.factsFor(reference, declared, {});
  assert.equal(result.table, 'confirmed');
  assert.deepEqual(result.fields, { EventID: 'confirmed', TargetUserName: 'missing' });
  assert.deepEqual(result.mapping, ['WindowsSecurity4720 = SecurityEvent', 'EventID = EventCode']);
});

test('prose, unscoped fields, examples, duplicate declarations and executable syntax do not establish readiness', () => {
  assert.equal(profileFit.read({ ...profile, provenance: 'example' }).size, 0);
  const declared = profileFit.read({ ...profile,
    tables: 'Notes about WindowsSecurity4720\nWindowsSecurity4720 = SecurityEvent',
    fieldMappings: [
      'EventID = Unscoped', 'WindowsSecurity4720.EventID = EventCode', '!WindowsSecurity4720.EventID',
      'WindowsSecurity4720.TargetUserName = evaluate(table)', 'OtherTable.TargetUserName = NewUser',
    ].join('\n') });
  assert.deepEqual(profileFit.factsFor(reference, declared, {}).fields, { EventID: 'unknown', TargetUserName: 'unknown' });
});

test('manual choices override declarations and hide mappings when the table is unknown', () => {
  const declared = profileFit.read(profile);
  const result = profileFit.factsFor(reference, declared, { table: 'unknown', fields: { EventID: 'confirmed' } });
  assert.deepEqual(result, { table: 'unknown', fields: { EventID: 'unknown', TargetUserName: 'unknown' }, mapping: [] });
  const field = profileFit.factsFor(reference, declared, { fields: { EventID: 'missing' } });
  assert.deepEqual(field.mapping, ['WindowsSecurity4720 = SecurityEvent']);
  assert.equal(field.fields.EventID, 'missing');
});
