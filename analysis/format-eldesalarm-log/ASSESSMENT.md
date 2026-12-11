# Assessment: format-eldesalarm-log

Date: 2026-12-11. Code: `legacy/format-eldesalarm-log`, a link to this repository (HEAD `a270760`).

## Executive Summary

format-eldesalarm-log is a 116-line Tampermonkey userscript. It turns the raw log page of an Eldes gate controller
into a sorted table of who opened the gate, when, and from which phone. It is tiny (114 lines of code) and works
correctly on a real 2,783-line log: all 1,400 entries come out, in the right order. It is fragile, though. It joins
lines by counting odd and even line numbers, so one unexpected line silently drops almost every row after it. It also
puts log text into the page as raw HTML, which lets a crafted user name run code in the admin's logged-in session.
Recommendation: **Refactor** in place, in the same technology (`uplift`), with a security fix first.

## System Inventory

| Item | Value | Evidence |
|---|---|---|
| Language | JavaScript (browser), no framework, no dependencies | `format-eldesalarm-log.user.js` |
| Size | 114 lines of code in 2 files (85 script, 29 test); complexity 12, all in the script | `scc` 4.1.0 |
| Runtime | Tampermonkey, in the browser, on `gates.eldesalarms.com` (logged-in admin page) | `format-eldesalarm-log.user.js:7` |
| Delivery | Raw file on GitHub `master`, auto-update through `@updateURL` / `@downloadURL`, `@version` 0.0.6 | `:4`, `:8-9`, README |
| Build | None. No `package.json`, no CI | Preflight Check 3a |
| Data | No store. Input is the page's `body.innerText`; output replaces `body.innerHTML` | `:19-21`, `:97` |
| Integrations | The Eldes portal page (input) and GitHub raw (updates). No network calls or storage APIs | Code read; security scan |
| Tests | 1 `node:test` test with 3 entries, run with `node --test`. Real fixture `test/fixtures/gate.log` (anonymized, 1,400 entries) is not used by any test yet | `test/format-eldesalarm-log.test.js` |
| History | 15 commits, 2022-09-20 to 2026-12-11. Every behavior change raised `@version` (0.0.2 to 0.0.6), so auto-update delivered each fix | `git log -L` on `@version` |

## Architecture at a Glance

The script is one pipeline. Diagram: `ARCHITECTURE.mmd`.

| Domain | Lines | What it does |
|---|---|---|
| D1 Metadata and deployment | `:1-10` | Tampermonkey header: which page it runs on, where updates come from, version |
| D2 Bootstrap and input | `:12-26` | Reads the page text, splits it on `\n`, sets up shared state |
| D3 Line joining | `:28-42` | Joins each two-line entry into one line. Picks pairs by odd/even line number, flipping when a line contains `Auth. failed` or `W:` |
| D4 Entry parsing | `:44-57`, `:101-103` | Two regexes: gate calls (also matches `Auth. failed`) and "user added". Anything else is dropped silently. Dates: `.` becomes `-`, no time-zone conversion |
| D5 Sorting | `:59`, `:105-115` | Sorts by the date string, oldest first. Correct only because the date is zero-padded |
| D6 Rendering | `:61-97` | Builds an HTML table in a string and replaces the page body with it. No escaping |
| D7 Test harness | `test/` | Runs the whole script against a fake `document` and reads the rows back |

Real log, by entry kind: 1,383 two-line gate calls (1,282 with a user label, 101 without), 15 one-line
`Auth. failed`, 2 one-line "user added". Output: 1,400 rows, none lost or misordered.

## Production Runtime Profile

No telemetry available. A userscript has none; the runtime is each admin's browser.

## Technical Debt

Each item was reproduced by running the script on the anonymized real log in Node, with CRLF turned into LF as a
browser does.

| # | Where | Problem | Evidence and impact |
|---|---|---|---|
| 1 | `:25-42` | Lines are joined by odd/even line number, not by content | One blank line, one unknown one-line entry, or one three-line entry near the top: 1,400 rows drop to 18–27. Nothing warns. History shows the exception list patched one case at a time (`20a41be`, `372e475`) |
| 2 | `:17`, `:29` | The one-line rule matches `W:` or `Auth. failed` anywhere in a line, including inside a user label | Renaming one label to `W:` drops 1,400 rows to 17. A user name can hide the log by accident or on purpose |
| 3 | `:44-57`, `:97` | Unparsed entries vanish without a count, and the original page is always replaced | A page the script doesn't understand becomes an empty table, and the raw log is no longer visible |
| 4 | `:62-68`, `:97` | Log text goes into `innerHTML` unescaped | See Security Findings. Also any `<` or `&` in a name breaks the layout |
| 5 | `:28` | Loop stops one line early (`i < lines.length - 1`) | A final one-line entry with no trailing newline is lost: 1,401 entries in, 1,400 rows out |
| 6 | `:15-17` | The rules live in two places: `:15-16` decide what parses, `:17` decides how lines join. They must be kept in step by hand | Every new entry type needs both changed |
| 7 | `:15-16`, `:21` | Depends on the browser turning CRLF into LF: the regexes end in `$` and fail on `\r` | Raw CRLF input gives 0 rows. Only a test comment documents this |
| 8 | `:48`, `:101-115` | Sorting compares the display string, and the log has no time-zone offset | The hour repeated when clocks go back in autumn sorts wrongly. The fixture has no entries in that hour |
| 9 | `test/` | One test, 3 entries. No test for `Auth. failed`, CRLF, blank lines, unpaired entries, a missing trailing newline, escaping, ties, or the real fixture. `node --test test/` fails on Node 23; plain `node --test` works | Behavior changes can slip through unnoticed |
| 10 | `:12`, `:26`, `:30`, `:41`, `:116` | Dead code: unused `_global` / `window`, `checkValue = 1` never read, `.toString()` on strings | Noise only |

