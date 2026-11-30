# Detection assistant with Workers Free

The Detection assistant searches the pinned catalog locally using an English
description or technique ID. With Cloudflare configured, it can also rank three
public synthetic tasks using `@cf/baai/bge-reranker-base` against four curated
candidates per task. The local prompt composer turns a selected technique into a
clarification draft. The output remains an unvalidated research suggestion.

## Data and cost boundaries

- Cloud ranking starts with **Rank techniques**. The browser sends
  `POST /v1/suggest` to the configured origin with one JSON field, `caseId`.
  The Worker accepts only known IDs, a 128-byte body, and the demo origin.
  The Worker has no user profile, workspace, log, upload or credentials input.
- The model gets the fixed synthetic task and curated detection summaries.
  The Worker returns only a protocol version, example ID and three catalog IDs.
  The browser checks the IDs before displaying them.
- A SQLite-backed Durable Object reserves one inference attempt per example per
  UTC day and stores the resulting public ID ranking. Concurrent calls share
  that attempt. Failed attempts use the local example until the next day.
  This is a cap of three inference attempts per day for this deployment.
- The Worker uses an AI binding. No API token or Cloudflare account ID is needed
  in the source, Pages configuration or browser. The committed Worker config
  disables request logging, the account's `workers.dev` route and preview URLs.
  Use a project-owned public hostname because browsers can see the endpoint.

CORS limits browser access to `https://samran2.github.io`. A nonbrowser caller
can send the same Origin header, so the durable inference cap is also enforced
server-side. Cloudflare's [Workers AI Free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/)
and [SQLite Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/pricing/)
apply across the account. Verify the account is on Workers Free before deploying.
Standard inference and Cloudflare's infrastructure are covered by the provider's
[data usage documentation](https://developers.cloudflare.com/workers-ai/platform/data-usage/).

## Deploy from an authorized operator session

1. Verify Workers Free in the owning account. Leave billing and the default
   public configuration untouched. Use an authorized Wrangler session on the
   operator's machine.
2. Copy `apps/workers-ai-pilot/wrangler.jsonc` to the ignored
   `apps/workers-ai-pilot/wrangler.local.jsonc`. Add a custom-domain route under
   `routes` for a project-owned hostname in the account's Cloudflare zone.
   Keep `workers_dev` and `preview_urls` disabled.
3. Run a dry build, then deploy the reviewed Worker using the private config.

   ```sh
   npm exec --yes --package=wrangler@4.169.1 -- wrangler deploy --config apps/workers-ai-pilot/wrangler.local.jsonc --dry-run
   npm exec --yes --package=wrangler@4.169.1 -- wrangler deploy --config apps/workers-ai-pilot/wrangler.local.jsonc
   ```

4. Set the repository Actions variable `PAD_WORKERS_AI_ORIGIN` to the Worker's
   public HTTPS origin. The Pages workflow uses that value only in the build
   step. The builder adds it to the workbench's `connect-src` and the assistant
   configuration. The value is public.
5. Run the approved Pages workflow and check each of the three public scenarios
   from the live demo. Look for the Worker-ranked label, verify the short
   request body and confirm that evidence and drafts still open locally.

Leaving the variable unset keeps the workbench's `connect-src 'none'` policy
and the offline examples. Clearing it and rebuilding the Pages site rolls back
the browser integration. Wrangler is an operator tool, not a browser or
application dependency. Tests use simulated rankings and do not spend AI quota.
