(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./environment.js'));
  else root.PAD_REFERENCE_PROFILE_FIT = factory(root.PAD_ENVIRONMENT);
})(globalThis, function (environment) {
  'use strict';

  const tablePattern = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/u;
  const fieldPattern = /^[A-Za-z_][A-Za-z0-9_]{0,63}\.[A-Za-z_][A-Za-z0-9_]{0,63}$/u;
  const identifier = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*){0,7}$/u;

  function read(profile) {
    const declarations = new Map();
    let checked;
    try { checked = environment.validate(profile); } catch { return declarations; }
    if (checked.provenance !== 'user') return declarations;
    for (const [block, pattern] of [[checked.tables, tablePattern], [checked.fieldMappings, fieldPattern]]) {
      for (const raw of block.split(/\r?\n/u)) {
        const line = raw.trim();
        const missing = line.startsWith('!');
        const [key, value, extra] = (missing ? line.slice(1) : line).split('=').map(part => part.trim());
        const valid = missing ? value === undefined : value?.length <= 128 && identifier.test(value) && extra === undefined;
        if (!pattern.test(key) || !valid) continue;
        declarations.set(key, declarations.has(key) ? null : { state: missing ? 'missing' : 'confirmed', value });
      }
    }
    return declarations;
  }

  function factsFor(reference, declarations, manual) {
    const tableEntry = declarations.get(reference.table);
    const table = manual.table ?? tableEntry?.state ?? 'unknown';
    const fields = {};
    const mapping = [];
    if (table === 'confirmed' && tableEntry?.state === 'confirmed') mapping.push(reference.table + ' = ' + tableEntry.value);
    for (const {name} of reference.fields) {
      const fieldEntry = declarations.get(reference.table + '.' + name);
      const override = manual.fields && Object.hasOwn(manual.fields, name) ? manual.fields[name] : undefined;
      fields[name] = table === 'confirmed' ? override ?? fieldEntry?.state ?? 'unknown' : 'unknown';
      if (fields[name] === 'confirmed' && fieldEntry?.state === 'confirmed' && mapping.length) {
        mapping.push(name + ' = ' + fieldEntry.value);
      }
    }
    return { table, fields, mapping };
  }

  function forCases(declarations, references) {
    const keys = new Set(references.flatMap(item => [item.table, ...item.fields.map(field => item.table + '.' + field.name)]));
    return [...declarations].filter(([key, entry]) => keys.has(key) && entry);
  }

  return Object.freeze({ read, factsFor, forCases });
});
