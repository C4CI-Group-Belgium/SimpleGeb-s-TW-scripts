# Pagination discovery hotfix plan

Reported 2026-12-02: live version0.3.0 stops with Unsupported pagination gap. Screenshots do not identify failing response or phase. All three supplied saved snapshots remain valid; exact live root cause is not yet established.

## Reproduction and correction
Reproduce a synthetic out-of-range count probe that returns an empty ranking but retains a forward navigation link. The existing parser throws before optional discovery can classify the response as unknown. Give pagination-gap errors a typed code; only optional discovery probes may fall back unknown for that code. Keep gap validation fatal for actual ranking collection. Do not remove the guard or change navigation scope without evidence.

Add safe diagnostic context for remaining fatal pagination errors: category, phase, requested offset, inferred position, row count and next offset. Never include full HTML, account tokens or private game state.

## Verification and publication
- [x] Observe failing regression, implement minimal correction and verify probe fallback plus fatal collection gap.
- [x] Independently review and run focused suite/syntax checks.
- [x] Update pinned launcher and documentation, push existing PR and monitor head CI.

No claim of a confirmed live fix until the user reruns; additional failing-response evidence may still be necessary.
