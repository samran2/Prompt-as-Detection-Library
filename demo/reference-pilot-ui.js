(function (root) {
  'use strict';
  const states = [
    ['unknown', 'Unknown'], ['confirmed', 'Confirmed by you'], ['missing', 'Missing'],
  ];
  const labels = Object.fromEntries(states);
  const sourceHosts = new Set(['attack.mitre.org', 'learn.microsoft.com']);

  function create({ document, pilot, model, getProfiles, getSelectedId }) {
    const $ = name => document.getElementById('reference-pilot-' + name);
    if (!pilot || !model || !$('dialog')) return null;
    let profileKey = '';
    let facts = { table: 'unknown', fields: {} };
    let profiles = [];
    const dialog = $('dialog');
    const profile = $('profile');
    const draft = $('draft');
    const button = $('open');
    const requirements = [pilot.table, ...pilot.fields.map(({ name }) => name)];

    function element(tag, text) {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    }
    function option(value, name) {
      const node = element('option', name);
      node.value = value;
      return node;
    }
    function control(name, id, hint) {
      const label = element('label', name);
      const select = element('select');
      select.id = 'reference-pilot-' + id;
      select.append(...states.map(([value, title]) => option(value, title)));
      label.append(select, element('small', hint));
      $('fields').append(label);
      return select;
    }
    function evidenceLink(source) {
      const url = new URL(source.url);
      if (url.protocol !== 'https:' || !sourceHosts.has(url.hostname) || url.username || url.password) return null;
      const link = element('a', source.title);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }

    const table = control(pilot.table, 'table', 'Normalized local table');
    const fields = new Map(pilot.fields.map(field => [field.name,
      control(field.name, 'field-' + field.name, field.meaning)]));
    $('id').textContent = pilot.id + ' · v' + pilot.version + ' · ATT&CK ' + pilot.techniqueId;
    $('title').textContent = pilot.title;
    $('requirements').textContent = pilot.table + ' · ' + requirements.slice(1).join(', ');
    const evidence = pilot.evidence;
    const summary = element('dl');
    summary.className = 'pilot-results';
    for (const [name, value] of [
      ['Lifecycle', 'Generated'],
      ['Structural check', evidence.structural.status],
      ['Local simulation', evidence.simulation.passed + '/' + evidence.simulation.total + ' synthetic cases matched expectations'],
      ['Native engine', 'Not run. ' + evidence.native.reason],
      ['Evidence freshness', evidence.freshness],
    ]) summary.append(element('dt', name), element('dd', value));
    const details = element('details');
    const outcomes = element('ul');
    for (const result of evidence.simulation.cases) {
      outcomes.append(element('li', result.id + ' · Expected ' + result.expected + ' · Observed ' + result.observed));
    }
    const hashes = element('dl');
    hashes.className = 'pilot-results';
    for (const [name, hash] of Object.entries(evidence.hashes)) {
      const value = element('dd');
      value.append(element('code', hash));
      hashes.append(element('dt', name), value);
    }
    details.append(element('summary', 'Test outcomes, simulator and SHA-256'), outcomes,
      element('p', [evidence.simulation.engine.id, evidence.simulation.engine.version, evidence.simulation.engine.runtime].join(' · ')), hashes);
    const sources = element('ul');
    for (const source of pilot.sources) {
      const link = evidenceLink(source);
      if (link) {
        const item = element('li');
        item.append(link);
        sources.append(item);
      }
    }
    const limitations = element('ul');
    limitations.append(...pilot.limits.map(text => element('li', text)));
    $('evidence-body').replaceChildren(summary, details, sources, limitations);

    function selected() {
      return profiles.find(item => item.id === profile.value) || null;
    }
    function reset() {
      profileKey = '';
      facts = { table: 'unknown', fields: {} };
    }
    function render() {
      const active = selected();
      const key = active ? JSON.stringify(active) : '';
      if (key !== profileKey) reset();
      profileKey = key;
      const eligible = model.compatibleProfile(pilot, active);
      const assessment = model.assess(pilot, active, facts);
      const gaps = assessment.rows.filter(row => row.state !== 'confirmed');
      $('readiness').textContent = assessment.status === 'ready'
        ? 'Confirmed for drafting · table and all five fields'
        : !eligible ? assessment.reasons[0] : 'Needs input · ' + gaps.map(row => row.name + ' (' + labels[row.state] + ')').join(', ');
      $('confirm-all').disabled = !eligible;
      table.value = facts.table;
      table.disabled = !eligible;
      for (const [name, select] of fields) {
        select.value = facts.fields[name] || 'unknown';
        select.disabled = !eligible || facts.table !== 'confirmed';
      }
      draft.value = model.buildDraft(pilot, assessment);
      $('copy-status').textContent = '';
    }
    profile.addEventListener('change', render);
    table.addEventListener('change', () => {
      facts.table = table.value;
      if (facts.table !== 'confirmed') facts.fields = {};
      render();
    });
    for (const [name, select] of fields) select.addEventListener('change', () => {
      facts.fields[name] = select.value;
      render();
    });
    $('confirm-all').addEventListener('click', () => {
      if (!model.compatibleProfile(pilot, selected())) return;
      facts = { table: 'confirmed', fields: Object.fromEntries([...fields.keys()].map(name => [name, 'confirmed'])) };
      render();
    });
    $('copy').addEventListener('click', async () => {
      const text = draft.value;
      try {
        await document.defaultView.navigator.clipboard.writeText(text);
        if (dialog.open && draft.value === text) $('copy-status').textContent = 'Draft prompt copied.';
      } catch {
        if (dialog.open && draft.value === text) {
          draft.focus();
          draft.select();
          $('copy-status').textContent = 'Clipboard unavailable. Copy the selected text.';
        }
      }
    });
    button.addEventListener('click', () => {
      const previous = profile.value;
      profiles = getProfiles();
      profile.replaceChildren(option('', 'No saved environment selected'), ...profiles.map(item => option(item.id, item.name)));
      const desired = getSelectedId() || previous;
      if (profiles.some(item => item.id === desired)) profile.value = desired;
      render();
      if (!dialog.open) dialog.showModal();
      $('title').focus();
    });
    $('close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => button.focus());
    button.hidden = false;
    return Object.freeze({ reset });
  }
  root.PAD_REFERENCE_PILOT_UI = Object.freeze({ create });
})(globalThis);
