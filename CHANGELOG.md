# Changelog

All notable changes to ReMEM v2 are documented here.

## [0.2.0] - 2026-08-11

### Added

- First-class bounded context packet assembly with character budgets, required sections, and metadata-aware rendering.
- Reusable graph expansion helpers for ranking linked memory neighbors across bounded hop counts.
- A first-class recall planner with lane selection, scoped planning inputs, and bounded context budgets.
- A recall plan executor that runs the selected lanes and assembles a bounded packet.
- Scoped execution contracts so plans and runtime work can be tenant/session aware.
- A higher-level extraction executor that reuses the planner/runtime path instead of bypassing it.
- Packed-artifact smoke verification for both ESM and CommonJS installs.
- Regression tests for bounded context prioritization and truncation behavior.

## [0.1.0] - 2026-08-08

### Added

- Initial public `@darksol/remem-v2` package.
- First-class v2 contracts for intake, extraction, links, repositories, and pipelines.
- A reusable smart recall engine for semantic, graph, procedural, and recent lanes.
- Regression tests for pipeline ingestion and recall fusion.
