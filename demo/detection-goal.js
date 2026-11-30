(() => {
  'use strict';

  const MAX_GOAL_LENGTH = 240;
  const TECHNIQUE_ID = /(?<![a-z0-9.])(?:aml\.)?t\d{4}(?:\.\d{3})?(?![a-z0-9]|\.\d)/g;
  const TARGETS = [
    ['Platform-neutral', /\b(?:platform|vendor) neutral\b/g],
    ['Sentinel KQL', /\b(?:microsoft )?sentinel(?:issa|iin|in|ia)?(?: kql)?\b/g],
    ['Defender XDR', /\b(?:microsoft )?defender xdr\b/g],
    ['Splunk SPL', /\bsplunk(?:issa|iin|in|ia)?(?: spl)?\b/g],
    ['Panther Python', /\bpanther(?:issa|iin|in|ia)?(?: python)?\b/g],
    ['Sigma', /\bsigma(?:lla|ssa|na)?(?: yaml)?\b/g],
  ];
  const MODES = [
    ['hunt', /^(?:hunt|uhkahaku|etsi)\b/],
    ['triage', /^(?:triage|investigate|triagoi|arvioi)\b/],
    ['validate', /^(?:validate|test|verify|testaa|validoi)\b/],
  ];
  const STOP = new Set([
    'a', 'an', 'and', 'for', 'from', 'how', 'i', 'in', 'of', 'on', 'or', 'the', 'to', 'using', 'want', 'we', 'with',
    'detect', 'detection', 'hunt', 'investigate', 'kql', 'monitor', 'please', 'possible', 'suspicious', 'signs', 'test', 'triage', 'validate', 'verify',
    'haluan', 'havaitse', 'havaita', 'etsi', 'uhkahaku', 'arvioi', 'triagoi', 'testaa', 'validoi', 'tai', 'ja', 'ssa',
  ]);
  const ALIASES = {
    'T1136.001': [
      'create local Windows user account', 'local user account creation', 'new local account',
      'paikallisen kayttajatilin luonti', 'paikallisen kayttajan luonti',
    ],
    'T1059.001': ['powershell execution', 'powershellin suoritus'],
    T0843: ['controller program transfer', 'transfer program to industrial controller', 'ohjaimen ohjelman siirto'],
    'AML.T0051.001': ['indirect prompt injection from retrieved document', 'ohje haetussa asiakirjassa', 'epasuora prompt injection'],
  };

  const ENGLISH_FORMS = new Map([
    ['accounts', 'account'], ['users', 'user'], ['created', 'create'], ['creating', 'create'], ['creation', 'create'],
    ['newly', 'new'], ['downloads', 'download'], ['downloaded', 'download'], ['downloading', 'download'],
    ['executed', 'execute'], ['executing', 'execute'], ['execution', 'execute'],
    ['transferred', 'transfer'], ['transferring', 'transfer'], ['transfers', 'transfer'],
  ]);

  const fold = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = value => [...new Set((value.match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => !STOP.has(word)).map(word => ENGLISH_FORMS.get(word) || word))];

  function score(title, query) {
    const words = terms(fold(title));
    const matched = words.filter(word => query.has(word)).length;
    if (matched < Math.min(2, query.size) || (matched < words.length && matched * 3 < query.size * 2)) return 0;
    return matched / query.size + matched / words.length;
  }

  function suggest(goal, records) {
    if (typeof goal !== 'string' || goal.length > MAX_GOAL_LENGTH) return null;
    const input = fold(goal.trim());
    if (!input) return null;
    const simplified = input.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const task = simplified.replace(/^please /, '').replace(/^(?:i want to|haluan) /, '');
    const mode = MODES.find(([, pattern]) => pattern.test(task))?.[0] || 'detect';
    const matchedTargets = [];
    let keywords = simplified;
    for (const [target, pattern] of TARGETS) {
      const remainder = keywords.replace(pattern, ' ');
      if (remainder !== keywords) matchedTargets.push(target);
      keywords = remainder;
    }
    const recognizedTarget = matchedTargets[0];
    const ambiguousTarget = matchedTargets.length > 1 ||
      (/\bkql\b/.test(keywords) && !['Sentinel KQL', 'Defender XDR'].includes(recognizedTarget));
    const target = recognizedTarget && !ambiguousTarget ? recognizedTarget : 'Platform-neutral';
    const ids = [...new Set(input.match(TECHNIQUE_ID) || [])].map(id => id.toUpperCase());
    const query = new Set(terms(keywords));
    let matches = [];
    if (ids.length) matches = ids.filter(id => records.some(record => record.id === id)).slice(0, 3);
    else if (query.size) {
      matches = records.map(record => ({
        id: record.id,
        score: Math.max(score(record.name, query), ...(ALIASES[record.id] || []).map(alias => score(alias, query))),
      })).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, 'en'))
        .slice(0, 3).map(item => item.id);
    }
    return { mode, target, matches, ambiguousTarget, allowProfileTarget: !recognizedTarget && !ambiguousTarget };
  }

  const api = Object.freeze({ MAX_GOAL_LENGTH, suggest });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.PAD_DETECTION_GOAL = api;
})();
