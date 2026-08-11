import type {
  NeighborPath,
  ProceduralMatch,
  QueryResponse,
  QueryResult,
  SmartRecallOptions,
  SmartRecallResponse,
} from './contracts.js';

export interface SmartRecallCollectors {
  query(query: string, options: SmartRecallOptions): Promise<QueryResponse>;
  graph(query: string, options: SmartRecallOptions): Promise<QueryResponse & { linksTraversed: number; paths?: NeighborPath[] }>;
  procedural(query: string, limit: number): ProceduralMatch[];
  recent(limit: number, options: Pick<SmartRecallOptions, 'topics' | 'minAccessCount' | 'metadata'>): Promise<QueryResult[]>;
  proceduralToQueryResult(match: ProceduralMatch): QueryResult;
}

function normalizeSmartRecallOptions(options?: Partial<SmartRecallOptions>): SmartRecallOptions {
  const profile = options?.profile ?? 'fast';
  const defaults: Record<SmartRecallOptions['profile'], Partial<SmartRecallOptions>> = {
    fast: { hops: 1, includeRecent: false, includeProcedural: true, limit: 8, recentLimit: 5, proceduralLimit: 5, minNeighborScore: 0.2 },
    deep: { hops: 2, includeRecent: true, includeProcedural: true, limit: 12, recentLimit: 6, proceduralLimit: 5, minNeighborScore: 0.2 },
    'agent-safe': { hops: 1, includeRecent: true, includeProcedural: true, limit: 8, recentLimit: 5, proceduralLimit: 5, minNeighborScore: 0.3 },
    'ops-debug': { hops: 2, includeRecent: true, includeProcedural: true, limit: 15, recentLimit: 10, proceduralLimit: 10, minNeighborScore: 0.2 },
  };

  const merged = { ...defaults[profile], ...options };
  return {
    profile,
    limit: merged.limit ?? 8,
    hops: merged.hops ?? 1,
    includeRecent: merged.includeRecent ?? true,
    includeProcedural: merged.includeProcedural ?? true,
    recentLimit: merged.recentLimit ?? 5,
    proceduralLimit: merged.proceduralLimit ?? 5,
    minNeighborScore: merged.minNeighborScore ?? 0.2,
    ...(merged.topics ? { topics: merged.topics } : {}),
    ...(merged.metadata ? { metadata: merged.metadata } : {}),
    ...(typeof merged.minAccessCount === 'number' ? { minAccessCount: merged.minAccessCount } : {}),
    ...(merged.scope ? { scope: merged.scope } : {}),
  };
}

export async function computeSmartRecallV2(
  query: string,
  options: Partial<SmartRecallOptions> | undefined,
  collectors: SmartRecallCollectors
): Promise<SmartRecallResponse> {
  const start = Date.now();
  const merged = normalizeSmartRecallOptions(options);
  const semanticBase = await collectors.query(query, merged);
  const graphBase = await collectors.graph(query, merged);

  const proceduralMatches = merged.includeProcedural
    ? collectors.procedural(query, merged.proceduralLimit)
    : [];

  const recentResults = merged.includeRecent
    ? await collectors.recent(merged.recentLimit, merged)
    : [];

  const mergedResults = new Map<string, import('./contracts.js').SmartRecallResult>();

  const upsert = (
    result: QueryResult,
    sourceLane: 'semantic' | 'graph' | 'procedural' | 'recent',
    combinedScore: number,
    reasons: string[]
  ) => {
    const existing = mergedResults.get(result.id);
    const nextReasons = Array.from(new Set([...(existing?.reasons ?? []), ...reasons]));
    const nextScore = Math.max(existing?.combinedScore ?? 0, combinedScore);
    const nextLane = (existing?.combinedScore ?? -1) > combinedScore ? existing!.sourceLane : sourceLane;

    mergedResults.set(result.id, {
      ...result,
      metadata: result.metadata ?? {},
      relevanceScore: Math.max(result.relevanceScore ?? 0, existing?.relevanceScore ?? 0),
      sourceLane: nextLane,
      reasons: nextReasons,
      combinedScore: nextScore,
    });
  };

  for (const result of semanticBase.results) {
    upsert(result, 'semantic', result.relevanceScore ?? 0.4, [`semantic:${(result.relevanceScore ?? 0).toFixed(2)}`]);
  }

  for (const result of graphBase.results) {
    const score = Math.min(1.5, (result.relevanceScore ?? 0.35) + 0.12);
    upsert(result, 'graph', score, ['graph:linked-neighbor']);
  }

  for (const match of proceduralMatches) {
    upsert(
      collectors.proceduralToQueryResult(match),
      'procedural',
      Math.min(1.5, match.score + 0.2),
      match.reasons.map((reason) => `procedural:${reason}`)
    );
  }

  for (const result of recentResults) {
    const recencyBoost = 0.15 + Math.min(0.2, result.accessCount * 0.02);
    upsert(result, 'recent', (result.relevanceScore ?? 0.2) + recencyBoost, ['recent:active-context']);
  }

  const results = Array.from(mergedResults.values())
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, merged.limit);

  return {
    results,
    totalAvailable: mergedResults.size,
    query,
    tookMs: Date.now() - start,
    profile: merged.profile,
    lanes: {
      semantic: semanticBase.results.length,
      graph: graphBase.results.length,
      procedural: proceduralMatches.length,
      recent: recentResults.length,
    },
  };
}
