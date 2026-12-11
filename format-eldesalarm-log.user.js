// ==UserScript==
// @name         Format eldesalarm log
// @namespace    https://github.com/pirminis/format-eldesalarm-log
// @version      0.0.8
// @description  Automatically format and sort an eldesalarm log
// @author       pirminis
// @match        https://gates.eldesalarms.com/en/gatesconfig/settings/getlog/ajax/*/device_id/*/filename/*_device.log/view/*.html
// @updateURL    https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js
// @downloadURL  https://github.com/pirminis/format-eldesalarm-log/raw/master/format-eldesalarm-log.user.js
// ==/UserScript==

(function() {
  'use strict';

  const entryStartPattern = /^\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2}(\s|$)/;
  const unfinishedCallPattern = /\(call$/;
  const callPattern = /^(\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2})\s(.*):(\+\d+)$/;
  const userAddedPattern = /^(\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2})\sW:\sUser\s(.+)\s\[(.+)\]\sadded in.*$/;
  const warningPattern = /^(\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2})\sW:\s(.*)$/;
  const bracketedNumberPattern = /\[(\d+)\]/;

  const COLUMN_HEADERS = ['Date (Europe/Vilnius)', 'Text', 'Phone number'];

  const NO_ENTRIES_MESSAGE = 'Format eldesalarm log: no log entries were recognized on this page.';

  const SHOW_SKIPPED_LABEL = 'Show them';

  const TABLE_STYLE = `
    <style>
      table {
        border-collapse: collapse;
      }

      table, th, td {
        font-family: monospace;
        border: 1px solid black;
        padding: 3px 8px;
      }
    </style>
  `;

  const WARNING_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: 0 0 auto; margin-top: 2px"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';

  const NO_ENTRIES_ALERT = `
    <div role="alert" style="display: flex; align-items: flex-start; gap: 8px; max-width: 720px; padding: 12px 16px; background: #B91C1C; color: #FFFFFF; border: 2px solid #B91C1C; font-family: monospace; font-size: 14px; line-height: 1.4; overflow-wrap: break-word">
      ${WARNING_ICON}
      <span>${NO_ENTRIES_MESSAGE}</span>
    </div>
  `;

  const body = document.getElementsByTagName('body')[0];
  const { rows, skipped } = parseLog(body.innerText);

  rows.sort(compareDates);

  body.innerHTML = renderTable(rows, skipped);

  // An entry starts at a line that begins with a timestamp, and nearly every entry is that one line. Calls are
  // the exception: the device breaks them after "(call", so a line ending in "(call" takes the later line that
  // completes it. Every other line cannot be read: lines before the first entry, lines after a complete entry,
  // lines that do not complete an open call, and the first line of a call that never completes.
  function parseLog(text) {
    const parsedRows = [];
    const skippedLines = [];
    let openCall = null;

    for (const line of text.split(/\r?\n/)) {
      if (line.trim() === '') {
        continue;
      }

      if (entryStartPattern.test(line)) {
        closeUnfinishedCall(openCall, skippedLines);

        openCall = null;

        const entryRow = parseEntry(line);

        if (entryRow !== null) {
          parsedRows.push(entryRow);

          continue;
        }

        if (unfinishedCallPattern.test(line)) {
          openCall = { firstLine: line, heldLines: [] };

          continue;
        }

        skippedLines.push(line);

        continue;
      }

      if (openCall === null) {
        skippedLines.push(line);

        continue;
      }

      const callRow = parseEntry(openCall.firstLine + line);

      if (callRow === null) {
        openCall.heldLines.push(line);

        continue;
      }

      parsedRows.push(callRow);
      skippedLines.push(...openCall.heldLines);

      openCall = null;
    }

    closeUnfinishedCall(openCall, skippedLines);

    return { rows: parsedRows, skipped: skippedLines };
  }

  function closeUnfinishedCall(openCall, skippedLines) {
    if (openCall === null) {
      return;
    }

    skippedLines.push(openCall.firstLine, ...openCall.heldLines);
  }

  function parseEntry(entryText) {
    let match = entryText.match(callPattern);

    if (match !== null) {
      return { date: formatDate(match[1]), text: match[2], phone: match[3] };
    }

    match = entryText.match(userAddedPattern);

    if (match !== null) {
      return { date: formatDate(match[1]), text: `Added user "${match[2]}"`, phone: `+${match[3]}` };
    }

    match = entryText.match(warningPattern);

    if (match !== null) {
      return { date: formatDate(match[1]), text: match[2], phone: bracketedPhone(match[2]) };
    }

    return null;
  }

  function bracketedPhone(warningText) {
    const number = warningText.match(bracketedNumberPattern);

    if (number === null) {
      return '';
    }

    return `+${number[1]}`;
  }

  function renderTable(rows, skipped) {
    if (rows.length === 0) {
      return NO_ENTRIES_ALERT;
    }

    const headerCells = COLUMN_HEADERS.map((header) => `<th>${header}</th>`).join('');

    const bodyRows = rows.map(renderRow).join('\n');

    return `${TABLE_STYLE}
    ${renderSkippedNotice(skipped)}
    <table>
      <thead>
        <tr>${headerCells}</tr>
      </thead>
      <tbody>
${bodyRows}
      </tbody>
    </table>
  `;
  }

  function renderRow({ date, text, phone }) {
    return `<tr><td>${escapeHtml(date)}</td><td>${escapeHtml(text)}</td><td>${escapeHtml(phone)}</td></tr>`;
  }

  function renderSkippedNotice(skipped) {
    if (skipped.length === 0) {
      return '';
    }

    const items = skipped.map((line) => `<li style="overflow-wrap: anywhere">${escapeHtml(line)}</li>`).join('\n');

    return `
    <div role="status" style="max-width: 720px; margin-bottom: 8px; padding: 12px 16px; background: #FFFBEB; color: #92400E; border: 1px solid #B45309; font-family: monospace; font-size: 14px; line-height: 1.4">
      <div style="display: flex; align-items: flex-start; gap: 8px">
        ${WARNING_ICON}
        <span>${skippedMessage(skipped.length)}</span>
      </div>
      <details style="margin-top: 8px; padding-left: 24px">
        <summary style="cursor: pointer; font-weight: 600; text-decoration: underline">${SHOW_SKIPPED_LABEL}</summary>
        <ul style="list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px">
${items}
        </ul>
      </details>
    </div>
    `;
  }

  function skippedMessage(count) {
    if (count === 1) {
      return '1 log line could not be read.';
    }

    return `${count} log lines could not be read.`;
  }

  // Cells are element text, never attribute values, so only &, < and > can start markup. Quotes stay as the
  // device wrote them, so cells such as Added user "name" look exactly as before.
  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // The device already logs in Europe/Vilnius time, so the date needs no
  // time-zone conversion; treating it as UTC shifted every row by 2-3 hours.
  function formatDate(logDate) {
    return logDate.replace(/\./g, '-');
  }

  function compareDates(a, b) {
    if (a.date < b.date) {
      return -1;
    }

    if (a.date > b.date) {
      return 1;
    }

    return 0;
  }
})();
