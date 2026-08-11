# ReMEM v2 Roadmap

## Current goal

Make ReMEM v2 the clean core that the original package can eventually collapse into.

## Near-term priorities

### 1. Core engine hardening

- keep intake, extraction, and recall fusion small and composable
- stabilize repository contracts
- add more lane-level regression tests

### 2. Context assembly

- keep extraction outputs agent-ready instead of raw search dumps
- add richer packet shaping helpers on top of the first bounded context builder

### 3. Runtime convergence

- deepen the shared recall/extraction runtime so both surfaces stay on one execution spine
- surface lane readiness and optional capability reporting
### 4. Graph-first memory

- make knowledge/code graph lanes natural inputs to v2 recall
- add higher-level graph traversal presets on top of the reusable expansion primitive

### 5. Adoption

- use this package as the new engine seam for `@darksol/remem`
- keep npm surface small, documented, and easy to trust
