import { describe, expect, it } from 'vitest';
import { createMemoryPipeline, type Extractor, type IntakePolicy, type MemoryRecord, type MemoryRepository } from '../src/index.js';

describe('remem-v2 pipeline', () => {
  it('evaluates, ingests, and extracts through explicit contracts', async () => {
    const stored: MemoryRecord[] = [];

    const repository: MemoryRepository = {
      async store(record) {
        const saved = { id: `mem_${stored.length + 1}`, ...record, createdAt: 1, updatedAt: 1 };
        stored.push(saved);
        return saved;
      },
      async createLink(link) {
        return { id: 'link_1', ...link, createdAt: 1 };
      },
      async findRecent() {
        return stored;
      },
      async search() {
        return stored;
      },
      async getLinksFor() {
        return [];
      },
    };

    const intakePolicy: IntakePolicy = {
      async evaluate(candidate) {
        return {
          accepted: candidate.content.includes('ship'),
          kind: 'decision',
          score: 0.91,
          threshold: 0.58,
          reason: 'contains release intent',
          layerHint: 'semantic',
        };
      },
    };

    const extractor: Extractor = {
      async extract(request, repo) {
        const items = await repo.search(request);
        return {
          query: request.query,
          summary: `Extracted ${items.length} memory items`,
          items,
          links: [],
          usedChars: items.reduce((sum, item) => sum + item.content.length, 0),
          truncated: false,
        };
      },
    };

    const pipeline = createMemoryPipeline({ repository, intakePolicy, extractor });

    const ingested = await pipeline.ingest({
      content: 'We should ship the ReMEM v2 package.',
      namespace: ['team', 'remem-v2'],
      topics: ['release', 'architecture'],
      source: 'test',
    });

    expect(ingested.record?.id).toBe('mem_1');
    expect(ingested.record?.metadata.source).toBe('test');

    const extracted = await pipeline.extract({
      query: 'What are we shipping?',
      namespace: ['team', 'remem-v2'],
      maxItems: 5,
    });

    expect(extracted.summary).toContain('1 memory items');
    expect(extracted.items[0].content).toContain('ReMEM v2 package');
  });
});
