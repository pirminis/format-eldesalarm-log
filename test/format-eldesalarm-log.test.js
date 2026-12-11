'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const SCRIPT_PATH = path.join(__dirname, '..', 'format-eldesalarm-log.user.js');
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

const NO_ENTRIES_MESSAGE = 'Format eldesalarm log: no log entries were recognized on this page.';

const HEADERS = ['Date (Europe/Vilnius)', 'Text', 'Phone number'];

const STYLE_RULES = 'table { border-collapse: collapse; } table, th, td { font-family: monospace; border: 1px solid black; padding: 3px 8px; }';

const ALLOWED_TAGS = new Set(['style', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'svg', 'path', 'line', 'span', 'details', 'summary', 'ul', 'li']);

const ENTRY_START = /^\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2}(\s|$)/;

// Anonymized real device logs, and the rows version 0.0.6 printed for them.
const FIXTURES = [
  { log: 'gate.log', rows: 'gate.rows.json', count: 1400 },
  { log: 'gate-large.log', rows: 'gate-large.rows.json', count: 2957 }
];

// Browsers turn the device's CRLF line endings into LF in body.innerText.
const RAW_LOG = [
  '2026.12.11 17:28:38 Opened by user:p1-1(call',
  'R:1):+37060000001',
  '2026.12.11 07:11:10 W: User Test [37060000002] added in 2026.12.11 07:11:10',
  '2026.12.11 09:00:00 Opened by user:b2-3-ABC123(call',
  'R:1):+37060000003',
  ''
].join('\n');

function renderPage(rawLog) {
  const body = { innerText: rawLog, innerHTML: '' };
  const document = { getElementsByTagName: () => [body] };
  const script = fs.readFileSync(SCRIPT_PATH, 'utf8');

  new Function('document', 'window', script)(document, {});

  return body.innerHTML;
}

function rowsOf(html) {
  return [...html.matchAll(/<tr>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>/g)]
    .map(([, date, text, phone]) => [date, text, phone]);
}

function formatLog(rawLog) {
  return rowsOf(renderPage(rawLog));
}

function tagsOf(html) {
  return [...html.matchAll(/<\/?([a-zA-Z][\w-]*)/g)].map(([, tag]) => tag.toLowerCase());
}

// Tests check the unreadable-lines notice through the text a person reads, not through its markup.
function visibleTextOf(html) {
  return html
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

test('shows each entry at the time the device logged it, oldest first', () => {
  assert.deepEqual(formatLog(RAW_LOG), [
    ['2026-12-11 07:11:10', 'Added user "Test"', '+37060000002'],
    ['2026-12-11 09:00:00', 'Opened by user:b2-3-ABC123(callR:1)', '+37060000003'],
    ['2026-12-11 17:28:38', 'Opened by user:p1-1(callR:1)', '+37060000001']
  ]);
});

for (const { log, rows, count } of FIXTURES) {
  test(`${log} gives exactly the ${count} rows version 0.0.6 gave`, () => {
    const rawLog = fs.readFileSync(path.join(FIXTURES_DIR, log), 'utf8').replace(/\r\n/g, '\n');
    const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, rows), 'utf8'));

    const actual = formatLog(rawLog);

    assert.equal(actual.length, count);

    assert.deepEqual(actual, expected);
  });
}

for (const { log, rows, count } of FIXTURES) {
  test(`${log} with its CRLF line endings kept gives exactly the ${count} rows version 0.0.6 gave (RULE-007)`, () => {
    const rawLog = fs.readFileSync(path.join(FIXTURES_DIR, log), 'utf8');
    const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, rows), 'utf8'));

    assert.match(rawLog, /\r\n/);

    const html = renderPage(rawLog);
    const actual = rowsOf(html);

    assert.equal(actual.length, count);

    assert.deepEqual(actual, expected);

    assert.doesNotMatch(html, /could not be read/);
  });
}

