import { describe, expect, it } from 'vitest';
import {
  executeExtractionRequest,
  executeRecallPlan,
  planRecall,
  type SmartRecallCollectors,
} from '../src/index.js';

function makeCollectors(): SmartRecallCollectors {
  return {
    async query(query, options) {
      return {
        query,
        totalAvailable: 1,
        tookMs: 1,
        results: [
          {
            id: 'semantic_1',
            content: `Semantic memory for ${options.scope?.tenantId ?? 'global'}`,
            topics: ['memory'],
            metadata: {},
            relevanceScore: 0.81,
            createdAt: 1,
            accessedAt: 2,
            accessCount: 2,
          },
        ],
      };
    },
    async graph(query) {
      return { query, totalAvailable: 0, tookMs: 1, linksTraversed: 0, results: [] };
    },
    procedural() {
      return [];
    },
    async recent() {
      return [];
    },
    proceduralToQueryResult(match) {
      return match.entry;
    },
  };
}

describe('remem-v2 scoped runtime + extraction executor', () => {
  it('passes execution scope through the recall runtime and packet assembly', async () => {
    const plan = planRecall({
      query: 'What matters now?',
      profile: 'fast',
      includeProcedural: false,
      scope: {
        namespace: ['tenant', 'session'],
        tenantId: 'tenant-core',
        sessionId: 'session-123',
        actorId: 'meta',
      },
    });

    const executed = await executeRecallPlan(plan, makeCollectors(), {
      includeSectionMetadata: true,
    });

    expect(executed.plan.scope?.tenantId).toBe('tenant-core');
    expect(executed.packet.text).toContain('Tenant: tenant-core');
    expect(executed.packet.text).toContain('Session: session-123');
    expect(executed.recall.results[0]?.content).toContain('tenant-core');
  });

  it('executes extraction requests through the shared planner/runtime path', async () => {
    const executed = await executeExtractionRequest(
      {
        query: 'Summarize tenant memory',
        profile: 'agent-safe',
        maxItems: 1,
        includeMetadata: true,
        scope: {
          namespace: ['tenant', 'memory'],
          tenantId: 'tenant-42',
          sessionId: 'session-42',
        },
      },
      makeCollectors()
    );

    expect(executed.plan.scope?.tenantId).toBe('tenant-42');
    expect(executed.extraction.items).toHaveLength(1);
    expect(executed.extraction.items[0]?.namespace).toEqual(['tenant', 'memory']);
    expect(executed.extraction.items[0]?.metadata.tenantId).toBe('tenant-42');
    expect(executed.extraction.metadata).toEqual({
      profile: 'agent-safe',
      lanes: executed.recall.lanes,
      scope: executed.plan.scope,
    });
  });
});
