import { describe, expect, it } from 'vitest';
import { planRecall, recallRequestFromExtractionRequest } from '../src/index.js';

describe('remem-v2 planner', () => {
  it('builds a deep recall plan with graph, procedural, and recent lanes', () => {
    const plan = planRecall({
      query: 'What matters for the launch?',
      profile: 'deep',
      topics: [' launch ', 'release', 'release'],
      metadataFilters: { team: 'core' },
    });

    expect(plan.profile).toBe('deep');
    expect(plan.lanes).toEqual(['semantic', 'graph', 'procedural', 'recent']);
    expect(plan.lanePlans.find((lane) => lane.kind === 'graph')?.hops).toBe(2);
    expect(plan.topics).toEqual(['launch', 'release']);
    expect(plan.context.maxChars).toBe(3200);
  });

  it('keeps fast plans lean by default', () => {
    const plan = planRecall({
      query: 'Quick answer',
      profile: 'fast',
    });

    expect(plan.lanes).toEqual(['semantic', 'procedural']);
    expect(plan.lanePlans.some((lane) => lane.kind === 'graph')).toBe(false);
    expect(plan.lanePlans.some((lane) => lane.kind === 'recent')).toBe(false);
  });

  it('converts extraction requests into planner-friendly recall requests', () => {
    const request = recallRequestFromExtractionRequest({
      query: 'Summarize active context',
      namespace: ['team', 'remem'],
      scope: {
        tenantId: 'tenant-prod',
        sessionId: 'session-prod',
      },
      profile: 'agent-safe',
      maxChars: 1800,
      includeGraph: true,
      includeRecent: true,
      includeProcedural: false,
      recentLimit: 4,
      topics: ['memory'],
      metadataFilters: { env: 'prod' },
    });

    expect(request).toEqual({
      query: 'Summarize active context',
      namespace: ['team', 'remem'],
      scope: {
        tenantId: 'tenant-prod',
        sessionId: 'session-prod',
      },
      profile: 'agent-safe',
      maxChars: 1800,
      includeGraph: true,
      includeRecent: true,
      includeProcedural: false,
      recentLimit: 4,
      topics: ['memory'],
      metadataFilters: { env: 'prod' },
    });
  });

  it('normalizes explicit execution scope alongside legacy namespace input', () => {
    const plan = planRecall({
      query: 'Need scoped recall',
      namespace: [' team ', 'memory', 'memory'],
      scope: {
        tenantId: 'tenant-a',
        sessionId: 'session-a',
        actorId: 'meta',
      },
    });

    expect(plan.scope).toEqual({
      namespace: ['team', 'memory'],
      tenantId: 'tenant-a',
      sessionId: 'session-a',
      actorId: 'meta',
    });
  });
});
