# Preflight: format-eldesalarm-log

Date: 2026-12-11. `legacy/format-eldesalarm-log` is a link to
`/Users/pirminis/www/format-eldesalarm-log/.claude/worktrees/code-modernization-d81df5`, this repository itself.
Git ignores the link.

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

Standalone repository: no parent repo, no manifests, no imports, nothing outside depends on it. One quirk: the link
points at this repository, so the plugin's own `analysis/` folder (and later `modernized/`) shows up inside the linked
source. Those folders are not part of the system.

## Checks

| # | Check | Status | Found | Fix |
|---|---|---|---|---|
| 1 | Stack | ✅ | Browser JavaScript, a Tampermonkey userscript: `format-eldesalarm-log.user.js` (116 lines). One Node test, `test/format-eldesalarm-log.test.js` (37 lines), using built-in `node:test`. 114 lines of code in all, complexity 12 (scc). No `package.json`, no dependencies. | — |
| 2 | Analysis tools | ✅ | `scc` 4.1.0, `python3` 3.15.3. `lizard` and `cloc` missing; only `assess --portfolio` uses `lizard`, and `scc` covers `cloc`. | Optional: `pipx install lizard` |
| 3a | Build definition | ✅ | No CI, no build system, no package manager. Nothing is built: Tampermonkey downloads the raw file from `master`. The test command is `node --test` (it finds `test/*.test.js` by itself). | — |
| 3b | Smoke test | ✅ | Level 1: `node --check format-eldesalarm-log.user.js` passes. Level 2 (no build system, so the tests stand in): `node --test` gives 1 test, 1 pass. Note: `node --test test/` (a folder) fails on this Node; use `node --test` or the file path. | — |
| 3c | Node version | ⚠️ | Node v23.7.0 here. Node 23 has been out of support since 2025-06-01; the newest LTS is Node 26, supported until 2029-04-30 (endoflife.date, checked 2026-12-11). Node runs only the test; the script itself runs in the browser. | Optional: install Node 26 LTS for the test runs |
| 4 | Source completeness | ✅ | No imports or includes, so nothing is missing. The userscript metadata block is the only deployment descriptor and is present. The input has no schema; the log format lives in the script's regexes. **Real sample added 2026-12-11:** `test/fixtures/gate.log`, one real gate log of 2,783 lines (2026-11-01 to 2026-12-11), anonymized. See "Real log fixture" below. The real page (`gates.eldesalarms.com`, behind a login) is still not in the tree. | — |
| 5 | Optional context | ✅ | No telemetry (none expected for a userscript). Git history is real: 15 commits, 2022-09-20 to 2026-12-11. | — |
| 6 | Scope boundary | ✅ | Standalone repository (see above). | — |
| 7 | Source protected from edits | ⚠️ | No `Edit` deny rule in `.claude/settings.json` or `.claude/settings.local.json` (neither exists) or in `~/.claude/settings.json`. Managed (organization) settings were not read. | See below |

### Check 7: protecting the source

The usual rule is this, in the project's `.claude/settings.json`:

```json
{ "permissions": { "deny": ["Edit(/legacy/**)"] } }
```

Because `legacy/format-eldesalarm-log` is a link, the rule must also cover the link's real target. Here that target is
this whole repository, so a rule for it would also block `analysis/` and `modernized/`, where the commands write. A
narrower rule covers just the real source files:

```json
{
  "permissions": {
    "deny": [
      "Edit(/legacy/**)",
      "Edit(/format-eldesalarm-log.user.js)",
      "Edit(/test/**)"
    ]
  }
}
```

A permission rule covers Claude's file tools and the shell commands it recognizes (`sed`, `tee`, `> file`). It does
not cover a script that opens the files itself. Only the operating system can fully guarantee this: a read-only mount,
or a sandbox that blocks shell writes.

## Real log fixture

`test/fixtures/gate.log` is a real gate log with every phone number and user label replaced:

- **Phone numbers:** 49 distinct numbers became `+3700000NNNN`, numbered in order of first appearance. `+370 0…` is
  not a valid Lithuanian number, so no real person has one.
- **User labels and names:** 44 distinct labels (building and flat codes, car plates, names) became random
  look-alikes of the same shape: same length, letter case, digit positions and separators. The first character, the
  category letter (`p`, `b`, ...), is kept. The two "W: User NAME [...] added" lines use the same mapping.
- **Everything else is byte-for-byte the original:** timestamps, event text, line breaks (CRLF). The file is the same
  size as the raw log. `.gitattributes` keeps Git from converting its line endings.
- **Kept on purpose:** timestamps (they show when the gate was used) and the "added in NN" numbers.
- **Not kept:** the raw file's name holds the device IMEI and an id. Neither appears in the fixture.

How it was checked (2026-12-11): the original's size, layout and everything outside the replaced fields match. No
real phone appears in any format, no real label appears as a field, no real label of 5+ characters, plate or name part
appears anywhere, and every 7+ digit run is a fake phone. Running the userscript on the raw log and on the fixture
gives the same 1,400 rows in the same order, with the same dates and text, and phones and labels that map one-to-one.

Row kinds in the fixture: 1,282 "Opened by user:LABEL(callR:1)", 101 "Opened by user(callR:1)" with no label, 15
"Auth. failed user(call)", 2 "Added user". No mapping from real to fake values was saved anywhere.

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
