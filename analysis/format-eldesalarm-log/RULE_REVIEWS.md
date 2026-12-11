# Rule reviews: format-eldesalarm-log

All 15 rules in `BUSINESS_RULES.md` were reviewed on 2026-12-11, not only the flagged ones, because the intent asks
for exact behavior except for bugs a person names. **Confirmed** rules are kept exactly, quirks included. **Wrong**
rules describe today's behavior that should not survive: each is a named bug to fix. **Discuss** rules are not
settled: `brief` lists them as open questions and builds no Behavior Contract on them. RULE-014 was asked about the
table's layout and columns only; its missing escaping is the defect marked wrong under RULE-013.

Totals: 8 confirmed, 5 wrong, 2 discuss.

| Rule | Verdict | When | Title | Note |
|---|---|---|---|---|
| RULE-001 | wrong | 2026-12-11T19:06:46+02:00 | Report rows are ordered oldest first by log timestamp | |
| RULE-002 | confirmed | 2026-12-11T19:06:46+02:00 | "User added" warning becomes an 'Added user' row | |
| RULE-003 | confirmed | 2026-12-11T19:06:46+02:00 | Show log timestamps in device local time without time-zone conversion | |
| RULE-004 | discuss | 2026-12-11T19:06:46+02:00 | Raw log lines are grouped into entries of two lines, except warnings and failed authorizations | |
| RULE-005 | confirmed | 2026-12-11T19:06:46+02:00 | Gate call entries become table rows | |
| RULE-006 | confirmed | 2026-12-11T19:06:46+02:00 | An entry is reported only if it has a full device timestamp and ends exactly in a '+digits' phone number | |
| RULE-007 | wrong | 2026-12-11T19:06:46+02:00 | Log lines must reach the parser with LF line endings | |
| RULE-008 | discuss | 2026-12-11T19:06:46+02:00 | Adding a user is the only user change reported | not sure. i think we log removals |
| RULE-009 | wrong | 2026-12-11T19:06:46+02:00 | Line-pairing phase is set by the first line and never resynchronised | |
| RULE-010 | confirmed | 2026-12-11T19:06:46+02:00 | Denied gate calls appear in the report, marked only by their text | |
| RULE-011 | confirmed | 2026-12-11T19:06:46+02:00 | Installed copies update only from the master-branch file when its version number rises | |
| RULE-012 | wrong | 2026-12-11T19:06:46+02:00 | Which log events appear in the access report | |
| RULE-013 | wrong | 2026-12-11T19:24:51+02:00 | Formatted table replaces the whole page and shows log text verbatim | it should say what's the problem only (asked: what the page shows when no entry is recognized) |
| RULE-014 | confirmed | 2026-12-11T19:11:15+02:00 | Replace the log page with a three-column table | |
| RULE-015 | confirmed | 2026-12-11T19:11:15+02:00 | The formatter runs only on the Eldes gates device-log view page | |
