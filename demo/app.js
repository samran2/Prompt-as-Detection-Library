(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const attackCatalog = globalThis.PAD_CATALOG;
  const atlasCatalog = globalThis.PAD_ATLAS_CATALOG;
  const catalog = Array.isArray(attackCatalog) && Array.isArray(atlasCatalog)
    ? [...attackCatalog, ...atlasCatalog] : null;
  const core = globalThis.PAD;
  $('reload-app').addEventListener('click', () => window.location?.reload());
  const runtimeReady = Array.isArray(catalog) && catalog.length > 0 && core &&
    typeof globalThis.PAD_ENVIRONMENT?.hash === 'function' &&
    typeof globalThis.PAD_ENVIRONMENT_UI?.create === 'function' &&
    typeof globalThis.PAD_PREFERENCES?.load === 'function' &&
    typeof globalThis.PAD_PREFERENCES?.save === 'function' &&
    typeof globalThis.PAD_WORKBENCH_UI?.create === 'function' &&
    ['filterTechniques', 'composePrompt', 'exportJSONL', 'parseUiState', 'serializeUiState'].every(name => typeof core[name] === 'function');
  if (!runtimeReady) {
    $('app-status').className = 'status-screen error-state';
    $('app-status').setAttribute('role', 'alert');
    $('app-status-title').textContent = 'The local library could not be opened';
    $('app-status-detail').textContent = 'One or more published assets are missing or invalid. Reload the page; if the problem continues, use the repository issue template.';
    $('reload-app').hidden = false;
    $('workbench').setAttribute('aria-busy', 'false');
    return;
  }
  const PAGE_SIZE = 50;
  const UNSPECIFIED_PLATFORM = '__unspecified__';
  const recordIndex = new Map(catalog.map(record => [record.id, record]));
  const restored = core.parseUiState(window.location?.search || '');
  let savedTheme = 'system';
  try { savedTheme = window.localStorage?.getItem('pad-theme') || 'system'; } catch { /* Storage may be unavailable. */ }
  const initialTheme = restored.theme !== 'system' || !core.THEMES.includes(savedTheme) ? restored.theme : savedTheme;
  const state = {
    domain: restored.domain, domainSelection: restored.domainSelection || restored.domain,
    selected: recordIndex.get(restored.technique) || null,
    visible: [], page: 0, drafts: new Map(), templates: new Map(), templateContexts: new Map(), templateEnvironments: new Map(), context: '', key: '',
    environment: null, environmentHash: '',
    compare: restored.compare.filter(id => recordIndex.has(id)), theme: initialTheme, unresolvedTechnique: '',
  };
  let workspaceUI = null;
  let environmentUI = null;
  let deskUI = null;
  let restoringWorkspace = false;
  let unresolvedFlow = null;
  let flowView = null;
  let carView = null;
  const sources = { attack: '19.2', atlas: '2026.08', d3fend: '1.6.0', car: '1b922fe1527d956e222a99473472e594f10f610b', attackFlow: '2.0.0' };
  const changed = () => { if (!restoringWorkspace) workspaceUI?.changed(); };
  const options = () => ({ mode: $('mode').value, target: $('target').value, context: state.context, environment: state.environment });
  const draftKey = () => `${state.selected.id}|${$('mode').value}|${$('target').value}|${state.environmentHash || 'none'}`;
  const notify = message => { $('action-status').textContent = message; };
  const resolveDomain = domain => core.normalizeDomain(domain);
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const parentCount = records => records.filter(record => record.kind !== 'subtechnique').length;
  const breakdown = records => `${parentCount(records)} techniques · ${records.length - parentCount(records)} sub-techniques`;
  const isAtlas = record => record.framework === 'ATLAS';
  const frameworkLabel = record => isAtlas(record) ? `MITRE ATLAS ${record.atlasVersion}` : `MITRE ATT&CK ${record.attackVersion || '19.2'}`;
  let defensesView = null;
  try {
    const library = globalThis.PAD_D3FEND_CATALOG && globalThis.PAD_DEFENSES?.createLibrary(globalThis.PAD_D3FEND_CATALOG);
    defensesView = globalThis.PAD_DEFENSES_UI?.create({ document, library, download });
  } catch { /* The supplemental panel retains its explicit unavailable state. */ }
  function syncUrl() {
    if (!window.location || !window.history?.replaceState) return;
    const search = core.serializeUiState({
      query: $('search').value, domain: state.domainSelection || state.domain, tactic: $('tactic').value,
      platform: $('platform').value, mode: $('mode').value, target: $('target').value,
      technique: state.selected?.id || '', compare: state.compare, theme: state.theme,
    });
    const next = `${window.location.pathname}${search}${window.location.hash || ''}`;
    window.history.replaceState(null, '', next);
    changed();
  }
  function applyTheme(theme) {
    state.theme = core.THEMES.includes(theme) ? theme : 'system';
    $('theme').value = state.theme;
    if (document.documentElement) {
      if (state.theme === 'system') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', state.theme);
    }
    try { window.localStorage?.setItem('pad-theme', state.theme); } catch { /* Storage may be unavailable. */ }
    syncUrl();
  }
  function safeSourceUrl(value, mitreOnly = false) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        (!mitreOnly || ['attack.mitre.org', 'atlas.mitre.org'].includes(url.hostname)) ? url.href : null;
    } catch { return null; }
  }
  function sourceLink(text, url, mitreOnly = false) {
    const href = safeSourceUrl(url, mitreOnly);
    const link = element(href ? 'a' : 'span', 'source-link', text);
    if (href) { link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    return link;
  }
  function sourceList(title, values) {
    const section = element('div');
    section.append(element('p', 'source-label', title));
    const list = element('ul');
    list.append(...values.map(value => element('li', 'source-text', value)));
    section.append(list);
    return section;
  }
  function renderSources(record) {
    $('attack-source-context').hidden = isAtlas(record);
    $('atlas-source-context').hidden = !isAtlas(record);
    if (isAtlas(record)) {
      $('atlas-source-maturity').textContent = `Source maturity: ${record.sourceMaturity || 'Not specified'}. This describes the threat in MITRE ATLAS, not validation of this detection prompt.`;
      for (const [id, items, empty] of [
        ['atlas-case-studies', record.caseStudies || [], 'No case study is linked to this technique in the pinned source.'],
        ['atlas-mitigations', record.mitigations || [], 'No mitigation is linked to this technique in the pinned source.'],
      ]) {
        $(id).replaceChildren(...(items.length ? items.map(item => {
          const card = element('details', 'source-card');
          card.append(element('summary', '', `${item.id} · ${item.name}`));
          card.append(element('p', 'source-text', item.description || 'No description supplied.'));
          if (item.url) card.append(sourceLink('Read on MITRE ATLAS ↗', item.url, true));
          return card;
        }) : [element('p', '', empty)]));
      }
    }
    const strategies = record.strategies || [];
    $('strategies').replaceChildren(...(strategies.length ? strategies.map(strategy => {
      const card = element('details', 'source-card');
      card.append(element('summary', '', `${strategy.id} · ${strategy.name} (${strategy.analytics.length} analytics)`));
      card.append(sourceLink('Read detection strategy on MITRE ATT&CK ↗', strategy.url, true));
      for (const analytic of strategy.analytics) {
        const detail = element('details', 'source-card');
        detail.append(element('summary', '', `${analytic.id} · ${analytic.name}`));
        detail.append(element('p', 'source-text', analytic.description || 'No analytic description supplied in this source.'));
        detail.append(element('p', '', `Platforms: ${analytic.platforms.length ? analytic.platforms.join(', ') : 'Platform not specified'}`));
        const logs = analytic.logSources.map(log => [log.name, log.channel, log.dataComponent].filter(Boolean).join(' · '));
        detail.append(sourceList('Source log references', logs.length ? logs : ['No log sources linked in this snapshot.']));
        const tuning = analytic.mutableElements.map(value => typeof value === 'string' ? value : [value.field, value.description].filter(Boolean).join(': '));
        detail.append(sourceList('Source tuning variables', tuning.length ? tuning : ['No tuning variables supplied in this snapshot.']));
        card.append(detail);
      }
      if (!strategy.analytics.length) card.append(element('p', '', 'No active analytics linked to this strategy in this snapshot.'));
      return card;
    }) : [element('p', '', 'No active detection strategies or analytics linked to this technique in the pinned snapshot.')]));
    const examples = record.procedureExamples || [];
    const count = record.procedureCount || 0;
    $('procedure-count').textContent = count ? `${count.toLocaleString()} documented procedure relationships · ${examples.length} examples shown. The complete relationship set is included in the local library files.` : 'No documented procedure relationships in this snapshot.';
    $('procedure-examples').replaceChildren(...examples.map(example => {
      const card = element('details', 'source-card');
      card.append(element('summary', '', `${example.actorId} · ${example.actorName}`));
      card.append(element('p', 'source-text', example.description));
      const references = element('div', 'source-references');
      references.append(...example.references.map(reference => sourceLink(reference.source_name || reference.external_id || 'Source reference', reference.url)));
      card.append(references);
      return card;
    }));
  }
  function renderTrust(record) {
    const validation = core.validationState(record);
    const labels = {
      generated: 'Generated · not reviewed', reviewed: `${validation.human_reviews} human review${validation.human_reviews === 1 ? '' : 's'}`,
      'lab-validated': 'Lab validated · inspect evidence', 'field-confirmed': 'Field confirmed · inspect evidence',
    };
    $('validation-level').textContent = labels[validation.level];
    $('provenance-summary').textContent = `${frameworkLabel(record)} · source linked`;
  }
  function renderRelationshipMap(record) {
    const telemetry = record.telemetry || [];
    const strategies = record.strategies || [];
    const analyticCount = strategies.reduce((sum, strategy) => sum + (strategy.analytics || []).length, 0);
    const validation = core.validationState(record);
    const outlineTelemetry = telemetry.length ? `${telemetry.slice(0, 2).join(' · ')}${telemetry.length > 2 ? ` · +${telemetry.length - 2} more` : ''}` : 'No source-listed telemetry';
    const nodes = [
      ['Technique', `${record.id} · ${record.name}`],
      ['Source-listed telemetry', telemetry.length ? `${telemetry.length} suggestion${telemetry.length === 1 ? '' : 's'} to verify locally` : 'No source-listed telemetry'],
      isAtlas(record)
        ? ['ATLAS source relationships', `${(record.caseStudies || []).length} case studies · ${(record.mitigations || []).length} mitigations`]
        : ['ATT&CK detection references', strategies.length ? `${strategies.length} strategies · ${analyticCount} analytics` : 'No linked strategy or analytic'],
      ['Native rule readiness', validation.lab_validated ? `Evidence recorded for ${validation.validated_backends.join(', ') || 'an unspecified backend'}` : `${$('target').value} remains an unvalidated draft target`],
    ];
    $('relationship-visual').replaceChildren(...nodes.map(([label, value], index) => {
      const node = element('div', `relationship-node${index === nodes.length - 1 ? ' rule-readiness' : ''}`);
      node.append(element('span', '', label), element('strong', '', value)); return node;
    }));
    const outline = [...nodes]; outline[1] = ['Source-listed telemetry', outlineTelemetry];
    $('relationship-text').replaceChildren(...outline.map(([label, value]) => element('li', '', `${label}: ${value}`)));
  }
  function comparisonValue(record, key) {
    if (!record) return 'Not selected';
    const validation = core.validationState(record);
    const values = {
      identity: `${record.id} · ${record.name}`,
      framework: frameworkLabel(record),
      domain: record.domain,
      tactics: (record.tactics || []).join(', ') || 'Not specified in source',
      platforms: (record.platforms || []).filter(value => value !== 'None').join(', ') || 'Not specified in source',
      telemetry: (record.telemetry || []).join('; ') || 'No source-listed telemetry',
      strategies: isAtlas(record) ? `${(record.mitigations || []).length} ATLAS mitigations; no native rule validation` : `${(record.strategies || []).length} linked detection strategies`,
      procedures: isAtlas(record) ? `${(record.caseStudies || []).length} ATLAS case studies` : `${record.procedureCount || 0} documented procedure relationships`,
      validation: validation.level === 'generated' ? 'Generated; no human or lab validation recorded' : `${validation.level}; ${validation.human_reviews} human reviews`,
    };
    return values[key];
  }
  function renderComparison() {
    const records = state.compare.map(id => recordIndex.get(id)).filter(Boolean);
    $('compare-count').textContent = String(records.length);
    $('comparison-region').hidden = records.length === 0;
    const selectedIncluded = Boolean(state.selected && state.compare.includes(state.selected.id));
    $('compare-add').setAttribute('aria-pressed', String(selectedIncluded));
    $('compare-add').textContent = selectedIncluded ? 'Remove from comparison −' : 'Add to comparison ＋';
    $('compare-add').disabled = !state.selected || (!selectedIncluded && records.length >= 2);
    $('compare-add').setAttribute('aria-label', selectedIncluded ? `Remove ${state.selected?.id} from comparison` : `Add ${state.selected?.id || 'technique'} to comparison`);
    const emptyComparison = element('div', 'comparison-empty');
    emptyComparison.append(element('strong', '', 'Build a focused comparison'), element('p', '', 'Add a technique, then select one more from the library.'));
    $('compare-slots').replaceChildren(...(records.length ? records.map(record => {
      const chip = element('span', 'compare-chip');
      chip.append(element('span', '', `${record.id} · ${record.name}`));
      const remove = element('button', '', '×');
      remove.setAttribute('aria-label', `Remove ${record.id} from comparison`);
      remove.addEventListener('click', () => { state.compare = state.compare.filter(id => id !== record.id); renderComparison(); syncUrl(); });
      chip.append(remove); return chip;
    }) : [emptyComparison]));
    $('compare-heading-a').textContent = records[0] ? records[0].id : 'Slot one';
    $('compare-heading-b').textContent = records[1] ? records[1].id : 'Slot two';
    const rows = [
      ['Technique', 'identity'], ['Framework', 'framework'], ['Domain', 'domain'], ['Tactics', 'tactics'], ['Platforms', 'platforms'],
      ['Telemetry suggestions', 'telemetry'], ['Detection references', 'strategies'],
      ['Documented examples', 'procedures'], ['Validation evidence', 'validation'],
    ];
    $('comparison-body').replaceChildren(...rows.map(([label, key]) => {
      const first = comparisonValue(records[0], key); const second = comparisonValue(records[1], key);
      const row = element('tr'); const heading = element('th', '', label); heading.setAttribute('scope', 'row');
      if (records.length === 2 && first !== second) heading.append(element('span', 'comparison-delta', 'Different'));
      row.append(heading, element('td', '', first), element('td', '', second)); return row;
    }));
  }
  function remember() { if (state.key) state.drafts.set(state.key, $('prompt').value); }
  function updateEditorStatus() {
    $('character-count').textContent = `${$('prompt').value.length.toLocaleString()} characters`;
    $('draft-state').textContent = $('prompt').value === state.templates.get(state.key) ? 'Draft template' : 'Edited in this tab';
    $('copy').disabled = $('download').disabled = !$('prompt').value.trim();
  }
  function loadPrompt() {
    state.key = draftKey();
    if (!state.templates.has(state.key)) {
      state.templates.set(state.key, core.composePrompt(state.selected, options()));
      state.templateContexts.set(state.key, state.context);
      state.templateEnvironments.set(state.key, state.environment ? structuredClone(state.environment) : null);
    }
    $('prompt').value = state.drafts.get(state.key) ?? state.templates.get(state.key);
    renderDraftVersions();
    updateEditorStatus();
    environmentUI?.refresh();
    notify('');
  }
  function renderDraftVersions() {
    const drafts = [...state.templates.keys()].filter(key => key.split('|')[0] === state.selected?.id);
    $('draft-versions').hidden = drafts.length < 2;
    $('draft-select').replaceChildren(...drafts.map(key => {
      const [, mode, target] = key.split('|');
      const profile = state.templateEnvironments.get(key);
      const option = element('option', '', `${mode} · ${target} · ${profile ? `${profile.name} (revision ${profile.revision})` : 'No profile'}`);
      option.value = key; return option;
    }));
    $('draft-select').value = state.key;
  }
  function selectRecord(record, userInitiated = false) {
    if (userInitiated) state.unresolvedTechnique = '';
    remember();
    state.selected = record;
    $('selected-detail').hidden = !record;
    $('no-selection').hidden = Boolean(record);
    defensesView?.render(record);
    carView?.show(record);
    globalThis.PAD_RESEARCH_SOURCES?.render({ document, root: $('desk-external-sources'), techniqueId: record?.id || '', headingLevel: 4 });
    flowView?.setSelected(record);
    workspaceUI?.selectionChanged(record);
    $('desk-flow-support').textContent = unresolvedFlow ? 'This workspace contains unresolved Flow steps. They are retained in workspace exports; clear the flow explicitly to start a new hypothesis.' : isAtlas(record || {}) ? 'ATLAS is not supported by this ATT&CK Flow exporter. Existing ATT&CK steps are retained.' : 'Add this technique without leaving your research.';
    if (unresolvedFlow) $('desk-flow-add').disabled = true;
    if (!record) { state.key = ''; $('prompt').value = ''; updateEditorStatus(); renderComparison(); environmentUI?.refresh(); syncUrl(); return; }
    $('technique-title').textContent = record.name;
    $('technique-id').textContent = record.id;
    $('breadcrumb').textContent = `${record.domain} / ${record.tactics.join(' · ')}`;
    const parent = recordIndex.get(record.parentId);
    const children = catalog.filter(item => item.parentId === record.id).length;
    $('technique-kind').textContent = record.kind === 'subtechnique' ? `Sub-technique of ${record.parentId}${parent ? ` · ${parent.name}` : ''}` : `Technique · ${children} active sub-techniques`;
    $('behavior').textContent = $('source-behavior').textContent = record.behavior;
    $('platform-tags').replaceChildren(...(record.platforms.length ? record.platforms : ['None']).map(p => element('span', '', p === 'None' ? 'Platform not specified' : p)));
    $('telemetry').replaceChildren(...(record.telemetry.length ? record.telemetry : ['No source-derived telemetry suggestions available. Confirm available logs and schema.']).map(t => element('li', '', t)));
    $('false-positives').textContent = record.falsePositives
      || 'No record-specific baseline is supplied. Compare with authorized behavior and inert benign examples in your own environment.';
    const href = safeSourceUrl(record.sourceUrl, true);
    $('source-link').removeAttribute('href');
    $('source-link').setAttribute('aria-disabled', String(!href));
    if (href) $('source-link').href = href;
    $('source-link').textContent = `Read technique on ${isAtlas(record) ? 'MITRE ATLAS' : 'MITRE ATT&CK'} ↗`;
    renderSources(record);
    renderTrust(record);
    renderRelationshipMap(record);
    for (const button of $('techniques').querySelectorAll('button')) button.setAttribute('aria-current', String(button.dataset.id === record.id));
    loadPrompt();
    renderComparison();
    syncUrl();
    deskUI?.selected(userInitiated);
  }
  function populateFilters() {
    const selectedDomain = resolveDomain(state.domain);
    const records = catalog.filter(record => !selectedDomain || record.domain === selectedDomain);
    const label = state.domainSelection ? `Domain: ${state.domainSelection}` : 'All domains';
    $('domain-count').textContent = `${label}: ${records.length} records · ${breakdown(records)}`;
    for (const [id, field, title] of [['tactic', 'tactics', 'All tactics'], ['platform', 'platforms', 'All platforms']]) {
      const choices = [...new Set(records.flatMap(r => field === 'platforms' ? (r.platforms.length ? r.platforms.map(value => value === 'None' ? UNSPECIFIED_PLATFORM : value) : [UNSPECIFIED_PLATFORM]) : r[field]))].sort();
      const makeOption = (value, text) => { const option = element('option', '', text); option.value = value; return option; };
      $(id).replaceChildren(makeOption('', title), ...choices.map(v => makeOption(v, v === UNSPECIFIED_PLATFORM ? 'Not specified' : v)));
    }
  }
  function renderActiveFilters() {
    const domainLabel = state.domainSelection;
    const values = [
      $('search').value ? `Search: “${$('search').value}”` : '',
      domainLabel ? `Domain: ${domainLabel}` : '',
      $('tactic').value ? `Tactic: ${$('tactic').value}` : '',
      $('platform').value ? `Platform: ${$('platform').value === UNSPECIFIED_PLATFORM ? 'Not specified' : $('platform').value}` : '',
    ].filter(Boolean);
    $('active-filters').hidden = values.length === 0;
    $('active-filter-text').textContent = values.join(' · ');
  }
  function filter(revealSelection = false) {
    if (!restoringWorkspace) state.unresolvedTechnique = '';
    state.visible = core.filterTechniques(catalog, { domain: state.domain, query: $('search').value, tactic: $('tactic').value, platform: $('platform').value });
    renderActiveFilters();
    const selectedIndex = revealSelection && state.selected ? state.visible.findIndex(record => record.id === state.selected.id) : -1;
    state.page = selectedIndex >= 0 ? Math.floor(selectedIndex / PAGE_SIZE) : 0;
    renderPage();
  }
  function renderPage() {
    const pages = Math.ceil(state.visible.length / PAGE_SIZE);
    state.page = Math.max(0, Math.min(state.page, pages - 1));
    const start = state.page * PAGE_SIZE;
    const records = state.visible.slice(start, start + PAGE_SIZE);
    $('result-count').textContent = `${state.visible.length} matches`;
    $('page-status').textContent = `Page ${pages ? state.page + 1 : 0} of ${pages}`;
    $('page-range').textContent = records.length ? `${start + 1}–${start + records.length} of ${state.visible.length}` : '0 matching records';
    $('page-first').disabled = $('page-previous').disabled = !state.page;
    $('page-last').disabled = $('page-next').disabled = !pages || state.page === pages - 1;
    $('empty-results').hidden = Boolean(state.visible.length);
    $('export-library').disabled = !state.visible.length;
    $('techniques').replaceChildren(...records.map(record => {
      const li = element('li');
      const button = element('button'); button.dataset.id = record.id;
      const text = element('span'); text.append(element('span', 'record-id', record.id), element('span', 'record-name', record.name));
      text.append(element('span', 'record-meta', `${record.domain} · ${record.kind === 'subtechnique' ? `Sub-technique of ${record.parentId}` : 'Technique'}`));
      const arrow = element('span', 'row-arrow', '›'); arrow.setAttribute('aria-hidden', 'true');
      button.append(text, arrow); button.addEventListener('click', () => selectRecord(record, true)); li.append(button); return li;
    }));
    $('techniques').scrollTop = 0;
    selectRecord(records.find(r => r.id === state.selected?.id) || records[0] || null);
  }
  function regenerate(applyContext = false) {
    if (!state.selected) return;
    if ($('draft-state').textContent === 'Edited in this tab' && !window.confirm('Replace the edited prompt with a fresh template? Download it first if you want to keep it.')) return;
    if (applyContext) state.context = $('context').value;
    state.drafts.delete(draftKey()); state.templates.delete(draftKey()); state.templateContexts.delete(draftKey()); state.templateEnvironments.delete(draftKey()); loadPrompt(); changed(); notify('Template updated using the applied context and profile. Other drafts are unchanged.');
  }
  function download(text, filename, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const anchor = element('a'); anchor.href = url; anchor.download = filename; anchor.hidden = true;
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  for (const target of core.TARGETS) { const option = element('option', '', target); option.value = target; $('target').append(option); }
  $('mode').value = restored.mode;
  $('target').value = restored.target;
  $('search').value = restored.query;
  $('library-count').textContent = `${catalog.length} active records`;
  $('source-versions').textContent = `ATT&CK 19.2${atlasCatalog.length ? ` · ATLAS ${atlasCatalog[0].atlasVersion}` : ''}`;
  $('coverage-summary').textContent = `${breakdown(catalog)} · ${['Enterprise', 'Mobile', 'ICS'].map(domain => `${domain} ${catalog.filter(record => record.domain === domain).length}`).join(' · ')} (OT)${atlasCatalog.length ? ` · ATLAS AI ${atlasCatalog.length}` : ''}`;
  document.querySelectorAll('[data-domain]').forEach(button => button.addEventListener('click', () => {
    state.domain = resolveDomain(button.dataset.domain);
    state.domainSelection = button.dataset.domain;
    document.querySelectorAll('[data-domain]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    populateFilters(); filter();
  }));
  for (const id of ['search', 'tactic', 'platform']) $(id).addEventListener(id === 'search' ? 'input' : 'change', () => filter());
  const clearFilters = () => {
    state.domain = ''; state.domainSelection = '';
    $('search').value = '';
    document.querySelectorAll('[data-domain]').forEach(button => button.setAttribute('aria-pressed', String(!button.dataset.domain)));
    populateFilters(); filter(); $('search').focus();
  };
  $('clear-filters').addEventListener('click', clearFilters);
  $('clear-active-filters').addEventListener('click', clearFilters);
  for (const [id, page] of [['page-first', () => 0], ['page-previous', () => state.page - 1], ['page-next', () => state.page + 1], ['page-last', () => Math.ceil(state.visible.length / PAGE_SIZE) - 1]]) {
    $(id).addEventListener('click', () => { state.page = page(); renderPage(); });
  }
  for (const id of ['mode', 'target']) $(id).addEventListener('change', () => {
    if (id === 'target') environmentUI?.cancelPending();
    if (id === 'target' && state.environment && state.environment.target !== $('target').value) {
      if (!window.confirm('Use this output target without the applied environment profile? The saved profile and existing drafts will be kept.')) { $('target').value = state.environment.target; return; }
      environmentUI?.detach();
      state.environment = null; state.environmentHash = '';
    }
    remember();
    if (state.selected) { loadPrompt(); renderRelationshipMap(state.selected); }
    syncUrl();
  });
  $('theme').addEventListener('change', () => applyTheme($('theme').value));
  $('draft-select').addEventListener('change', () => {
    const key = $('draft-select').value;
    if (!state.templates.has(key) || key.split('|')[0] !== state.selected?.id) return;
    remember();
    const [, mode, target, hash] = key.split('|');
    state.environment = structuredClone(state.templateEnvironments.get(key) || null);
    state.environmentHash = hash === 'none' ? '' : hash;
    $('mode').value = mode; $('target').value = target;
    environmentUI.restore({ ...environmentUI.snapshot(), activeEnvironment: state.environment });
    loadPrompt(); renderRelationshipMap(state.selected); syncUrl();
    notify('Saved draft opened exactly as kept. Current context settings are unchanged.');
  });
  $('prompt').addEventListener('input', () => { remember(); updateEditorStatus(); changed(); });
  $('context').addEventListener('input', () => { changed(); environmentUI?.refresh(); });
  $('apply-context').addEventListener('click', () => regenerate(true));
  $('reset-prompt').addEventListener('click', () => regenerate());
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('prompt').value); notify('Prompt copied. Review it before use.'); }
    catch { $('prompt').focus(); $('prompt').select(); notify('Clipboard unavailable. Text selected — press ⌘C / Ctrl+C, or download the .txt file.'); }
  });
  $('download').addEventListener('click', () => {
    download($('prompt').value, `${state.selected.id}-${$('mode').value}-draft.txt`, 'text/plain;charset=utf-8'); notify('Text download requested. Your browser controls where it is saved.');
  });
  $('export-research').addEventListener('click', () => {
    if (!state.selected) return;
    download(core.exportResearchJSON([state.selected], options()), `${state.selected.id}-research-record.json`, 'application/json;charset=utf-8');
    notify('Research record exported with source relationships and explicit validation status. Editor changes are not included.');
  });
  $('share-view').addEventListener('click', async () => {
    syncUrl();
    try { await navigator.clipboard.writeText(window.location.href); notify('View link copied. It includes filters and selections, never analyst context or prompt edits.'); }
    catch { notify('Clipboard unavailable. Copy the current address from your browser.'); }
  });
  $('export-library').addEventListener('click', () => {
    download(core.exportJSONL(state.visible, options()), `${state.domain.toLowerCase() || 'all-domains'}-drafts.jsonl`, 'application/x-ndjson;charset=utf-8'); notify(`${state.visible.length} generated draft templates exported across all matching pages; editor changes are not included.`);
  });
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const visibleTabs = () => tabs.filter(tab => !tab.hidden);
  const evidenceAnchors = new Set(['#evidence-overview', '#evidence-telemetry', '#evidence-references', '#desk-external-sources-title', '#evidence-review']);
  function activateTab(tab, focus = false, recordChange = true) {
    if (!tab) return;
    if (tab.hidden) {
      const hiddenName = tab.textContent.trim();
      tab = $('tab-prompt');
      notify(`${hiddenName} is hidden in Settings. Prompt opened instead.`);
    }
    tabs.forEach(button => { const selected = button === tab; button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1; $(button.getAttribute('aria-controls')).hidden = !selected; });
    if (tab.id !== 'tab-source' && evidenceAnchors.has(window.location?.hash)) {
      const { pathname, search } = window.location;
      window.history?.replaceState?.(null, '', `${pathname}${search}`);
    }
    if (focus) tab.focus();
    if (recordChange) changed();
  }
  $('show-source').addEventListener('click', () => activateTab($('tab-source'), true));
  $('compare-add').addEventListener('click', () => {
    if (!state.selected) return;
    if (state.compare.includes(state.selected.id)) state.compare = state.compare.filter(id => id !== state.selected.id);
    else if (state.compare.length < 2) state.compare.push(state.selected.id);
    renderComparison(); syncUrl();
    if (state.compare.length === 2) deskUI?.openCompare();
    else notify(state.compare.length ? 'One technique saved. Select another technique to compare.' : 'Technique removed from comparison.');
  });
  tabs.forEach(tab => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      const available = visibleTabs();
      const index = available.indexOf(tab);
      if (index < 0) return;
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % available.length;
      if (event.key === 'ArrowLeft') next = (index + available.length - 1) % available.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = available.length - 1;
      if (next !== undefined) { event.preventDefault(); activateTab(available[next], true); }
    });
  });
  $('about-open').addEventListener('click', () => $('about-dialog').showModal());
  $('about-close').addEventListener('click', () => $('about-dialog').close());
  $('about-dialog').addEventListener('close', () => $('about-open').focus());
  const tabIds = { prompt: 'tab-prompt', evidence: 'tab-source', defenses: 'tab-defenses', flow: 'tab-flow' };
  const navigate = id => {
    const record = recordIndex.get(id);
    if (!record) return;
    // Command navigation deliberately clears incompatible filters; drafts stay in memory.
    state.domain = ''; state.domainSelection = ''; $('search').value = '';
    document.querySelectorAll('[data-domain]').forEach(b => b.setAttribute('aria-pressed', String(!b.dataset.domain)));
    state.selected = record; populateFilters(); filter(true); selectRecord(record, true);
  };
  deskUI = globalThis.PAD_WORKBENCH_UI.create({ document, catalog, navigate, onChange: changed,
    preferences: globalThis.PAD_PREFERENCES,
    actions: { tab: (name, focus = true, recordChange = true) => activateTab($(tabIds[name]), focus, recordChange), announce: notify } });
  try {
    carView = globalThis.PAD_RESEARCH_UI.createCar({ document, root: $('desk-car-results'), library: globalThis.PAD_CAR.createLibrary(globalThis.PAD_CAR_CATALOG) });
    flowView = globalThis.PAD_RESEARCH_UI.createFlow({ document, catalog: attackCatalog,
      list: $('desk-flow-steps'), empty: $('desk-flow-empty'), addButton: $('desk-flow-add'),
      exportButton: $('desk-flow-export'), clearButton: $('desk-flow-clear'), status: $('desk-flow-status'), title: $('desk-flow-title'),
      onChange: snapshot => { if (unresolvedFlow && !restoringWorkspace) unresolvedFlow.title = snapshot.title; changed(); },
      onExport: snapshot => download(JSON.stringify(globalThis.PAD_ATTACK_FLOW.createFlow(snapshot.steps.map(id => recordIndex.get(id)), { title: snapshot.title }), null, 2) + '\n', 'attack-flow-hypothesis.json', 'application/json'),
    });
  } catch { $('desk-car-results').textContent = 'Supplemental research tools are unavailable. The prompt library remains available.'; }
  $('desk-flow-clear').addEventListener('click', event => {
    if (!unresolvedFlow) return;
    if (!window.confirm('Clear the unresolved Flow steps? Download your workspace first to keep them.')) {
      event.stopImmediatePropagation(); return;
    }
    unresolvedFlow = null; $('desk-flow-support').textContent = 'Start a new ATT&CK hypothesis.';
  }, true);
  async function captureWorkspace() {
    remember();
    const drafts = [...state.templates].map(([key, template]) => {
      const [techniqueId, mode, target] = key.split('|');
      return { techniqueId, mode, target, text: state.drafts.get(key) ?? template, template, context: state.templateContexts.get(key) || '',
        environment: structuredClone(state.templateEnvironments.get(key) || null), environmentSha256: key.split('|')[3] === 'none' ? null : key.split('|')[3] };
    });
    const profileState = environmentUI.snapshot();
    const snapshot = {
      profiles: profileState.profiles, activeEnvironment: profileState.activeEnvironment,
      drafts, context: state.context, contextInput: $('context').value,
      flow: unresolvedFlow ? structuredClone(unresolvedFlow) : flowView?.snapshot() || { title: 'Research hypothesis', steps: [] },
      view: { query: $('search').value, domain: state.domainSelection, tactic: $('tactic').value, platform: $('platform').value,
        mode: $('mode').value, target: $('target').value, technique: state.unresolvedTechnique || state.selected?.id || '', compare: [...state.compare], theme: state.theme,
        tab: Object.keys(tabIds).find(name => $(tabIds[name]).getAttribute('aria-selected') === 'true') || 'prompt',
        ...deskUI.snapshot(), composer: profileState.composer, guideStep: profileState.guideStep },
    };
    // Copy every mutable field before awaiting hashes so one snapshot cannot mix edits.
    await Promise.all(drafts.map(async draft => { draft.templateSha256 = await globalThis.PAD_WORKSPACE.hash(draft.template); }));
    return snapshot;
  }
  let referencePilotUI;
  async function restoreWorkspace(workspace) {
    referencePilotUI?.reset();
    environmentUI?.cancelPending();
    const activeEnvironment = workspace.activeEnvironment || null;
    const environmentHash = activeEnvironment ? await globalThis.PAD_ENVIRONMENT.hash(activeEnvironment) : '';
    restoringWorkspace = true;
    try {
      state.key = ''; state.drafts.clear(); state.templates.clear(); state.templateContexts.clear(); state.templateEnvironments.clear();
      state.environment = activeEnvironment ? structuredClone(activeEnvironment) : null; state.environmentHash = environmentHash;
      for (const draft of workspace.drafts) {
        const key = `${draft.techniqueId}|${draft.mode}|${draft.target}|${draft.environmentSha256 || 'none'}`;
        state.drafts.set(key, draft.text); state.templates.set(key, draft.template); state.templateContexts.set(key, draft.context);
        state.templateEnvironments.set(key, structuredClone(draft.environment || null));
      }
      state.context = workspace.context; $('context').value = workspace.contextInput;
      const view = workspace.view;
      environmentUI.restore({ profiles: workspace.profiles || [], activeEnvironment, composer: view.composer || 'quick', guideStep: view.guideStep || 1 });
      state.domainSelection = view.domain; state.domain = resolveDomain(view.domain);
      $('search').value = view.query; $('mode').value = view.mode; $('target').value = view.target;
      state.selected = recordIndex.get(view.technique) || null;
      state.unresolvedTechnique = view.technique && !state.selected ? view.technique : '';
      state.compare = [...view.compare];
      document.querySelectorAll('[data-domain]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.domain === view.domain)));
      populateFilters(); restoreSelect('tactic', view.tactic); restoreSelect('platform', view.platform);
      unresolvedFlow = workspace.flow.steps.some(id => !recordIndex.has(id) || isAtlas(recordIndex.get(id))) ? structuredClone(workspace.flow) : null;
      flowView?.restore(unresolvedFlow ? { title: workspace.flow.title, steps: [] } : workspace.flow);
      if (unresolvedFlow) $('desk-flow-clear').disabled = false;
      filter(true); applyTheme(view.theme); activateTab($(tabIds[view.tab])); deskUI.restore(view);
    } finally { restoringWorkspace = false; }
  }
  document.querySelectorAll('[data-domain]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.domain === state.domainSelection)));
  populateFilters();
  const restoreSelect = (id, value) => {
    if ([...$(id).children].some(option => option.value === value)) $(id).value = value;
  };
  restoreSelect('tactic', restored.tactic);
  restoreSelect('platform', restored.platform);
  environmentUI = globalThis.PAD_ENVIRONMENT_UI.create({ document, environment: globalThis.PAD_ENVIRONMENT,
    targets: core.TARGETS, initialComposer: restored.technique ? 'quick' : 'guided', onChange: changed,
    download: (filename, text, mime) => download(text, filename, mime),
    getDetails: () => ({ technique: state.selected ? `${state.selected.id} · ${state.selected.name}` : 'No technique selected', mode: $('mode').value, target: $('target').value, context: state.context, contextInput: $('context').value, draftContext: state.templateContexts.get(state.key) ?? state.context }),
    onApply: (profile, hash) => {
      const target = profile ? profile.target : $('target').value;
      if (state.selected) core.composePrompt(state.selected, { ...options(), target, environment: profile });
      remember(); state.environment = profile ? structuredClone(profile) : null; state.environmentHash = hash || '';
      $('target').value = target;
      if (state.selected) { loadPrompt(); renderRelationshipMap(state.selected); }
      syncUrl(); notify('Profile applied. Earlier drafts are kept in this workspace.');
    },
  });
  referencePilotUI = globalThis.PAD_REFERENCE_PILOT_UI?.create({
    document,
    pilot: globalThis.PAD_REFERENCE_PILOT_DATA,
    cases: globalThis.PAD_REFERENCE_PILOT_EXPANSION,
    model: globalThis.PAD_REFERENCE_PILOT,
    expansionModel: globalThis.PAD_REFERENCE_PILOT_EXPANSION_MODEL,
    getProfiles: () => environmentUI.snapshot().profiles,
    getSelectedId: () => $('environment-select').value || state.environment?.id || '',
    getSelectedTechniqueId: () => state.selected?.id || '',
  });
  globalThis.PAD_AI_PILOT_UI?.create({
    document, catalog, getRecord: id => recordIndex.get(id), compose: core.composePrompt,
    modes: Object.keys(core.MODES), targets: core.TARGETS,
    getAppliedProfile: () => state.environment,
    openTechnique: id => { navigate(id); activateTab($('tab-source'), true); },
  });
  filter(true);
  applyTheme(initialTheme);
  $('app-status').hidden = true;
  $('app-content').hidden = false;
  $('workbench').setAttribute('aria-busy', 'false');
  deskUI.selected(Boolean(restored.technique));
  const evidenceAnchor = window.location?.hash;
  if (restored.technique && state.selected && evidenceAnchors.has(evidenceAnchor)) {
    activateTab($('tab-source'), false, false);
    if (!$('panel-source').hidden) $(evidenceAnchor.slice(1)).scrollIntoView();
  }
  try {
    workspaceUI = globalThis.PAD_WORKSPACE_UI.create({ document, catalog, core, sources, capture: captureWorkspace, restore: restoreWorkspace, navigate });
    workspaceUI.selectionChanged(state.selected);
    workspaceUI.ready?.catch(() => { $('workspace-storage-status').textContent = 'Local storage is unavailable. Download your workspace to keep your work.'; });
  } catch { $('workspace-storage-status').textContent = 'Workspace tools are unavailable. Download individual prompts before leaving.'; }
})();
