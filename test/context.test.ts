import { describe, expect, it } from 'vitest';
import { buildBoundedContextPacket, type ContextSection } from '../src/index.js';

describe('remem-v2 bounded context', () => {
  it('orders required and high-priority sections first within the character budget', () => {
    const sections: ContextSection[] = [
      { key: 'recent', title: 'Recent', body: 'Recent context', priority: 1 },
      { key: 'decision', title: 'Decision', body: 'Ship the smaller composable core.', priority: 10, required: true },
      { key: 'graph', title: 'Graph', body: 'Connected notes about extraction and recall.', priority: 5 },
    ];

    const packet = buildBoundedContextPacket(sections, {
      query: 'What matters right now?',
      maxChars: 140,
    });

    expect(packet.sections.map((section) => section.key)).toEqual(['decision', 'graph']);
    expect(packet.omittedSectionKeys).toContain('recent');
    expect(packet.text).toContain('## Decision');
    expect(packet.text).toContain('## Graph');
  });

  it('truncates required sections to fit instead of dropping them entirely', () => {
    const packet = buildBoundedContextPacket(
      [
        {
          key: 'required',
          title: 'Required',
          body: 'This section is intentionally long so that the bounded context builder has to truncate it to fit the packet budget.',
          required: true,
        },
      ],
      {
        query: 'Need the must-have context',
        maxChars: 70,
      }
    );

    expect(packet.sections.map((section) => section.key)).toEqual(['required']);
    expect(packet.text.endsWith('…')).toBe(true);
    expect(packet.usedChars).toBeLessThanOrEqual(70);
  });

  it('can include section metadata in the rendered packet', () => {
    const packet = buildBoundedContextPacket(
      [
        {
          key: 'semantic',
          title: 'Semantic',
          body: 'Memory packet details.',
          metadata: { lane: 'semantic', score: 0.92 },
        },
      ],
      {
        query: 'Show packet metadata',
        maxChars: 200,
        includeSectionMetadata: true,
      }
    );

    expect(packet.text).toContain('meta: lane=semantic, score=0.92');
  });
});