test('gate.log with a blank, a stray and an unknown line added keeps every row and reports the 2 unreadable lines (RULE-009, RULE-012)', () => {
  const lines = fs.readFileSync(path.join(FIXTURES_DIR, 'gate.log'), 'utf8').replace(/\r\n/g, '\n').split('\n');
  const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'gate.rows.json'), 'utf8'));

  const html = renderPage([
    ...lines.slice(0, 2),
    '',
    'R:1):+37000000099',
    ...lines.slice(2, 4),
    '2026.12.11 17:26:00 Some new event',
    ...lines.slice(4)
  ].join('\n'));

  const text = visibleTextOf(html);

  assert.deepEqual(rowsOf(html), expected);

  assert.ok(text.includes('2 log lines could not be read.'));

  assert.ok(text.indexOf('2 log lines could not be read.') < text.indexOf(HEADERS[0]), 'the notice is not above the table');

  assert.ok(text.includes('R:1):+37000000099'));

  assert.ok(text.includes('2026.12.11 17:26:00 Some new event'));

  assert.ok(text.indexOf('R:1):+37000000099') < text.indexOf('2026.12.11 17:26:00 Some new event'), 'unreadable lines are not in page order');
});

test('keeps every row and lists every inserted line in page order, wherever stray lines land (RULE-004, RULE-009, RULE-012)', () => {
  const lines = fs.readFileSync(path.join(FIXTURES_DIR, 'gate.log'), 'utf8').replace(/\r\n/g, '\n').trimEnd().split('\n');
  const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'gate.rows.json'), 'utf8'));
  const entryStarts = [...lines.keys(), lines.length].filter((index) => index === lines.length || ENTRY_START.test(lines[index]));
  let seed = 20261211;

  // A fixed-seed generator, so every run tests the same placements.
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;

    return seed / 2147483648;
  };

  for (let run = 0; run < 200; run++) {
    const insertions = new Map();
    const strayCount = 1 + Math.floor(random() * 3);

    // Stray lines may land anywhere, even between a call's two lines; an unknown entry only between entries.
    for (let stray = 0; stray < strayCount; stray++) {
      insertions.set(Math.floor(random() * (lines.length + 1)), `stray ${run}-${stray}`);
    }

    insertions.set(entryStarts[Math.floor(random() * entryStarts.length)] - 0.5, `2026.12.11 17:26:00 Unknown event ${run}`);

    const positions = [...insertions.keys()].sort((a, b) => a - b);
    const inserted = positions.map((position) => insertions.get(position));
    const page = [];

    lines.forEach((line, index) => {
      positions.filter((position) => Math.ceil(position) === index).forEach((position) => page.push(insertions.get(position)));

      page.push(line);
    });

    positions.filter((position) => Math.ceil(position) >= lines.length).forEach((position) => page.push(insertions.get(position)));

    const html = renderPage(`${page.join('\n')}\n`);
    const text = visibleTextOf(html);
    const offsets = inserted.map((line) => text.indexOf(line));

    assert.deepEqual(rowsOf(html), expected, `run ${run} lost or changed a row`);

    assert.ok(text.includes(`${inserted.length} log lines could not be read.`), `run ${run} miscounted`);

    assert.ok(offsets.every((offset, index) => offset > 0 && (index === 0 || offset > offsets[index - 1])), `run ${run} listed the lines out of order`);
  }
});

test('keeps the table header and style unchanged', () => {
  const html = renderPage(RAW_LOG);

  const headers = [...html.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map(([, cell]) => cell);
  const style = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/);

  assert.deepEqual(headers, HEADERS);

  assert.ok(style, 'the page has no <style> element');

  assert.equal(style[1].replace(/\s+/g, ' ').trim(), STYLE_RULES);
});

test('shows markup in a user label as text', () => {
  const html = renderPage([
    '2026.12.11 17:28:38 Opened by user:<img src=x onerror=alert(1)>(call',
    'R:1):+37000000001',
    ''
  ].join('\n'));

  assert.deepEqual(rowsOf(html), [
    ['2026-12-11 17:28:38', 'Opened by user:&lt;img src=x onerror=alert(1)&gt;(callR:1)', '+37000000001']
  ]);

  assert.doesNotMatch(html, /<img/i);
});

test('creates no element from hostile markup in any free-text part of the log', () => {
  const html = renderPage([
    '2026.12.11 17:28:38 Opened by user:<img src=x onerror=alert(1)></td><tr><script>alert(2)</script>(call',
    'R:1):+37000000001',
    '2026.12.11 07:11:10 W: User <b>x</b><script>alert(3)</script> [<img src=x onerror=alert(4)>] added in 1',
    ''
  ].join('\n'));

  assert.equal(rowsOf(html).length, 2);

  assert.deepEqual(tagsOf(html).filter((tag) => !ALLOWED_TAGS.has(tag)), []);
});

