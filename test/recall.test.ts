import { describe, expect, it } from 'vitest';
import { computeSmartRecallV2, type SmartRecallCollectors } from '../src/index.js';

describe('remem-v2 recall', () => {
  it('merges semantic, graph, procedural, and recent lanes', async () => {
    const collectors: SmartRecallCollectors = {
      async query(query) {
        return {
          query,
          totalAvailable: 1,
          tookMs: 1,
          results: [
            {
              id: 'semantic_1',
              content: 'Semantic note about launch',
              topics: ['release'],
              metadata: {},
              relevanceScore: 0.71,
              createdAt: 1,
              accessedAt: 1,
              accessCount: 1,
            },
          ],
        };
      },
      async graph(query) {
        return {
          query,
          totalAvailable: 1,
          tookMs: 1,
          linksTraversed: 1,
          results: [
            {
              id: 'graph_1',
              content: 'Graph-linked launch dependency',
              topics: ['release', 'graph'],
              metadata: {},
              relevanceScore: 0.55,
              createdAt: 1,
              accessedAt: 1,
              accessCount: 0,
            },
          ],
        };
      },
      procedural() {
        return [
          {
            score: 0.62,
            reasons: ['phrase:launch'],
            entry: {
              id: 'proc_1',
              content: 'Always run release checks before launch',
              topics: ['release', 'procedure'],
              metadata: {},
              relevanceScore: 0.62,
              createdAt: 1,
              accessedAt: 1,
              accessCount: 0,
            },
          },
        ];
      },
      async recent() {
        return [
          {
            id: 'recent_1',
            content: 'Recent release note',
            topics: ['release'],
            metadata: {},
            relevanceScore: 0.2,
            createdAt: 1,
            accessedAt: 1,
            accessCount: 3,
          },
        ];
      },
      proceduralToQueryResult(match) {
        return match.entry;
      },
    };

    const result = await computeSmartRecallV2('launch', { profile: 'deep', limit: 8 }, collectors);

    expect(result.results.length).toBe(4);
    expect(result.results.some((item) => item.sourceLane === 'procedural')).toBe(true);
    expect(result.lanes.graph).toBe(1);
    expect(result.profile).toBe('deep');
  });
});
