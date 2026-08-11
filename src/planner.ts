import type {
  BoundedContextOptions,
  ExecutionScope,
  ExtractionRequest,
  RecallLane,
  RecallLanePlan,
  RecallPlan,
  RecallPlanLaneKind,
  RecallRequest,
  SmartRecallOptions,
} from './contracts.js';

interface RecallProfileDefaults {
  includeGraph: boolean;
  includeRecent: boolean;
  includeProcedural: boolean;
  laneLimit: number;
  maxHops: 1 | 2;
  packetBudget: number;
}

const PROFILE_DEFAULTS: Record<SmartRecallOptions['profile'], RecallProfileDefaults> = {
  fast: {
    includeGraph: false,
    includeRecent: false,
    includeProcedural: true,
    laneLimit: 6,
    maxHops: 1,
    packetBudget: 1800,
  },
  deep: {
    includeGraph: true,
    includeRecent: true,
    includeProcedural: true,
    laneLimit: 10,
    maxHops: 2,
    packetBudget: 3200,
  },
  'agent-safe': {
    includeGraph: true,
    includeRecent: true,
    includeProcedural: true,
    laneLimit: 8,
    maxHops: 1,
    packetBudget: 2400,
  },
  'ops-debug': {
    includeGraph: true,
    includeRecent: true,
    includeProcedural: true,
    laneLimit: 12,
    maxHops: 2,
    packetBudget: 4200,
  },
};

function uniqueStrings(values?: string[]): string[] | undefined {
  if (!values) {
    return undefined;
  }

  const normalized = values.map((value) => value.trim()).filter(Boolean);
  return normalized.length > 0 ? Array.from(new Set(normalized)) : undefined;
}

function normalizeScope(
  namespace?: string[],
  scope?: ExecutionScope
): ExecutionScope | undefined {
  const normalizedNamespace = uniqueStrings(scope?.namespace ?? namespace);
  const normalizedScope: ExecutionScope = {
    ...(normalizedNamespace ? { namespace: normalizedNamespace } : {}),
    ...(scope?.tenantId ? { tenantId: scope.tenantId } : {}),
    ...(scope?.sessionId ? { sessionId: scope.sessionId } : {}),
    ...(scope?.actorId ? { actorId: scope.actorId } : {}),
    ...(scope?.metadata ? { metadata: scope.metadata } : {}),
  };

  return Object.keys(normalizedScope).length > 0 ? normalizedScope : undefined;
}

function makeLane(
  kind: RecallPlanLaneKind,
  lane: Omit<RecallLanePlan, 'kind'>
): RecallLanePlan {
  return {
    kind,
    ...lane,
  };
}

export function planRecall(request: RecallRequest): RecallPlan {
  const profile = request.profile ?? 'agent-safe';
  const defaults = PROFILE_DEFAULTS[profile];
  const topics = uniqueStrings(request.topics);
  const scope = normalizeScope(request.namespace, request.scope);
  const limit = request.limit ?? defaults.laneLimit;
  const packetBudget = request.maxChars ?? defaults.packetBudget;
  const includeGraph = request.includeGraph ?? defaults.includeGraph;
  const includeRecent = request.includeRecent ?? defaults.includeRecent;
  const includeProcedural = request.includeProcedural ?? defaults.includeProcedural;
  const maxHops = request.hops ?? defaults.maxHops;

  const lanes: RecallLane[] = ['semantic'];
  const lanePlans: RecallLanePlan[] = [
    makeLane('semantic', {
      limit,
      reasons: ['base semantic recall lane'],
      topics,
      metadataFilters: request.metadataFilters,
    }),
  ];

  if (includeGraph) {
    lanes.push('graph');
    lanePlans.push(
      makeLane('graph', {
        limit,
        reasons: [
          maxHops > 1 ? 'profile allows deep graph expansion' : 'request keeps graph context enabled',
        ],
        topics,
        metadataFilters: request.metadataFilters,
        hops: maxHops,
      })
    );
  }

  if (includeProcedural) {
    lanes.push('procedural');
    lanePlans.push(
      makeLane('procedural', {
        limit: request.proceduralLimit ?? Math.min(limit, 5),
        reasons: ['procedural memory can stabilize agent behavior'],
        topics,
        metadataFilters: request.metadataFilters,
      })
    );
  }

  if (includeRecent) {
    lanes.push('recent');
    lanePlans.push(
      makeLane('recent', {
        limit: request.recentLimit ?? Math.min(limit, 6),
        reasons: ['recent context keeps the packet grounded in live work'],
        topics,
        metadataFilters: request.metadataFilters,
      })
    );
  }

  const context: BoundedContextOptions = {
    query: request.query,
    maxChars: packetBudget,
    ...(request.header ? { header: request.header } : {}),
  };

  return {
    query: request.query,
    profile,
    scope,
    lanes,
    lanePlans,
    context,
    metadataFilters: request.metadataFilters,
    topics,
  };
}

export function recallRequestFromExtractionRequest(request: ExtractionRequest): RecallRequest {
  return {
    query: request.query,
    namespace: request.namespace,
    scope: request.scope,
    profile: request.profile,
    maxChars: request.maxChars,
    includeGraph: request.includeGraph,
    includeRecent: request.includeRecent,
    includeProcedural: request.includeProcedural,
    recentLimit: request.recentLimit,
    topics: request.topics,
    metadataFilters: request.metadataFilters,
  };
}
