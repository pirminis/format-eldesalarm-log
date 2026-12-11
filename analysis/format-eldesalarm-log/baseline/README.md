# Golden rows

Today's behavior, recorded 2026-12-11 for the brief's Phase 1 entry criterion. These files are the oracle that every
phase's output is compared with.

| File | Fixture | Rows |
|---|---|---|
| `gate.rows.json` | `test/fixtures/gate.log` | 1,400 |
| `gate-large.rows.json` | `test/fixtures/gate-large.log` | 2,957 |

Each line is one table row, `[date, text, phone]`, exactly as the script wrote the cells, in the script's output
order (oldest first; the 2017-01-01 entry in `gate-large.log` comes first).

How they were made: `node analysis/format-eldesalarm-log/baseline/record_baseline.js`, run from the repository root.
It runs the read-only copy `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js` (`origin/master` at
`bea432c`, `@version` 0.0.6, sha256 `20a04d69…4775e26`, identical to the repository's script) in Node v23.7.0 with a
fake `document`. CRLF is turned into LF first, as a browser's `innerText` does. The rows hold only the fixtures'
anonymized phone numbers and labels.
