/* Local-only orchestration; imported text never becomes markup or instructions. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const MAX_IMPORT_BYTES = 256 * 1024;
  const catalog = globalThis.PAD_CATALOG;
  let plan = null;
  let planRevision = 0;
  let importRevision = 0;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const report = (id, message) => { $(id).textContent = message; };
  const download = (name, value) => {
    const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = make('a'); anchor.href = url; anchor.download = name;
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const action = (id, statusId, handler) => {
    $(id).addEventListener('click', async () => {
      $(id).disabled = true;
      try { await handler(); }
      catch (error) { report(statusId, `Could not complete action: ${error.message}`); }
      finally { $(id).disabled = id === 'lab-template' ? !plan : false; }
    });
  };
  const selected = id => {
    const value = $(id).value.trim().toUpperCase();
    const record = catalog.find(item => item.id === value);
    if (!record) throw new Error('Choose an active ATT&CK 19.2 technique ID.');
    return record;
  };
  $('research-theme').addEventListener('change', event => {
    if (event.target.value === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = event.target.value;
  });
  const missing = ['PAD_NAVIGATOR', 'PAD_CAR', 'PAD_CAR_CATALOG', 'PAD_ATTACK_FLOW', 'PAD_ROBUSTNESS', 'PAD_LAB', 'PAD_RESEARCH_UI', 'PAD'].filter(key => !globalThis[key]);
  if (!Array.isArray(catalog) || missing.length) {
    report('research-status', 'Research modules are unavailable. Reload or open a complete local build. The technique library is still available.');
    return;
  }

  const recordsByDomainAndId = new Map(catalog.map(record => [`${record.domain}:${record.id}`, record]));
  const MATRIX_PREVIEW_SIZE = 8;
  let coverage;
  function techniqueLinks(ids) {
    const list = make('ul', undefined, 'matrix-techniques');
    for (const id of ids) {
      const record = recordsByDomainAndId.get(`${coverage.domain}:${id}`);
      const item = make('li');
      const link = make('a');
      link.href = `./index.html?${new URLSearchParams({ domain: coverage.domain, technique: id })}#evidence-overview`;
      link.append(make('span', id, 'matrix-technique-id'), make('strong', record.name, 'matrix-technique-name'));
      if (record.kind === 'subtechnique') link.classList.add('matrix-subtechnique');
      item.append(link);
      list.append(item);
    }
    return list;
  }
  function renderMatrix() {
    const filter = $('coverage-tactic').value;
    const tactics = coverage.tactics.filter(tactic => !filter || tactic.id === filter);
    const matrix = $('coverage-matrix');
    matrix.dataset.scope = filter ? 'single' : 'all';
    matrix.replaceChildren(...tactics.map(tactic => {
      const column = make('section', undefined, 'coverage-tactic');
      const heading = make('h3', tactic.name);
      heading.id = 'matrix-tactic-' + tactic.id;
      column.setAttribute('aria-labelledby', heading.id);
      const header = make('header');
      header.append(heading, make('p', `${tactic.total} techniques`));
      column.append(header);
      const ids = tactic.techniqueIds;
      if (!ids.length) column.append(make('p', 'No active techniques in this source snapshot.', 'matrix-empty'));
      else if (filter || ids.length <= MATRIX_PREVIEW_SIZE) column.append(techniqueLinks(ids));
      else {
        column.append(techniqueLinks(ids.slice(0, MATRIX_PREVIEW_SIZE)));
        const more = make('details');
        more.append(make('summary', `Show ${ids.length - MATRIX_PREVIEW_SIZE} more`));
        more.addEventListener('toggle', () => {
          if (more.open && more.childElementCount === 1) more.append(techniqueLinks(ids.slice(MATRIX_PREVIEW_SIZE)));
        });
        column.append(more);
      }
      return column;
    }));
    matrix.scrollLeft = 0;
    matrix.scrollTop = 0;
  }
  function renderCoverage() {
    coverage = PAD_NAVIGATOR.summarize(catalog, { domain: $('coverage-domain').value });
    report('coverage-counts', `${coverage.total} generated · ${coverage.reviewed} reviewed · ${coverage.labValidated} lab-validated`);
    $('coverage-tactic').replaceChildren(...[['', 'All tactics'], ...coverage.tactics.map(item => [item.id, item.name])]
      .map(([id, name]) => { const option = make('option', name); option.value = id; return option; }));
    renderMatrix();
  }
  $('coverage-domain').addEventListener('change', renderCoverage);
  $('coverage-tactic').addEventListener('change', renderMatrix);
  action('navigator-export', 'research-status', () => {
    const domain = $('coverage-domain').value;
    download(`navigator-${domain.toLowerCase()}-19.2.json`, PAD_NAVIGATOR.createLayer(catalog, { domain }));
    report('research-status', `${domain} Navigator layer downloaded. Generated coverage only.`);
  });

  let car;
  try { car = PAD_CAR.createLibrary(PAD_CAR_CATALOG); }
  catch { report('research-status', 'CAR source data is invalid. Reload or open a complete local build.'); return; }
  const carView = PAD_RESEARCH_UI.createCar({document, root: $('car-results'), library: car});
  function renderCar() { carView.show(selected('car-technique')); }
  action('car-find', 'research-status', renderCar);

  function invalidatePlan() {
    plan = null; planRevision += 1; importRevision += 1;
    $('lab-template').disabled = true; $('lab-file').disabled = true; $('lab-file').value = '';
    $('lab-result').hidden = true; $('lab-result').textContent = '';
    report('lab-status', 'Selection or plan details changed. Create a new plan before importing evidence.');
  }
  const flowRecords = snapshot => snapshot.steps.map(id => catalog.find(record => record.id === id));
  const flow = PAD_RESEARCH_UI.createFlow({document, catalog,
    list: $('flow-steps'), empty: $('flow-empty'), addButton: $('flow-add'),
    exportButton: $('flow-export'), clearButton: $('flow-clear'),
    search: $('flow-search'), choice: $('flow-choice'), status: $('flow-status'), title: $('flow-name'),
    onChange: invalidatePlan,
    onExport: snapshot => download('attack-flow-hypothesis.json', PAD_ATTACK_FLOW.createFlow(flowRecords(snapshot), {title: snapshot.title})),
  });

  for (const [id, entries] of [['assessment-level', PAD_ROBUSTNESS.LEVELS], ['assessment-origin', PAD_ROBUSTNESS.ORIGINS]]) {
    $(id).replaceChildren(...entries.map(entry => { const option = make('option', entry.label); option.value = entry.value; return option; }));
  }
  action('assessment-export', 'assessment-status', () => {
    const input = { level: Number($('assessment-level').value), origin: $('assessment-origin').value };
    for (const key of ['telemetry', 'observable', 'rationale', 'benignContext', 'evidenceReference']) input[key] = $(`assessment-${key}`).value;
    download('manual-robustness-assessment.json', PAD_ROBUSTNESS.createAssessment(selected('assessment-technique'), input));
    report('assessment-status', 'Manual, unverified assessment downloaded. Review status is unchanged.');
  });
  for (const id of ['lab-title-input', 'lab-authorization']) $(id).addEventListener('input', invalidatePlan);
  action('lab-plan', 'lab-status', async () => {
    const revision = planRevision;
    const next = await PAD_LAB.createPlan(flowRecords(flow.snapshot()), { title: $('lab-title-input').value, authorizationReference: $('lab-authorization').value });
    if (revision !== planRevision) throw new Error('Plan inputs changed while preparing the export. Please retry.');
    plan = next; download('offline-lab-plan.json', plan);
    $('lab-template').disabled = false; $('lab-file').disabled = false;
    report('lab-status', 'Plan prepared locally. Download the result template for a separately authorized lab.');
  });
  action('lab-template', 'lab-status', async () => {
    if (!plan) throw new Error('Create a current plan first.');
    const currentPlan = plan;
    const template = await PAD_LAB.createResultTemplate(currentPlan);
    if (currentPlan !== plan) throw new Error('Plan changed during export. Please retry.');
    download('lab-result-template.json', template);
    report('lab-status', 'Template downloaded. Replace empty evidence fields with actual laboratory evidence before importing.');
  });
  $('lab-file').addEventListener('change', async () => {
    const file = $('lab-file').files[0]; const currentPlan = plan;
    const revision = ++importRevision;
    $('lab-result').hidden = true; $('lab-result').textContent = '';
    try {
      if (!currentPlan) throw new Error('Create a current plan first.');
      if (!file || file.size > MAX_IMPORT_BYTES) throw new Error('Choose a JSON result envelope of at most 256 KiB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      const imported = await PAD_LAB.importResults(text, currentPlan);
      if (currentPlan !== plan || revision !== importRevision) return;
      $('lab-result').textContent = JSON.stringify(imported, null, 2); $('lab-result').hidden = false;
      report('lab-status', 'Envelope accepted structurally. Evidence remains unverified; prompt validation is unchanged.');
    } catch (error) { if (revision === importRevision) report('lab-status', `Import rejected: ${error.message}`); }
    finally { if (revision === importRevision) $('lab-file').value = ''; }
  });

  try {
    renderCoverage(); flow.render(); renderCar();
    globalThis.PAD_RESEARCH_SOURCES?.render({ document, root: $('research-external-sources') });
    $('research-content').hidden = false;
    report('research-status', 'Ready. All inputs stay in this browser and clear on reload. Exported files are your responsibility.');
  } catch {
    report('research-status', 'Research data could not be initialized. Reload or use a complete local build.');
  }
})();
