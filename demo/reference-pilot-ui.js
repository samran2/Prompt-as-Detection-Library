(function (root) {
  'use strict';
  const states = [
    ['unknown', 'Unknown'], ['confirmed', 'Confirmed by you'], ['missing', 'Missing'],
  ];
  const labels = Object.fromEntries(states);
  const sourceHosts = new Set(['attack.mitre.org', 'learn.microsoft.com', 'docs.aws.amazon.com']);
  const sysmonPath = '/microsoft/MSTIC-Sysmon/blob/ad23e3703bd4fbe3d84bc32a46310fa2ae60f996/windows/schemas/sysmonv13.30_4.81.xml';
  const categories = [
    ['endpoint', 'Endpoint'], ['identity', 'Identity'], ['cloud-audit', 'Cloud audit'],
  ];

  function create({ document, pilot, cases, model, expansionModel, getProfiles, getSelectedId, getSelectedTechniqueId }) {
    const $ = name => document.getElementById('reference-pilot-' + name);
    if (!pilot || !model || !$('dialog')) return null;
    const available = [pilot, ...(expansionModel && Array.isArray(cases) ? cases : [])];
    let current;
    let openedTechnique;
    let profileKey = '';
    let facts = { table: 'unknown', fields: {} };
    let profiles = [];
    let table;
    let fields;
    const dialog = $('dialog');
    const picker = $('case');
    const profile = $('profile');
    const draft = $('draft');
    const button = $('open');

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
      let url;
      try { url = new URL(source.url); }
      catch { return null; }
      const pinnedSysmon = url.hostname === 'github.com' && url.pathname === sysmonPath && !url.search;
      if (url.protocol !== 'https:' || url.port || url.username || url.password ||
          !(sourceHosts.has(url.hostname) || pinnedSysmon)) return null;
      const link = element('a', source.title);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }

    function renderEvidence(reference) {
      const evidence = reference.evidence;
      const summary = element('dl');
      summary.className = 'pilot-results';
      for (const [name, value] of [
        ['Lifecycle', 'Generated'],
        ['Structural check', evidence.structural.status],
        ['Local simulation', evidence.simulation.passed + '/' + evidence.simulation.total + ' synthetic cases matched expectations'],
        ['Native engine', 'Not run. ' + evidence.native.reason],
        ['Evidence freshness', evidence.freshness],
      ]) summary.append(element('dt', name), element('dd', value));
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
      const details = element('details');
      details.append(element('summary', 'Test outcomes, simulator and SHA-256'), outcomes,
        element('p', [evidence.simulation.engine.id, evidence.simulation.engine.version, evidence.simulation.engine.runtime].join(' · ')), hashes);
      const sources = element('ul');
      for (const source of reference.sources) {
        const link = evidenceLink(source);
        if (link) {
          const item = element('li');
          item.append(link);
          sources.append(item);
        }
      }
      const limitations = element('ul');
      limitations.append(...reference.limits.map(text => element('li', text)));
      $('evidence-body').replaceChildren(summary, details, sources, limitations);
    }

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
      const eligible = model.compatibleProfile(current, active);
      const assessment = model.assess(current, active, facts);
      const gaps = assessment.rows.filter(row => row.state !== 'confirmed');
      const confirmed = current === pilot ? 'table and all five fields' : 'table and all required fields';
      $('readiness').textContent = assessment.status === 'ready'
        ? 'Confirmed for drafting · ' + confirmed
        : !eligible ? assessment.reasons[0] : 'Needs input · ' + gaps.map(row => row.name + ' (' + labels[row.state] + ')').join(', ');
      $('confirm-all').disabled = !eligible;
      table.value = facts.table;
      table.disabled = !eligible;
      for (const [name, select] of fields) {
        select.value = facts.fields[name] || 'unknown';
        select.disabled = !eligible || facts.table !== 'confirmed';
      }
      const draftModel = current === pilot ? model : expansionModel;
      draft.value = draftModel.buildDraft(current, assessment);
      $('copy-status').textContent = '';
    }

    function selectCase(reference) {
      if (reference === current) return;
      current = reference;
      picker.value = reference.id;
      reset();
      $('fields').replaceChildren();
      $('field-options').open = false;
      table = control(reference.table, 'table', 'Normalized local table');
      table.addEventListener('change', () => {
        facts.table = table.value;
        if (facts.table !== 'confirmed') facts.fields = {};
        render();
      });
      fields = new Map(reference.fields.map(field => [field.name,
        control(field.name, 'field-' + field.name, field.meaning)]));
      for (const [name, select] of fields) select.addEventListener('change', () => {
        facts.fields[name] = select.value;
        render();
      });
      $('id').textContent = reference.id + ' · v' + reference.version + ' · ATT&CK ' + reference.techniqueId;
      $('title').textContent = reference.title;
      $('requirements').textContent = reference.table + ' · ' + [...fields.keys()].join(', ');
      renderEvidence(reference);
    }

    if (available.length > 1) {
      for (const [category, label] of categories) {
        const group = element('optgroup');
        group.label = label;
        for (const reference of available.filter(item => (item === pilot ? 'identity' : item.category) === category)) {
          group.append(option(reference.id, reference.title + ' (' + reference.techniqueId + ')'));
        }
        picker.append(group);
      }
      picker.addEventListener('change', () => {
        const reference = available.find(item => item.id === picker.value);
        if (reference) {
          selectCase(reference);
          render();
        }
      });
      $('case-group').hidden = false;
    }
    selectCase(pilot);
    profile.addEventListener('change', render);
    $('confirm-all').addEventListener('click', () => {
      if (!model.compatibleProfile(current, selected())) return;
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
      const techniqueId = getSelectedTechniqueId();
      if (techniqueId !== openedTechnique) {
        openedTechnique = techniqueId;
        selectCase(available.find(reference => reference.techniqueId === techniqueId) || pilot);
      }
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
