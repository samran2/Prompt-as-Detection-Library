# Commercial path · self-service, synthetic preview only

The console provides a deterministic plan adviser, explicit confirmation and
immediate cancellation in memory. It asks for no personal data. No funds,
subscriptions, real entitlements, tax calculations or hosted tenants exist.
The offers are illustrative, not contractual. The original source remains
under [MIT](licensing.md); the commercial value would be operating the service.

| Proposed plan | Monthly, before tax | Intended service |
| --- | ---: | --- |
| Community | €0 | One user, local library and offline exercises |
| Team | €29 | Up to five users, one shared workspace, scheduled checks |
| Studio | €99 | Up to 20 users, five separate workspaces, consolidated reporting |

Keep the free library usable without email, sales or a payment method. Let
the buyer specify only users and workspaces. Recommend the cheapest qualifying
tier. A larger requirement returns no offer. A future conversational agent can
explain the choice but cannot change a price, accept terms, authorize a charge,
or grant security permissions. Keep inference out of the base subscription
until unit costs and consent are measured.

## Unattended standard order · implementation backlog

1. Publish clear price, quotas, support terms, renewal, termination, tax,
   data retention, subprocessor list, system status and security packet.
   Have legal and finance approve selling entities, geography, terms,
   withdrawal/refund handling and business verification. Use verified
   accounts, MFA, organization membership and authorization before purchase.
2. Create an expiring order server-side from an allowed product, price,
   currency, quantity, authenticated purchaser and tenant. Display the total.
   Use a provider-hosted or provider-rendered checkout. The customer's
   explicit confirmation is mandatory. Never process card data locally.
3. Reconcile provider identities against that order. Authenticate raw webhook
   bytes with a separate rotating secret and trusted clock. Apply bounded
   parsing, durable event uniqueness and transaction-level locking; persist
   the entitlement change and provisioning command in one database transaction.
   Return promptly after durable intake; retries must be idempotent.
4. Provision the exact tenant only after verified payment and current active
   status. Never trust a browser success redirect or client metadata. Recheck
   permissions on each request. Do not mix the commerce database with evidence.
   Run retries through a bounded queue and a reconciliation job. Unknown
   state means no new access. Keep audit data minimal.
5. Provide invoices, payment updates, cancellation, exports and account
   deletion without a sales conversation. Require fresh authorization and
   short-lived portal links. Define grace periods, retention, recovery,
   refunds, chargebacks and failed provisioning before taking payment.
   Surface exceptions honestly, including additional payment verification
   and procurement requiring human review. Route controlled environments
   to the separate [security acceptance process](controlled-boundary.md).

## Reference reducer and limits

[subscription.cjs](../packages/core/subscription.cjs) models one initial order
with one price, one transaction and one subscription. It is not a webhook
endpoint or a complete provider adapter. A trusted host must independently
bind tenant, customer, transaction, subscription, plan, exact provider price
and term. The host must verify amount, tax, discounts, refund state, account,
environment and currency; none can be inferred from this reducer.

For a proposed Paddle implementation, review
[signatures](https://developer.paddle.com/webhooks/signature-verification),
[webhook delivery](https://developer.paddle.com/webhooks/overview),
[customer portals](https://developer.paddle.com/api-reference/customer-portals/create-customer-portal-session)
and [pricing](https://www.paddle.com/pricing) before vendor selection.
Test in an isolated sandbox. Never store live credentials in the repository.

This exercise rejects raw bodies above 64 KiB, requires an HMAC over the
timestamp and exact bytes with a five-second tolerance, deduplicates event
IDs in a bounded in-memory ledger, and rejects unrelated identities.
Cancellation is terminal. Price changes and ambiguous same-time updates hold
access for reconciliation. Active status and completed payment must both be
present. The fixed term expires even if renewal events never arrive. All
decisions retain CUI authorization false. Before live use replace the exercise
with a durable state machine including retries, renewals, dispute/refund
revocation, ordering collisions, amount checks, secret rotation and recovery.

## Commercial readiness metrics

Measure the fraction of eligible, completed orders provisioned without staff,
the fraction of starts that reach first value and the 95th percentile time
from verified payment to a working tenant. Count failed orders and interventions
separately. Target full self-service for the standard path, not an unconditional
guarantee. Contribution per customer is collected revenue excluding taxes less
payment, cloud, support, inference, fraud and refund costs. Validate margins with
a capped pilot before advertising unlimited usage.