## Security Findings

No credentials found in the tree or its history. The XSS (cross-site scripting) and row-dropping findings below were
reproduced independently of the audit.

| CWE | Severity | Where | Finding |
|---|---|---|---|
| CWE-79, CWE-116 | **High**, if labels can contain `<` or `>` (not verified on the Eldes portal) | `:20`, `:48`, `:55`, `:64-66`, `:97` | Stored DOM XSS. A user label goes from `innerText` into `innerHTML` unescaped. `innerText` even undoes the portal's own escaping (`&lt;img` becomes `<img`). A label like `<img src=x onerror=…>` runs code in the admin's logged-in session, which could open the gate, add phones or read the user list. Reproduced: the markup reaches `innerHTML` unchanged |
| CWE-74 | Medium | same | HTML injection without script: a label `<!--` hides every newer row; `<style>` or `</td><tr>` labels hide or forge rows |
| CWE-20 | Medium | `:17`, `:29-31` | A plain-text label containing `W:` or `Auth. failed` makes later rows vanish (debt item 2). It suppresses the audit log with no markup at all |
| CWE-494, CWE-829 | Medium (high impact, needs push access) | `:8-9` | Updates come from the head of `master` with no pinning or integrity check. Whoever can push to `master` and raise `@version` ships code into every admin's session. Branch protection and 2FA were not checked |
| CWE-20 | Low | `:16`, `:55` | The "user added" phone is any text in brackets, shown with a `+` in front, with no digits-only check |
| CWE-1021 | Low | `:1-10` | No `@noframes`: the script also runs inside frames of a matching URL. Exploitable only if the portal allows framing (not checked) |
| CWE-710 | Info | `:1-10` | No `@grant` or `@run-at`, so the script relies on Tampermonkey's defaults. It uses no GM APIs, which is good |
| CWE-1333 | Low | `:16` | The "user added" regex slows down quadratically on very long lines (62 ms at 16 KB). Not practical with device-length labels |
| CWE-359 | Low | `test/fixtures/gate.log` | No real phone numbers or labels (checked when the fixture was made). Real timestamps remain, by choice |

## Documentation Gaps

What a new engineer would need explained; the README covers only installation.

1. **Where it runs:** only `…/en/…/filename/*_device.log/view/*.html`. Not the gate log's name (`*_gate.log`), not
   other languages. Whether the gate log's view page matches is unknown.
2. **What becomes a row:** gate calls, `Auth. failed`, and "user added". Every other entry, including other `W:`
   messages such as user deletions, is dropped silently.
3. **The two-line rule:** entries are assumed to span exactly two lines, except `Auth. failed` and `W:` lines, and the
   page text must use LF. Break either and rows disappear.
4. **Time:** dates are shown as the device logged them, assumed to be Europe/Vilnius. Only a code comment says so.
   Autumn's repeated hour is ambiguous.
5. **Testing and releasing:** run `node --test`. Raise `@version` on every change, because users only get updates
   when it goes up. Every push to `master` is a release.

Not a script problem, but worth knowing: names with Lithuanian letters already arrive as `??????` in the raw export
(68 lines). The device or portal drops non-ASCII characters before the script sees them.

## Relative Scale

| KSLOC | Index (2.94 × KSLOC^1.10) |
|---|---|
| 0.114 | 0.27 |

This is a relative size measure for ranking against other systems. It is not a timeline or a cost.

## Recommended Modernization Pattern

**Refactor**, in place, in the same technology. Routes to `uplift`.

The technology is right for the job. The script has to run inside the vendor's logged-in page, and it must stay
installable and auto-updatable in Tampermonkey (preflight answer 5). A rewrite in another technology or a rebuild,
such as a browser extension, would break that and gain nothing for 114 lines. The problems are in the logic, not the
platform:
- parse by content (a line that starts with a date begins an entry; other lines continue it) instead of by line number
- build the table with `textContent` instead of `innerHTML`
- report entries it can't parse instead of dropping them
- add `@noframes`, `@grant none` and `@run-at`
- characterize today's behavior first with tests on the real fixture

The supporting platform moves too: tests should run on Node 26 LTS, supported until 2029-04-30 (endoflife.date,
checked 2026-12-11; this machine has Node 23.7.0, out of support since 2025-06-01).

Two choices come before any build:
- **Security comes first.** The XSS finding is High, so run `harden` before any rewrite, even though "a security
  review comes first" was not chosen.
- **Which differences are bugs.** You asked for exact behavior and for bugs fixed. Candidate bugs: XSS (item 4), rows
  lost to odd/even joining and `W:` labels (items 1–2), the lost last line (item 5), and the autumn hour (item 8).
  Each becomes a fix only when a person names it. `extract-rules` and `review` are where that happens.

The goal is "understand first", so the road goes on to `map`, `extract-rules` and `brief`. The brief then confirms or
changes this recommendation.
