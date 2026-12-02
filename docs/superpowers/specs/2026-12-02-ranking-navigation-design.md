# Ranking navigation and comparison design

User scope, 2026-12-02: preserve native recognition of the viewing player and tribe; add direct page entry; configurable players per page default 25; show scavenged and combined records as percentages of their respective world leaders.

## Approach
Extend the existing renderer after full loading. Keep the existing loader and combined ranking calculation. Use current game_data identity and native CSS classes to recognize player/tribe; retain a safe allowlist of relationship styling from ranking links. Avoid cloning raw HTML. Native styling evidence will be inspected in the saved snapshot.

Column order: Rank, Player, Tribe, Combined total, Scavenged record, Date, Plundered record, Date. Combined total is the first numeric measure after identity columns.

Pagination controls share state with Previous/Next. Page size options: 25, 50, 100, 250; default 25. Changing size resets to page 1. Direct page input uses a labeled number field and Go button, rejects invalid/out-of-range input without navigating. No new ranking requests for output navigation.

Scavenged and total cells show value (percentage of global column maximum), based on the complete combined dataset, never the displayed page. Leaders and tied leaders show 100%; other values use up to two decimals. A zero maximum displays an em dash rather than a division error. Plundered record display remains as currently specified.

## Validation
DOM tests for player and tribe recognition, safe class propagation, 25-row default, different page sizes, valid and invalid page jumps, changing sizes, global percentages across pages, ties and all-zero data. Update README and version launcher after committing source; old pinned launchers continue running the old version.
