// SPDX-License-Identifier: MIT
// Copyright (c) 2026 samran2
'use strict';
// Offline lifecycle reference. One initial transaction and one subscription per trusted binding.
// No network receiver, durable store, live credentials, refunds or renewal reconciliation here.
const { createHmac, timingSafeEqual } = require('node:crypto');
const { requireUse, offers } = require('../../demo/boundary.js');
const ensure = ok => { if (!ok) throw Error('Rejected billing event'); };
const token = s => typeof s === 'string' && /^[a-z0-9_]{3,80}$/.test(s);
function begin(binding, now) {
  requireUse('simulation', binding.classification);
  ensure(offers.some(p => p.id === binding.plan && p.monthly > 0));
  const { tenant, plan, customer, transaction, subscription, price, expires } = binding;
  ensure([tenant, customer, transaction, subscription, price].every(token));
  ensure(Number.isSafeInteger(now) && Number.isSafeInteger(expires) && expires > now
    && expires <= now + 31 * 86400000);
  // Only from a server-controlled, independently reconciled order. Never use client custom_data.
  return { tenant, plan, customer, transaction, subscription, price, expires, created: now,
    paid: false, status: 'pending', last: -1, seen: [] };
}
function authenticate(bytes, header, secret, now) {
  ensure(Buffer.isBuffer(bytes) && bytes.length <= 65536 && typeof header === 'string' && header.length <= 512);
  ensure(Buffer.isBuffer(secret) && secret.length >= 32 && Number.isSafeInteger(now));
  const parts = header.split(';');
  ensure(/^ts=\d{10}$/.test(parts[0]) && parts.length > 1 && parts.slice(1).every(p => /^h1=[\da-f]{64}$/.test(p)));
  const ts = parts.shift().slice(3);
  ensure(Math.abs(Math.floor(now / 1000) - Number(ts)) <= 5);
  const mac = createHmac('sha256', secret).update(ts + ':').update(bytes).digest();
  ensure(parts.some(p => timingSafeEqual(Buffer.from(p.slice(3), 'hex'), mac)));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
const transitions = {
  'subscription.created': ['active', 'trialing', 'past_due'],
  'subscription.activated': ['active'],
  'subscription.updated': ['active', 'trialing', 'past_due', 'paused', 'canceled'],
  'subscription.resumed': ['active'],
  'subscription.paused': ['paused'],
  'subscription.past_due': ['past_due'],
  'subscription.canceled': ['canceled'],
};
function apply(order, bytes, header, secret, now) {
  const { event_id: id, event_type: type, occurred_at: date, data } = authenticate(bytes, header, secret, now);
  ensure(token(id) && typeof type === 'string' && typeof date === 'string'
    && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z$/.test(date));
  const at = Date.parse(date);
  ensure(at >= order.created && at <= now + 5000 && data?.customer_id === order.customer);
  if (order.seen.includes(id)) return order;
  ensure(order.seen.length < 512);
  const next = { ...order, seen: [...order.seen, id] };
  const expectedItems = Array.isArray(data.items) && data.items.length === 1
    && data.items[0]?.price?.id === order.price && data.items[0].quantity === 1;
  if (type === 'transaction.completed') {
    ensure(data.id === order.transaction && data.subscription_id === order.subscription
      && data.status === 'completed' && expectedItems);
    next.paid = true;
  } else {
    ensure(Object.hasOwn(transitions, type) && transitions[type].includes(data.status)
      && data.id === order.subscription);
    if (order.status === 'canceled' || at < order.last) return next;
    // Unreconciled price changes or ambiguous ordering suspend rather than extend access.
    next.status = data.status === 'canceled' ? 'canceled'
      : at === order.last || !expectedItems ? 'hold' : data.status;
    next.last = at;
  }
  return next;
}
function access(order, now) {
  const enabled = Number.isSafeInteger(now) && now >= order.created && now < order.expires
    && order.paid === true && order.status === 'active';
  return { tenant: order.tenant, plan: enabled ? order.plan : null, cuiAuthorized: false };
}
module.exports = { begin, apply, access };
