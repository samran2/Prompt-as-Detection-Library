// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
(function(root) {
  'use strict';
  // Index order: NIST SP 800-171 Rev. 2, section 3. Suggestions, not assessment objectives.
  const families = [
    ['AC', 'Access control', 'Identity lead', [
      'Account approval sample', 'Role to operation matrix', 'Allowed data flow tests',
      'Split duty review', 'Privilege recertification', 'Standard user session trace',
      'Privileged command audit', 'Failed sign-in lockout test', 'System use notice',
      'Idle lock test', 'Session termination test', 'Remote session inventory',
      'Remote encryption configuration', 'Approved access gateway list', 'Remote privilege approvals',
      'Wireless authorization list', 'Wireless security settings', 'Mobile enrollment evidence',
      'Mobile storage protection check', 'External system connection review', 'Portable storage restrictions',
      'Public content review record',
    ]],
    ['AT', 'Awareness and training', 'Training lead', [
      'Risk awareness attendance', 'Role training records', 'Insider risk reporting exercise',
    ]],
    ['AU', 'Audit and accountability', 'SOC lead', [
      'Log source and retention inventory', 'Attribution sample', 'Event selection review',
      'Logging outage drill', 'Correlation exercise', 'Audit reporting test', 'Clock sync report',
      'Tamper protection check', 'Audit administrator roster',
    ]],
    ['CM', 'Configuration management', 'Platform lead', [
      'Inventory against baseline', 'Hardening compliance evidence', 'Approved change record',
      'Security impact review', 'Change access policy', 'Minimal function profile',
      'Service and port review', 'Software execution policy test', 'User installation review',
    ]],
    ['IA', 'Identification and authentication', 'Identity lead', [
      'User and device inventory', 'Authentication trace', 'MFA coverage and exception test',
      'Replay resistance evidence', 'Identifier reuse policy', 'Inactive account test',
      'Password policy configuration', 'Password history test', 'Temporary secret rotation test',
      'Credential storage and transport review', 'Authentication masking test',
    ]],
    ['IR', 'Incident response', 'Incident lead', [
      'Response playbook exercise', 'Reporting chain and incident register', 'Response drill and lessons',
    ]],
    ['MA', 'Maintenance', 'Operations lead', [
      'Service records', 'Maintenance access inventory', 'Offsite sanitization record',
      'Diagnostic media review', 'Remote support MFA and closure test', 'Supervision log',
    ]],
    ['MP', 'Media protection', 'Data custodian', [
      'Media storage safeguards', 'Media authorization roster', 'Destruction certificate',
      'Marking review', 'Media custody log', 'Transit encryption evidence', 'Removable media policy test',
      'Media ownership inventory', 'Backup confidentiality test',
    ]],
    ['PS', 'Personnel security', 'Personnel lead', ['Screening process evidence', 'Transfer and exit test']],
    ['PE', 'Physical protection', 'Facilities lead', [
      'Site access roster', 'Facility monitoring records', 'Visitor escort log', 'Entry audit sample',
      'Access device inventory', 'Alternate workplace review',
    ]],
    ['RA', 'Risk assessment', 'Risk owner', [
      'Risk register and review', 'Vulnerability assessment schedule and records', 'Remediation tracking',
    ]],
    ['CA', 'Security assessment', 'Assurance lead', [
      'Control assessment results', 'Remediation milestones', 'Monitoring plan and observations',
      'System security plan and boundary diagrams',
    ]],
    ['SC', 'System and communications protection', 'Security architect', [
      'Boundary flow review', 'Secure engineering review', 'Administrative plane separation',
      'Shared resource isolation test', 'Public service isolation evidence', 'Default deny test',
      'Split tunnel restriction', 'Transit confidentiality evidence', 'Connection timeout test',
      'Key custody and lifecycle review', 'Validated module certificate, version, mode and operating environment',
      'Collaboration device settings', 'Mobile code policy', 'Voice service inventory',
      'Session authenticity test', 'At-rest confidentiality evidence',
    ]],
    ['SI', 'System and information integrity', 'SOC lead', [
      'Flaw remediation records', 'Malicious code protection coverage', 'Advisory intake evidence',
      'Protection update report', 'File check schedule and results', 'Traffic monitoring coverage',
      'Unauthorized use review',
    ]],
  ];
  // 32 CFR 170.14(c)(4), Table 1. Suffix numbers are deliberately sparse.
  const enhanced = {
    AC: { 2: 'Organization-issued resource enforcement', 3: 'Cross-domain transfer control test' },
    AT: { 1: 'Onboarding, event-triggered and annual threat training', 2: 'Role drills and feedback records' },
    CM: { 1: 'Authoritative component registry', 2: 'Automated drift and controlled remediation evidence',
      3: 'Automated inventory reconciliation' },
    IA: { 1: 'Mutual device authentication and replay tests', 3: 'Device trust admission test' },
    IR: { 1: '24/7 SOC roster and escalation drill', 2: 'Response team deployment within 24 hours' },
    PS: { 2: 'Adverse information response process' },
    RA: { 1: 'Threat inputs to risk decisions', 2: 'Aperiodic and event-driven hunt records',
      3: 'Analyst automation evaluation', 4: 'SSP decision rationale and risk record',
      5: 'Annual and event-driven effectiveness reviews', 6: 'Supply chain risk tracking',
      7: 'Annual and event-driven supplier plan updates' },
    CA: { 1: 'Independent test evidence at least annually and after significant changes' },
    SC: { 4: 'Isolation design and verification' },
    SI: { 1: 'Critical software integrity verification', 3: 'Specialized asset scope or segregation evidence',
      6: 'Threat indicator and mitigation intake records' },
  };
  const rows = [];
  for (const [i, [family, name, owner, evidence]] of families.entries()) {
    function add(level, index, example) {
      rows.push(Object.freeze({ id: family + '.L' + level + '-3.' + (i + 1) + '.' + index,
        level, family, name, owner, example, status: 'not-assessed' }));
    }
    evidence.forEach((item, j) => add(2, j + 1, item));
    for (const [k, item] of Object.entries(enhanced[family] || {})) add(3, k + 'e', item);
  }
  const register = Object.freeze({ reference: '32 CFR 170.14(c)(3)-(4)', scope: 'planning-only',
    cuiAuthorized: false, rows: Object.freeze(rows) });
  if (typeof module === 'object' && module.exports) module.exports = register;
  else root.PadControls = register;
})(globalThis);
