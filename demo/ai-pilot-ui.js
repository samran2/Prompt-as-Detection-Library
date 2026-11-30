(() => {
  'use strict';

  async function readRanking(response) {
    if (!response.ok || !response.body) throw new Error('Ranking unavailable');
    const buffer = new Uint8Array(1024);
    const reader = response.body.getReader();
    let offset = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.byteLength > buffer.length) {
          await reader.cancel();
          throw new Error('Ranking exceeded size limit');
        }
        buffer.set(value, offset);
        offset += value.byteLength;
      }
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, offset)));
    } finally { reader.releaseLock(); }
  }

  function create({ document, catalog, getRecord, compose, modes, targets, getAppliedProfile, openTechnique }) {
    const $ = id => document.getElementById(id);
    const pilot = globalThis.PAD_AI_PILOT_CASES;
    const local = globalThis.PAD_DETECTION_GOAL;
    const dialog = $('ai-pilot-dialog');
    if (!pilot || !local || !dialog) return;
    const origin = dialog.dataset.origin;
    const enabled = pilot.isOrigin(origin);
    const trigger = $('ai-pilot-open');
    const picker = $('ai-pilot-case');
    const runButton = $('ai-pilot-run');
    const output = $('ai-pilot-result');
    const status = $('ai-pilot-status');
    const copyStatus = $('ai-pilot-copy-status');
    const draft = $('ai-pilot-draft');
    const goal = $('ai-pilot-goal');
    const mode = $('ai-pilot-mode');
    const target = $('ai-pilot-target');
    const choices = $('ai-pilot-technique');
    const useProfile = $('ai-pilot-use-profile');
    const profilePanel = $('ai-pilot-profile');
    const profileChoice = $('ai-pilot-profile-choice');
    const profileNote = $('ai-pilot-profile-note');
    const copyButton = $('ai-pilot-copy');
    const missingTelemetry = 'Confirm the event source, schema and required fields before drafting detection logic.';
    const profileFields = { system: 'deployment context', dataSources: 'data sources', tables: 'tables or log types', fieldMappings: 'field mappings', limitations: 'known limitations' };
    let active;
    let selected;

    const element = (tag, value) => {
      const node = document.createElement(tag);
      node.textContent = value;
      return node;
    };
    function setOptions(select, values) {
      select.replaceChildren(...values.map(([value, label]) => {
        const option = element('option', label);
        option.value = value;
        return option;
      }));
    }
    function clearResult() {
      status.textContent = '';
      copyStatus.textContent = '';
      output.hidden = true;
      draft.value = '';
      selected = null;
    }
    function refreshExample() {
      $('ai-pilot-query').textContent = pilot.getCase(picker.value).query;
      clearResult();
    }
    function stopRanking() {
      active?.abort();
      active = null;
      runButton.disabled = picker.disabled = false;
    }
    function render(ids, result, message) {
      setOptions(choices, ids.map(id => [id, `${id} · ${getRecord(id).name}`]));
      mode.value = result.mode;
      const { profile, profileSummary } = result;
      target.value = result.allowProfileTarget && profile ? profile.target : result.target;
      profilePanel.hidden = !profile;
      useProfile.checked = Boolean(profile && !result.ambiguousTarget);
      function updateDraft() {
        selected = getRecord(choices.value);
        const compatible = profile && target.value === profile.target;
        const environment = compatible && useProfile.checked ? profile : null;
        profileChoice.hidden = !compatible;
        let telemetry = target.value === result.target ? result.telemetry : missingTelemetry;
        if (profile) {
          profileNote.textContent = compatible
            ? `${profile.name} · revision ${profile.revision}. ${environment ? 'Included in this draft.' : 'Excluded from this draft.'}`
            : `${profile.name} is configured for ${profile.target}. This draft uses ${target.value} without a profile.`;
        }
        if (environment) {
          if (profileSummary.status === 'example') telemetry = 'Example profile. Confirm actual collection and field mappings in your environment.';
          else if (profileSummary.missing.length) telemetry = `Still to confirm: ${profileSummary.missing.map(key => profileFields[key]).join(', ')}.`;
          else telemetry = 'Profile details supplied. Confirm that these sources cover this technique in your environment.';
        }
        $('ai-pilot-explanation').textContent = result.explain(selected);
        $('ai-pilot-telemetry').textContent = telemetry;
        draft.value = compose(selected, {
          mode: mode.value, target: target.value, ...(environment ? { environment } : { context: telemetry }),
        });
        copyButton.textContent = environment && profileSummary.status === 'provided-unverified'
          ? 'Copy draft prompt' : 'Copy clarification prompt';
        copyStatus.textContent = '';
      }
      choices.onchange = mode.onchange = target.onchange = useProfile.onchange = updateDraft;
      updateDraft();
      output.hidden = false;
      status.textContent = message;
    }
    function runLocal(event) {
      event.preventDefault();
      stopRanking();
      clearResult();
      const result = local.suggest(goal.value, catalog);
      if (!result?.matches.length) {
        status.textContent = 'No clear match. Try a shorter technique name, an ATT&CK or ATLAS ID, or a public example.';
        return;
      }
      const message = result.ambiguousTarget
        ? 'Local catalog match. Choose the output target below to resolve the requested query format.'
        : 'Local catalog match. Confirm the technique and settings before copying.';
      const applied = getAppliedProfile();
      const profile = applied ? structuredClone(applied) : null;
      render(result.matches, {
        mode: result.mode, target: result.target, telemetry: missingTelemetry, profile,
        allowProfileTarget: result.allowProfileTarget, ambiguousTarget: result.ambiguousTarget,
        profileSummary: profile ? globalThis.PAD_ENVIRONMENT.summarize(profile) : null,
        explain: record => `${record.domain} · ${record.tactics.join(' · ')}`,
      }, message);
      $('ai-pilot-result-title').focus();
    }
    async function run() {
      const example = pilot.getCase(picker.value);
      if (active || !example) return;
      clearResult();
      const result = {
        mode: 'detect', target: example.target, telemetry: example.telemetry,
        explain: record => example.candidates[record.id],
      };
      if (!enabled) {
        render([example.fallback], result, 'Local catalog example.');
        return;
      }
      const operation = new AbortController();
      active = operation;
      runButton.disabled = picker.disabled = true;
      status.textContent = 'Ranking techniques…';
      try {
        const response = await fetch(origin + pilot.route, {
          method: 'POST',
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ caseId: example.id }),
          signal: AbortSignal.any([operation.signal, AbortSignal.timeout(8000)]),
        });
        const ranking = await readRanking(response);
        if (!pilot.validates(ranking, example) || !ranking.techniqueIds.every(id => getRecord(id)?.domain === example.domain)) {
          throw new Error('Unrecognized ranking');
        }
        if (active === operation) render(ranking.techniqueIds, result, 'Techniques ranked by Workers AI.');
      } catch {
        if (active === operation) render([example.fallback], result, 'Cloud ranking is unavailable. Showing the local catalog example.');
      } finally {
        if (active === operation) {
          active = null;
          runButton.disabled = picker.disabled = false;
        }
      }
    }

    if (!pilot.cases.every(example => getRecord(example.fallback)?.domain === example.domain)) return;
    setOptions(picker, pilot.cases.map(example => [example.id, example.label]));
    setOptions(mode, modes.map(value => [value, value[0].toUpperCase() + value.slice(1)]));
    setOptions(target, targets.map(value => [value, value]));
    goal.maxLength = local.MAX_GOAL_LENGTH;
    $('ai-pilot-privacy').textContent = enabled
      ? 'Your description stays in this tab. Cloud ranking sends only the selected public example ID.'
      : 'Search the catalog in this tab. Cloud ranking is disabled in this build.';
    runButton.textContent = enabled ? 'Rank techniques' : 'Show local example';
    trigger.addEventListener('click', () => { dialog.showModal(); goal.focus(); });
    $('ai-pilot-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      stopRanking();
      goal.value = '';
    });
    $('ai-pilot-goal-form').addEventListener('submit', runLocal);
    goal.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      dialog.close();
    });
    goal.addEventListener('input', () => { stopRanking(); clearResult(); });
    picker.addEventListener('change', refreshExample);
    runButton.addEventListener('click', run);
    $('ai-pilot-evidence').addEventListener('click', () => {
      if (!selected) return;
      dialog.close();
      openTechnique(selected.id);
    });
    copyButton.addEventListener('click', async () => {
      if (!selected) return;
      const text = draft.value;
      try {
        await navigator.clipboard.writeText(text);
        if (dialog.open && draft.value === text) copyStatus.textContent = 'Draft prompt copied.';
      } catch {
        if (!dialog.open || draft.value !== text) return;
        $('ai-pilot-prompt').open = true;
        draft.select();
        copyStatus.textContent = 'Clipboard unavailable. Copy the selected text.';
      }
    });
    refreshExample();
    trigger.hidden = false;
  }

  globalThis.PAD_AI_PILOT_UI = Object.freeze({ create });
})();
