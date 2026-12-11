'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const SCRIPT_PATH = path.join(__dirname, '..', 'format-eldesalarm-log.user.js');

// Browsers turn the device's CRLF line endings into LF in body.innerText.
const RAW_LOG = [
  '2026.12.11 17:28:38 Opened by user:p1-1(call',
  'R:1):+37060000001',
  '2026.12.11 07:11:10 W: User Test [37060000002] added in 2026.12.11 07:11:10',
  '2026.12.11 09:00:00 Opened by user:b2-3-ABC123(call',
  'R:1):+37060000003',
  ''
].join('\n');

function formatLog(rawLog) {
  const body = { innerText: rawLog, innerHTML: '' };
  const document = { getElementsByTagName: () => [body] };
  const script = fs.readFileSync(SCRIPT_PATH, 'utf8');

  new Function('document', 'window', script)(document, {});

  return [...body.innerHTML.matchAll(/<tr>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>/g)]
    .map(([, date, text, phone]) => [date, text, phone]);
}

test('shows each entry at the time the device logged it, oldest first', () => {
  assert.deepEqual(formatLog(RAW_LOG), [
    ['2026-12-11 07:11:10', 'Added user "Test"', '+37060000002'],
    ['2026-12-11 09:00:00', 'Opened by user:b2-3-ABC123(callR:1)', '+37060000003'],
    ['2026-12-11 17:28:38', 'Opened by user:p1-1(callR:1)', '+37060000001']
  ]);
});
