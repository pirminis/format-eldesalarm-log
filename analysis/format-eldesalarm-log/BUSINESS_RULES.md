# Business Rules — format-eldesalarm-log

At extraction: 15 confirmed rules (2 P0); later steps may add or correct rules below. Each citation was checked by a second agent that read the cited lines; 0 candidate rules were refuted and left out. Extraction depth: standard; 43 agents. Estimated before the run: Standard 20 to 100 agents (about 0.3M to 1.6M tokens); Thorough 20 to 150 agents (about 0.3M to 2.4M tokens), from mostly plumbing to very dense business logic.

| ID | Name | Category | Priority | Source | Confidence |
|---|---|---|---|---|---|
| RULE-001 | Report rows are ordered oldest first by log timestamp | Calculation | P1 | `format-eldesalarm-log.user.js:105-115` | High |
| RULE-002 | "User added" warning becomes an 'Added user' row | Calculation | P1 | `format-eldesalarm-log.user.js:52-56` | High |
| RULE-003 | Show log timestamps in device local time without time-zone conversion | Calculation | P1 | `format-eldesalarm-log.user.js:99-103` | Medium |
| RULE-004 | Raw log lines are grouped into entries of two lines, except warnings and failed… | Validation | P0 | `format-eldesalarm-log.user.js:28-42` | High |
| RULE-005 | Gate call entries become table rows | Validation | P0 | `format-eldesalarm-log.user.js:44-50` | High |
| RULE-006 | An entry is reported only if it has a full device timestamp and ends exactly in… | Validation | P1 | `format-eldesalarm-log.user.js:15-16` | High |
| RULE-007 | Log lines must reach the parser with LF line endings | Validation | P1 | `format-eldesalarm-log.user.js:19-21` | High |
| RULE-008 | Adding a user is the only user change reported | Lifecycle | P1 | `format-eldesalarm-log.user.js:16` | Medium |
| RULE-009 | Line-pairing phase is set by the first line and never resynchronised | Lifecycle | P1 | `format-eldesalarm-log.user.js:25-35` | Medium |
| RULE-010 | Denied gate calls appear in the report, marked only by their text | Policy | P1 | `format-eldesalarm-log.user.js:15-17` | High |
| RULE-011 | Installed copies update only from the master-branch file when its version numbe… | Policy | P1 | `format-eldesalarm-log.user.js:3-9` | Medium |
| RULE-012 | Which log events appear in the access report | Policy | P1 | `format-eldesalarm-log.user.js:44-57` | High |
| RULE-013 | Formatted table replaces the whole page and shows log text verbatim | Policy | P1 | `format-eldesalarm-log.user.js:61-97` | High |
| RULE-014 | Replace the log page with a three-column table | Policy | P1 | `format-eldesalarm-log.user.js:61-97` | High |
| RULE-015 | The formatter runs only on the Eldes gates device-log view page | Policy | P1 | `format-eldesalarm-log.user.js:7` | Medium |

## Calculation

### RULE-001: Report rows are ordered oldest first by log timestamp
**Category:** Calculation
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:105-115`
**Also cited:** format-eldesalarm-log.user.js:105-115; format-eldesalarm-log.user.js:105-115
**Plain English:** All reported events are sorted chronologically from oldest to newest by comparing their 'YYYY-MM-DD HH:MM:SS' timestamps as text. Events with the same timestamp keep the order they had in the raw log.
**Specification:**
  Given Reported events stamped 2026-12-11 17:28:38, 2026-12-11 07:11:10 and 2026-12-11 09:00:00, in that raw order (the device writes newest first, and not strictly in order)
  When  The report is built (sort call at line 59)
  Then  Rows appear as 07:11:10, 09:00:00, 17:28:38. Two events both at 2026-12-11 10:00:00 stay in their raw-log order (verified; the browser's sort keeps ties in place).
**Parameters:** Ascending order. Comparison is plain text comparison of zero-padded fixed-width timestamps, which matches true time order only while the format stays fixed-width.
**Edge cases handled:** The raw log is not strictly ordered: the fixture lists 15:48:29 before 15:49:32. That is why the script sorts.; The tie order depends on the browser's sort keeping equal items in place, which all current engines do.; During the autumn daylight-saving fall-back hour, local times repeat, so events from before and after the change mix together in the sort.
**Suspected defect:** Entries in the hour repeated when clocks go back in autumn are mis-ordered, because the sort key has no time-zone offset.
**Confidence:** High

### RULE-002: "User added" warning becomes an 'Added user' row
**Category:** Calculation
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:52-56`
**Plain English:** A device warning 'W: User <name> [<number>] added in ...' is shown as the text 'Added user "<name>"' with the bracketed number, prefixed by '+', in the phone column.
**Specification:**
  Given Entry '2026.12.11 07:11:10 W: User Test [37060000002] added in 2026.12.11 07:11:10' that did not match the gate call pattern
  When  Entries are parsed into rows
  Then  A row is created: date '2026-12-11 07:11:10', text 'Added user "Test"', phone '+37060000002'.
