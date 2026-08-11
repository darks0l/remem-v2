import type {
  GraphExpansionOptions,
  GraphExpansionResponse,
  MemoryLinkRecord,
  NeighborPath,
  QueryResult,
} from './contracts.js';

interface QueueEntry {
  memoryId: string;
  hop: number;
}

interface RankedNeighbor {
  result: QueryResult;
  path: NeighborPath;
  combinedScore: number;
}

function buildAdjacency(links: MemoryLinkRecord[], minWeight: number): Map<string, MemoryLinkRecord[]> {
  const adjacency = new Map<string, MemoryLinkRecord[]>();

  for (const link of links) {
    const weight = link.weight ?? 0;
    if (weight < minWeight) {
      continue;
    }

    const next = adjacency.get(link.fromId) ?? [];
    next.push(link);
    adjacency.set(link.fromId, next);
  }

  return adjacency;
}

function computeTopicBoost(result: QueryResult, options: GraphExpansionOptions): number {
  const requestedTopics = new Set(options.topics ?? []);
  if (requestedTopics.size === 0) {
    return 0;
  }

  const overlap = result.topics.filter((topic) => requestedTopics.has(topic)).length;
  return Math.min(0.18, overlap * 0.06);
}

function computeMetadataBoost(result: QueryResult, options: GraphExpansionOptions): number {
  const filters = options.metadataFilters;
  if (!filters || Object.keys(filters).length === 0) {
    return 0;
  }

  const matches = Object.entries(filters)
    .filter(([key, value]) => result.metadata?.[key] === value)
    .length;

  return Math.min(0.16, matches * 0.08);
}

function computeAccessBoost(result: QueryResult): number {
  return Math.min(0.14, result.accessCount * 0.02);
}

function rankNeighbors(
  ranked: RankedNeighbor[],
  seedIds: Set<string>,
  includeSeeds: boolean,
  limit: number
): GraphExpansionResponse {
  const filtered = ranked
    .filter((entry) => includeSeeds || !seedIds.has(entry.result.id))
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, limit);

  return {
    results: filtered.map((entry) => ({
      ...entry.result,
      relevanceScore: entry.combinedScore,
    })),
    paths: filtered.map((entry) => entry.path),
    linksTraversed: ranked.length,
    totalAvailable: ranked.filter((entry) => includeSeeds || !seedIds.has(entry.result.id)).length,
  };
}

export function expandGraphRecall(
  seeds: QueryResult[],
  candidates: QueryResult[],
  links: MemoryLinkRecord[],
  options: GraphExpansionOptions
): GraphExpansionResponse {
  const seedIds = new Set(seeds.map((seed) => seed.id));
  const candidateMap = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const adjacency = buildAdjacency(links, options.minWeight ?? 0);
  const queue: QueueEntry[] = seeds.map((seed) => ({ memoryId: seed.id, hop: 0 }));
  const bestPaths = new Map<string, RankedNeighbor>();
  const seenHops = new Map<string, number>(seeds.map((seed) => [seed.id, 0]));

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.hop >= options.hops) {
      continue;
    }

    const outgoing = adjacency.get(current.memoryId) ?? [];
    for (const link of outgoing) {
      const nextHop = current.hop + 1;
      const candidate = candidateMap.get(link.toId);
      if (!candidate) {
        continue;
      }

      const edgeWeight = link.weight ?? 0;
      const hopPenalty = Math.max(0, (nextHop - 1) * 0.12);
      const combinedScore = Math.max(
        0,
        (candidate.relevanceScore ?? 0.35)
          + edgeWeight
          + computeTopicBoost(candidate, options)
          + computeMetadataBoost(candidate, options)
          + computeAccessBoost(candidate)
          - hopPenalty
      );

      const path: NeighborPath = {
        fromId: current.memoryId,
        toId: link.toId,
        throughId: link.id,
        type: link.type,
        hop: nextHop,
        score: combinedScore,
      };

      const existing = bestPaths.get(candidate.id);
      if (!existing || combinedScore > existing.combinedScore) {
        bestPaths.set(candidate.id, {
          result: candidate,
          path,
          combinedScore,
        });
      }

      const priorHop = seenHops.get(candidate.id);
      if (priorHop === undefined || nextHop < priorHop) {
        seenHops.set(candidate.id, nextHop);
        queue.push({ memoryId: candidate.id, hop: nextHop });
      }
    }
  }

  return rankNeighbors(
    Array.from(bestPaths.values()).filter((entry) => entry.combinedScore >= options.minScore),
    seedIds,
    options.includeSeeds ?? false,
    options.limit
  );
}
