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
    let facts = { fields: {} };
    let accepted = false;
    let declared = new Map();
    let profiles = [];
    let table;
    let fields;
    const dialog = $('dialog');
    const picker = $('case');
    const profile = $('profile');
    const draft = $('draft');
    const button = $('open');
    const fit = root.PAD_REFERENCE_PROFILE_FIT;
    const fitCases = new Map();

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
      facts = { fields: {} };
      accepted = false;
      declared = new Map();
    }
    function renderFit(active) {
      if (!fit) return;
      const compatible = available.filter(item => model.compatibleProfile(item, active));
      const entries = fit.forCases(declared, compatible);
      const confirmation = $('fit-confirm');
      $('fit-review').hidden = entries.length === 0;
      confirmation.disabled = accepted;
      $('fit-help').textContent = accepted
        ? 'Confirmed for this profile revision in this tab. The evidence for each case is published separately.'
        : fitHelp(compatible.length > 0, entries.length > 0);
      $('fit-mappings').replaceChildren(...entries.map(([key, entry]) =>
        element('li', entry.state === 'missing' ? key + ' · Missing' : key + ' = ' + entry.value)));
      let ready = 0;
      for (const item of available) {
        const input = fit.factsFor(item, accepted ? declared : new Map(), item === current ? facts : {});
        const assessment = model.assess(item, active, input);
        if (assessment.status === 'ready') ready++;
        const missing = assessment.rows.filter(row => row.state === 'missing').length;
        const unknown = assessment.rows.filter(row => row.state === 'unknown').length;
        fitCases.get(item.id).textContent = assessment.status === 'ready' ? 'Ready to draft'
          : missing ? 'Missing ' + missing + ' · Unknown ' + unknown : 'Unknown ' + unknown;
      }
      $('fit-count').textContent = ready + ' of ' + available.length + ' reference cases ready to draft.';
    }
    function fitHelp(compatible, hasMappings) {
      if (!compatible) return 'Select a Platform-neutral user profile to check these reference cases.';
      if (hasMappings) return 'Review these local names and gaps before confirming them for all listed cases.';
      return 'Add explicit mappings to the saved profile, for example WindowsSecurity4720 = SecurityEvent and WindowsSecurity4720.EventID = EventCode. You can also confirm fields for a single case.';
    }
    function render() {
      const active = selected();
      const key = active ? JSON.stringify(active) : '';
      if (key !== profileKey) {
        reset();
        profileKey = key;
        if (fit) {
          declared = fit.read(active);
          $('fit-review').open = true;
        }
      }
      const eligible = model.compatibleProfile(current, active);
      const input = fit?.factsFor(current, accepted ? declared : new Map(), facts) ?? facts;
      const assessment = model.assess(current, active, input);
      const gaps = assessment.rows.filter(row => row.state !== 'confirmed');
      const confirmed = current === pilot ? 'table and all five fields' : 'table and all required fields';
      $('readiness').textContent = assessment.status === 'ready'
        ? 'Confirmed for drafting · ' + confirmed
        : !eligible ? assessment.reasons[0] : 'Needs input · ' + gaps.map(row => row.name + ' (' + labels[row.state] + ')').join(', ');
      $('confirm-all').disabled = !eligible;
      table.value = input.table || 'unknown';
      table.disabled = !eligible;
      for (const [name, select] of fields) {
        select.value = input.fields[name] || 'unknown';
        select.disabled = !eligible || input.table !== 'confirmed';
      }
      const draftModel = current === pilot ? model : expansionModel;
      draft.value = draftModel.buildDraft(current, assessment);
      if (eligible && input.mapping?.length) {
        draft.value += '\n\nAnalyst-confirmed local schema mappings (literal identifiers):\n' + input.mapping.join('\n');
      }
      $('copy-status').textContent = '';
      renderFit(active);
    }

    function selectCase(reference) {
      if (reference === current) return;
      current = reference;
      picker.value = reference.id;
      facts = { fields: {} };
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
    if (fit) {
      for (const item of available) {
        const row = element('li');
        const choose = element('button', item.title);
        choose.type = 'button';
        choose.addEventListener('click', () => {
          selectCase(item);
          render();
          $('requirements-title').focus();
        });
        const state = element('span');
        fitCases.set(item.id, state);
        row.append(choose, state);
        $('fit-cases').append(row);
      }
      $('fit-confirm').addEventListener('click', () => {
        if (!fit.forCases(declared, available.filter(item => model.compatibleProfile(item, selected()))).length) return;
        accepted = true;
        $('fit-review').open = false;
        render();
        $('fit-count').focus();
      });
      $('fit-count').tabIndex = -1;
      $('requirements-title').tabIndex = -1;
      $('fit').hidden = false;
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
