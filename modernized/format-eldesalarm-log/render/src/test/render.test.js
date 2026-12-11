'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'main', 'render.js'), 'utf8');

// Strict, as inside the userscript's own function.
const { renderTable, escapeHtml } = new Function(`'use strict';\n${source}\nreturn { renderTable, escapeHtml };`)();

const BASELINE_DIR = path.resolve(__dirname, '..', '..', '..', '..', '..', 'analysis', 'format-eldesalarm-log', 'baseline');

const GOLDEN = [
  { file: 'gate.rows.json', count: 1400 },
  { file: 'gate-large.rows.json', count: 2957 }
];

const HEADERS = ['Date (Europe/Vilnius)', 'Text', 'Phone number'];

const STYLE_RULES = 'table { border-collapse: collapse; } table, th, td { font-family: monospace; border: 1px solid black; padding: 3px 8px; }';

const NO_ENTRIES_MESSAGE = 'Format eldesalarm log: no log entries were recognized on this page.';

const SAMPLE_ROWS = [
  { date: '2026-11-01 10:40:07', text: 'Opened by user(callR:1)', phone: '+37000000001' },
  { date: '2026-11-23 20:21:45', text: 'Added user "b00-0-TEST01"', phone: '+37000000002' },
  { date: '2026-12-11 18:37:59', text: 'Opened by user:b00-0-TEST02(callR:1)', phone: '+37000000003' }
];

function toRow([date, text, phone]) {
  return { date, text, phone };
}

function toCells({ date, text, phone }) {
  return [date, text, phone];
}

function extractCells(html) {
  return [...html.matchAll(/<tr>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>/g)]
    .map(([, date, text, phone]) => [date, text, phone]);
}

function countMatches(html, pattern) {
  return (html.match(pattern) ?? []).length;
}

function visibleText(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
}

for (const { file, count } of GOLDEN) {
  test(`RULE-014 RULE-003: ${file} renders the ${count} golden rows cell for cell, in order`, (t) => {
    const golden = JSON.parse(fs.readFileSync(path.join(BASELINE_DIR, file), 'utf8'));

    assert.equal(golden.length, count);

    const html = renderTable(golden.map(toRow));

    const cells = extractCells(html);

    assert.equal(cells.length, count);

    assert.equal(countMatches(html, /<td\b/g), count * 3);

    assert.deepEqual(cells, golden);

    t.diagnostic(`equivalence cases executed: ${cells.length}`);
  });
}

test('RULE-014: renderTable keeps rows in the order given and does not re-sort them', () => {
  const rows = [SAMPLE_ROWS[2], { ...SAMPLE_ROWS[0], date: '2017-01-01 00:01:41' }, SAMPLE_ROWS[1]];

  assert.deepEqual(extractCells(renderTable(rows)), rows.map(toCells));
});

test('RULE-014 RULE-003: the header cells are exactly Date (Europe/Vilnius), Text, Phone number, before the rows', () => {
  const html = renderTable(SAMPLE_ROWS);

  const headers = [...html.matchAll(/<th\b[^>]*>(.*?)<\/th>/gs)].map(([, cell]) => cell);

  assert.match(html, /<table\b/);

  assert.deepEqual(headers, HEADERS);

  assert.ok(html.lastIndexOf('</th>') < html.indexOf('<td'), 'header cells must come before the first row');
});

test('RULE-014: the style rules are exactly the old ones, selectors included', () => {
  const style = renderTable(SAMPLE_ROWS).match(/<style\b[^>]*>([\s\S]*?)<\/style>/);

  assert.ok(style, 'renderTable output has no <style> element');

  assert.equal(style[1].replace(/\s+/g, ' ').trim(), STYLE_RULES);
});

test('RULE-013: markup in the date, text and phone renders as escaped text and creates no element', () => {
  const html = renderTable([{
    date: '2026-12-11 17:28:38<script>alert(2)</script>',
    text: 'Opened by user:<img src=x onerror=alert(1)>(callR:1)',
    phone: '+37000000001<svg onload=alert(3)>'
  }]);

  assert.deepEqual(extractCells(html), [[
    '2026-12-11 17:28:38&lt;script&gt;alert(2)&lt;/script&gt;',
    'Opened by user:&lt;img src=x onerror=alert(1)&gt;(callR:1)',
    '+37000000001&lt;svg onload=alert(3)&gt;'
  ]]);

  assert.doesNotMatch(html, /<img/i);

  assert.doesNotMatch(html, /<script/i);

  assert.doesNotMatch(html, /<svg/i);
});

test('RULE-013: an ampersand in any cell renders as &amp;', () => {
  const html = renderTable([{
    date: '2026-12-11 17:28:38 & 1',
    text: 'Opened by user:R&D(callR:1)',
    phone: '+37000000001&'
  }]);

  assert.deepEqual(extractCells(html), [[
    '2026-12-11 17:28:38 &amp; 1',
    'Opened by user:R&amp;D(callR:1)',
    '+37000000001&amp;'
  ]]);
});

test('RULE-013: quotes in a cell stay unescaped, so Added user "..." cells are byte-identical', () => {
  const rows = [{ date: '2026-11-23 20:21:45', text: 'Added user "b00-0-TEST01" isn\'t new', phone: '+37000000002' }];

  assert.deepEqual(extractCells(renderTable(rows)), rows.map(toCells));
});

test('RULE-013: escapeHtml replaces every &, < and > with &amp;, &lt; and &gt;', () => {
  assert.equal(escapeHtml('a & b < c > d'), 'a &amp; b &lt; c &gt; d');

  assert.equal(escapeHtml('<<>>&&'), '&lt;&lt;&gt;&gt;&amp;&amp;');

  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
});

test('RULE-013: escapeHtml leaves double and single quotes unchanged', () => {
  assert.equal(escapeHtml('Added user "b00-0-TEST01"'), 'Added user "b00-0-TEST01"');

  assert.equal(escapeHtml('it\'s'), 'it\'s');
});

test('RULE-013: escapeHtml replaces & first, so &lt; becomes &amp;lt;', () => {
  assert.equal(escapeHtml('&lt;'), '&amp;lt;');

  assert.equal(escapeHtml('&amp;'), '&amp;amp;');
});

test('RULE-013: escapeHtml leaves a plain string unchanged', () => {
  assert.equal(escapeHtml('Opened by user:b00-0-TEST02(callR:1)'), 'Opened by user:b00-0-TEST02(callR:1)');

  assert.equal(escapeHtml(''), '');
});

test('RULE-013: renderTable([]) shows only the no-entries message, with no table', () => {
  const html = renderTable([]);

  assert.ok(visibleText(html).includes(NO_ENTRIES_MESSAGE), `missing message: ${NO_ENTRIES_MESSAGE}`);

  assert.doesNotMatch(html, /<table/i);

  assert.doesNotMatch(html, /<td/i);

  assert.doesNotMatch(html, /<th/i);
});

test('RULE-013: the no-entries alert is the approved solid red alert, with its icon hidden from screen readers', () => {
  const html = renderTable([]);

  assert.match(html, /role="alert"/);

  assert.match(html, /background: #B91C1C; color: #FFFFFF; border: 2px solid #B91C1C/);

  assert.match(html, /<svg\b[^>]*aria-hidden="true"/);
});
