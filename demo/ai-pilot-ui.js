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

  function create({ document, getRecord, compose, openTechnique }) {
    const $ = id => document.getElementById(id);
    const pilot = globalThis.PAD_AI_PILOT_CASES;
    const dialog = $('ai-pilot-dialog');
    if (!pilot || !dialog) return;
    const origin = dialog.dataset.origin;
    const enabled = pilot.isOrigin(origin);
    const trigger = $('ai-pilot-open');
    const picker = $('ai-pilot-case');
    const runButton = $('ai-pilot-run');
    const output = $('ai-pilot-result');
    const status = $('ai-pilot-status');
    const draft = $('ai-pilot-draft');
    let active;
    let selected;

    const element = (tag, value) => {
      const node = document.createElement(tag);
      node.textContent = value;
      return node;
    };
    function refresh() {
      const example = pilot.getCase(picker.value);
      $('ai-pilot-query').textContent = example.query;
      status.textContent = '';
      output.hidden = true;
      selected = null;
    }
    function render(example, ids, message) {
      const choices = $('ai-pilot-technique');
      choices.replaceChildren(...ids.map(id => {
        const option = element('option', `${id} · ${getRecord(id).name}`);
        option.value = id;
        return option;
      }));
      function updateDraft() {
        selected = getRecord(choices.value);
        $('ai-pilot-explanation').textContent = example.candidates[selected.id];
        draft.value = compose(selected, { mode: 'detect', target: example.target, context: example.telemetry });
      }
      choices.onchange = updateDraft;
      updateDraft();
      $('ai-pilot-output-target').textContent = example.target;
      $('ai-pilot-telemetry').textContent = example.telemetry;
      output.hidden = false;
      status.textContent = message;
    }
    async function run() {
      const example = pilot.getCase(picker.value);
      if (active || !example) return;
      refresh();
      if (!enabled) {
        render(example, [example.fallback], 'Local catalog example.');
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
        if (active === operation) render(example, ranking.techniqueIds, 'Techniques ranked by Workers AI.');
      } catch {
        if (active === operation) render(example, [example.fallback], 'Cloud ranking is unavailable. Showing the local catalog example.');
      } finally {
        if (active === operation) {
          active = null;
          runButton.disabled = picker.disabled = false;
        }
      }
    }

    if (!pilot.cases.every(example => getRecord(example.fallback)?.domain === example.domain)) return;
    picker.replaceChildren(...pilot.cases.map(example => {
      const option = element('option', example.label);
      option.value = example.id;
      return option;
    }));
    $('ai-pilot-privacy').textContent = enabled
      ? 'Ranking sends only the selected public example ID to Cloudflare. Your workspace stays in this browser.'
      : 'Cloud ranking is disabled in this build. You can still try the local catalog examples.';
    runButton.textContent = enabled ? 'Rank techniques' : 'Show local example';
    trigger.addEventListener('click', () => { dialog.showModal(); picker.focus(); });
    $('ai-pilot-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      active?.abort();
      active = null;
      runButton.disabled = picker.disabled = false;
    });
    picker.addEventListener('change', refresh);
    runButton.addEventListener('click', run);
    $('ai-pilot-evidence').addEventListener('click', () => {
      if (!selected) return;
      dialog.close();
      openTechnique(selected.id);
    });
    $('ai-pilot-copy').addEventListener('click', async () => {
      if (!selected) return;
      try {
        await navigator.clipboard.writeText(draft.value);
        status.textContent = 'Clarification prompt copied.';
      } catch {
        $('ai-pilot-prompt').open = true;
        draft.select();
        status.textContent = 'Clipboard unavailable. Copy the selected text.';
      }
    });
    refresh();
    trigger.hidden = false;
  }

  globalThis.PAD_AI_PILOT_UI = Object.freeze({ create });
})();
