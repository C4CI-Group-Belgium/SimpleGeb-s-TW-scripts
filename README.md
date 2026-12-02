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

### Quickbar installation and use

Use this launcher only in an environment where the Tribal Wars team permits development testing. It does not grant Script Library approval.

1. Open your world's quickbar editor and add a new script/link entry.
2. Name it **Combined records**.
3. Paste the entire single line below into the entry's URL/script field, including `javascript:`, and save it.

```javascript
javascript:void(fetch('https://raw.githubusercontent.com/C4CI-Group-Belgium/SimpleGeb-s-TW-scripts/9f0b55b86ce0e792c3a131b3a23b1e73acf90dd9/scripts/combined-records.js').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text();}).then(function(code){(0,eval)(code);}).catch(function(e){alert('Script failed to load: '+e.message);}));
```

4. Open **Rankings → In a day** on the world you want to inspect.
5. Click **Combined records** in the quickbar, then **Load rankings** in the panel.
6. Wait for **Complete**. The table shows players in descending combined-total order, with each record's original date. Use **Previous** and **Next** to browse the results.

**Cancel** stops loading; **Close** removes the panel. Reloading the game also removes it, while the quickbar entry remains available for another run. Loading must finish for both rankings before a combined table appears.

The launcher downloads and executes code from GitHub. It is pinned to commit `9f0b55b86ce0e792c3a131b3a23b1e73acf90dd9`, so later repository edits do not silently change the code it runs. To adopt a later version, replace the saved snippet with that version's published launcher. The launcher is a development convenience, separate from the self-contained Script Library submission.

If loading fails, check the error message. A GitHub/network error or browser content-security restriction may prevent the launcher from running; do not disable browser security controls. An unavailable category or unsupported game layout stops the script without producing a partial ranking. If your account has no quickbar editor, this installation method is unavailable for that account.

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

One request runs at a time, with 300 ms between requests and a 20-second timeout per request. A run stops at 10,000 pages per category (at most 20,000 requests), or sooner at the end of each ranking. Cancellation, category mismatches, malformed records, repeated players, pagination gaps and request failures prevent publishing partial results. The table displays 100 players per output page. These limits are implementation choices pending team review.
