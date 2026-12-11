# Data Objects — format-eldesalarm-log

## Userscript metadata header (==UserScript== block)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:1`

| Field | Type | Note |
|---|---|---|
| @name | string | 'Format eldesalarm log' (:2) |
| @namespace | string (URL) | GitHub repository URL (:3) |
| @version | string (dotted version) | '0.0.6' (:4). This is the only value that decides whether installed copies update. Tampermonkey does the comparison, not this code; that manager behavior is no… |
| @description | string | 'Automatically format and sort an eldesalarm log' (:5) |
| @author | string | (:6) |
| @match | string (URL glob) | https://gates.eldesalarms.com/en/gatesconfig/settings/getlog/ajax/*/device_id/*/filename/*_device.log/view/*.html (:7). This is the only page the script runs o… |
| @updateURL | string (URL) | Raw file on the master branch on GitHub (:8) |
| @downloadURL | string (URL) | Same URL as @updateURL (:9) |
| @grant / @run-at | absent | Not declared anywhere in :1-10, so manager defaults apply (not verified here). |

Used by: The formatter runs only on the Eldes gates device-log view page, Installed copies update only from the master-branch file when its version numbe…

## Raw device log line (page body text)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:19`

| Field | Type | Note |
|---|---|---|
| body | HTMLElement | The first <body> element (:19). It is both the input source (:20) and the output sink (:97). |
| text | string | body.innerText, the whole log as rendered text (:20) |
| lines | string[] | text.split("\n") (:21). It splits on LF only, so a CR left over from CRLF stays at the end of each line. |
| line.timestamp | string 'YYYY.MM.DD HH:MM:SS' | The first 19 characters of a line. The only check is the regexes at :15 and :16. The time zone is not recorded in the log. |
| line.message (first physical line) | string | Seen shapes: 'Opened by user:<label>(call' (gate call that continues on the next line), 'Auth. failed user(call):+<digits>' (one line), 'W: User <name> [<digit… |
| line.continuation (second physical line) | string 'R:1):+<digits>' | The tail of a gate-call event (fixture line 2). Nothing in the code or docs says what 'R:1' means. It appears to be relay/output 1 (inferred). |
| line terminator | CRLF on device / LF expected | The fixture has CRLF. Only the test comment (test/format-eldesalarm-log.test.js:10) claims the browser turns CRLF into LF in innerText; this was not verified i… |

Used by: Log lines must reach the parser with LF line endings, Raw log lines are grouped into entries of two lines, except warnings and failed…, Line-pairing phase is set by the first line and never resynchronised, An entry is reported only if it has a full device timestamp and ends exactly in…, Show log timestamps in device local time without time-zone conversion, Formatted table replaces the whole page and shows log text verbatim

## Line-pairing state (loop-local)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:25`

| Field | Type | Note |
|---|---|---|
| i | number | Absolute physical line index, running 0..lines.length-2 (:28). The last array element is never checked as a one-line entry. An in-memory run showed a final 'W:… |
| skipLineJoinPattern | RegExp /(Auth\. failed/W:)/ | Unanchored (:17). Any line that contains 'W:' or 'Auth. failed' anywhere counts as a complete one-line entry. |
| skipIndex | boolean | Starts false (:25). It flips each time a one-line entry is seen (:31). |
| checkValue | number (0/1) | skipIndex ? 0 : 1 (:35). A line whose i % 2 == checkValue is skipped as a presumed second half (:37-39). The phase depends only on the absolute index parity an… |

Used by: Raw log lines are grouped into entries of two lines, except warnings and failed…, Line-pairing phase is set by the first line and never resynchronised

## Normalized log entry (normalizedLines element)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:22`

| Field | Type | Note |
|---|---|---|
| entry | string | Either a one-line entry pushed as-is (:30) or lines[i] + lines[i+1] joined with no separator (:41). The join produces text such as '...(callR:1):+<digits>'. |
| position | number (array index) | Device-log order (newest first in the fixture). Because the sort is stable, equal timestamps keep this order. |

Used by: Raw log lines are grouped into entries of two lines, except warnings and failed…, Line-pairing phase is set by the first line and never resynchronised, Which log events appear in the access report, An entry is reported only if it has a full device timestamp and ends exactly in…, Gate call entries become table rows, "User added" warning becomes an 'Added user' row, Denied gate calls appear in the report, marked only by their text, Adding a user is the only user change reported

## Gate call event (callPattern match)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:15`

