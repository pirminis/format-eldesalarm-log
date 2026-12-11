# Modernization Brief: format-eldesalarm-log

Written 2026-12-11. Inputs (all 2026-12-11): `INTENT.md` 18:17 EET, `ASSESSMENT.md` 18:13 EET, `BUSINESS_RULES.md`
18:56 EET, `PREFLIGHT.md` 19:09 EET, `RULE_REVIEWS.json` 19:11 EET, `topology.json` 19:14 EET (module ids renamed
from `mod:<name>` to `<name>`; content unchanged).

**What reaches `master`:** only the userscript, fixes, tests and their test data, never the files under
`analysis/` or `modernized/` (owner's rule, 2026-12-11; see `INTENT.md`). Each phase's release is a clean PR from
`origin/master`. Its tests read only `test/`. "Released on `master`" below means that PR is merged.

**How to steer this plan:** edit this file. The build commands treat every entry and exit criterion as binding. They
may tick a box or add a note, but never reword a criterion; a change they want goes on a `Proposed revision:` line for
you. An edited criterion is honored; a chat message is not.

## 1. Objective

Today the script is a 116-line Tampermonkey userscript. It turns an Eldes gate controller's log page into a sorted
table, and it reads both real logs correctly: 1,400 and 2,957 rows. But it pairs lines by odd/even position, so one
unexpected line silently hides most of the history. It also inserts log text into the page as raw HTML, so a crafted
user name could run code in the administrator's logged-in session. The review named five behaviors as bugs:
RULE-001, RULE-007, RULE-009, RULE-012 and RULE-013. The target is the same kind of userscript, in the same language,
installed and auto-updated the same way. It splits entries by content, shows log text as plain text, says what it
skipped, and sorts as decided below. It must produce the same rows as today on both real logs, because none of the
five bugs is triggered there.

**Change from the assessment:** the assessment routed this to `uplift`. `uplift` keeps the code's structure and fixes
only version changes, so it would keep the odd/even pairing and the missing escaping the review rejected. This plan
uses `transform`: each part is rewritten from its rules and proven equivalent, except for the named bugs. The language
stays JavaScript; only the test runtime moves, to Node.js 26 LTS.

## 2. Target Architecture

```mermaid
C4Container
  title format-eldesalarm-log after the plan
  Person(admin, "Gate administrator", "Opens a device's log page")
  System_Ext(portal, "Eldes gates portal", "Log view page, behind a login")
  System_Ext(tm, "Tampermonkey", "Browser extension that runs and updates the script")
  SystemDb_Ext(gh, "GitHub raw file on master", "Update channel: @updateURL and @downloadURL")
  Container_Boundary(file, "format-eldesalarm-log.user.js, one file") {
    Container(meta, "Metadata block", "Userscript header", "@match, update URLs, a rising @version")
    Container(parse, "parseLog(text)", "JavaScript", "Starts an entry at each timestamp line; returns rows and skipped lines")
    Container(sort, "sortEntries(rows)", "JavaScript", "Oldest first, with the decided handling of odd timestamps")
    Container(render, "renderTable(rows, skipped)", "JavaScript", "Builds the table from plain text only")
  }
  Container(tests, "Test suite", "node:test on Node.js 26 LTS", "Golden rows from both real logs, old-versus-new diff")
  ContainerDb(fixtures, "Anonymized real logs", "test/fixtures/gate.log, gate-large.log")
  Rel(admin, portal, "Opens")
  Rel(tm, gh, "Checks for updates")
  Rel(tm, meta, "Reads")
  Rel(parse, portal, "Reads the page text")
  Rel(parse, sort, "Rows")
  Rel(sort, render, "Sorted rows")
  Rel(render, portal, "Replaces the page body")
  Rel(tests, parse, "Runs")
  Rel(tests, fixtures, "Reads")
```

The script stays a single file at the same path on `master`, because the install and update path depends on it
(preflight answer 5, RULE-011). The functions are separate so the tests can call each one directly.

| Legacy component (map id) | Target component | Phase |
|---|---|---|
| `render` | `renderTable(rows, skipped)`: same table, plain text only | 1 |
| `bootstrap` | Reads the page text and hands it to `parseLog` | 2 |
| `join`, `parse` | `parseLog(text)`: an entry starts at each line that begins with a timestamp | 2 |
| `sort` | `sortEntries(rows)` | 3 |
| `script` | Entry: `parseLog`, then `sortEntries`, then `renderTable`, on page load | 3 |
| `metadata` | Same keys; `@version` raised on every release; possibly `@noframes`, `@grant none`, `@run-at` (section 7) | 3, plus every release |
| `job:node-test` | Test suite with both fixtures and golden rows | Built in 1, grows in every phase |

**Target versions**

| Component | Version | Support ends | Checked | Status |
|---|---|---|---|---|
| Node.js (runs the tests only) | 26 LTS (newest at check: 26.15.0) | 2029-04-30 | endoflife.date, 2026-12-11 | supported |
| JavaScript in the browser (the userscript) | The language features the script already uses; nothing newer required | none published | Not applicable: a language standard with no releases to pin | supported |
| Tampermonkey (each user's extension; not pinned) | Newest seen 5.6.6243 (2026-10-08); a separate 5.5.x track is also reported | none published | [Tampermonkey changelog](https://www.tampermonkey.net/changelog.php) via web search, 2026-12-11; sources disagree | unverified |

This machine has Node.js 23.7.0, out of support since 2025-06-01 (endoflife.date, checked 2026-12-11).

## 3. Phased Sequence

The phases follow the strangler fig: each replaces one part of the live script and ships it as its own release. Users
get each improvement as soon as it is done, and the old code keeps running until then. Phase 1 is the pilot, and
this brief is a hypothesis. Whatever the pilot surfaces is *expected* to revise the brief: the real page's text
differing from the fixtures, an install-path change, a fact nobody wrote down. Regenerating the brief after the pilot
is the normal path.

```mermaid
flowchart LR
  Q4[Section 7: RULE-013 page when nothing parses] --> P1
  P1[Phase 1: Safe rendering, pilot] --> P2[Phase 2: Parse entries by content]
  Q2[Section 7: RULE-004, RULE-008, RULE-012, RULE-007] --> P2
  P2 --> P3[Phase 3: Sorting and release hardening]
  Q3[Section 7: autumn hour, 2017 entry, metadata keys, install path] --> P3
```

#### Phase 1 — Safe rendering (pilot)
Command: /code-modernization:modernize-transform
Modules: render
Scale: S
Risk: Medium; (1) escaping changes how a label with `<` or `&` looks, mitigated by golden rows that must stay identical on both fixtures, which hold no markup; (2) the real page may differ from the test harness, mitigated by checking the real page by hand before the merge.
Entry criteria:
- [x] `node --version` prints v26 on this machine
  Note: v26.15.0, installed with asdf and pinned by `.tool-versions` in the repository, 2026-12-11.
- [x] Golden rows recorded: today's script run on `test/fixtures/gate.log` and `test/fixtures/gate-large.log` (CRLF turned into LF, as a browser does) gives 1,400 and 2,957 rows, saved under `analysis/format-eldesalarm-log/baseline/`
  Note: recorded 2026-12-11 with Node v23.7.0; see `baseline/README.md`.
- [x] Section 7 says what the page shows when no entry is recognized (RULE-013)
Exit criteria:
- [x] Both fixtures render the same rows as the golden rows, cell for cell
  Note: module and end-to-end tests, and `compare.py` cases C01 and C02 `same` (`EQUIVALENCE.json`), 2026-12-11.
- [x] A test shows a user label `<img src=x onerror=alert(1)>` appears as literal text and creates no element
- [x] A test shows a page with no recognized entry behaves as section 7 decided
  Note: shows only the solid red alert, canvas variant 1, picked by the owner.
- [x] The table keeps the RULE-014 layout: header `Date (Europe/Vilnius) | Text | Phone number`, monospace font, 1px solid black borders, 3px 8px padding
- [x] `format-eldesalarm-log.user.js` on `master` has the new rendering and an `@version` above 0.0.6, merged by the owner
  Note: the clean release PR #6 (`safe-rendering`: userscript, tests and test data only) was merged by the owner at 2026-12-11 20:51 EET as `2176e94`; `master` has `@version` 0.0.7.
- [x] The owner opened a real log page with the new version and saw the full table
  Note: confirmed by the owner 2026-12-11: "looks right".

#### Phase 2 — Parse entries by content
Command: /code-modernization:modernize-transform
Modules: bootstrap, join, parse
Scale: M
Risk: High; (1) splitting at timestamps could change which entries appear if the device writes entries not seen in the fixtures, mitigated by identical rows on both fixtures and the RULE-004 decision first; (2) a new "skipped lines" notice changes the page, mitigated by the format decided in section 7 and a check by hand.
Entry criteria:
- [ ] Phase 1 exit criteria are all ticked
- [ ] RULE-004 and RULE-008 have a verdict other than `discuss` in `RULE_REVIEWS.json`
- [ ] Section 7 says how skipped lines are reported (RULE-012) and what happens to CRLF input or a page that is not a log (RULE-007)
Exit criteria:
- [ ] Both fixtures give the same rows as the golden rows, in the same order (1,400 and 2,957)
- [ ] Both fixtures with CRLF kept give the same rows (RULE-007)
- [ ] A test adds a blank line, an unknown one-line entry and a stray continuation line to `gate.log`: every original row is still there, and the added lines are reported as section 7 decided (RULE-009, RULE-012)
- [ ] A test shows a user label containing `W:` or `Auth. failed` no longer hides any row
- [ ] A test shows a final one-line entry with no trailing newline is kept
- [ ] RULE-005 is proven equivalent on every call row of both fixtures; RULE-002, RULE-006 and RULE-010 each have a passing test
- [ ] Released on `master` with a higher `@version`, merged by the owner, and checked by hand on a real log page

#### Phase 3 — Sorting and release hardening
Command: /code-modernization:modernize-transform
Modules: sort, script, metadata
Scale: S
Risk: Low; (1) the fix for the repeated autumn hour needs a rule the log cannot fully support (it has no time-zone offset), mitigated by the decision in section 7 and a test for 2026-10-25 03:00–03:59; (2) a release that breaks install or update, mitigated by keeping every metadata key RULE-011 and RULE-015 name and testing install and update by hand.
Entry criteria:
- [ ] Phase 2 exit criteria are all ticked
- [ ] Section 7 decides the repeated autumn hour (RULE-001) and the 2017-01-01 entry
- [ ] Section 7 decides whether to add `@noframes`, `@grant none` and `@run-at`
- [ ] Section 7's install-path question is answered
Exit criteria:
- [ ] Both fixtures sort to the golden order, except entries a section 7 decision names
- [ ] A test with entries in the repeated hour of 2026-10-25 orders them as section 7 decided
- [ ] `@name`, `@namespace`, `@match`, `@updateURL` and `@downloadURL` are unchanged, and `@version` is above the previous release (RULE-011, RULE-015)
- [ ] Installing from the README's link works in a fresh browser profile, and an installed older copy updates to the new version
- [ ] Released on `master`, merged by the owner

## 4. Business Walkthroughs

**Read the gate log as a table.** Persona: gate administrator. An administrator opens a device's log page and sees who
opened the gate, when, and from which phone, oldest first.

| Step | Legacy modules | Replaced in |
|---|---|---|
| Open the log view page in the Eldes portal | `screen:getlog` | Not replaced (the portal) |
| Tampermonkey recognizes the page and starts the script | `job:tampermonkey`, `metadata`, `script` | Phase 3 |
| Read the raw log text from the page | `bootstrap` | Phase 2 |
| Rejoin entries the page wrapped onto two lines | `join` | Phase 2 |
| Pick out date, event and phone from each entry | `parse` | Phase 2 |
| Put the entries in time order | `sort` | Phase 3 |
| Replace the page with the table | `render` | Phase 1 |

**Spot failed calls and new users.** Persona: gate administrator. The administrator checks the same table for calls
the gate refused and for users that were added.

| Step | Legacy modules | Replaced in |
|---|---|---|
| Keep one-line "Auth. failed" and "W:" entries whole | `join` | Phase 2 |
| Read a refused call like any other call | `parse` | Phase 2 |
| Turn "W: User ... added" into an "Added user" row | `parse` | Phase 2 |
| Show them in time order among the calls | `sort`, `render` | Phases 3 and 1 |

**Get a new version of the script.** Persona: gate administrator. An administrator who installed the script receives
each fix without doing anything.

| Step | Legacy modules | Replaced in |
|---|---|---|
| Tampermonkey checks the update address in the header | `job:tampermonkey`, `metadata` | Phase 3 (keys kept); `@version` raised in every phase |
| It finds a higher `@version` in the raw file on `master` | `ds:github-raw` | Every phase's release |
| It installs the new file and runs it on the next log page | `job:tampermonkey`, `script` | Phase 3 |

## 5. Behavior Contract

These must be proven equivalent before the phase that covers them ships. They become the regression suite.

| Rule | Priority | Status | Proven in | How |
|---|---|---|---|---|
| RULE-005 Gate call entries become table rows | P0 | Confirmed by a person; High confidence | Phase 2 | Every call row of both fixtures, compared with the golden rows |
| RULE-004 Lines grouped into entries | P0 | **Not in the contract: under discussion.** Blocks Phase 2 | — | See section 7 |

Also pinned by the regression suite, each confirmed by a person (P1): RULE-002 (Added user row), RULE-003 (time
shown as logged, labelled Europe/Vilnius), RULE-006 (what counts as an entry), RULE-010 (failed calls shown as
ordinary rows), RULE-011 (update channel), RULE-014 (table layout), RULE-015 (which page it runs on).

Changed on purpose (marked wrong in review): RULE-001, RULE-007, RULE-009, RULE-012 and RULE-013. None of them is
triggered by either fixture:
- every line of both logs belongs to a recognized entry: 1,383 × 2 + 17 = 2,783 lines, and 2,932 × 2 + 25 = 5,889 lines
- neither log has entries in the repeated autumn hour
- neither log has markup in a label

So the golden rows must match exactly. Each change gets its own test of the new behavior.

## 6. Validation Strategy

| Phase | Characterization | Dual-execution diff | Property-based | Contract | Manual check |
|---|---|---|---|---|---|
| 1 | Golden rows of both fixtures | Old and new script on the same input in the Node harness, rows compared | — | Table header and styles (RULE-014) | Real log page in the owner's browser before the merge |
| 2 | Same golden rows, with CRLF kept too | Same | Insert blank, unknown and stray lines at random places in the fixtures: every original entry still appears exactly once, and every inserted line is reported | Row fields for RULE-002, RULE-005, RULE-006, RULE-010 | Real log page before the merge |
| 3 | Golden order, except the decided cases | Same | Shuffle entry order: the sorted result is the same | Metadata keys (RULE-011, RULE-015) | Fresh install from the README link, and an update from the previous release |

The Node harness today fakes only `document.body` with `innerText` and `innerHTML`. If Phase 1 builds the table with
DOM calls instead of an escaped HTML string, the harness needs a richer fake document or a test dependency. That is a
choice for Phase 1's plan, and it must not add a dependency to the userscript itself.

## 7. Open Questions

- [ ] **Route:** approve `transform` (rewrite from the rules, same language) instead of the assessment's `uplift` (section 1).
- [ ] **RULE-004 (P0, under discussion), blocks Phase 2.** Are `W:` and `Auth. failed` the only one-line entries the device writes? In 5,889 real lines from 2026-09 to 2026-12 they are the only ones. If yes, splitting at timestamps gives the same entries.
- [ ] **RULE-008 (under discussion), blocks Phase 2.** Reviewer's note: "not sure. i think we log removals". Neither real log has a removal or any other `W:` entry. Should removals and other `W:` events appear as rows when they occur?
- [x] **RULE-013, blocks Phase 1.** When no entry is recognized, should the page keep the raw log untouched, or show a message above it?
  Note: answered 2026-12-11: "it should say what's the problem only". Read as: the page shows only a short message saying what went wrong, with no table and no raw log. Phase 1's plan shows the exact wording for approval.
- [ ] **RULE-012, blocks Phase 2.** How should skipped lines be shown: a count above the table, the lines themselves, or both?
- [ ] **RULE-007, blocks Phase 2.** Should CRLF input simply work, and should a page that does not look like a log be left alone?
- [ ] **RULE-001, blocks Phase 3.** In the hour repeated when clocks go back, the log has no offset to tell the two hours apart. Keep the device's own order within that hour, or something else?
- [ ] **2017-01-01 entry, blocks Phase 3.** `gate-large.log` has one entry dated 2017-01-01 00:01:41 among September 2026 entries, most likely a device clock reset. Today it sorts to the top. Keep that, keep it at its position in the raw log, or mark it?
- [ ] **Metadata keys, blocks Phase 3.** Add `@noframes`, `@grant none` and `@run-at document-idle` (assessment security findings CWE-1021 and CWE-710)?
- [ ] **Install path, blocks Phase 3.** Tampermonkey's changelog reportedly says Chrome 152+ no longer handles `.user.js` links (Tampermonkey now installs them "inline"), and that running userscripts needs a special extension permission. Not verified: check that installing from the README's raw link still works today, and update the README if not.
- [x] **Security fix first?** Run `/code-modernization:modernize-harden format-eldesalarm-log` to ship a minimal escaping patch to current users before Phase 1, or let Phase 1 carry the fix?
  Note: answered 2026-12-11: "Phase 1 carries it". No separate hotfix.
- [x] **Node.js 26 LTS, blocks Phase 1.** Who installs it on this machine, and how (Homebrew or a version manager)?
  Note: answered 2026-12-11: installed with asdf (26.15.0) and pinned in `.tool-versions`.

## 8. Approval Block

```
Approved by: pirminis (in chat)  Date: 2026-12-11
Approval covers: Full plan
```

Approval does not lift any entry criterion: each phase still starts only when its boxes are ticked, and the
section 7 questions that block it are answered.
