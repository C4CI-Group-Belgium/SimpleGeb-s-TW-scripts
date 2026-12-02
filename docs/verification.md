# Verification evidence — 2026-12-02

## Scope
Offline verification only. No script was run in a live Tribal Wars session and no game login was attempted.

## Saved-page compatibility
Parsed both user-supplied World 159 HTML snapshots locally with jsdom (scripts disabled). The scavenging snapshot yielded 25 records and next offset 25. The plundering snapshot yielded 25 records and next offset 25. Raw snapshots are outside the repository and have not been committed. Synthetic fixtures preserve the table structure without account data.

## Automated checks
The Node test suite exercises locale integer parsing, ID joins, competition ties, complete pagination, missing records, repeated pages, cancellation, safe DOM output, response category validation and current-world URL construction. JavaScript syntax is checked separately. Final counts and CI status are recorded in the pull request.

## Independent review
An independent reviewer identified missing response-category validation, which could double-count a fallback category. This was fixed by requiring the requested category to be available and selected in every response, with a regression test. Pagination gaps also reject instead of skipping records. All 12 offline tests and the syntax check passed after these changes. No other concrete cancellation, safe DOM or UI rerun issue was identified in the initial review.

## Limits
Saved pages prove the supplied layout only. Other markets are covered by URL portability tests, not live layout certification. Complete traversal assumes native offset-link navigation. Records can update during loading and the game can change its markup. Approval and permitted live-test procedure remain with the Tribal Wars team.

## Delivery
PR #1 targets development. GitHub Actions validation passed on the implementation head ad2fe2c. A final documentation-only commit records completion; its checks are monitored before handoff. The final independent review found no remaining blockers.
## Version 0.2.0 navigation and identity update
Native snapshot CSS confirms `tr.lit > .lit-item` for the viewing player and `tr.lit2 > .lit-item` for same-tribe members. The renderer uses current game identity and those classes; cosmetic player-link classes are allowlisted instead of copying HTML.

All 17 tests pass, including native identity styles, absent tribe identity, total-first column order, 25-row default, page-size changes, page jumps and invalid input, no extra navigation requests, global percentages across output pages, ties and all-zero columns. Syntax and whitespace checks pass. An independent reviewer found no actionable blockers. No live game requests were made.

The README launcher is pinned to source commit de3ff34e16f8fe988333caeb69d1dd0c347a2f6d. Previously installed pinned launchers continue to run their old version until replaced.