**Parameters:** Pattern (line 16): ^(timestamp)\sW:\sUser\s(.+)\s\[(.+)\]\sadded in.*$. Text template 'Added user "<name>"'; phone = '+' + bracket content.
**Edge cases handled:** The bracket content is not checked to be digits: '[abc 12]' produced phone '+abc 12' (verified).; Everything after 'added in' is ignored (the real log shows values like 'added in 73').; The name is greedy, so a name containing ' [' is split at the last '[...] added in'.; Other W: warnings, such as user deletions, do not match and are dropped (verified with 'W: User Test [370] deleted').; The real fixture has 2 such entries, both kept.
**Suspected defect:** No digits-only check on the bracketed number, yet it is displayed as a phone number with '+' in front.
**Confidence:** High

### RULE-003: Show log timestamps in device local time without time-zone conversion
**Category:** Calculation
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:99-103`
**Also cited:** format-eldesalarm-log.user.js:101-103; format-eldesalarm-log.user.js:99-103
**Plain English:** The date shown is the device's own timestamp with dots changed to dashes. No time-zone shift is applied, and the column is labelled as Europe/Vilnius time.
**Specification:**
  Given A log entry stamped '2026.12.11 17:28:38'
  When  The entry is formatted
  Then  The Date column shows '2026-12-11 17:28:38', the same clock time. The version before commit bea432c treated the stamp as UTC and showed '2026-12-11 19:28:38', 2 hours late in winter and 3 hours late in summer.
**Parameters:** Transformation: replace every '.' with '-'. The time part is untouched. Time-zone offset applied: none. Column label 'Date (Europe/Vilnius)' at line 86.
**Edge cases handled:** The Vilnius label is only an assertion. Nothing checks the device's clock or zone.; The displayed time has no UTC offset. When clocks go back (for example on 2026-10-25), times from 03:00 to 03:59 happen twice and cannot be told apart.; Only dots are replaced, so a stamp in any other format would never get this far, because the recognition patterns require dots.
**Confidence:** Medium — Is every gate device whose log is viewed set to Europe/Vilnius local time, with daylight saving, or can a device run on UTC or another zone? The claim that the device logs in Vilnius time is stated only in the code comment at lines 99-100, not enforced by code. / Is every gate device's clock set to Europe/Vilnius local time, following summer and winter time changes, so that the 'Date (Europe/Viln…

## Validation

### RULE-004: Raw log lines are grouped into entries of two lines, except warnings and failed authorizations
**Category:** Validation
**Priority:** P0
**Source:** `format-eldesalarm-log.user.js:28-42`
**Also cited:** format-eldesalarm-log.user.js:17-42; format-eldesalarm-log.user.js:28-42
**Plain English:** Each log entry is assumed to span exactly two lines that are glued together, except a line containing "Auth. failed" or "W:", which is a complete entry on its own; the pairing is decided by line position (odd/even), not by content.
**Specification:**
  Given Page text lines: L0 '2026.12.11 17:28:38 Opened by user:p1-1(call', L1 'R:1):+37060000001', L2 '2026.11.25 18:47:39 Auth. failed user(call):+37000000040', L3 '2026.12.11 09:00:00 Opened by user(call', L4 'R:1):+37060000003', L5 '' (trailing newline)
  When  The script groups lines into entries
  Then  Three entries result: '2026.12.11 17:28:38 Opened by user:p1-1(callR:1):+37060000001', '2026.11.25 18:47:39 Auth. failed user(call):+37000000040', '2026.12.11 09:00:00 Opened by user(callR:1):+37060000003'. Each one-line entry flips the odd/even pairing so the next two-line entry still pairs correctly.
**Parameters:** One-line markers: regex /(Auth\. failed|W:)/ matched anywhere in the line (line 17); entry size 2 lines otherwise; lines split on '\n' (line 21); loop stops at lines.length - 1, so the last line never starts an entry (line 28); joined lines are concatenated with no separator (line 41).
**Edge cases handled:** Any other one-line entry, a blank line, or a three-line entry shifts the pairing and every later two-line entry is mis-joined and lost. Verified: one unknown one-line entry after the first entry dropped both following calls; a leading blank line produced 0 rows. Assessment reports 1,400 rows falling to 18-27 on the real log.; The marker is matched anywhere in the line, including inside a user label. Verified: a call whose label is 'W:x' produced 0 rows for the whole page.; A final one-line entry (Auth. failed or W:) with no trailing newline is never read (verified); a final two-line entry without trailing newline is kept (verified).; Joining adds no space, so '(call' + 'R:1)' shows as '(callR:1)' in the Text column (asserted by test/format-eldesalarm-log.test.js:34-35).; Two consecutive one-line entries flip the parity twice and pairing stays aligned.; Real fixture: 1,383 two-line calls, 15 one-line Auth. failed, 2 one-line W: user added; all 1,400 come out.
**Suspected defect:** Entries are paired by line number, not by content (a line starting with a timestamp begins an entry). One unexpected line, or a user label containing 'W:' or 'Auth. failed', silently drops most or all later rows. | Pairing uses line-index parity, not content. A blank line in the middle of the log, a new one-line message type without 'W:', a three-line entry, or a log that starts mid-entry throws off the pairing for every line after it. The pairing stays wrong until the next one-line entry flips it back. Wrongly joined text fails both recognition patterns and is dropped with no warning, so gate events go missing from the table without any sign. | Pairing depends on line numbers (odd or even), not on what a line contains, such as whether it starts with a timestamp. One stray marker or one entry of the wrong length silently drops or garbles every later entry, with no warning to the operator. A one-line event on the last line is also dropped when the page has no trailing newline.
**Confidence:** High

### RULE-005: Gate call entries become table rows
**Category:** Validation
**Priority:** P0
**Source:** `format-eldesalarm-log.user.js:44-50`
**Plain English:** An entry that starts with a 'YYYY.MM.DD HH:MM:SS' timestamp and ends with ':+<digits>' is a gate call; it becomes a row with the timestamp, the event text in between, and the caller's phone number including the '+'.
**Specification:**
  Given Joined entry '2026.12.11 17:28:38 Opened by user:p1-1(callR:1):+37060000001'
  When  Entries are parsed into rows
  Then  A row is created: date '2026-12-11 17:28:38', text 'Opened by user:p1-1(callR:1)', phone '+37060000001'. Likewise '2026.11.25 18:47:39 Auth. failed user(call):+37000000040' becomes date '2026-11-25 18:47:39', text 'Auth. failed user(call)', phone '+37000000040'.
**Parameters:** Pattern (line 15): ^(\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2})\s(.*):(\+\d+)$. Phone = '+' then one or more digits at the very end of the entry; text = everything between timestamp and the last ':+digits' (greedy). This check runs before the user-added check.
**Edge cases handled:** Failed authorization attempts ('Auth. failed user(call)') appear in the same table as successful openings, distinguished only by their text; there is no separate status column.; Timestamp digits are not range-checked: '2026.13.45 25:61:61' would be accepted.; An entry without a trailing '+digits' phone (for example a hidden caller ID) does not qualify and is dropped.; A trailing carriage return (CRLF not normalized to LF) makes every entry fail: verified 0 rows. The script relies on the browser's innerText turning CRLF into LF.; User labels are kept verbatim in the text, for example 'b77-0-QGF705' or no label at all ('Opened by user(callR:1)').
**Confidence:** High

### RULE-006: An entry is reported only if it has a full device timestamp and ends exactly in a '+digits' phone number
**Category:** Validation
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:15-16`
**Plain English:** A rebuilt log entry is accepted only if it starts with a zero-padded 'YYYY.MM.DD HH:MM:SS' timestamp. It must then end with a colon and an international number ('+' then digits, nothing after), or be a 'W: User <name> [<number>] added in ...' warning. Anything else is left out without notice.
**Specification:**
  Given The rebuilt entry '2026.12.11 17:28:38 Opened by user:p31S-7(callR:1):+37000000001'
  When  The entry is checked against the call pattern
  Then  It becomes a row with date '2026-12-11 17:28:38', text 'Opened by user:p31S-7(callR:1)' (everything before the last ':+digits') and phone '+37000000001'. If the same entry still ends in a carriage return ('...+37000000001\r'), it is dropped.
