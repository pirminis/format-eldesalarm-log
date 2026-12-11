'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.join(__dirname, '..');
const SCRIPT_PATH = path.join(ROOT, 'format-eldesalarm-log.user.js');
const RENDER_PATH = path.join(ROOT, 'modernized', 'format-eldesalarm-log', 'render', 'src', 'main', 'render.js');
const BASELINE_DIR = path.join(ROOT, 'analysis', 'format-eldesalarm-log', 'baseline');

const NO_ENTRIES_MESSAGE = 'Format eldesalarm log: no log entries were recognized on this page.';

const FIXTURES = [
  { log: 'gate.log', golden: 'gate.rows.json', count: 1400 },
  { log: 'gate-large.log', golden: 'gate-large.rows.json', count: 2957 }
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

test('shows each entry at the time the device logged it, oldest first', () => {
  assert.deepEqual(formatLog(RAW_LOG), [
    ['2026-12-11 07:11:10', 'Added user "Test"', '+37060000002'],
    ['2026-12-11 09:00:00', 'Opened by user:b2-3-ABC123(callR:1)', '+37060000003'],
    ['2026-12-11 17:28:38', 'Opened by user:p1-1(callR:1)', '+37060000001']
  ]);
});

for (const { log, golden, count } of FIXTURES) {
  test(`RULE-005 RULE-014: ${log} gives exactly the ${count} golden rows`, (t) => {
    const rawLog = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', log), 'utf8').replace(/\r\n/g, '\n');
    const expected = JSON.parse(fs.readFileSync(path.join(BASELINE_DIR, golden), 'utf8'));

    const rows = formatLog(rawLog);

    assert.equal(rows.length, count);

    assert.deepEqual(rows, expected);

    t.diagnostic(`equivalence cases executed: ${rows.length}`);
  });
}

test('RULE-013: markup in a user label from the log is shown as text', () => {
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

test('RULE-013: hostile markup in every free-text part of the log creates no element', () => {
  const allowedTags = new Set(['style', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'svg', 'path', 'line', 'span']);

  const html = renderPage([
    '2026.12.11 17:28:38 Opened by user:<img src=x onerror=alert(1)></td><tr><script>alert(2)</script>(call',
    'R:1):+37000000001',
    '2026.12.11 07:11:10 W: User <b>x</b><script>alert(3)</script> [<img src=x onerror=alert(4)>] added in 1',
    ''
  ].join('\n'));

  const tags = [...html.matchAll(/<\/?([a-zA-Z][\w-]*)/g)].map(([, tag]) => tag.toLowerCase());

  assert.equal(rowsOf(html).length, 2);

  assert.deepEqual(tags.filter((tag) => !allowedTags.has(tag)), []);
});

test('RULE-013: a page with no log entry shows only the problem', () => {
  const html = renderPage('Session expired. Please sign in again.\n');

  assert.ok(html.includes(NO_ENTRIES_MESSAGE));

  assert.match(html, /role="alert"/);

  assert.doesNotMatch(html, /<table/i);

  assert.doesNotMatch(html, /Session expired/);
});

test('the userscript carries render.js verbatim, so the two copies cannot drift', () => {
  const script = fs.readFileSync(SCRIPT_PATH, 'utf8');
  const block = script.match(/^\/\/ ==render\.js begin==\n([\s\S]*)^\/\/ ==render\.js end==$/m);

  assert.ok(block, 'render.js markers not found in the userscript');

  assert.equal(block[1], fs.readFileSync(RENDER_PATH, 'utf8'));
});
