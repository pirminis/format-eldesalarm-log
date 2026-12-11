# Preflight: format-eldesalarm-log

Date: 2026-12-11. `legacy/format-eldesalarm-log` is a read-only copy of `origin/master` at `bea432c` (`@version`
0.0.6, the code users get), made with `git archive` during `map` on 2026-12-11. Git ignores it. It first linked
back to this repository, which put the plugin's own `analysis/` and `modernized/` files inside "the legacy system";
the copy holds only the system's files. To refresh it, restore write access (`chmod -R u+w`), move the folder to the
Trash, and extract `origin/master` again.

## Answers

1. **Scope:** Is this code the complete system, or one slice of a larger codebase? If a slice, what outside it depends
   on code inside it, and is breaking those consumers acceptable?

   "Whole system"

2. **Build & test locally:** Can this environment restore, build, and run the tests? Roughly how long does the full CI
   pipeline take?

   "Tests run here, no CI"

3. **Bespoke build infrastructure:** Is there organization-specific build or dependency machinery a newcomer would not
   guess? Where is it documented?

   "None"

4. **Prior attempts:** Has anyone tried to modernize this before? What went wrong?

   "No"

5. **Off limits:** Is anything in this code not allowed to change in this pass?

   "it must stay installable and auto updatable in tampermonkey"

   What that pins in the code: the metadata block at the top of `format-eldesalarm-log.user.js`. Users install it by
   opening the raw file on GitHub (README). Tampermonkey checks for updates at `@updateURL` and downloads them from
   `@downloadURL`. Both point at
   `https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js`. The update check
   needs `@version`, and `@version` "needs to be increased at every update" (Tampermonkey documentation, `@version`
   and `@updateURL` entries, checked 2026-12-11). So the file name, its place on `master`, those two URLs, and a
   rising `@version` must survive any change. The `@match` pattern decides which page the script runs on.

## Scope boundary (Check 6)

Standalone repository: no parent repo, no manifests, no imports, nothing outside depends on it.

## Checks

| # | Check | Status | Found | Fix |
|---|---|---|---|---|
| 1 | Stack | ✅ | Browser JavaScript, a Tampermonkey userscript: `format-eldesalarm-log.user.js` (116 lines). One Node test, `test/format-eldesalarm-log.test.js` (37 lines), using built-in `node:test`. 114 lines of code in all, complexity 12 (scc). No `package.json`, no dependencies. | — |
| 2 | Analysis tools | ✅ | `scc` 4.1.0, `python3` 3.15.3. `lizard` and `cloc` missing; only `assess --portfolio` uses `lizard`, and `scc` covers `cloc`. | Optional: `pipx install lizard` |
| 3a | Build definition | ✅ | No CI, no build system, no package manager. Nothing is built: Tampermonkey downloads the raw file from `master`. The test command is `node --test` (it finds `test/*.test.js` by itself). | — |
| 3b | Smoke test | ✅ | Level 1: `node --check format-eldesalarm-log.user.js` passes. Level 2 (no build system, so the tests stand in): `node --test` gives 1 test, 1 pass. Note: `node --test test/` (a folder) fails on this Node; use `node --test` or the file path. Since `map` made `legacy/format-eldesalarm-log` a copy, plain `node --test` also finds the copy's identical test (2 tests, both pass); `node --test test/format-eldesalarm-log.test.js` runs only the repository's own. | — |
| 3c | Node version | ✅ | Since 2026-12-11 the repository pins Node 26.15.0 in `.tool-versions` (installed with asdf); the test passes on it. Before that: Node v23.7.0 here. Node 23 has been out of support since 2025-06-01; the newest LTS is Node 26, supported until 2029-04-30 (endoflife.date, checked 2026-12-11). Node runs only the test; the script itself runs in the browser. | — (done) |
| 4 | Source completeness | ✅ | No imports or includes, so nothing is missing. The userscript metadata block is the only deployment descriptor and is present. The input has no schema; the log format lives in the script's regexes. **Real samples added 2026-12-11:** `test/fixtures/gate.log` (2,783 lines) and `test/fixtures/gate-large.log` (5,889 lines, includes foreign numbers), both anonymized. See "Real log fixtures" below. The real page (`gates.eldesalarms.com`, behind a login) is still not in the tree. | — |
| 5 | Optional context | ✅ | No telemetry (none expected for a userscript). Git history is real: 15 commits, 2022-09-20 to 2026-12-11. | — |
| 6 | Scope boundary | ✅ | Standalone repository (see above). | — |
| 7 | Source protected from edits | ⚠️ | No `Edit` deny rule in `.claude/settings.json` or `.claude/settings.local.json` (neither exists) or in `~/.claude/settings.json`. Managed (organization) settings were not read. Since `map`, the copy's files are read-only at the operating-system level. | See below |

### Check 7: protecting the source

