'use strict';

// Records the golden rows: today's userscript (the read-only copy in legacy/) run on each anonymized fixture,
// with CRLF turned into LF as a browser's innerText does. Writes one <fixture>.rows.json per fixture next to
// this file, one [date, text, phone] row per line, in the order the script outputs them.
//
// Usage, from the repository root: node analysis/format-eldesalarm-log/baseline/record_baseline.js

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SCRIPT = path.join(ROOT, 'legacy', 'format-eldesalarm-log', 'format-eldesalarm-log.user.js');
const FIXTURES = ['gate.log', 'gate-large.log'];

function rows(scriptText, logText) {
  const body = { innerText: logText, innerHTML: '' };
  const document = { getElementsByTagName: () => [body] };

  new Function('document', 'window', scriptText)(document, {});

  return [...body.innerHTML.matchAll(/<tr>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>/g)]
    .map(([, date, text, phone]) => [date, text, phone]);
}

const scriptText = fs.readFileSync(SCRIPT, 'utf8');
console.log(`script: legacy/format-eldesalarm-log/format-eldesalarm-log.user.js, sha256 ${crypto.createHash('sha256').update(scriptText).digest('hex')}`);
console.log(`node: ${process.version}`);

for (const fixture of FIXTURES) {
  const logText = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', fixture), 'utf8').replace(/\r\n/g, '\n');
  const result = rows(scriptText, logText);
  const out = path.join(__dirname, fixture.replace(/\.log$/, '.rows.json'));

  fs.writeFileSync(out, `[\n${result.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`);
  console.log(`${fixture}: ${result.length} rows -> ${path.relative(ROOT, out)}`);
}
