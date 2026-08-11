# ReMEM v2 Architecture

ReMEM v2 is meant to become the small, composable memory engine under the larger ReMEM surface.

The design goal is not "build another everything database."
The design goal is:

- stable memory contracts
- explicit planning before retrieval
- reusable runtime primitives
- bounded context assembly for agents
- thin transports over one core

## Core Shape

ReMEM v2 should converge toward five layers:

### 1. Contracts

Shared request and response types.

Examples:

- memory records
- memory links
- recall requests
- extraction packets
- bounded context packets

These are the durable seam every runtime, SDK, and transport depends on.

### 2. Planner

The planner decides what retrieval work should happen for a request.

Examples:

- which lanes to execute
- lane-level limits
- whether graph expansion is allowed
- whether recent/procedural context is worth including
- what the overall packet budget should be

This layer should stay pure and easy to test.

### 3. Runtime

The runtime executes the plan against repositories, indexes, and search backends.

Examples:

- semantic search
- graph expansion
- recent lookup
- procedural recall
- extraction packet construction

This is where storage and search implementations plug in.

### 4. Assembly

Assembly turns runtime outputs into agent-safe context artifacts.

Examples:

- bounded context packets
- concise summaries
- per-section priority shaping
- packet truncation rules

### 5. Transports

HTTP, MCP, SDKs, and local wrappers should call the same core.

They should not contain planner or runtime logic themselves.

## Helix-Inspired Lessons We Actually Want

- keep planning separate from execution
- make scope and request shape explicit
- keep transports thin
- keep runtime readiness observable
- keep retrieval lanes composable instead of magical

## What ReMEM v2 Should Not Become

- a giant general-purpose database
- a cloud platform before the memory core is excellent
- a giant query language project that outruns retrieval quality

## Near-Term Build Order

1. Add a first-class planner layer.
2. Connect planner output to recall and extraction runtime paths.
3. Add scoped execution contracts.
4. Add runtime readiness/reporting for optional lanes.
5. Reuse the v2 engine under the higher-level `@darksol/remem` surface.
