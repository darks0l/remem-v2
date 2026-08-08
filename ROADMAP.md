# ReMEM v2 Roadmap

## Current goal

Make ReMEM v2 the clean core that the original package can eventually collapse into.

## Near-term priorities

### 1. Core engine hardening

- keep intake, extraction, and recall fusion small and composable
- stabilize repository contracts
- add more lane-level regression tests

### 2. Context assembly

- add first-class bounded context packet builders
- keep extraction outputs agent-ready instead of raw search dumps

### 3. Graph-first memory

- formalize graph expansion as a reusable recall primitive
- make knowledge/code graph lanes natural inputs to v2 recall

### 4. Adoption

- use this package as the new engine seam for `@darksol/remem`
- keep npm surface small, documented, and easy to trust

