# Transformation notes: render (Phase 1, safe rendering)

Target: the same single-file Tampermonkey userscript, in JavaScript, tested with `node:test` on Node.js 26.15.0
(pinned in `.tool-versions`). `render.js` is pasted verbatim into `format-eldesalarm-log.user.js` between
`// ==render.js begin==` and `// ==render.js end==`, and a test fails if the two copies differ.

## Mapping

| Behavior | Legacy (`legacy/format-eldesalarm-log/format-eldesalarm-log.user.js`) | Target (`src/main/render.js`) |
|---|---|---|
| One row of three cells per entry, in the given order | :61-69 (the `content +=` loop) | `renderRow`, :53-55; `rows.map(renderRow)` in `renderTable`, :39 |
| Table style: collapsed, monospace, 1px solid black, 3px 8px (RULE-014) | :71-81 | `TABLE_STYLE`, :9-21 |
| Header `Date (Europe/Vilnius)`, `Text`, `Phone number` (RULE-014, RULE-003) | :83-90 | `COLUMN_HEADERS`, :5; `headerCells`, :37 |
| Page body replaced by the result | :97 | the call site `body.innerHTML = renderTable(linesForSorting);` in the userscript |
| Values shown as text, never markup (RULE-013) | none: inserted as-is, :64-66 | `escapeHtml`, :59-61, on every cell |
| No entry recognized (RULE-013 decision) | an empty table with headers only | `NO_ENTRIES_ALERT`, :25-30, returned by `renderTable`, :33-35 |

## Deliberate deviations

- **Escaping (RULE-013, marked wrong in review).** Every cell goes through `escapeHtml`, which replaces `&`, `<`
  and `>`. The approved plan said `& < > " '`. Quotes are left out on purpose: cells are element text, never
  attribute values, so quotes cannot start markup there. Escaping them would change the HTML of the
  `Added user "name"` cells (2 in `gate.log`, 8 in `gate-large.log`) without changing what anyone sees, and break
  the byte-for-byte equivalence with the golden rows.
- **Nothing recognized (RULE-013 decision, "it should say what's the problem only").** The page shows only a solid
  red alert (`role="alert"`, white text on `#B91C1C`, 2px border, warning icon, monospace), variant 1 of the canvas
  the owner picked on 2026-12-11. The approved plan had a plain `<p>`. The owner's UI rules require errors to show an
  icon, text and a strong border, so the canvas came first.
- **`let content = ''` removed** from the bootstrap block (legacy :24): only the render loop used it.
- **Placement.** The pasted block sits just before the call, not with the helper functions at the end. Its `const`
  declarations are not hoisted the way `function` declarations are, so at the end they would not exist yet when
  `renderTable` runs.
- **Markup layout.** Rows are written on one line each, `<tr><td>…</td><td>…</td><td>…</td></tr>`, instead of the old
  indented template. The cells are identical, and the existing row pattern in the tests still matches.

## Not migrated

Nothing. The render block had no dead code.

## Proof

- Module tests: 14 of 14 pass (`node --test modernized/format-eldesalarm-log/render/src/test/render.test.js`).
  End-to-end tests: 7 of 7 pass (`node --test test/format-eldesalarm-log.test.js`).
- Equivalence cases executed: 4,357 rows in the module tests (1,400 + 2,957 golden rows) and the same 4,357 through
  the whole userscript end to end.
- `compare.py` (`analysis/format-eldesalarm-log/equivalence/cases.json` → `analysis/format-eldesalarm-log/EQUIVALENCE.json`):
  4 cases executed. C01 and C02, the two real logs, are `same`. C03 (a page with no log) and C04 (a label holding
  markup) are `differs-approved`, each citing the owner's decision. Its self-check passed.
- Canary: `<td>${escapeHtml(text)}</td>` → `<td>${text}</td>` → 2 tests failed (markup shown as text; `&` as
  `&amp;`). Restored, and the file's sha256 matched the original (`63946d3b6a0ded98…`).
- Real browser (local page running the userscript): the table page gives the same 1,400 rows as the golden rows
  through the browser's own `innerText`. The no-log page shows only the alert: spacing check clean at 1440 and 375 px,
  no sideways scroll, still prominent in greyscale and blurred. White on `#B91C1C` is 6.5:1.

## Architecture review (architecture-critic, 2026-12-11)

No HIGH findings and no exploitable XSS or HTML-injection gap. Applied, since they only strengthen the tests:

- MEDIUM: an end-to-end test puts hostile markup into every free-text part of the log (call text, user name,
  bracket value) and checks that every tag in the output is on an allowlist. Against 0.0.6 it reports `b`, `script`
  and `img`, so it can fail.
- MEDIUM: the style test now compares the whole rule text, selectors included, not just the declarations.
- LOW: the module tests run `render.js` in strict mode, as the userscript does.
- LOW: a test pins the alert's solid red style and the icon's `aria-hidden="true"`.

Left for Phase 2 (each changes behavior or files outside this phase):

- `escapeHtml(String(value))` shows `undefined` or `null` as cell text. No caller passes one today. Phase 2 may (an
  entry without a phone), so have `renderRow` throw a `TypeError` for a non-string, with a test.
- Pasted module blocks must sit above the first statement that runs: their `const`s are not ready earlier. Phase 2
  should move all module blocks to the top of the wrapper function, with one comment saying why.
- The copy check expects LF line endings. Adding `*.js text eol=lf` to `.gitattributes` keeps a CRLF checkout from
  failing it falsely.
- Nits: `renderTable([])` returns an alert, not a table (consider `renderPage`); the three headers could be plain
  markup.

## Side by side: one row

```
legacy :61-69                                         render.js :53-55
for (let i = 0; i < linesForSorting.length; i++) {    function renderRow({ date, text, phone }) {
  content += `                                          return `<tr><td>${escapeHtml(date)}</td><td>${escapeHtml(text)}</td><td>${escapeHtml(phone)}</td></tr>`;
    <tr>                                              }
      <td>${linesForSorting[i].date}</td>
      <td>${linesForSorting[i].text}</td>
      <td>${linesForSorting[i].phone}</td>
    </tr>
  `
}
```

## Follow-ups for the next modules

- Phase 2 (`bootstrap`, `join`, `parse`): `renderTable` takes `rows` only. The brief's end state,
  `renderTable(rows, skipped)`, adds the skipped-lines notice (RULE-012) once section 7 decides its format.
- Suggestion, not in scope: at 375 px the table is 490 px wide and wider than the screen (unchanged from 0.0.6; its
  layout is confirmed by RULE-014). Wrapping it in an `overflow-x: auto` box would keep the page from scrolling
  sideways.
