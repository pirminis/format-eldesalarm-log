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

const ALLOWED_TAGS = new Set(['style', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'svg', 'path', 'line', 'span']);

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
