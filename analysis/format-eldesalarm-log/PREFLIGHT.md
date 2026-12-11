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
| 4 | Source completeness | ⚠️ | No imports or includes, so nothing is missing. The userscript metadata block is the only deployment descriptor and is present. **Gap:** the input has no schema and no real samples. The log format exists only as the regexes in the script and one 5-line sample in the test. The real page (`gates.eldesalarms.com`, behind a login) is not in the tree. | Before `verify`: save a few real logs, with names and phone numbers replaced, as test fixtures. Without them, "behavior matches exactly" can only be proven against invented input. |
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

## Verdicts

| Command | Verdict | Why |
|---|---|---|
| `assess`, `map`, `extract-rules` | **Ready** | Tools present, nothing missing from the source. |
| `brief` | **Ready** once the discovery files exist | Needs no tools. |
| `harden` | **Ready-with-gaps** | No JavaScript security scanner installed (`semgrep`, `eslint`, `gitleaks` are missing); the review is then Claude-only. `npx` is available to run one without installing. |
| `transform`, `reimagine` | **Not applicable yet** | No target chosen (the goal is "understand first"). The target's build check runs when one is picked. |
| `uplift` | **Not applicable yet** | Same: no target version. Node is here for a dual run of the test harness. |

## Next step

Nothing is red. The most useful fix before `verify`: real, anonymized log samples as test fixtures (Check 4).

Next: `/code-modernization:modernize-assess format-eldesalarm-log`
