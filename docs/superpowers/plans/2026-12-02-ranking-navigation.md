# Ranking Navigation Implementation Plan

> **For agentic workers:** Use subagent-driven implementation and independent review.

**Goal:** Add identity recognition, configurable pagination, page jumps and leader-relative percentages.
**Architecture:** Extend safe parsing and the existing post-load renderer; retain complete-list loading unchanged.
**Tech Stack:** JavaScript, Node test runner, jsdom.
**Spec:** ../specs/2026-12-02-ranking-navigation-design.md

## Global Constraints
No raw account HTML committed. Current world and current player only; no hardcoded identities. Only the complete dataset determines percentages. Default page size 25. Existing calculation and loading semantics remain intact.

## Review Focus
Leader on another output page; tied or zero leaders; invalid page values; no logged-in tribe; unsafe classes or HTML from ranking links.

## Task 1: Implement and verify
- [x] Inspect native styling and write failing DOM tests for identity, pagination and percentages.
- [x] Extend scripts/combined-records.js with safe identity presentation, 25/50/100/250 page sizes, direct page jump and leader percentages.
- [x] Run focused tests and syntax check; independently review.

## Task 2: Publish
- [x] Update README, review notes and pinned quickbar launcher.
- [x] Push to existing PR and monitor current-head checks to completion.
