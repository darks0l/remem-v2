export type MemoryNamespace = string[];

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

