import type {
  Extractor,
  ExtractionPacket,
  ExtractionRequest,
  IntakeCandidate,
  IntakeDecision,
  IntakePolicy,
  MemoryPipeline,
  MemoryRecord,
  MemoryRepository,
} from './contracts.js';

export interface MemoryPipelineConfig {
  repository: MemoryRepository;
  intakePolicy: IntakePolicy;
  extractor: Extractor;
}

function normalizeNamespace(namespace?: string[]) {
  return namespace?.map((part) => part.trim()).filter(Boolean) ?? [];
}

function normalizeTopics(topics?: string[]) {
  return topics?.map((topic) => topic.trim()).filter(Boolean) ?? [];
}

export function createMemoryPipeline(config: MemoryPipelineConfig): MemoryPipeline {
  const { repository, intakePolicy, extractor } = config;

  return {
    async evaluate(candidate: IntakeCandidate): Promise<IntakeDecision> {
      return intakePolicy.evaluate(candidate);
    },

    async ingest(candidate: IntakeCandidate): Promise<{ decision: IntakeDecision; record?: MemoryRecord }> {
      const decision = await intakePolicy.evaluate(candidate);
      if (!decision.accepted) {
        return { decision };
      }

      const topics = normalizeTopics(decision.topics ?? candidate.topics);
      const metadata = {
        ...(candidate.metadata ?? {}),
        ...(candidate.source ? { source: candidate.source } : {}),
        ...(decision.metadata ?? {}),
        intakeReason: decision.reason,
        intakeLayerHint: decision.layerHint,
      };

      const record = await repository.store({
        content: candidate.content,
        kind: decision.kind,
        namespace: normalizeNamespace(candidate.namespace),
        topics,
        metadata,
        ...(typeof decision.score === 'number' ? { score: decision.score } : {}),
      });

      return { decision, record };
    },

    async extract(request: ExtractionRequest): Promise<ExtractionPacket> {
      return extractor.extract(request, repository);
    },
  };
}

