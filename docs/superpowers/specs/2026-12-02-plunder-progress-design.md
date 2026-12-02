# Plunder details and loading progress design

User request: show loading progress against total source pages; add plundered-resource percentage of its category leader; show villages-plundered record beside plundered resources; display plundered before scavenged.

## Approach
Retain current complete-list ranking and local output pagination. Load the third native category loot_vil (confirmed by the supplied HTML) and join its records by player ID. Only players listed in scavenging or resource plunder rankings participate in combined resource totals. Village record count never affects totals or resource rank. A missing village record is zero only after completing that category. Preserve its separate best-ever date in a tooltip and explain that dates may differ.

Final columns: Rank, Player, Tribe, Combined total, Plundered record, Date, Scavenged record, Date. Plundered cell: resources (percentage of global plunder leader) - villages count. Tooltip explicitly calls this a best daily village record and includes its date. Zero denominators show an em dash; tied leaders show100%.

## Source-page counts
The captured native pages have no total count. Discover category lengths through bounded offset probes before full traversal, reusing cached valid pages where possible. Empty out-of-range pages or correctly identified clamped terminal pages establish the boundary. Validate native ordinal rank/offset data and category responses; unsupported discovery must never guess a denominator. Fall back to an explicit unknown total while still traversing native next links. Request errors and verification pages stop loading; discovery is subject to spacing, timeout and cancellation. The existing per-category maximum remains a hard bound. Counts are loading-time values and may change with the rankings.

Progress distinguishes count discovery from data collection. Show per-category loaded/total pages and overall loaded/total when all counts are known. Do not mix discovery request counts into loaded ranking-page counts. Never publish partial data. No external services.

## Verification
TDD tests for loot_vil joins, independent dates, missing records, village-only players, unchanged resource totals, %loot global leaders and new column order; discovery multi-page/empty/clamped/unavailable totals/bounds, progress events, caching, failed or cancelled probes. Verify supplied snapshots privately without committing them. Update README and pinned launcher, independently review, run scoped checks and monitor PR head CI.
