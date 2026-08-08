# ReMEM v2

Built by DARKSOL 🌑

<p align="center">
  <img src="https://raw.githubusercontent.com/darks0l/remem-v2/main/assets/darksol-banner.png" alt="DARKSOL banner" width="100%"/>
</p>

<p align="center">

[![npm version](https://img.shields.io/npm/v/@darksol/remem-v2?colorA=111827&colorB=1d4ed8&style=flat-square)](https://www.npmjs.com/package/@darksol/remem-v2)
[![License: MIT](https://img.shields.io/badge/license-MIT-ef4444?colorA=111827&style=flat-square)](https://opensource.org/licenses/MIT)
[![Node](https://img.shields.io/badge/node-%3E%3D18-22c55e?colorA=111827&style=flat-square)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/tests-passing-22c55e?colorA=111827&style=flat-square)]()

</p>

> The stripped-down ReMEM core: intake pipelines, recursive recall, and bounded context assembly for agents.

ReMEM v2 is the clean rebuild lane.

Instead of one giant memory class doing everything, this package focuses on the actual product center:

- intake before storage
- extraction before prompt bloat
- graph-aware recursive recall
- bounded context assembly
- composable repositories and pipelines

## Install

```bash
npm install @darksol/remem-v2
```

## Quick Start

```ts
import {
  computeSmartRecallV2,
  createMemoryPipeline,
  type Extractor,
  type IntakePolicy,
  type MemoryRepository,
  type SmartRecallCollectors,
} from '@darksol/remem-v2';

const repository: MemoryRepository = {
  async store(record) {
    return {
      id: crypto.randomUUID(),
      ...record,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  },
  async createLink(link) {
    return { id: crypto.randomUUID(), ...link, createdAt: Date.now() };
  },
  async findRecent() {
    return [];
  },
  async search() {
    return [];
  },
  async getLinksFor() {
    return [];
  },
};

const intakePolicy: IntakePolicy = {
  async evaluate(candidate) {
    return {
      accepted: candidate.content.length > 24,
      kind: 'fact',
      score: 0.72,
      threshold: 0.58,
      reason: 'Sufficient signal for storage',
      layerHint: 'semantic',
    };
  },
};

const extractor: Extractor = {
  async extract(request) {
    return {
      query: request.query,
      summary: 'No extraction sources wired yet.',
      items: [],
      links: [],
      usedChars: 0,
      truncated: false,
    };
  },
};

const pipeline = createMemoryPipeline({ repository, intakePolicy, extractor });

await pipeline.ingest({
  content: 'We decided to rebuild ReMEM around intake and extraction.',
  topics: ['roadmap', 'memory'],
  source: 'operator',
});

const collectors: SmartRecallCollectors = {
  async query(query) {
    return { query, results: [], totalAvailable: 0, tookMs: 0 };
  },
  async graph(query) {
    return { query, results: [], totalAvailable: 0, tookMs: 0, linksTraversed: 0 };
  },
  procedural() {
    return [];
  },
  async recent() {
    return [];
  },
  proceduralToQueryResult(match) {
    return match.entry;
  },
};

const recall = await computeSmartRecallV2('What matters right now?', {
  profile: 'agent-safe',
  limit: 8,
}, collectors);

console.log(recall.results);
```

## What This Package Is

This package is the v2 engine seam, not the whole legacy surface.

Good fit:

- building a custom agent memory engine
- implementing durable intake/extraction flows
- swapping repositories without rewriting orchestration
- treating graph recall as a first-class memory primitive

Not the goal:

- shipping setup wizards
- bundling HTTP servers
- carrying every legacy ReMEM concern forever

## Status

`0.1.0` is the first public cut.

It already gives you:

- memory contracts
- ingestion pipelines
- smart recall fusion

Next up:

- richer bounded context assembly primitives
- formal graph-expansion helpers
- direct reuse as the engine under `@darksol/remem`

Built with teeth. 🌑

