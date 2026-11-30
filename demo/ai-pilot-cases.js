(() => {
  'use strict';
  const cases = [
    {
      id: 'local-account',
      label: 'Enterprise · Local account creation',
      query: 'Detect creation of a new local Windows user account in Microsoft Sentinel.',
      target: 'Sentinel KQL',
      telemetry: 'No Sentinel event source, table, or field mapping is confirmed.',
      domain: 'Enterprise',
      fallback: 'T1136.001',
      candidates: {
        T1098: 'Changes to permissions, credentials, or other attributes of existing accounts.',
        'T1136.001': 'Creation of a new user account local to a Windows or other host.',
        T1136: 'Creation of a new account, with the account location unspecified.',
        'T1078.003': 'Use of an existing local account.',
      },
    },
    {
      id: 'controller-download',
      label: 'ICS / OT · Controller program transfer',
      query: 'Identify a program transferred from an engineering workstation to an industrial controller outside a change window.',
      target: 'Platform-neutral',
      telemetry: 'No engineering audit source, controller identity fields, or approved change window is confirmed.',
      domain: 'ICS',
      fallback: 'T0843',
      candidates: {
        T0821: 'Changes to task scheduling or task assignments on an industrial controller.',
        T0836: 'Changes to industrial process parameters.',
        T0843: 'An engineering workstation transfers a program to an industrial controller.',
        T0889: 'Changes to the contents or logic of an industrial controller program.',
      },
    },
    {
      id: 'untrusted-document',
      label: 'ATLAS · Untrusted document content',
      query: 'Review AI application telemetry for instruction-like content originating from a retrieved document.',
      target: 'Platform-neutral',
      telemetry: 'No retrieval provenance, application trace fields, or approved benign baseline is confirmed.',
      domain: 'ATLAS',
      fallback: 'AML.T0051.001',
      candidates: {
        'AML.T0051': 'An instruction conflict involving the inputs to a language model.',
        'AML.T0051.001': 'Instruction-like content enters a language model through data retrieved from an external source.',
        'AML.T0051.002': 'Model behavior is affected when a particular trigger condition occurs.',
        'AML.T0054': 'A language model safety boundary is challenged.',
      },
    },
  ];
  for (const example of cases) {
    Object.freeze(example.candidates);
    Object.freeze(example);
  }
  const version = 1;
  const rankCount = 3;
  const api = Object.freeze({
    version, rankCount,
    route: '/v1/suggest',
    cases: Object.freeze(cases),
    getCase: id => cases.find(example => example.id === id),
    isOrigin: value => typeof value === 'string' && value.length <= 261 &&
      /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value) &&
      !/\s/.test(value),
    validates: (result, example) => {
      const ids = result?.techniqueIds;
      return result?.version === version && result.caseId === example.id && Array.isArray(ids) &&
        ids.length === rankCount && new Set(ids).size === ids.length &&
        ids.every(id => typeof id === 'string' && Object.hasOwn(example.candidates, id));
    },
  });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.PAD_AI_PILOT_CASES = api;
})();
