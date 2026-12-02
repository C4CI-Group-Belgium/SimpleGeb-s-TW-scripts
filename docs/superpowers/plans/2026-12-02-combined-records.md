# Combined Records Implementation Plan

> **For agentic workers:** Execute with subagent-driven development and independent final review.

**Goal:** Build a portable combined personal daily-record leaderboard.
**Architecture:** A self-contained browser script parses native ranking pages, loads all pages sequentially, joins player IDs, and renders safe paginated results.
**Tech Stack:** JavaScript, Node test runner, offline DOM fixtures.
**Spec:** ../specs/2026-12-02-combined-records-design.md

## Global Constraints
No hardcoded world/village/player identifiers. No external runtime requests. Never publish saved account pages. No results labeled complete until both lists finish. Approval is not claimed.

## Review Focus
Pagination gaps and repeats; locale number formatting; different player ordering and absent records; failed/cancelled loading; safe names and links.

## Task 1: Script and scoped verification
- [x] Write failing tests for parsing, cross-world URLs, totals, ties and pagination failures.
- [x] Implement scripts/combined-records.js with current-origin requests, sequential loading, progress and cancellation.
- [x] Verify offline DOM integration with sanitized ranking fixtures and error cases.
- [x] Add npm test and scoped CI for the script.

## Task 2: Delivery
- [x] Document execution, metric, known compatibility limits, and Script Library submission steps in README.md.
- [x] Independently review implementation and address findings.
- [x] Run scoped tests and syntax checks, push task branch, open PR to development and monitor CI.