**Parameters:** Timestamp: \d{4}.\d{2}.\d{2} \d{2}:\d{2}:\d{2}, separated by single whitespace. Call phone: '+' and one or more digits, anchored at the end of the entry. Added-user number: any text inside [ ]; the script puts '+' in front of it (line 55). Text and phone are split at the last ':+digits' because '.*' is greedy.
**Edge cases handled:** CRLF line endings: the real fixture uses CRLF. In JavaScript, '.' does not match CR and '$' needs the end of the string. So if CR survived in body.innerText, every entry would fail and the table would be empty. The legacy test comment (test/format-eldesalarm-log.test.js:10) assumes browsers turn CRLF into LF, which the HTML parser does. grep check: 0 of 15 failed-auth lines match with CR kept, 15 of 15 with CR stripped.; Numbers without '+' are dropped: local-format numbers, hidden caller ID, and events without a number.; Trailing spaces or any text after the digits drop the entry.; Timestamps that are not zero-padded or use other separators drop the entry.; Added-user number: a number stored with '+' already would show as '++...'. A local-format number would get a wrong '+' prefix.; The 'added in ...' tail is thrown away. The real device writes 'added in 73' (fixture lines 491 and 1269), not a timestamp as the legacy test assumes ('added in 2026.12.11 07:11:10', test:14). The row time is the warning's own log timestamp.; A start line with no continuation line (a truncated final entry) fails the phone check and is dropped.
**Confidence:** High

