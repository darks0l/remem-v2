import { buildBoundedContextPacket } from './context.js';
import { planRecall, recallRequestFromExtractionRequest } from './planner.js';
import type {
  ContextSection,
  ExtractionExecutionResult,
  ExtractionExecutorOptions,
  ExtractionRequest,
  MemoryRecord,
  RecallExecutionResult,
  RecallExecutorOptions,
  RecallPlan,
  SmartRecallOptions,
} from './contracts.js';
import { computeSmartRecallV2, type SmartRecallCollectors } from './recall.js';

function smartRecallOptionsFromPlan(plan: RecallPlan): Partial<SmartRecallOptions> {
  const lane = (kind: RecallPlan['lanes'][number]) =>
    plan.lanePlans.find((entry) => entry.kind === kind);

  const semantic = lane('semantic');
  const graph = lane('graph');
  const recent = lane('recent');
  const procedural = lane('procedural');

  return {
    profile: plan.profile,
    limit: semantic?.limit ?? graph?.limit ?? 8,
    hops: graph?.hops ?? 1,
    includeRecent: recent !== undefined,
    includeProcedural: procedural !== undefined,
    recentLimit: recent?.limit ?? 5,
    proceduralLimit: procedural?.limit ?? 5,
    minNeighborScore: 0.2,
    ...(plan.topics ? { topics: plan.topics } : {}),
    ...(plan.metadataFilters ? { metadata: plan.metadataFilters } : {}),
    ...(plan.scope ? { scope: plan.scope } : {}),
  };
}

function summarizeLaneTitle(kind: string): string {
  switch (kind) {
    case 'semantic':
      return 'Semantic Recall';
    case 'graph':
      return 'Graph Recall';
    case 'procedural':
      return 'Procedural Recall';
    case 'recent':
      return 'Recent Recall';
    default:
      return kind;
  }
}

function buildDefaultSections(
  result: RecallExecutionResult['recall'],
  plan: RecallPlan
): ContextSection[] {
  const sections: ContextSection[] = [];

  sections.push({
    key: 'summary',
    title: 'Recall Summary',
    body: [
      `Query: ${plan.query}`,
      `Profile: ${plan.profile}`,
      `Results: ${result.results.length}`,
      ...(plan.scope?.tenantId ? [`Tenant: ${plan.scope.tenantId}`] : []),
      ...(plan.scope?.sessionId ? [`Session: ${plan.scope.sessionId}`] : []),
    ].join('\n'),
    required: true,
    priority: 20,
    metadata: {
      totalAvailable: result.totalAvailable,
      lanes: result.lanes,
      ...(plan.scope?.tenantId ? { tenantId: plan.scope.tenantId } : {}),
      ...(plan.scope?.sessionId ? { sessionId: plan.scope.sessionId } : {}),
    },
  });

  for (const lane of plan.lanes) {
    const laneResults = result.results.filter((entry) => entry.sourceLane === lane);
    if (laneResults.length === 0) {
      continue;
    }

    sections.push({
      key: lane,
      title: summarizeLaneTitle(lane),
      body: laneResults.map((entry) => `- ${entry.content}`).join('\n'),
      priority: lane === 'semantic' ? 16 : 10,
      required: lane === 'semantic',
      metadata: {
        count: laneResults.length,
        ...(plan.scope?.tenantId ? { tenantId: plan.scope.tenantId } : {}),
        ...(plan.scope?.sessionId ? { sessionId: plan.scope.sessionId } : {}),
      },
    });
  }

  return sections;
}

function resolveSections(
  recall: RecallExecutionResult['recall'],
  plan: RecallPlan,
  options?: RecallExecutorOptions
): ContextSection[] {
  if (options?.sectionBuilder) {
    return options.sectionBuilder(recall, plan);
  }

  return buildDefaultSections(recall, plan);
}

function defaultRecordBuilder(
  result: RecallExecutionResult['recall']['results'][number],
  plan: RecallPlan
): MemoryRecord {
  return {
    id: result.id,
    content: result.content,
    kind: result.sourceLane === 'procedural' ? 'procedure' : 'fact',
    namespace: plan.scope?.namespace ?? [],
    topics: result.topics,
    metadata: {
      ...result.metadata,
      sourceLane: result.sourceLane,
      reasons: result.reasons,
      ...(plan.scope?.tenantId ? { tenantId: plan.scope.tenantId } : {}),
      ...(plan.scope?.sessionId ? { sessionId: plan.scope.sessionId } : {}),
      ...(plan.scope?.actorId ? { actorId: plan.scope.actorId } : {}),
    },
    createdAt: result.createdAt,
    updatedAt: result.accessedAt,
    score: result.combinedScore,
  };
}

function defaultExtractionSummary(items: MemoryRecord[], plan: RecallPlan): string {
  return `Assembled ${items.length} memory items across ${plan.lanes.length} lanes for "${plan.query}".`;
}

export async function executeRecallPlan(
  plan: RecallPlan,
  collectors: SmartRecallCollectors,
  options?: RecallExecutorOptions
): Promise<RecallExecutionResult> {
  const recall = await computeSmartRecallV2(
    plan.query,
    smartRecallOptionsFromPlan(plan),
    collectors
  );

  const sections = resolveSections(recall, plan, options);
  const packet = buildBoundedContextPacket(sections, {
    ...plan.context,
    includeSectionMetadata: options?.includeSectionMetadata ?? false,
  });

  return {
    plan,
    recall,
    sections,
    packet,
  };
}

export async function executeExtractionRequest(
  request: ExtractionRequest,
  collectors: SmartRecallCollectors,
  options?: ExtractionExecutorOptions
): Promise<ExtractionExecutionResult> {
  const plan = planRecall(recallRequestFromExtractionRequest(request));
  const executed = await executeRecallPlan(plan, collectors, options);
  const recordBuilder = options?.recordBuilder ?? defaultRecordBuilder;
  const items = executed.recall.results
    .slice(0, request.maxItems ?? executed.recall.results.length)
    .map((result) => recordBuilder(result, plan));
  const summaryBuilder = options?.summaryBuilder ?? defaultExtractionSummary;

  return {
    plan,
    recall: executed.recall,
    packet: executed.packet,
    extraction: {
      query: request.query,
      summary: summaryBuilder(items, plan),
      items,
      links: [],
      usedChars: executed.packet.usedChars,
      truncated: executed.packet.truncated,
      ...(request.includeMetadata
        ? {
            metadata: {
              profile: plan.profile,
              lanes: executed.recall.lanes,
              scope: plan.scope,
            },
          }
        : {}),
    },
  };
}