| Field | Type | Note |
|---|---|---|
| match[1] timestamp | string 'YYYY.MM.DD HH:MM:SS' | Anchored at the start of the line and followed by exactly one whitespace character. |
| match[2] text | string | Greedy (.*): everything up to the last ':' before the final '+digits'. Examples: 'Opened by user:p1-1(callR:1)' and 'Auth. failed user(call)' (both confirmed i… |
| match[3] phone | string '+\d+' | Must end the entry exactly ('$' with no m flag). |

Used by: Gate call entries become table rows, Which log events appear in the access report, An entry is reported only if it has a full device timestamp and ends exactly in…, Denied gate calls appear in the report, marked only by their text, Log lines must reach the parser with LF line endings, Show log timestamps in device local time without time-zone conversion

## User-added warning event (userAddedPattern match)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:16`

| Field | Type | Note |
|---|---|---|
| match[1] timestamp | string 'YYYY.MM.DD HH:MM:SS' | Same shape as the gate-call timestamp |
| match[2] userName | string | Greedy (.+) between 'W: User ' and ' [' |
| match[3] phoneDigits | string | (.+) inside [...]. It is not checked to be digits. A '+' is added in front at :55. |
| trailing 'added in ...' | string (ignored) | Not captured. The real log has small integers ('added in 73', fixture:491), while the test uses a timestamp (test:14). Its meaning is unknown; it may be a memo… |

Used by: "User added" warning becomes an 'Added user' row, Which log events appear in the access report, Adding a user is the only user change reported, Show log timestamps in device local time without time-zone conversion

## Report row (linesForSorting element)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:48`

| Field | Type | Note |
|---|---|---|
| date | string 'YYYY-MM-DD HH:MM:SS' | formatDate only swaps dots for dashes (:101-103). There is no Date object and no time-zone conversion. The 'device logs in Europe/Vilnius' claim is supported o… |
| text | string | For a gate call, match[2] verbatim (:48). For a user add, 'Added user "<name>"' (:55). It is not HTML-escaped. |
| phone | string | For a gate call, '+digits' from the log (:48). For a user add, '+' plus the bracket content (:55). |

Used by: Show log timestamps in device local time without time-zone conversion, Gate call entries become table rows, "User added" warning becomes an 'Added user' row, Which log events appear in the access report, Report rows are ordered oldest first by log timestamp, Denied gate calls appear in the report, marked only by their text, Adding a user is the only user change reported, Replace the log page with a three-column table, Formatted table replaces the whole page and shows log text verbatim

## Rendered access report (HTML table written to the page)
Source: `legacy/format-eldesalarm-log/format-eldesalarm-log.user.js:71`

| Field | Type | Note |
|---|---|---|
| content | string (HTML) | One <tr> with three <td> cells (date, text, phone) per report row (:24, :61-69). Values are inserted raw. In an in-memory run, a label containing '<b>x</b>' re… |
| style | string (CSS) | Collapsed borders, monospace font, 1px black border, 3px 8px padding (:72-81) |
| thead columns | string[3] | 'Date (Europe/Vilnius)', 'Text', 'Phone number' (:86-88). The time-zone label is a hard-coded literal, not taken from the data or device settings. |
| body.innerHTML | string (sink) | The whole body is replaced with the output (:97), so the original log text is no longer shown. There is no zero-row guard: an empty table still replaces the lo… |

Used by: Replace the log page with a three-column table, Formatted table replaces the whole page and shows log text verbatim, Show log timestamps in device local time without time-zone conversion, Gate call entries become table rows, "User added" warning becomes an 'Added user' row

## Test raw log fixture (RAW_LOG)
Source: `legacy/format-eldesalarm-log/test/format-eldesalarm-log.test.js:11`

| Field | Type | Note |
|---|---|---|
| RAW_LOG | string | Six lines joined with '\n' (:11-18): two two-line gate calls, one 'W: User ... added in ...' warning between them, and a trailing empty line. The phone numbers… |
| SCRIPT_PATH | string (path) | Points to the sibling user.js at the folder root (:8). |

Used by: Log lines must reach the parser with LF line endings, Raw log lines are grouped into entries of two lines, except warnings and failed…, Gate call entries become table rows, "User added" warning becomes an 'Added user' row, Report rows are ordered oldest first by log timestamp, Show log timestamps in device local time without time-zone conversion

## Test DOM stub (fake body, document, window)
Source: `legacy/format-eldesalarm-log/test/format-eldesalarm-log.test.js:21`

| Field | Type | Note |
|---|---|---|
| body.innerText | string | Set to RAW_LOG, which is LF-only (:21) |
| body.innerHTML | string | Written by the script and read back by the test (:21, :27) |
| document.getElementsByTagName | function () => [body] | Ignores the tag name (:22) |
| window | object {} | Passed in as _global. The script never uses _global (:12, :116). |
| execution | new Function('document','window', script) | Runs the whole script source with the stubs (:25) |

Used by: Log lines must reach the parser with LF line endings, Replace the log page with a three-column table, Formatted table replaces the whole page and shows log text verbatim

## Rendered row tuple (test assertion record)
Source: `legacy/format-eldesalarm-log/test/format-eldesalarm-log.test.js:27`

| Field | Type | Note |
|---|---|---|
| date | string | First <td>, taken from innerHTML with a non-greedy regex (:27-28) |
| text | string | Second <td> |
| phone | string | Third <td>. All three are compared with deepEqual at :32-36. The <th> header row, including the 'Europe/Vilnius' label, is never asserted. |

Used by: Show log timestamps in device local time without time-zone conversion, Gate call entries become table rows, "User added" warning becomes an 'Added user' row, Report rows are ordered oldest first by log timestamp, Formatted table replaces the whole page and shows log text verbatim