### RULE-007: Log lines must reach the parser with LF line endings
**Category:** Validation
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:19-21`
**Plain English:** The script splits the page text on line feeds only. It works only because the browser turns the device's CRLF line endings into plain line feeds; any carriage return left in the text makes every entry unrecognizable, and the table comes out empty.
**Specification:**
  Given The anonymized real device log: 2,783 lines with CRLF line endings, holding 1,400 reportable entries
  When  The script parses the text with the carriage returns removed (as the browser's innerText is said to deliver it), and then with the carriage returns kept (as in the raw .log file)
  Then  With CR removed: 1,400 rows. With CR kept: 0 rows, with no error shown. Each line keeps a trailing '\r', and neither pattern can match it: '\d+$' in the call pattern and '.*$' in the user-added pattern both fail, because '.' does not match '\r'. Both results were verified by running the script.
**Parameters:** Split character: '\n' only (line 21). Input: body.innerText of the whole page (lines 19-20). The input contract is documented only by a test comment and LF-only fixture (test/format-eldesalarm-log.test.js:10-18): 'Browsers turn the device's CRLF line endings into LF in body.innerText.'
**Edge cases handled:** CR kept (raw file read, fetch() of the .log, or a non-browser port): 0 rows, silently.; Missing trailing newline: the real log still gives 1,400 rows because its last entry is two lines long. If the last entry were a one-line 'Auth. failed' or 'W:' entry, it would be dropped, because the loop stops one line before the end (line 28).; Any other text on the page becomes log lines and can shift the two-line pairing.; A warning that wraps onto two lines (or any other unexpected entry shape) flips the pairing. In a test with a wrapped 'W:' line followed by two valid openings, the result was 0 rows: every later entry is lost until the next one-line entry, with no warning.
**Suspected defect:** Bad input causes silent, total data loss: when the input shape is off (carriage returns kept, a wrapped warning), the page shows an empty or shortened table instead of an error. The current browser path is said to be safe, but any rewrite that reads the log file directly falls into this trap.
**Confidence:** High

## Lifecycle

### RULE-008: Adding a user is the only user change reported
**Category:** Lifecycle
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:16`
**Plain English:** Of all changes to the gate's user list, the report shows only 'user added' events, with the name and number at the time the device logged them. The trailing 'added in NN' detail is discarded, and every other warning line, including any user removal or edit the device may log, produces no row.
**Specification:**
  Given The device log holds "2026.12.04 19:13:31 W: User b77-0-QGF705 [37000000004] added in 73" and another warning line "2026.12.05 08:00:00 W: <any other warning text>"
  When  The log view page is formatted
  Then  Exactly one row appears: "2026-12-04 19:13:31 | Added user "b77-0-QGF705" | +37000000004". The number 73 is not shown anywhere. The other W: line is kept as a one-line entry but matches no pattern, so it is dropped with no notice.
**Parameters:** Enrolment pattern (:16): '<timestamp> W: User <name> [<number>] added in <anything>'. The bracketed number gets a '+' prefix (:55). All 'W:' lines are forced to be one-line entries (:17). The real log has 2 enrolment lines, with suffixes 'added in 73' and 'added in 34'.
**Edge cases handled:** The test fixture (test/format-eldesalarm-log.test.js:14) models the suffix as a timestamp ('added in 2026.12.11 07:11:10'), but the real device writes a small number. The regex ignores the suffix, so both pass, and the test does not reflect the real format; The name capture is greedy: a name containing ' [' is split at the last ' ['; A bracketed number that already has a '+' would be shown as '++...'; The Phone column on these rows is the enrolled user's number, not a caller's; No row is produced for removals, edits or permission changes, whatever text the device uses for them
**Confidence:** Medium — What does the number after 'added in' mean on the Eldes gate controller (memory slot, the slot of the user who added them, or something else)? Does the device log user removals or edits, and should the report show them?

