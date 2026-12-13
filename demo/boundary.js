// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
(function(root) {
  'use strict';
  // Static demo and offline exercises. No trusted data classification service exists.
  // Never derive this decision from query strings, purchase, model output or account tier.
  function requireUse(purpose, dataClass) {
    if ((dataClass === 'synthetic' && ['replay', 'simulation', 'benchmark'].includes(purpose))
      || (dataClass === 'public-reference' && purpose === 'compose')) return;
    throw Error('Unsupported use in this distribution');
  }
  const offers = Object.freeze([
    Object.freeze({ id: 'community', name: 'Community', monthly: 0, seats: 1, spaces: 1,
      benefit: 'Local research, all drafts and offline exercises.' }),
    Object.freeze({ id: 'team', name: 'Team', monthly: 29, seats: 5, spaces: 1,
      benefit: 'One shared workspace and scheduled checks.' }),
    Object.freeze({ id: 'studio', name: 'Studio', monthly: 99, seats: 20, spaces: 5,
      benefit: 'Separate workspaces and consolidated reporting.' }),
  ]);
  function recommend(seats, spaces, dataClass) {
    requireUse('simulation', dataClass);
    const valid = n => Number.isSafeInteger(n) && n > 0;
    if (!valid(seats) || !valid(spaces)) throw Error('Invalid size');
    return offers.filter(p => p.seats >= seats && p.spaces >= spaces)
      .sort((a, b) => a.monthly - b.monthly)[0] || null;
  }
  const api = Object.freeze({ requireUse, offers, recommend });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PadBoundary = api;
})(globalThis);
