import type { BoundedContextOptions, BoundedContextPacket, ContextSection } from './contracts.js';

interface RankedSection {
  section: ContextSection;
  index: number;
}

function renderMetadata(metadata: Record<string, unknown> | undefined): string | null {
  if (!metadata || Object.keys(metadata).length === 0) {
    return null;
  }

  const pairs = Object.entries(metadata)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${String(value)}`);

  return pairs.length > 0 ? `meta: ${pairs.join(', ')}` : null;
}

function trimTrailingWhitespace(value: string): string {
  return value.replace(/\s+$/u, '');
}

function renderSection(section: ContextSection, includeMetadata: boolean): string {
  const parts = [`## ${section.title}`];
  const metadataLine = includeMetadata ? renderMetadata(section.metadata) : null;
  if (metadataLine) {
    parts.push(metadataLine);
  }
  parts.push(section.body.trim());
  return trimTrailingWhitespace(parts.join('\n'));
}

function rankSections(sections: ContextSection[]): RankedSection[] {
  return sections
    .map((section, index) => ({ section, index }))
    .sort((a, b) => {
      const requiredDelta = Number(b.section.required === true) - Number(a.section.required === true);
      if (requiredDelta !== 0) {
        return requiredDelta;
      }

      const priorityDelta = (b.section.priority ?? 0) - (a.section.priority ?? 0);
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return a.index - b.index;
    });
}

function truncateSection(rendered: string, remaining: number, truncateMarker: string): string {
  if (remaining <= truncateMarker.length) {
    return truncateMarker.slice(0, remaining);
  }

  const bodyBudget = remaining - truncateMarker.length;
  return trimTrailingWhitespace(rendered.slice(0, bodyBudget)) + truncateMarker;
}

export function buildBoundedContextPacket(
  sections: ContextSection[],
  options: BoundedContextOptions
): BoundedContextPacket {
  const rankedSections = rankSections(sections);
  const separator = options.separator ?? '\n\n';
  const truncateMarker = options.truncateMarker ?? '\n…';
  const headerLines = [options.header ?? `Query: ${options.query}`].filter(Boolean);
  const includedSections: ContextSection[] = [];
  const omittedSectionKeys: string[] = [];
  const chunks: string[] = [];

  if (headerLines.length > 0) {
    chunks.push(headerLines.join('\n'));
  }

  for (const ranked of rankedSections) {
    const rendered = renderSection(ranked.section, options.includeSectionMetadata ?? false);
    const candidate = [...chunks, rendered].join(separator);

    if (candidate.length <= options.maxChars) {
      chunks.push(rendered);
      includedSections.push(ranked.section);
      continue;
    }

    const required = ranked.section.required === true;
    if (!required) {
      omittedSectionKeys.push(ranked.section.key);
      continue;
    }

    const prefix = chunks.length > 0 ? chunks.join(separator) + separator : '';
    const remaining = options.maxChars - prefix.length;
    if (remaining <= 0) {
      omittedSectionKeys.push(ranked.section.key);
      continue;
    }

    chunks.push(truncateSection(rendered, remaining, truncateMarker));
    includedSections.push(ranked.section);
    const currentRank = rankedSections.findIndex((entry) => entry.index === ranked.index);
    omittedSectionKeys.push(...rankedSections.slice(currentRank + 1).map((entry) => entry.section.key));
    break;
  }

  const text = chunks.join(separator);

  return {
    query: options.query,
    text,
    sections: includedSections,
    omittedSectionKeys: Array.from(new Set(omittedSectionKeys)),
    usedChars: text.length,
    maxChars: options.maxChars,
    truncated: includedSections.length < sections.length || text.length >= options.maxChars,
  };
}
