# Simple Geb’s Tribal Wars scripts

Readable quality-of-life scripts by Simple Geb. First script: **Combined daily records**.

## Combined daily records

For each player, adds their best-ever single-day **resources scavenged** record to their best-ever single-day **resources plundered** record, then ranks players by the total, descending. These records may have been achieved on different dates. This does **not** show resources earned together on one day.

Example: scavenged record 1,200,000 + plundered record 800,000 = combined record 2,000,000.

The script is designed for worlds using the standard Tribal Wars in-a-day ranking layout. It uses the world and game context where it runs; there are no fixed world, village or player IDs. A world without scavenging, or an unrecognized page layout, should produce an explanatory error. Compatibility with every world, language and future game version has not been live-verified.

### Status and use

**Development candidate — not approved for live game use or listed in the Script Library.** Follow your market’s current rules; do not assume public source code grants permission to run it. Development checks use offline sanitized fixtures.

The deliverable is `scripts/combined-records.js`. For an authorized development or review environment, run its contents on an **In a day** ranking screen, then use the panel to start loading. The full scavenging and resource-plunder lists are needed for accurate placement, plus the villages-plundered list for the village detail; loading large worlds can take time. Cancel stops the operation. No automatic refresh or game actions are performed.

The combined total is a loading-time snapshot, since records can change while pages are loaded. A player absent from a category is assigned zero only after that category has finished loading. Equal totals share a competition rank (1, 1, 3). The table retains each source record’s date.

Your own row and other members of your current tribe use the native game highlighting when current-player information is available.

### Quickbar installation and use

Use this launcher only in an environment where the Tribal Wars team permits development testing. It does not grant Script Library approval.

1. Open your world's quickbar editor and add a new script/link entry.
2. Name it **Combined records**.
3. Paste the entire single line below into the entry's URL/script field, including `javascript:`, and save it.

```javascript
javascript:void(fetch('https://raw.githubusercontent.com/C4CI-Group-Belgium/SimpleGeb-s-TW-scripts/c761065ca09f05982b76ff5b865e30831cddf09c/scripts/combined-records.js').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text();}).then(function(code){(0,eval)(code);}).catch(function(e){alert('Script failed to load: '+e.message);}));
```

4. Open **Rankings → In a day** on the world you want to inspect.
5. Click **Combined records** in the quickbar, then **Load rankings** in the panel.
6. Wait for **Complete**. The table shows players in descending combined-total order, with each record's original date. Use **Previous** and **Next** to browse the results, or enter a page number and click **Go**. The **Players per page** selector offers 25 (default), 50, 100, or 250; changing it returns to page 1.

**Cancel** stops loading; **Close** removes the panel. Reloading the game also removes it, while the quickbar entry remains available for another run. Loading must finish for all three source rankings before a combined table appears.

The launcher downloads and executes code from GitHub. It is pinned to commit `c761065ca09f05982b76ff5b865e30831cddf09c`, so later repository edits do not silently change the code it runs. To adopt a later version, replace the saved snippet with that version's published launcher, then reload the game page before launching it. The launcher is a development convenience, separate from the self-contained Script Library submission.

If loading fails, check the error message. A GitHub/network error or browser content-security restriction may prevent the launcher from running; do not disable browser security controls. An unavailable category or unsupported game layout stops the script without producing a partial ranking. If your account has no quickbar editor, this installation method is unavailable for that account. If collection stops on a pagination error, report the full panel message: it includes the category, collection/discovery phase, offset and row count without account tokens. Browser-extension messaging errors and blocked ad requests may be unrelated to the script.

The **Combined total** column appears directly after **Tribe**, followed by **Plundered record** and then **Scavenged record** (each with its resource-record date).

### Leader comparisons

The plundered record, scavenged record and combined total each show a percentage in parentheses beside the value. Each percentage compares that value with the highest value in its own column across the entire loaded ranking, regardless of the displayed page. Tied leaders show **100%**. For example, `750,000 (75%)` means three quarters of that column's leading record. Percentages use up to two decimals; if every value in a column is zero, the percentage is shown as an em dash.

### Plundered village records

Plundered resources are displayed as **resources (percentage of resource leader) - villages**, for example `153,751 (80.53%) - 2,204`. The village count is the player's separate best-ever **Villages plundered** daily record, joined by player ID. It may come from a different day than the resource record; hover over the village count for its date. Village counts do not contribute to resource totals or affect rank. A player with only a villages-plundered record is not added to the combined resource ranking.

### Loading progress

The script first attempts to discover how many source pages each category contains using bounded, sequential page probes. It reuses valid probed pages when collecting the rankings. Once counts are known, progress shows loaded pages out of total pages, both for the current category and overall. Discovery requests are separate from collected-page progress.

The native pages do not always provide a reliable total. If the script cannot verify a denominator, it explicitly reports an unknown total and follows the normal next-page links. Unrecognized pagination during an optional count probe also falls back to an unknown total; actual ranking collection still stops on a pagination gap. It never substitutes the world's player count for ranking participation. Counts describe the records observed during loading and may change if the game rankings update.

### Privacy and maintenance

The script reads ranking pages from the current game origin only; the optional quickbar launcher above makes a separate request to GitHub to download the script. It has no external runtime dependencies, telemetry or external stat service. Player names are rendered as text. Raw saved game pages, which may contain account/session data, must never be committed. Test fixtures use synthetic public-style records.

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

One request runs at a time, with 300 ms between requests and a 20-second timeout per request. A run stops at 10,000 pages per category (at most 30,090 requests across three categories, including up to 30 extra page-count probes per category), or sooner at the end of each ranking. Cancellation, category mismatches, malformed records, repeated players, pagination gaps and request failures prevent publishing partial results. The table defaults to 25 players per output page, with 50, 100 and 250 also available. Page changes use the loaded results and do not request rankings again. These limits are implementation choices pending team review.
