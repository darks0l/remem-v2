import { describe, expect, it } from 'vitest';
import { executeRecallPlan, planRecall, type SmartRecallCollectors } from '../src/index.js';

describe('remem-v2 runtime executor', () => {
  it('executes a recall plan and assembles a bounded context packet', async () => {
    const collectors: SmartRecallCollectors = {
      async query(query) {
        return {
          query,
          totalAvailable: 1,
          tookMs: 1,
          results: [
            {
              id: 'semantic_1',
              content: 'Semantic memory about launch readiness',
              topics: ['launch'],
              metadata: {},
              relevanceScore: 0.81,
              createdAt: 1,
              accessedAt: 1,
              accessCount: 2,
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
              content: 'Graph dependency for release sequence',
              topics: ['launch', 'graph'],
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
            score: 0.6,
            reasons: ['runbook:launch'],
            entry: {
              id: 'proc_1',
              content: 'Always verify release gates before launch',
              topics: ['launch', 'procedure'],
              metadata: {},
              relevanceScore: 0.6,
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
            content: 'Recent deploy note',
            topics: ['launch'],
            metadata: {},
            relevanceScore: 0.2,
            createdAt: 1,
            accessedAt: 1,
            accessCount: 4,
          },
        ];
      },
      proceduralToQueryResult(match) {
        return match.entry;
      },
    };

    const plan = planRecall({
      query: 'What matters for launch?',
      profile: 'agent-safe',
      maxChars: 420,
    });

    const executed = await executeRecallPlan(plan, collectors);

    expect(executed.recall.results.length).toBe(4);
    expect(executed.sections[0]?.key).toBe('summary');
    expect(executed.packet.text).toContain('Recall Summary');
    expect(executed.packet.text).toContain('Semantic memory about launch readiness');
  });

  it('supports custom section builders', async () => {
    const collectors: SmartRecallCollectors = {
      async query(query) {
        return {
          query,
          totalAvailable: 1,
          tookMs: 1,
          results: [
            {
              id: 'semantic_1',
              content: 'One memory',
              topics: ['memory'],
              metadata: {},
              relevanceScore: 0.7,
              createdAt: 1,
              accessedAt: 1,
              accessCount: 1,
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

    const plan = planRecall({
      query: 'Need one custom section',
      profile: 'fast',
      maxChars: 160,
      includeProcedural: false,
    });

    const executed = await executeRecallPlan(plan, collectors, {
      sectionBuilder(recall) {
        return [
          {
            key: 'custom',
            title: 'Custom',
            body: recall.results.map((entry) => entry.content).join(', '),
            required: true,
          },
        ];
      },
    });

    expect(executed.sections.map((section) => section.key)).toEqual(['custom']);
    expect(executed.packet.text).toContain('## Custom');
  });
});
