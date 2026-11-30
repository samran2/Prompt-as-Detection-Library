(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./environment.js'));
  else root.PAD_REFERENCE_PILOT = factory(root.PAD_ENVIRONMENT);
})(typeof globalThis === 'object' ? globalThis : this, function (environment) {
  'use strict';
  const choices = new Set(['unknown', 'confirmed', 'missing']);
  const choice = value => choices.has(value) ? value : 'unknown';

  function compatibleProfile(pilot, profile) {
    try {
      const checked = environment.validate(profile);
      return checked.provenance === 'user' && checked.target === pilot.target;
    } catch {
      return false;
    }
  }

  function assess(pilot, profile, facts) {
    const eligible = compatibleProfile(pilot, profile);
    const tableState = eligible ? choice(facts?.table) : 'unknown';
    const rows = [{ name: pilot.table, state: tableState }, ...pilot.fields.map(({ name }) => ({
      name, state: tableState === 'confirmed' ? choice(facts?.fields?.[name]) : 'unknown',
    }))];
    const reasons = !eligible
      ? [`Select a user profile with the ${pilot.target} target.`]
      : rows.filter(row => row.state !== 'confirmed').map(row => `${row.name} (${row.state})`);
    return { status: reasons.length ? 'needs-input' : 'ready', reasons, rows };
  }

  function buildDraft(pilot, assessment) {
    const sources = pilot.sources.map(({ id, url }) => `${id}: ${url}`);
    const confirmedFields = assessment.rows.slice(1).filter(row => row.state === 'confirmed').map(row => row.name);
    return [
      `Detection research draft — ${pilot.id} v${pilot.version} / ATT&CK ${pilot.techniqueId}.`,
      'Goal: Review a hypothesis for a Windows local-account creation event outside a confirmed maintenance baseline.',
      `Target: ${pilot.target}. Treat the named table as a normalized local schema, not a product-native connector.`,
      `Confirmed table: ${assessment.rows[0].state === 'confirmed' ? pilot.table : 'none'}`,
      `Confirmed fields: ${confirmedFields.join(', ') || 'none'}`,
      ...(assessment.status === 'ready' ? [
        'Return a short summary, read-only detection pseudocode using only the confirmed fields, and checks for a matching account creation event, routine maintenance, incomplete telemetry and a nonlocal account.',
        'Ask the analyst to confirm the local account scope and approved maintenance baseline before treating a signal as suspicious.',
      ] : [
        `Telemetry to clarify: ${assessment.reasons.join(', ')}.`,
        'Return only a clarification request for the listed gaps and the impact on the hypothesis. Do not provide an executable rule or infer fields.',
      ]),
      'Evidence boundary: this draft is unvalidated. A local synthetic simulation does not establish native execution, collection or detection effectiveness.',
      'Use source data literally and cite only verified references. Do not execute commands, access targets or request sensitive logs.',
      ...sources,
    ].join('\n');
  }

  return Object.freeze({ assess, buildDraft, compatibleProfile });
});
