import { describe, expect, it } from 'vitest';
import { expandGraphRecall, type MemoryLinkRecord, type QueryResult } from '../src/index.js';

describe('remem-v2 graph expansion', () => {
  it('expands outward from seed memories and ranks linked neighbors', () => {
    const seeds: QueryResult[] = [
      {
        id: 'seed_1',
        content: 'Rebuild around intake',
        topics: ['memory', 'intake'],
        metadata: { lane: 'semantic' },
        relevanceScore: 0.7,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 3,
      },
    ];

    const candidates: QueryResult[] = [
      ...seeds,
      {
        id: 'graph_1',
        content: 'Extraction depends on intake contracts',
        topics: ['memory', 'extraction'],
        metadata: { lane: 'graph', type: 'dependency' },
        relevanceScore: 0.45,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 1,
      },
      {
        id: 'graph_2',
        content: 'Context packets depend on extraction output quality',
        topics: ['context', 'memory'],
        metadata: { lane: 'graph', type: 'dependency' },
        relevanceScore: 0.42,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 0,
      },
    ];

    const links: MemoryLinkRecord[] = [
      {
        id: 'link_1',
        fromId: 'seed_1',
        toId: 'graph_1',
        type: 'depends-on',
        weight: 0.42,
        metadata: {},
        createdAt: 1,
      },
      {
        id: 'link_2',
        fromId: 'graph_1',
        toId: 'graph_2',
        type: 'depends-on',
        weight: 0.33,
        metadata: {},
        createdAt: 1,
      },
    ];

    const result = expandGraphRecall(seeds, candidates, links, {
      hops: 2,
      limit: 4,
      minScore: 0.3,
      minWeight: 0.2,
      topics: ['memory'],
    });

    expect(result.results.map((item) => item.id)).toEqual(['graph_1', 'graph_2']);
    expect(result.paths[0].toId).toBe('graph_1');
    expect(result.linksTraversed).toBe(2);
  });

  it('supports metadata filters and can include seeds when explicitly requested', () => {
    const entries: QueryResult[] = [
      {
        id: 'seed_1',
        content: 'Seed memory',
        topics: ['memory'],
        metadata: { tier: 'core' },
        relevanceScore: 0.55,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 2,
      },
      {
        id: 'neighbor_1',
        content: 'Core dependency',
        topics: ['memory'],
        metadata: { tier: 'core' },
        relevanceScore: 0.35,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 0,
      },
      {
        id: 'neighbor_2',
        content: 'Non-core dependency',
        topics: ['memory'],
        metadata: { tier: 'edge' },
        relevanceScore: 0.35,
        createdAt: 1,
        accessedAt: 1,
        accessCount: 0,
      },
    ];

    const links: MemoryLinkRecord[] = [
      {
        id: 'link_core',
        fromId: 'seed_1',
        toId: 'neighbor_1',
        type: 'supports',
        weight: 0.31,
        metadata: {},
        createdAt: 1,
      },
      {
        id: 'link_edge',
        fromId: 'seed_1',
        toId: 'neighbor_2',
        type: 'supports',
        weight: 0.31,
        metadata: {},
        createdAt: 1,
      },
    ];

    const result = expandGraphRecall([entries[0]], entries, links, {
      hops: 1,
      limit: 5,
      minScore: 0.3,
      minWeight: 0.1,
      includeSeeds: true,
      metadataFilters: { tier: 'core' },
    });

    expect(result.results.some((item) => item.id === 'neighbor_1')).toBe(true);
    expect(result.results.some((item) => item.id === 'neighbor_2')).toBe(true);
    expect(result.results[0].id).toBe('neighbor_1');
  });
});