Since `map` (2026-12-11), `legacy/format-eldesalarm-log` is a copy, not a link, and its files are read-only at the
operating-system level (`chmod -R a-w`), so an edit there fails. To also stop Claude's file tools, add this to the
project's `.claude/settings.json`:

```json
{ "permissions": { "deny": ["Edit(/legacy/**)"] } }
```

A permission rule covers Claude's file tools and the shell commands it recognizes (`sed`, `tee`, `> file`). It does
not cover a script that opens the files itself. Only the operating system can fully guarantee this: a read-only mount,
or a sandbox that blocks shell writes.

## Real log fixtures

Two real gate logs from the same device, with every phone number and user label replaced:

| Fixture | Lines | Entries | Dates | Numbers | Labels and names |
|---|---|---|---|---|---|
| `test/fixtures/gate.log` | 2,783 | 1,400 | 2026-11-01 to 2026-12-11 | 49, all `+370` | 44 |
| `test/fixtures/gate-large.log` (added 2026-12-11) | 5,889 | 2,957 | 2026-09 to 2026-12-11, plus one entry dated 2017-01-01 | 60: 58 `+370`, 1 `+380`, 1 `+882` | 56 |

The large log contains every line of the small one; the two use different pseudonyms for the same people.

- **Phone numbers:** any length. Each number keeps its country code; the rest becomes zeros plus a counter, at the
  same length, numbered in order of first appearance (`+3700000NNNN` for the 11-digit Lithuanian numbers). A zero
  right after the country code is not a valid number for any code present: for `+370` and `+380`, `0` is the
  national prefix ([ITU, Lithuania](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200007C0002PDFE.pdf);
  [Telephone numbers in Ukraine](https://en.wikipedia.org/wiki/Telephone_numbers_in_Ukraine)); for `+882` the
  ITU's list starts at network code 10 and has never held 00
  ([ITU +882 list](https://www.itu.int/net/ITU-T/inrdb/e164_intlsharedcc.aspx?cc=882), read 2026-12-11). So no
  real person has a fake number. Any other country code stops the anonymizer instead of guessing.
- **One odd entry:** `gate-large.log` line 5432 is dated 2017-01-01 00:01:41 among September 2026 entries, most
  likely a device clock reset. Today's script sorts it to the top of the table.
- **User labels and names:** labels (building and flat codes, car plates, names) became random look-alikes of the
  same shape: same length, letter case, digit positions and separators. The first character, the category letter
  (`p`, `b`, ...), is kept. Names in "W: User NAME [...] added" lines use the same mapping as labels.
- **Everything else is byte-for-byte the original:** timestamps, event text, line breaks (CRLF). Each file is the
  same size as its raw log. `.gitattributes` keeps Git from converting their line endings.
- **Kept on purpose:** timestamps (they show when the gate was used) and the "added in NN" numbers.
- **Not kept:** the raw files' names hold the device IMEI and an id. Neither appears in the fixtures.

How they were checked (2026-12-11; both fixtures, the small one again with the any-length checks): the original's
size, layout and everything outside the replaced fields match; each number keeps its country code and length. No
real phone appears in any format (international, national, or with a `0` or `8` prefix), no real label appears as a
field, no real label of 5+ characters, plate or name part appears anywhere, and every 7+ digit run is a fake phone.
Running the userscript on each raw log and its fixture gives the same rows (1,400 and 2,957) in the same order, with
the same dates and text, and phones and labels that map one-to-one.

Row kinds: `gate.log` has 1,282 "Opened by user:LABEL(callR:1)", 101 "Opened by user(callR:1)" with no label, 15
"Auth. failed user(call)" and 2 "Added user". `gate-large.log` has 2,702, 230, 17 and 8. Neither log has a user
removal or any other `W:` entry. No mapping from real to fake values was saved anywhere.

Found while reading it: the raw file is named `…_gate.log`, but the script's `@match` only covers
`…/filename/*_device.log/…`. Whether the gate log's view page matches is for `assess` to check.

## Verdicts

| Command | Verdict | Why |
|---|---|---|
| `assess`, `map`, `extract-rules` | **Ready** | Tools present, nothing missing from the source. |
| `brief` | **Ready** once the discovery files exist | Needs no tools. |
| `harden` | **Ready-with-gaps** | No JavaScript security scanner installed (`semgrep`, `eslint`, `gitleaks` are missing); the review is then Claude-only. `npx` is available to run one without installing. |
| `transform`, `reimagine` | **Not applicable yet** | No target chosen (the goal is "understand first"). The target's build check runs when one is picked. |
| `uplift` | **Not applicable yet** | Same: no target version. Node is here for a dual run of the test harness. |

## Next step

Nothing is red. The real, anonymized log sample that `verify` needs is in place (Check 4).

Next: `/code-modernization:modernize-assess format-eldesalarm-log`
