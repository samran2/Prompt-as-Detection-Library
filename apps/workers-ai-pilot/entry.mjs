import { DurableObject } from 'cloudflare:workers';
import worker, { createDailyRanker } from './worker.mjs';

export class DailyRanking extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rankCase = createDailyRanker(ctx.storage, env.AI);
  }

  rank(caseId) {
    return this.rankCase(caseId);
  }
}

export default worker;
