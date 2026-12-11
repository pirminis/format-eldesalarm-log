# Intent: format-eldesalarm-log

Date: 2026-12-11

## Goal

**understand**: map the script and list what it does. The assessment then recommends uplift, transform or reimagine.

## From

A Tampermonkey userscript in browser JavaScript (`format-eldesalarm-log.user.js`, 116 lines) plus one Node
`node:test` test (`test/format-eldesalarm-log.test.js`, 37 lines). It runs on the eldesalarm gates log page and turns
the raw log into a sorted HTML table.

## To

Not chosen yet. The assessment recommends a pattern; the target is picked after that.

## What must stay true

Answers, word for word:

- What do you want to do with it? "Understand it first"
- What must stay true? "Behavior matches exactly,Fix known bugs as we go"
- Where is the code? "This folder (Recommended)"

Added 2026-12-11, in the owner's words: "i don't want to merge any markdown and related files from modernization, I
only want to merge actual changes, bugfixes, improvements, tests". So a PR to `master` carries only the userscript,
fixes, tests and the test data they read. Everything under `analysis/` and `modernized/` stays on the modernization
branch and is never merged. Each phase gets a clean branch from `origin/master` with its code and tests ported, and
its tests must read nothing outside the repository's own code and `test/`. Phase 1 shipped that way as
[#6](https://github.com/pirminis/format-eldesalarm-log/pull/6). The analysis PR #4 was closed unmerged, and #5 stays
open, unmerged, as the record of Phase 1's modernization work.

## Open items

- "Behavior matches exactly" and "Fix known bugs as we go" pull against each other. Working rule until someone says
  otherwise: output stays identical, except for bugs a person names as bugs. Each such fix is listed and approved one
  by one, and every other difference counts as a failure.
- The code lives in this repository. `legacy/format-eldesalarm-log` is a read-only copy of `origin/master`
  (`bea432c`, v0.0.6), so the plugin's own `analysis/` and `modernized/` folders stay out of the legacy source.

## Target versions

None checked: no target is chosen for an "understand first" run.
