export type MemoryNamespace = string[];

export interface ExecutionScope {
  namespace?: MemoryNamespace;
  tenantId?: string;
  sessionId?: string;
  actorId?: string;
  metadata?: Record<string, unknown>;
}

export type MemoryKind =
  | 'fact'
  | 'preference'
  | 'decision'
  | 'procedure'
  | 'recent-event'
  | 'artifact-note';

export interface QueryResult {
  id: string;
  content: string;
  topics: string[];
  metadata: Record<string, unknown>;
  relevanceScore?: number;
  createdAt: number;
  accessedAt: number;
  accessCount: number;
}

export interface QueryResponse {
  results: QueryResult[];
  totalAvailable: number;
  query: string;
  tookMs: number;
}

export interface NeighborPath {
  fromId: string;
  toId: string;
  throughId: string;
  type: string;
  hop: number;
  score: number;
}

export interface ProceduralMatch {
  entry: QueryResult;
  score: number;
  reasons: string[];
}

export interface SmartRecallOptions {
  profile: 'fast' | 'deep' | 'agent-safe' | 'ops-debug';
  limit: number;
  hops: 1 | 2;
  includeRecent: boolean;
  includeProcedural: boolean;
  recentLimit: number;
  proceduralLimit: number;
  minNeighborScore: number;
  topics?: string[];
  metadata?: Record<string, unknown>;
  minAccessCount?: number;
  scope?: ExecutionScope;
}

export interface SmartRecallResult extends QueryResult {
  sourceLane: 'semantic' | 'graph' | 'procedural' | 'recent';
  reasons: string[];
  combinedScore: number;
}

export interface SmartRecallResponse {
  results: SmartRecallResult[];
  totalAvailable: number;
  query: string;
  tookMs: number;
  profile: SmartRecallOptions['profile'];
  lanes: {
    semantic: number;
    graph: number;
    procedural: number;
    recent: number;
  };
}

export interface ContextSection {
  key: string;
  title: string;
  body: string;
  priority?: number;
  required?: boolean;
  metadata?: Record<string, unknown>;
}

export interface BoundedContextOptions {
  query: string;
  maxChars: number;
  header?: string;
  includeSectionMetadata?: boolean;
  separator?: string;
  truncateMarker?: string;
}

export interface BoundedContextPacket {
  query: string;
  text: string;
  sections: ContextSection[];
  omittedSectionKeys: string[];
  usedChars: number;
  maxChars: number;
  truncated: boolean;
}

export interface GraphExpansionOptions {
  hops: 1 | 2;
  limit: number;
  minScore: number;
  minWeight?: number;
  includeSeeds?: boolean;
  topics?: string[];
  metadataFilters?: Record<string, unknown>;
}

export interface GraphExpansionResponse {
  results: QueryResult[];
  paths: NeighborPath[];
  linksTraversed: number;
  totalAvailable: number;
}

export type RecallLane = 'semantic' | 'graph' | 'procedural' | 'recent';

export type RecallPlanLaneKind = RecallLane;

export interface RecallLanePlan {
  kind: RecallPlanLaneKind;
  limit: number;
  reasons: string[];
  hops?: 1 | 2;
  topics?: string[];
  metadataFilters?: Record<string, unknown>;
}

export interface RecallRequest {
  query: string;
  namespace?: MemoryNamespace;
  scope?: ExecutionScope;
  profile?: SmartRecallOptions['profile'];
  limit?: number;
  maxChars?: number;
  includeGraph?: boolean;
  includeRecent?: boolean;
  includeProcedural?: boolean;
  hops?: 1 | 2;
  recentLimit?: number;
  proceduralLimit?: number;
  topics?: string[];
  metadataFilters?: Record<string, unknown>;
  header?: string;
}

export interface RecallPlan {
  query: string;
  profile: SmartRecallOptions['profile'];
  scope?: ExecutionScope;
  lanes: RecallLane[];
  lanePlans: RecallLanePlan[];
  context: BoundedContextOptions;
  topics?: string[];
  metadataFilters?: Record<string, unknown>;
}

export interface RecallExecutionResult {
  plan: RecallPlan;
  recall: SmartRecallResponse;
  sections: ContextSection[];
  packet: BoundedContextPacket;
}

export interface RecallExecutorOptions {
  includeSectionMetadata?: boolean;
  sectionBuilder?: (
    recall: SmartRecallResponse,
    plan: RecallPlan
  ) => ContextSection[];
}

export interface ExtractionExecutionResult {
  plan: RecallPlan;
  recall: SmartRecallResponse;
  packet: BoundedContextPacket;
  extraction: ExtractionPacket;
}

export interface ExtractionExecutorOptions extends RecallExecutorOptions {
  recordBuilder?: (
    result: SmartRecallResult,
    plan: RecallPlan
  ) => MemoryRecord;
  summaryBuilder?: (
    items: MemoryRecord[],
    plan: RecallPlan
  ) => string;
}

export interface MemoryRecord {
  id: string;
  content: string;
  kind: MemoryKind;
  namespace: MemoryNamespace;
  topics: string[];
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  score?: number;
}

export interface MemoryLinkRecord {
  id: string;
  fromId: string;
  toId: string;
  type: string;
  weight?: number;
  metadata: Record<string, unknown>;
  createdAt: number;
}

export interface IntakeCandidate {
  content: string;
  namespace?: MemoryNamespace;
  topics?: string[];
  metadata?: Record<string, unknown>;
  source?: string;
  kindHint?: MemoryKind;
}

export interface IntakeDecision {
  accepted: boolean;
  kind: MemoryKind;
  score: number;
  reason: string;
  threshold?: number;
  duplicateOfId?: string;
  conflictIds?: string[];
  layerHint?: 'episodic' | 'semantic' | 'identity' | 'procedural';
  topics?: string[];
  metadata?: Record<string, unknown>;
  trigger?: unknown;
}

export interface ExtractionRequest {
  query: string;
  namespace?: MemoryNamespace;
  scope?: ExecutionScope;
  maxItems?: number;
  maxChars?: number;
  profile?: SmartRecallOptions['profile'];
  includeGraph?: boolean;
  includeRecent?: boolean;
  includeProcedural?: boolean;
  includeDream?: boolean;
  includeMetadata?: boolean;
  topics?: string[];
  metadataFilters?: Record<string, unknown>;
  recentLimit?: number;
}

export interface ExtractionPacket {
  query: string;
  summary: string;
  items: MemoryRecord[];
  links: MemoryLinkRecord[];
  usedChars: number;
  truncated: boolean;
  metadata?: Record<string, unknown>;
}

export interface MemoryRepository {
  store(record: Omit<MemoryRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<MemoryRecord>;
  createLink(link: Omit<MemoryLinkRecord, 'id' | 'createdAt'>): Promise<MemoryLinkRecord>;
  findRecent(namespace?: MemoryNamespace, limit?: number): Promise<MemoryRecord[]>;
  search(request: ExtractionRequest): Promise<MemoryRecord[]>;
  getLinksFor(memoryIds: string[]): Promise<MemoryLinkRecord[]>;
}

export interface IntakePolicy {
  evaluate(candidate: IntakeCandidate): Promise<IntakeDecision>;
}

export interface Extractor {
  extract(request: ExtractionRequest, repository: MemoryRepository): Promise<ExtractionPacket>;
}

export interface MemoryPipeline {
  evaluate(candidate: IntakeCandidate): Promise<IntakeDecision>;
  ingest(candidate: IntakeCandidate): Promise<{ decision: IntakeDecision; record?: MemoryRecord }>;
  extract(request: ExtractionRequest): Promise<ExtractionPacket>;
}