### RULE-009: Line-pairing phase is set by the first line and never resynchronised
**Category:** Lifecycle
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:25-35`
**Also cited:** format-eldesalarm-log.user.js:29-39
**Plain English:** The joiner assumes line 1 starts an entry. After that it only flips its odd/even phase when it meets a one-line entry, and it never checks that a pair really starts with a timestamp. So one misplaced line puts it out of step for the rest of the log, and every two-line entry after that point is silently lost.
**Specification:**
  Given A log whose first line is a stray continuation: ["R:1):+37000000001", "2026.12.11 17:25:14 Opened by user:p31S-7(call", "R:1):+37000000001", "2026.11.25 18:47:39 Auth. failed user(call):+37000000040", "2026.11.25 18:40:00 Opened by user:b8-5-MTQ013(call", "R:1):+37000000003", ""]
  When  The log view page is formatted
  Then  The joiner glues across entry boundaries ('R:1):+37000000001' + '2026.12.11 17:25:14 Opened by…', then 'R:1):+37000000001' + the Auth line), so neither opening becomes a row. The one-line Auth entry is kept and flips the phase, but alignment stays off. The last continuation is glued to the empty line and dropped. Result: 1 row (the denied call) instead of 3, and no warning.
**Parameters:** Initial state skipIndex=false, so pairs start on line indexes 0, 2, 4, …. The phase flips on every line matching /(Auth\.failed|W:)/ (:17, :29-31). The loop stops at index lines.length-2 (:28), so it expects a trailing newline. The initial checkValue=1 (:26) is never read.
**Edge cases handled:** The same permanent loss follows a blank line, a three-line entry, or any one-line entry type not in the :17 list. The prior assessment measured 1,400 rows dropping to 18-27 on the real fixture; A user label containing 'W:' or 'Auth. failed' flips the phase wrongly (1,400 rows to 17); Without a trailing newline, a one-line entry on the final line is never examined and is lost. The device writes newest first, so this is the oldest record; If the log ends halfway through an entry, the last start line is glued to the empty string and dropped; A flip is correct only if the joiner was already in step; flips never repair a misalignment; Nothing in the output reports how many raw entries were skipped
**Suspected defect:** Entry boundaries are found by line-number parity, not by content (a line beginning with a timestamp). Once out of step, the joiner never recovers. Combined with the loop bound at :28, the final one-line entry is lost when there is no trailing newline. | No completeness guard: the script never compares lines consumed with rows produced. One unexpected line silently hides most of the history, which defeats the purpose of an access report. The rewrite should split entries on the leading timestamp instead of on line parity, and report lines it could not parse.
**Confidence:** Medium — Can the device log view begin or end in the middle of an entry (for example a rotated or paged log via view/<n>.html)? Should the rewrite start a new entry at every line that begins with a timestamp? / Which event types can the Eldes gate device write to this log (for example SMS commands, schedule openings, power or GSM warnings)? Can any of them be a single line without 'W:' or 'Auth. failed',…

## Policy

### RULE-010: Denied gate calls appear in the report, marked only by their text
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:15-17`
**Also cited:** format-eldesalarm-log.user.js:15-17; format-eldesalarm-log.user.js:15-17
**Plain English:** A failed (denied) gate-call authorization is listed as an ordinary report row beside successful gate openings; the only thing that tells the reader the gate stayed shut is the words "Auth. failed" in the Text column.
**Specification:**
  Given The device log holds the one-line entry "2026.11.25 18:47:39 Auth. failed user(call):+37000000040" and the two-line entry "2026.11.25 18:50:02 Opened by user:b8-5-MTQ013(call" / "R:1):+37000000003"
  When  The log view page is formatted
  Then  Both become rows of the same shape: "2026-11-25 18:47:39 | Auth. failed user(call) | +37000000040" and "2026-11-25 18:50:02 | Opened by user:b8-5-MTQ013(callR:1) | +37000000003". There is no Outcome/Status column; granted versus denied is carried only inside the Text.
