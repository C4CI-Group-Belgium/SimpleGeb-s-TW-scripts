# Combined daily records design

Approved scope (conversation, 2026-12-02): Add each player's best-ever single-day scavenged and plundered resource records and rank descending by their sum. The two records may have different dates. This is not a same-day income statistic.

## Approaches
Use the existing in-game ranking pages on the current origin. A partial-page merge cannot guarantee a world ranking; complete pagination is required. External stat services add unnecessary dependencies and are outside the chosen approach.

## Behavior
A standalone JavaScript script adds a combined-records panel to the in-a-day ranking screen. A user starts loading and can cancel. Requests run sequentially with spacing, timeout and progress. Both complete categories must load before results appear. Match by player ID and preserve both record dates. Missing category entries count as zero only after that category has completely loaded. Equal totals share a competition rank. Output pages keep the DOM manageable.

## Compatibility and security
Derive URLs from the current game URL, preserving the current village/context; no world or account identifiers are hardcoded. Recognize links by URL parameters rather than English labels. Fail clearly on missing scavenging, unsupported table layout, login/challenge responses, failed requests or incomplete pagination. Use safe DOM construction and same-origin read requests only. No account actions, external runtime libraries, telemetry or automatic refresh.

## Limits
HTML snapshots establish the en159 layout only; compatibility elsewhere is designed and tested offline, not certified on every world or translation. Records can change during a multi-page load, so results are a loading-time snapshot. Script Library approval is a separate team decision. Never publish original account HTML.
