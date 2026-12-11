'use strict';

// Runs the legacy userscript (the read-only copy in legacy/) and the new one on the same inputs and saves each
// output under legacy/ and new/ next to this file, for scripts/compare.py to judge with cases.json.
// Real logs are saved as rows, one [date, text, phone] per line, as the golden rows are. The two inputs where
// the owner asked for a change in review (RULE-013) are saved as the whole page HTML.
//
// Usage, from the repository root: node analysis/format-eldesalarm-log/equivalence/run_equivalence.js

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..');

const SCRIPTS = {
  legacy: path.join(ROOT, 'legacy', 'format-eldesalarm-log', 'format-eldesalarm-log.user.js'),
  new: path.join(ROOT, 'format-eldesalarm-log.user.js')
};

const ROW_CASES = [
  { id: 'gate', log: 'gate.log' },
  { id: 'gate-large', log: 'gate-large.log' }
];

const PAGE_CASES = [
  { id: 'no-entries', text: 'Session expired. Please sign in again.\n' },
  { id: 'markup-label', text: '2026.12.11 17:28:38 Opened by user:<img src=x onerror=alert(1)>(call\nR:1):+37000000001\n' }
];

function renderPage(scriptText, pageText) {
  const body = { innerText: pageText, innerHTML: '' };
  const document = { getElementsByTagName: () => [body] };

  new Function('document', 'window', scriptText)(document, {});

  return body.innerHTML;
}

function rowsJson(html) {
  const rows = [...html.matchAll(/<tr>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>/g)]
    .map(([, date, text, phone]) => JSON.stringify([date, text, phone]));

  return `[\n${rows.join(',\n')}\n]\n`;
}

for (const [side, scriptPath] of Object.entries(SCRIPTS)) {
  const scriptText = fs.readFileSync(scriptPath, 'utf8');
  const outDir = path.join(__dirname, side);

  fs.mkdirSync(outDir, { recursive: true });

  for (const { id, log } of ROW_CASES) {
    // Browsers turn the device's CRLF line endings into LF in body.innerText.
    const pageText = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', log), 'utf8').replace(/\r\n/g, '\n');

    fs.writeFileSync(path.join(outDir, `${id}.rows.json`), rowsJson(renderPage(scriptText, pageText)));
  }

  for (const { id, text } of PAGE_CASES) {
    fs.writeFileSync(path.join(outDir, `${id}.html`), renderPage(scriptText, text));
  }

  console.log(`${side}: ${ROW_CASES.length + PAGE_CASES.length} outputs -> ${path.relative(ROOT, outDir)}`);
}