**Parameters:** Call pattern (:15) accepts any line that starts with a 'YYYY.MM.DD HH:MM:SS' timestamp and ends in ':+<digits>', so it is a catch-all, not a 'gate opened' check. One-line exception list (:17) = lines containing 'Auth. failed' or 'W:'. Outcome texts in the anonymized real log (repo-root test/fixtures/gate.log): 'Opened by user:<label>(call R:1)' 1,282 entries; 'Opened by user(call R:1)' with no label 101; 'Auth. failed user(call):+<phone>' 15, and all 15 match the call pattern. All openings use relay R:1.
**Edge cases handled:** Failed attempts come in bursts and each becomes its own row: the fixture has 5 denied calls from one number between 23:10:53 and 23:13:24; Denied rows carry no relay ('R:1') text; opened rows do; Openings by an unlabelled caller show as 'Opened by user(callR:1)' with no name, so only the phone identifies them; Any other timestamped one-line entry ending in ':+digits' would also be listed as if it were a call; A two-line entry type not named in the :17 exception list breaks line pairing (see the pairing-phase rule); A caller number logged without a leading '+' is not listed at all; If a device ever drove a second relay (R:2), the report would not separate the gates except inside the Text
**Confidence:** High

### RULE-011: Installed copies update only from the master-branch file when its version number rises
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:3-9`
**Also cited:** format-eldesalarm-log.user.js:4-9; format-eldesalarm-log.user.js:2-9
**Plain English:** Users get new behavior only when the script published on the GitHub master branch has a higher @version than the copy they installed. The current release is 0.0.6.
**Specification:**
  Given A user installed version 0.0.5, which showed log times 2 hours late, from the master-branch raw URL
  When  The master-branch file is republished as 0.0.6 with the time fix (commit bea432c, 2026-12-11)
  Then  Tampermonkey's update check fetches the file from @updateURL / @downloadURL and installs it, because 0.0.6 is higher than 0.0.5. Had the version stayed at 0.0.5, the user would keep seeing the wrong times.
**Parameters:** @version 0.0.6 (line 4). @namespace https://github.com/pirminis/format-eldesalarm-log (line 3). @name 'Format eldesalarm log' (line 2). @updateURL and @downloadURL are both https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js (lines 8-9). Install route: README.md:4-7 (install Tampermonkey, open the master-branch file on GitHub, click Raw).
**Edge cases handled:** Git history shows behavior changes shipped without a version bump. Three changes made on 2025-09-02 (line-join fix 372e475, 'Added user' output 6c49ff8, Vilnius-time change 106a94b) left @version unchanged, and a separate commit, bd3bb90, raised it from 0.0.4 to 0.0.5 to release them.; Changing @name or @namespace probably makes Tampermonkey treat the script as a different one, so existing installs would not update. This is Tampermonkey behavior and is not visible in the code.; Renaming the master branch, or moving or renaming the repository, breaks updates for every installed copy.
**Confidence:** Medium — Will the rewrite still ship as a Tampermonkey userscript from the master branch of github.com/pirminis/format-eldesalarm-log? If so, must it keep the same @name and @namespace and a @version above 0.0.6, so that existing installs pick it up automatically? / Should the rewrite keep auto-updating from the master branch raw file? Is raising @version a required step of every release? / Will the moder…

### RULE-012: Which log events appear in the access report
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:44-57`
**Also cited:** format-eldesalarm-log.user.js:44-57; format-eldesalarm-log.user.js:44-57
**Plain English:** Only two kinds of rebuilt entries are reported: gate-access attempts that end in a '+phone' number (successful opens and failed authentications alike), and 'W: User ... added' events. Everything else is silently left out.
**Specification:**
  Given Rebuilt entries '2026.12.11 15:00:00 Auth. failed user(call):+37000000010', '2026.12.11 07:11:10 W: User Test [37060000002] added in 2026.12.11 07:11:10' and '2026.12.11 11:00:00 W: User x [3703] deleted in 2026'
  When  Each entry is classified
  Then  The first becomes a row (2026-12-11 15:00:00 | 'Auth. failed user(call)' | +37000000010). The second becomes a row (2026-12-11 07:11:10 | 'Added user "Test"' | +37060000002). The third produces no row.
**Parameters:** Access-event pattern (line 15): ^YYYY.MM.DD HH:MM:SS <text>:<+digits>$. Text is everything up to the last ':+digits'. User-added pattern (line 16): ^<timestamp> W: User <name> [<number>] added in ...$. A '+' is always put in front of the bracketed number. The access pattern is tried first.
**Edge cases handled:** Successful opens and failed authentications go into the same table. The outcome shows only inside the Text column ('Opened by user...' vs 'Auth. failed...'); there is no separate status column.; An access entry with no '+digits' at the end (for example a hidden caller ID) is dropped (verified).; A bracketed number that already has '+' becomes '++3701' (verified).; The row uses the timestamp at the start of the log line; the 'added in ...' time is ignored.; Only the 'added' user event is recognized. Any other 'W:' user event (deleted, changed and so on) is dropped without notice.; If carriage returns are left in the text, the end-of-line anchors fail and zero rows result (verified). The script relies on the browser turning CRLF into LF in innerText.; Phone numbers containing spaces or dashes do not match and are dropped.
**Suspected defect:** Silent loss: a reader cannot tell whether the table is the complete audit trail of gate activity.
**Confidence:** High

