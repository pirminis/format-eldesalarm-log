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

## Open items

- "Behavior matches exactly" and "Fix known bugs as we go" pull against each other. Working rule until someone says
  otherwise: output stays identical, except for bugs a person names as bugs. Each such fix is listed and approved one
  by one, and every other difference counts as a failure.
- The code lives in this repository, so `legacy/format-eldesalarm-log` will be a link back to this folder. The
  plugin's own `analysis/` and `modernized/` folders then show up inside the linked source. They are not part of the
  system being analyzed.

## Target versions

None checked: no target is chosen for an "understand first" run.
