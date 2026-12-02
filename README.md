# Simple Geb’s Tribal Wars scripts

Readable quality-of-life scripts by Simple Geb. First script: **Combined daily records**.

## Combined daily records

For each player, adds their best-ever single-day **resources scavenged** record to their best-ever single-day **resources plundered** record, then ranks players by the total, descending. These records may have been achieved on different dates. This does **not** show resources earned together on one day.

Example: scavenged record 1,200,000 + plundered record 800,000 = combined record 2,000,000.

The script is designed for worlds using the standard Tribal Wars in-a-day ranking layout. It uses the world and game context where it runs; there are no fixed world, village or player IDs. A world without scavenging, or an unrecognized page layout, should produce an explanatory error. Compatibility with every world, language and future game version has not been live-verified.

### Status and use

**Development candidate — not approved for live game use or listed in the Script Library.** Follow your market’s current rules; do not assume public source code grants permission to run it. Development checks use offline sanitized fixtures.

The deliverable is `scripts/combined-records.js`. For an authorized development or review environment, run its contents on an **In a day** ranking screen, then use the panel to start loading. Both full lists are needed for accurate placement; loading large worlds can take time. Cancel stops the operation. No automatic refresh or game actions are performed.

The combined total is a loading-time snapshot, since records can change while pages are loaded. A player absent from a category is assigned zero only after that category has finished loading. Equal totals share a competition rank (1, 1, 3). The table retains each source record’s date.

### Privacy and maintenance

The script reads ranking pages from the current game origin only. It has no external runtime dependencies, telemetry or external stat service. Player names are rendered as text. Raw saved game pages, which may contain account/session data, must never be committed. Test fixtures use synthetic public-style records.

### Development

Use Node.js 22 or newer:

```sh
npm ci
npm test
node --check scripts/combined-records.js
```

Tests cover the ranking parser, joining and sorting, pagination, portability and loading failures using offline data. They do not establish Script Library approval or live compatibility.

### Script Library submission

The [official Script Library FAQ](https://support.innogames.com/kb/TribalWars/en_DK/6023) directs creators to submit new scripts through **Beta zz1 in-game**. Read the full submission guidelines there. The team reviews security, rule compliance and performance; availability in each market is at its Community Manager’s discretion. Settings must be available through an in-game interface rather than edits to source code.

Submit the readable script and describe its metric, same-origin ranking requests, pagination delay, cancellation and error handling. Approval and live testing are separate steps; this repository does not claim either.
## Loading controls

One request runs at a time, with 300 ms between requests and a 20-second timeout per request. A run stops at 10,000 pages per category (at most 20,000 requests), or sooner at the end of each ranking. Cancellation, category mismatches, malformed records, repeated players, pagination gaps and request failures prevent publishing partial results. The table displays 100 players per output page. These limits are implementation choices pending team review.