### RULE-013: Formatted table replaces the whole page and shows log text verbatim
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:61-97`
**Plain English:** The page's raw log is always replaced by a three-column table (date, text, phone), and each value is inserted as-is into the page's HTML without escaping.
**Specification:**
  Given A gate call whose user label is '<b>x</b>' (entry '2026.12.11 17:28:38 Opened by user:<b>x</b>(call' / 'R:1):+37060000001')
  When  The table is rendered
  Then  The Text cell receives the markup '<b>x</b>' unchanged (verified), so the browser renders it as bold 'x' instead of the literal text, and the raw log is no longer visible on the page.
**Parameters:** Columns: 'Date (Europe/Vilnius)', 'Text', 'Phone number'; output assigned to body.innerHTML (line 97); styling monospace, 1px solid black borders, padding 3px 8px (display only).
**Edge cases handled:** Replacement happens even when zero rows were recognized, leaving an empty table and hiding the raw log with no warning.; A label like '<img src=x onerror=...>' would run script in the admin's logged-in portal session (stored XSS, CWE-79); innerText even undoes the portal's own escaping.; A label containing '<!--', '<style>' or '</td><tr>' can hide or forge rows (HTML injection).
**Suspected defect:** No HTML escaping of log values (stored XSS / HTML injection), and the original log is destroyed even when the script recognized nothing.
**Confidence:** High

### RULE-014: Replace the log page with a three-column table
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:61-97`
**Also cited:** format-eldesalarm-log.user.js:61-97
**Plain English:** The whole page body is replaced by one table with the columns 'Date (Europe/Vilnius)', 'Text' and 'Phone number', with one row per recognized entry in sorted order.
**Specification:**
  Given Three recognized, sorted entries
  When  The page is rendered
  Then  The page shows only a table with the header row 'Date (Europe/Vilnius) | Text | Phone number' and three data rows, in monospace font, with 1px solid black collapsed borders and 3px 8px cell padding. The raw log text is no longer visible.
**Parameters:** Column headers at lines 86-88. Style: font-family monospace, border 1px solid black, padding 3px 8px, border-collapse collapse (lines 72-81).
**Edge cases handled:** If no entry is recognized, the page shows an empty table with headers only. This includes an error page that happens to match the URL; its text is wiped.; There is no row count, total, paging or filtering.; Dropped entries are not mentioned on the page.
**Suspected defect:** Values are put into innerHTML with no HTML escaping. The input is read through innerText, which decodes entities, so markup in a user name ('Opened by user:<name>(call' or 'W: User <name> [...]') is read as live HTML on gates.eldesalarms.com. For example, a name like <img src=x onerror=...> would run script in the operator's logged-in session. A plain '<' or '&' would garble the row. | Values go into the HTML without escaping (lines 64-66). A user name such as '<b>x</b>' in a 'W: User ... added' line is rendered as markup (verified). A crafted user name could therefore inject script into the operator's logged-in Eldes gates session. The report also gives no count or warning for dropped entries.
**Confidence:** High

### RULE-015: The formatter runs only on the Eldes gates device-log view page
**Category:** Policy
**Priority:** P1
**Source:** `format-eldesalarm-log.user.js:7`
**Also cited:** format-eldesalarm-log.user.js:7; format-eldesalarm-log.user.js:7
**Plain English:** The script only activates on the English-language Eldes gates portal page that views a device log file whose name ends in '_device.log'.
**Specification:**
  Given The URLs https://gates.eldesalarms.com/en/gatesconfig/settings/getlog/ajax/1/device_id/12345/filename/12345_device.log/view/1.html and the same path under /lt/ instead of /en/
  When  The operator opens each page with the userscript manager enabled
  Then  The /en/ page is formatted. The /lt/ page, and any log file not ending in '_device.log', is left as raw text.
