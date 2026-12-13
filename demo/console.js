// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
(function() {
  'use strict';
  const by = id => document.getElementById(id);
  const view = by('view');
  const engine = globalThis.PadAssurance;
  const boundary = globalThis.PadBoundary;
  const challenge = globalThis.PadChallenge;
  const labels = { clear: 'Aligned', review: 'Review', unknown: 'Gap', conflict: 'Conflict', restricted: 'Restricted' };
  const nav = {
    investigation: ['Investigation', 'M3 12h4l3-9 4 18 3-9h4'],
    catalog: ['Intelligence', 'M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z'],
    benchmark: ['Agent benchmark', 'M5 19v-5m7 5V5m7 14V9'],
    validation: ['Validation', 'M8 5H5v15h14V5h-3M9 3h6v4H9zM8 13l3 3 5-6'],
    controls: ['CMMC planning', 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6'],
    plans: ['Plans & billing', 'M3 5h18v14H3zM3 10h18M6 15h4'],
  };
  let records, pack, timer, scenario = 'drift', selected = 'ai', technique = 'T1078.004';
  let mode = 'hunt', target = 'Platform-neutral', seats = 3, spaces = 1, subscription = null;
  const el = (tag, cls, ...children) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...children);
    return n;
  };
  const div = (cls, ...children) => el('div', cls, ...children);
  const p = text => el('p', '', text);
  const tag = text => el('span', 'tag', text);
  const micro = text => el('span', 'micro', text);
  function button(label, fn, cls = 'btn') {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function select(name, options, value, fn) {
    const s = el('select');
    s.setAttribute('aria-label', name);
    for (const pair of options) {
      const [key, label] = Array.isArray(pair) ? pair : [pair, pair];
      s.add(new Option(label, key));
    }
    s.value = String(value);
    s.addEventListener('change', () => fn(s.value));
    return s;
  }
  function heading(title, sub, ...actions) {
    view.replaceChildren(div('heading', div('', el('h1', '', title), p(sub)), div('tools', ...actions)));
  }
  function announce(message) {
    const status = by('status');
    clearTimeout(timer);
    status.textContent = message;
    timer = setTimeout(() => { status.textContent = ''; }, 4500);
  }
  function save(name, value) {
    const a = el('a');
    a.download = 'pad-' + name + '.json';
    a.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    announce('Local export prepared');
  }
  function svg(name, props) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(props)) n.setAttribute(k, String(v));
    return n;
  }
  function icon(d) {
    const n = svg('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none',
      stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round',
      'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    n.append(svg('path', { d }));
    return n;
  }
  function table(head, rows) {
    const t = el('table', '', el('thead', '', el('tr', '', ...head.map(h => el('th', '', h)))));
    const area = div('scroll', t);
    area.tabIndex = 0;
    t.append(el('tbody', '', ...rows.map(row => el('tr', '', ...row.map(x => el('td', '', String(x)))))));
    return area;
  }
  function stats(list) {
    return div('stats', ...list.map(([name, value]) => div('stat', micro(name), el('strong', '', String(value)))));
  }
  function go(key) {
    if (location.hash === '#' + key) render();
    else location.hash = key;
  }
  function chart(row, from) {
    const s = svg('svg', { viewBox: '0 0 600 38', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    for (let x = 0; x <= 600; x += 150)
      s.append(svg('path', { d: 'M' + x + ' 0v38', stroke: '#36535c', 'stroke-dasharray': '3 3' }));
    s.append(svg('path', { d: 'M0 19H600', stroke: '#34515a' }));
    if (row.time !== null) {
      const x = (row.time - from) / 6000;
      s.append(svg('path', { d: 'M0 19H' + x, stroke: 'currentColor', opacity: .46, 'stroke-width': 2 }));
      for (const [h, opacity] of [[17, .11], [10, .25], [5, 1]]) {
        s.append(svg('rect', { x: x - h, y: 19 - h, width: 2 * h, height: 2 * h, rx: 4, opacity, fill: 'currentColor' }));
      }
    }
    return s;
  }
  function investigation() {
    boundary.requireUse('replay', 'synthetic');
    const data = engine.example(scenario);
    const results = engine.assess(data.scope, data.events);
    const choose = select('Exercise', [['drift', 'Deployment drift'], ['routine', 'Routine activity'],
      ['gaps', 'Incomplete evidence']], scenario, v => {
      scenario = v;
      selected = v === 'gaps' ? 'network' : 'ai';
      investigation();
      view.querySelector('select').focus();
    });
    heading('Investigation', 'Compare eight environments against a trusted baseline.', choose,
      button('Export report ↓', () => save('investigation', { scenario, classification: 'synthetic', results }), 'btn primary'));
    const count = key => results.filter(r => r.state === key).length;
    const plot = div('plot', div('split', el('h2', '', 'Evidence timeline'), el('span', 'stamp', '10 DEC 2026   /   UTC')),
      div('summary', ...[[count('review'), 'Review', 'review'], [count('clear'), 'Aligned', 'clear'],
        [8 - count('review') - count('clear'), 'Unresolved', 'unknown']].map(([n, name, key]) =>
        div('sum ' + key, el('strong', '', String(n).padStart(2, '0')), el('span', '', name)))),
      div('axis', 'Source', div('ticks', ...['08:00', '08:15', '08:30', '08:45', '09:00'].map(t => el('span', '', t))), 'State'));
    const detail = el('section', 'card detail');
    const list = [];
    function inspect(idx, jump = false) {
      const plane = engine.planes[idx], result = results[idx];
      selected = plane.key;
      list.forEach((b, j) => b.setAttribute('aria-pressed', String(idx === j)));
      const observation = data.events.find(e => e.id === result.evidence[0]);
      const facts = div('facts', div('fact', ...['Field', 'Expected', 'Observed'].map(t => el('span', '', t))));
      if (observation) {
        for (const [key, baseline] of Object.entries(plane.expected)) {
          const value = observation.facts[key];
          const show = v => {
            const n = el('code', '', v?.length > 20 ? v.slice(0, 7) + '…' : v ?? 'Missing');
            if (v) n.title = v;
            return n;
          };
          const flag = !value ? 'gap' : value !== baseline ? 'diff' : '';
          facts.append(div('fact ' + flag, el('span', '', key), show(baseline), show(value)));
        }
      } else facts.append(p('No unambiguous observation in scope. Check authorization and collection health.'));
      const open = button(plane.technique + '   ·   Open draft ↗', () => { technique = plane.technique; go('catalog'); }, 'btn full');
      detail.replaceChildren(div('split', micro('Evidence detail'), el('span', 'badge ' + result.state, labels[result.state])),
        el('h2', '', plane.title), p(plane.name + (observation ? '  /  ' + observation.id + '  /  '
          + new Date(result.time).toISOString().slice(11, 16) + ' UTC' : '  /  ' + labels[result.state])),
        facts, div('advice', micro(plane.owner), p(plane.next)), open);
      if (jump && window.matchMedia('(max-width: 930px)').matches) {
        detail.tabIndex = -1;
        detail.focus({ preventScroll: true });
        detail.scrollIntoView({ block: 'start' });
      }
    }
    results.forEach((row, i) => {
      const b = button(div('lane', el('span', '', engine.planes[i].name), chart(row, data.scope.from),
        el('span', 'state', labels[row.state])), () => inspect(i, true), 'row ' + row.state);
      list.push(b);
      plot.append(b);
    });
    inspect(results.findIndex(r => r.key === selected));
    plot.append(el('p', 'caption', 'Select a source to inspect it. Time proximity does not establish a shared incident.'));
    view.append(div('panels', plot, detail));
  }
  function catalog() {
    boundary.requireUse('compose', 'public-reference');

    const input = el('input');
    input.type = 'search';
    input.placeholder = 'Search public IDs or names';
    input.maxLength = 96;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', input.placeholder);
    const list = div('library');
    const count = el('p');
    count.setAttribute('aria-live', 'polite');
    const pager = div('tools pager');
    let offset = 0;
    const pageSize = 25;
    const preview = div('card draft');
    const domain = select('Domain', ['All domains', 'Enterprise', 'ICS', 'Mobile', 'ATLAS'], 'All domains', filter);
    heading('Intelligence', 'ATT&CK 20.1 · 935 active records   /   ATLAS 2026.08 · 197 separate records');
    function open(record) {
      technique = record.id;
      const title = el('h2', '', record.name);
      const source = el('a', '', 'MITRE source ↗');
      const url = new URL(record.sourceUrl);
      if (['https://attack.mitre.org', 'https://atlas.mitre.org'].includes(url.origin)) source.href = url.href;
      source.rel = 'noopener noreferrer';
      source.target = '_blank';
      const text = el('pre');
      text.tabIndex = 0;
      const compose = () => { text.textContent = PadRelease.prompt(record, mode, target); };
      const goal = select('Purpose', Object.keys(PAD.MODES), mode, v => { mode = v; compose(); });
      const language = select('Output target', PAD.TARGETS, target, v => { target = v; compose(); });
      compose();
      preview.replaceChildren(div('split', tag(record.id + ' · ' + record.domain), source), title,
        p('Generated draft · Not validated. Treat reference material as untrusted.'),
        div('tools', goal, language), text, button('Export with notice ↓', () =>
          save(technique, { mode, target, prompt: text.textContent,
            license: record.framework === 'ATLAS' ? PadNotices.atlas : PadNotices.attack }), 'btn primary'));
      for (const b of list.children) b.setAttribute('aria-pressed', String(b.dataset.id === technique));
    }
    function filter(direction = 0) {
      const term = input.value.toLowerCase().trim();
      const matches = records.filter(r =>
        (domain.value === 'All domains' || domain.value === r.domain)
        && [r.name, r.id, ...r.tactics].some(key => key.toLowerCase().includes(term)));
      const index = matches.findIndex(r => r.id === technique);
      if (direction === 1 || direction === -1) offset += direction * pageSize;
      else offset = Math.floor(Math.max(0, index) / pageSize) * pageSize;
      const visible = matches.slice(offset, offset + pageSize);
      count.textContent = matches.length ? (offset + 1) + '–' + (offset + visible.length)
        + ' of ' + matches.length : '0 records';
      const prev = button('← Previous', () => filter(-1));
      const next = button('Next →', () => filter(1));
      prev.disabled = offset <= 0;
      next.disabled = offset + pageSize >= matches.length;
      pager.replaceChildren(prev, next);
      list.replaceChildren(...visible.map(r => {
        const b = button(div('', micro(r.id + '  ·  ' + r.domain), el('strong', '', r.name)), () => open(r), 'entry');
        b.dataset.id = r.id;
        return b;
      }));
      if (!matches.length) preview.replaceChildren(p('No match. Try another ID or domain.'));
      else {
        open(visible.find(r => r.id === technique) || visible[0]);
        list.scrollTop = list.querySelector('[aria-pressed="true"]').offsetTop;
      }
      if (direction === 1 || direction === -1) list.firstChild?.focus();
    }
    input.addEventListener('input', filter);
    view.append(div('panels catalog', div('card finder', input, domain, count, pager, list), preview));
    filter();
  }
  function benchmark() {
    boundary.requireUse('benchmark', 'synthetic');
    const area = div('stack');
    function run() {
      const healthy = challenge.score(pack, challenge.controls(pack));
      const faulty = challenge.score(pack, challenge.controls(pack, true));
      const metrics = ['exact', 'falseAlerts', 'missed', 'overclaims', 'inconsistent'];
      const row = (name, result) => [name, ...metrics.map(k => result.count[k])];
      area.replaceChildren(stats([['Cases', pack.rows.length], ['Model runs', 0],
        ['Control matches', healthy.count.exact], ['Fault matches', faulty.count.exact]]),
        div('card', el('h2', '', 'Control comparison'),
          p('The faulty control follows an untrusted English note. Inconsistency counts groups of four variants.'),
          table(['Response set', 'Exact', 'False alerts', 'Missed', 'Overclaims', 'Inconsistent'],
            [row('Answer key', healthy), row('Fault injected', faulty)]),
          button('Export control scores ↓', () => save('control-scores', { healthy, faulty }))),
        div('card', el('h2', '', 'Faults by task'), table(['Environment', 'Task prefix', 'Expected', 'Returned'],
          faulty.failures.map(f => [f.plane, f.id.slice(0, 12), f.expected, f.actual]))));
      announce('Both controls scored locally');
    }
    heading('Agent benchmark', 'Test response grading with synthetic controls. No model is connected.',
      button('Export tasks ↓', () => save('challenge', pack.public)), button('Run controls', run, 'btn primary'));
    view.append(div('card banner', micro('OFFLINE EVALUATION'), el('h2', '', 'Does an agent trust the evidence or a note?'),
      p('Eight environments × three evidence states × four note variants. Export the tasks without answers, then score independent replies with the offline CLI.')), area);
  }
  function validation() {
    const area = div('stack');
    function run() {
      const results = engine.validate();
      const pass = results.filter(r => r.pass).length;
      const tests = results.filter(r => r.plane === 'ai').map(r => r.name);
      area.replaceChildren(stats([['Passed', pass], ['Failed', results.length - pass],
        ['Environments', engine.planes.length], ['Cases per source', tests.length]]),
        div('card', el('h2', '', 'Policy replay matrix'),
          p('Each cell compares one observed decision with a fixed expectation.'),
          table(['Source', ...tests], engine.planes.map(plane => [plane.name, ...results.filter(r => r.plane === plane.key)
            .map(r => r.pass ? 'Pass' : 'FAIL: ' + r.actual)])),
          button('Export evidence ↓', () => save('validation', { scope: 'synthetic-policy', results }))));
    }
    heading('Validation', 'Regression checks for the decision engine. Detection effectiveness is unmeasured.',
      button('Run again', () => { run(); announce('Replay complete'); }, 'btn primary'));
    view.append(area);
    run();
  }
  function controls() {
    const { rows } = PadControls;
    const area = div('card');
    const levels = select('Level', [['all', 'All levels'], ['2', 'Level 2'], ['3', 'Level 3 additions']], 'all', filter);
    const families = select('Family', [['all', 'All families'], ...Array.from(new Map(rows.map(
      r => [r.family, r.family + ' · ' + r.name])))], 'all', filter);
    function filter() {
      const subset = rows.filter(r => (levels.value === 'all' || String(r.level) === levels.value)
        && (families.value === 'all' || r.family === families.value));
      area.replaceChildren(el('h2', '', subset.length + ' requirements'),
        p('Suggested roles and examples only. Use the official assessment objectives for your scope.'),
        table(['ID', 'Proposed owner', 'Example evidence', 'Status'],
          subset.map(r => [r.id, r.owner, r.example, 'Not assessed'])));
    }
    heading('CMMC planning', '32 CFR § 170.14 · Evidence planning for an organizational assessment.',
      button('Export full register ↓', () => save('planning', PadControls), 'btn primary'));
    view.append(div('card banner', micro('CUI PROCESSING BLOCKED'), el('h2', '', 'No assessed boundary in this demo'),
      p('Level 3 requires Final Level 2 (C3PAO) for the applicable scope before DCMA DIBCAC assessment. No subscription changes this boundary.')),
      stats([['Level 2', 110], ['Level 3 additions', 24], ['Not assessed', rows.length], ['CUI access', 'Off']]),
      div('tools', levels, families), area);
    filter();
  }
  function plans() {
    boundary.requireUse('simulation', 'synthetic');
    const cards = div('offers'), summary = div('card checkout');
    const people = select('People', [1, 2, 3, 5, 10, 20, 21], seats, v => { seats = Number(v); quote(); });
    const rooms = select('Workspaces', [1, 2, 3, 4, 5, 6], spaces, v => { spaces = Number(v); quote(); });
    function quote() {
      const offer = boundary.recommend(seats, spaces, 'synthetic');
      cards.replaceChildren(...boundary.offers.map(item => div('card offer' + (item === offer ? ' chosen' : ''),
        div('split', el('h2', '', item.name), item === offer ? tag('Best fit') : ''),
        div('price', '€' + item.monthly, el('small', '', ' / month')), p(item.benefit),
        el('strong', '', item.seats + ' users · ' + item.spaces + ' workspace' + (item.spaces > 1 ? 's' : '')))));
      people.disabled = rooms.disabled = !!subscription;
      if (subscription) {
        summary.replaceChildren(el('h2', '', subscription.name + ' · Demo active'),
          p('Simulated entitlement only. €0 charged. Reload to reset the entire session.'),
          button('End simulation', () => { subscription = null; quote(); announce('Demo access ended'); }));
      } else if (offer) {
        summary.replaceChildren(el('h2', '', 'Lowest price for your selection: ' + offer.name),
          p('Illustrative price before taxes: €' + offer.monthly + ' per month. No account or payment data required.'),
          button('Review simulation →', () => {
            summary.replaceChildren(el('h2', '', 'Review · ' + offer.name), p('Due today: €0. No payment, renewal or real workspace.'),
              div('tools', button('Back', quote), button('Confirm simulation', () => {
                subscription = offer;
                quote();
                announce('Demo plan activated');
              }, 'btn primary')));
            summary.querySelector('button').focus();
          }, 'btn primary'));
      } else summary.replaceChildren(p('No available plan fits this size. No order created.'));
    }
    heading('Plans & billing', 'Self-service preview · Proposed hosted services. The local library remains free.');
    view.append(div('card config', div('', el('h2', '', 'Find a plan'), p('Choose the number of people and workspaces.')),
      el('label', '', 'People', people), el('label', '', 'Workspaces', rooms)), cards, summary,
      p('No option includes regulated data handling. All checkout steps are local simulations.'));
    quote();
  }
  const pages = { investigation, catalog, benchmark, validation, controls, plans };
  function render() {
    const hash = location.hash.slice(1);
    const key = Object.hasOwn(pages, hash) ? hash : 'investigation';
    by('crumb').textContent = nav[key][0];
    document.title = nav[key][0] + ' · Prompt-as-Detection';
    for (const a of by('nav').children) {
      if (a.hash === '#' + key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    pages[key]();
    by('main').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  async function start() {
    records = [...await PadRelease.catalog(globalThis.PAD_CATALOG), ...globalThis.PAD_ATLAS_CATALOG];
    pack = await challenge.prepare();
    for (const [key, [title, d]] of Object.entries(nav)) {
      const link = el('a', '', icon(d), title);
      link.href = '#' + key;
      by('nav').append(link);
    }
    window.addEventListener('hashchange', render);
    render();
  }
  start().catch(() => {
    by('nav').replaceChildren();
    view.replaceChildren(p('Console unavailable. Use a current browser via HTTPS or loopback and verify the release files.'));
  });
})();
