# Plunder Details and Progress Implementation Plan

> **For agentic workers:** Use subagent-driven implementation and independent review.

**Goal:** Add village records and honest source-page progress with plunder-first output.
**Architecture:** Extend existing native parser/loader with a third category and bounded cached count discovery. Preserve the resource-ranking metric.
**Tech Stack:** JavaScript, Node test runner, jsdom.
**Spec:** ../specs/2026-12-02-plunder-progress-design.md

## Global Constraints
No hardcoded world or account. No raw HTML committed. Never infer villages belonging to the resource record date. No incomplete tables. Discovery cannot invent total counts.

## Review Focus
Missing/zero village records; separate record dates; clamped or unsupported out-of-range navigation; probe failures/cancellation; discovery pages distinct from traversal progress.

## Tasks
- [x] Add loot percentage and plunder-first layout with failing tests first.
- [x] Add loot_vil data, bounded page discovery, progress events and regressions.
- [x] Independently review and run focused tests/syntax/private snapshot parsing.
- [x] Update README, review notes and pinned quickbar launcher.
- [x] Push to existing PR and monitor head CI to completion.