**Parameters:** Match pattern: https://gates.eldesalarms.com/en/gatesconfig/settings/getlog/ajax/*/device_id/*/filename/*_device.log/view/*.html
**Edge cases handled:** Other portal languages (the path segment after the domain) are not covered.; Other log file types on the same portal are not formatted.
**Confidence:** Medium — Do operators ever open the gate log in a language other than English, or view log files whose names do not end in '_device.log', and should those be formatted too? / Do operators ever view gate logs in a non-English portal language, or open other log files (names not ending in '_device.log'), that should also be formatted? / Should the formatter also run on other portal languages (for example /lt…

## Rules requiring SME confirmation

- **RULE-003** (Medium): Is every gate device whose log is viewed set to Europe/Vilnius local time, with daylight saving, or can a device run on UTC or another zone? The claim that the device logs in Vilnius time is stated only in the code comment at lines 99-100, not enforced by code. / Is every gate device's clock set to Europe/Vilnius local time, following summer and winter time changes, so that the 'Date (Europe/Viln…
- **RULE-008** (Medium): What does the number after 'added in' mean on the Eldes gate controller (memory slot, the slot of the user who added them, or something else)? Does the device log user removals or edits, and should the report show them?
- **RULE-009** (Medium): Can the device log view begin or end in the middle of an entry (for example a rotated or paged log via view/<n>.html)? Should the rewrite start a new entry at every line that begins with a timestamp? / Which event types can the Eldes gate device write to this log (for example SMS commands, schedule openings, power or GSM warnings)? Can any of them be a single line without 'W:' or 'Auth. failed',…
- **RULE-011** (Medium): Will the rewrite still ship as a Tampermonkey userscript from the master branch of github.com/pirminis/format-eldesalarm-log? If so, must it keep the same @name and @namespace and a @version above 0.0.6, so that existing installs pick it up automatically? / Should the rewrite keep auto-updating from the master branch raw file? Is raising @version a required step of every release? / Will the moder…
- **RULE-015** (Medium): Do operators ever open the gate log in a language other than English, or view log files whose names do not end in '_device.log', and should those be formatted too? / Do operators ever view gate logs in a non-English portal language, or open other log files (names not ending in '_device.log'), that should also be formatted? / Should the formatter also run on other portal languages (for example /lt…

## Rules folded into another

These rules described the same behavior as another rule in a different place, so they were merged into it (the kept rule lists their locations under "Also cited"):

- Event time is shown as logged by the device, labeled Europe/Vilnius (format-eldesalarm-log.user.js:101-103) into Show log timestamps in device local time without time-zone conversion
- Timestamps are shown as the device logged them, labelled Europe/Vilnius (format-eldesalarm-log.user.js:99-103) into Show log timestamps in device local time without time-zone conversion
- Rows are listed oldest first by timestamp (format-eldesalarm-log.user.js:105-115) into Report rows are ordered oldest first by log timestamp
- Sort table rows oldest first (format-eldesalarm-log.user.js:105-115) into Report rows are ordered oldest first by log timestamp
- Rejoin wrapped log entries into whole records (format-eldesalarm-log.user.js:17-42) into Raw log lines are grouped into entries of two lines, except warnings and failed authorizations
- Rebuild log entries from wrapped lines by line-parity pairing (format-eldesalarm-log.user.js:28-42) into Raw log lines are grouped into entries of two lines, except warnings and failed authorizations
- One unexpected single-line event hides every older call from the report (format-eldesalarm-log.user.js:29-39) into Line-pairing phase is set by the first line and never resynchronised
- The raw log page is replaced by a three-column access table (format-eldesalarm-log.user.js:61-97) into Replace the log page with a three-column table
- Format only English device-log view pages on the Eldes gates portal (format-eldesalarm-log.user.js:7) into The formatter runs only on the Eldes gates device-log view page
- Formatter runs only on the English device-log view page (format-eldesalarm-log.user.js:7) into The formatter runs only on the Eldes gates device-log view page
- Installed copies update from the GitHub master branch when the version number rises (format-eldesalarm-log.user.js:4-9) into Installed copies update only from the master-branch file when its version number rises
- Installed copies update only when a higher version is published on master (format-eldesalarm-log.user.js:2-9) into Installed copies update only from the master-branch file when its version number rises
- Denied call attempts are listed in the report next to gate openings (format-eldesalarm-log.user.js:15-17) into Denied gate calls appear in the report, marked only by their text
- Failed gate-call authorizations are listed in the report as rows (format-eldesalarm-log.user.js:15-17) into Denied gate calls appear in the report, marked only by their text
- Entries the script does not recognize are dropped without notice (format-eldesalarm-log.user.js:44-57) into Which log events appear in the access report
- Show only gate-call and user-added entries, and extract date, text and phone (format-eldesalarm-log.user.js:44-57) into Which log events appear in the access report