test('shows an ampersand in a user label as &amp;', () => {
  assert.deepEqual(formatLog('2026.12.11 17:28:38 Opened by user:R&D(call\nR:1):+37000000001\n'), [
    ['2026-12-11 17:28:38', 'Opened by user:R&amp;D(callR:1)', '+37000000001']
  ]);
});

test('a page with no log entry shows only a red alert saying so', () => {
  const html = renderPage('Session expired. Please sign in again.\n');

  assert.ok(html.includes(NO_ENTRIES_MESSAGE));

  assert.match(html, /role="alert"/);

  assert.match(html, /background: #B91C1C; color: #FFFFFF; border: 2px solid #B91C1C/);

  assert.match(html, /<svg\b[^>]*aria-hidden="true"/);

  assert.doesNotMatch(html, /<table/i);

  assert.doesNotMatch(html, /Session expired/);
});

test('reads a call whose user label contains W: or Auth. failed like any other call (RULE-004)', () => {
  assert.deepEqual(formatLog([
    '2026.12.11 17:28:38 Opened by user:W:(call',
    'R:1):+37000000001',
    '2026.12.11 17:30:00 Opened by user:Auth. failed(call',
    'R:1):+37000000002',
    '2026.12.11 17:32:00 Opened by user:p1-1(call',
    'R:1):+37000000003',
    '2026.12.11 17:34:00 Opened by user:W: x(call',
    'R:1):+37000000004',
    ''
  ].join('\n')), [
    ['2026-12-11 17:28:38', 'Opened by user:W:(callR:1)', '+37000000001'],
    ['2026-12-11 17:30:00', 'Opened by user:Auth. failed(callR:1)', '+37000000002'],
    ['2026-12-11 17:32:00', 'Opened by user:p1-1(callR:1)', '+37000000003'],
    ['2026-12-11 17:34:00', 'Opened by user:W: x(callR:1)', '+37000000004']
  ]);
});

test('keeps a last entry that has no line break after it (RULE-009)', () => {
  assert.deepEqual(formatLog([
    '2026.12.11 17:28:38 Opened by user:p1-1(call',
    'R:1):+37000000001',
    '2026.12.11 07:11:10 W: User Zed [37000009999] added in 1'
  ].join('\n')), [
    ['2026-12-11 07:11:10', 'Added user "Zed"', '+37000009999'],
    ['2026-12-11 17:28:38', 'Opened by user:p1-1(callR:1)', '+37000000001']
  ]);
});

test('a call takes only the line that completes it; other lines in between are listed (RULE-004, RULE-012)', () => {
  const html = renderPage([
    '2026.12.11 18:00:00 Opened by user:b1-1(call',
    'zz stray',
    '   ',
    'R:1):+37000000005',
    ''
  ].join('\n'));

  const text = visibleTextOf(html);

  assert.deepEqual(rowsOf(html), [
    ['2026-12-11 18:00:00', 'Opened by user:b1-1(callR:1)', '+37000000005']
  ]);

  assert.ok(text.includes('1 log line could not be read.'));

  assert.ok(text.includes('zz stray'));
});

test('an unknown event never takes in the line after it, so it cannot turn into a call (RULE-004, RULE-012)', () => {
  const html = renderPage([
    '2026.12.11 17:26:00 GSM signal lost',
    'R:1):+37000000099',
    '2026.12.11 18:00:00 Opened by user:b1-1(ca',
    'll',
    'R:1):+37000000005',
    '2026.12.11 17:28:38 Opened by user:p1-1(call',
    'R:1):+37000000001',
    ''
  ].join('\n'));

  const text = visibleTextOf(html);

  assert.deepEqual(rowsOf(html), [
    ['2026-12-11 17:28:38', 'Opened by user:p1-1(callR:1)', '+37000000001']
  ]);

  assert.ok(text.includes('5 log lines could not be read.'));

  assert.ok(text.includes('2026.12.11 17:26:00 GSM signal lost'));
});

test('shows every other W: event as a row, with its [number] as the phone if it has one (RULE-008, RULE-002)', () => {
  assert.deepEqual(formatLog([
    '2026.12.11 08:10:00 W: User Ann [37000000010] added in 5',
    '2026.12.11 08:05:00 W: Power restored',
    '2026.12.11 08:00:00 W: User x [37000000009] deleted in 3',
    '2026.12.11 08:15:00 W: User y [ABC] deleted in 4',
    ''
  ].join('\n')), [
    ['2026-12-11 08:00:00', 'User x [37000000009] deleted in 3', '+37000000009'],
    ['2026-12-11 08:05:00', 'Power restored', ''],
    ['2026-12-11 08:10:00', 'Added user "Ann"', '+37000000010'],
    ['2026-12-11 08:15:00', 'User y [ABC] deleted in 4', '']
  ]);
});

test('says "1 log line" when one line could not be read (RULE-012)', () => {
  const text = visibleTextOf(renderPage([
    'Log file start',
    '2026.12.11 17:28:38 Opened by user:p1-1(call',
    'R:1):+37000000001',
    ''
  ].join('\n')));

  assert.ok(text.includes('1 log line could not be read.'));

  assert.ok(text.includes('Log file start'));
});

test('shows no unreadable-lines notice when every line was read (RULE-012)', () => {
  assert.doesNotMatch(renderPage(RAW_LOG), /could not be read/);
});

test('reports every line of a timestamped entry that never completes (RULE-004, RULE-012)', () => {
  const html = renderPage([
    '2026.12.11 09:00:00 Opened by user:p2-2(call',
    'R:1):+37000000002',
    '2026.12.11 08:00:00 Opened by user:p1-1(call',
    'R:1):+',
    '2026.12.11 07:00:00 Opened by user:p3-3(call',
    'R:1):+37000000003',
    ''
  ].join('\n'));

  assert.deepEqual(rowsOf(html), [
    ['2026-12-11 07:00:00', 'Opened by user:p3-3(callR:1)', '+37000000003'],
    ['2026-12-11 09:00:00', 'Opened by user:p2-2(callR:1)', '+37000000002']
  ]);

  assert.ok(visibleTextOf(html).includes('2 log lines could not be read.'));
});

test('reports a line that follows a complete W: entry instead of joining it (RULE-004, RULE-012)', () => {
  const html = renderPage([
    '2026.12.11 08:10:00 W: User Ann [37000000010] added in 5',
    'R:1):+37000000011',
    '2026.12.11 08:05:00 W: Power restored',
    'R:1):+37000000012',
    ''
  ].join('\n'));

  assert.deepEqual(rowsOf(html), [
    ['2026-12-11 08:05:00', 'Power restored', ''],
    ['2026-12-11 08:10:00', 'Added user "Ann"', '+37000000010']
  ]);

  assert.ok(visibleTextOf(html).includes('2 log lines could not be read.'));
});

test('shows markup in an unreadable line as text (RULE-012, RULE-013)', () => {
  const strayLine = '<b>x</b><script>alert(1)</script><img src=x onerror=alert(2)>';

  const html = renderPage([
    '2026.12.11 17:28:38 Opened by user:p1-1(call',
    'R:1):+37000000001',
    strayLine,
    ''
  ].join('\n'));

  assert.ok(visibleTextOf(html).includes(strayLine));

  assert.deepEqual(tagsOf(html).filter((tag) => !ALLOWED_TAGS.has(tag)), []);
});

test('a page with no readable entry shows only the alert, with no unreadable-lines notice (RULE-013)', () => {
  for (const rawLog of ['Session expired. Please sign in again.\n', '2026.12.11 08:00:00 Some new event\n']) {
    const html = renderPage(rawLog);

    assert.equal(visibleTextOf(html), NO_ENTRIES_MESSAGE);

    assert.doesNotMatch(html, /could not be read/);
  }
});

// One-line calls, written newest first as the device does.
function callsAt(...stamps) {
  return `${stamps.map((stamp, index) => `${stamp} Auth. failed user(call):+3700000000${index}`).join('\n')}\n`;
}

function datesOf(rawLog) {
  return formatLog(rawLog).map(([date]) => date);
}

test('orders the hour repeated in autumn by the device order and marks it EEST then EET (RULE-001)', () => {
  assert.deepEqual(datesOf(callsAt(
    '2026.10.25 04:10:00',
    '2026.10.25 03:50:00',
    '2026.10.25 03:20:00',
    '2026.10.25 03:45:00',
    '2026.10.25 03:10:00',
    '2026.10.25 02:50:00'
  )), [
    '2026-10-25 02:50:00',
    '2026-10-25 03:10:00 EEST',
    '2026-10-25 03:45:00 EEST',
    '2026-10-25 03:20:00 EET',
    '2026-10-25 03:50:00 EET',
    '2026-10-25 04:10:00'
  ]);
});

test('marks the repeated hour EEST or EET when the log shows only one pass of it (RULE-001)', () => {
  assert.deepEqual(datesOf(callsAt(
    '2026.10.25 04:10:00',
    '2026.10.25 03:40:00',
    '2026.10.25 03:20:00',
    '2026.10.25 02:50:00'
  )), [
    '2026-10-25 02:50:00',
    '2026-10-25 03:20:00 EEST or EET',
    '2026-10-25 03:40:00 EEST or EET',
    '2026-10-25 04:10:00'
  ]);
});

test('finds the repeated hour on the last Sunday of October of any year, and only there (RULE-001)', () => {
  assert.deepEqual(datesOf(callsAt(
    '2027.10.31 03:30:00',
    '2027.10.31 03:40:00',
    '2027.10.24 03:50:00',
    '2027.10.24 03:20:00',
    '2026.10.18 03:45:00',
    '2026.10.18 03:15:00'
  )), [
    '2026-10-18 03:15:00',
    '2026-10-18 03:45:00',
    '2027-10-24 03:20:00',
    '2027-10-24 03:50:00',
    '2027-10-31 03:40:00 EEST',
    '2027-10-31 03:30:00 EET'
  ]);
});

test('says EEST or EET when the clock goes back more than once inside the repeated hour (RULE-001)', () => {
  assert.deepEqual(datesOf(callsAt(
    '2026.10.25 03:50:00',
    '2026.10.25 03:20:00',
    '2026.10.25 03:45:00',
    '2026.10.25 03:15:00',
    '2026.10.25 03:40:00'
  )), [
    '2026-10-25 03:40:00 EEST or EET',
    '2026-10-25 03:15:00 EEST or EET',
    '2026-10-25 03:45:00 EEST or EET',
    '2026-10-25 03:20:00 EEST or EET',
    '2026-10-25 03:50:00 EEST or EET'
  ]);
});

test('labels each night\'s repeated hour on its own, and only on the last Sunday (RULE-001)', () => {
  assert.deepEqual(datesOf(callsAt(
    '2026.10.26 03:10:00',
    '2026.10.25 03:30:00',
    '2026.10.25 03:40:00',
    '2025.10.26 03:25:00',
    '2025.10.26 03:20:00'
  )), [
    '2025-10-26 03:20:00 EEST or EET',
    '2025-10-26 03:25:00 EEST or EET',
    '2026-10-25 03:40:00 EEST',
    '2026-10-25 03:30:00 EET',
    '2026-10-26 03:10:00'
  ]);
});

test('two entries at the same time are no step back, and W: events in the hour are labelled too (RULE-001, RULE-008)', () => {
  assert.deepEqual(formatLog([
    '2026.10.25 03:30:00 Auth. failed user(call):+37000000001',
    '2026.10.25 03:30:00 W: Power restored',
    ''
  ].join('\n')), [
    ['2026-10-25 03:30:00 EEST or EET', 'Power restored', ''],
    ['2026-10-25 03:30:00 EEST or EET', 'Auth. failed user(call)', '+37000000001']
  ]);
});

test('keeps the install and update header, and does not run inside frames (RULE-011, RULE-015)', () => {
  const script = fs.readFileSync(SCRIPT_PATH, 'utf8');
  const header = script.split('// ==/UserScript==')[0];

  assert.ok(script.startsWith('// ==UserScript==\n'), 'the header does not open the file');

  assert.equal(script.split('\n// ==/UserScript==\n').length, 2, 'the header must close exactly once');

  for (const line of [
    '// @version      0.0.9',
    '// @name         Format eldesalarm log',
    '// @namespace    https://github.com/pirminis/format-eldesalarm-log',
    '// @match        https://gates.eldesalarms.com/en/gatesconfig/settings/getlog/ajax/*/device_id/*/filename/*_device.log/view/*.html',
    '// @updateURL    https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js',
    '// @downloadURL  https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js',
    '// @noframes'
  ]) {
    assert.ok(header.split('\n').includes(line), `header is missing: ${line}`);
  }

  assert.doesNotMatch(header, /@grant/);
});
