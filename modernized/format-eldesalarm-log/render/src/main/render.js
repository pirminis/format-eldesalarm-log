// Builds the page that replaces the raw log: the table of entries (RULE-014, RULE-003), with every value
// shown as text (RULE-013), or only an alert when no entry was recognized (RULE-013 decision).
// Plain declarations only: this file is pasted verbatim into format-eldesalarm-log.user.js.

const COLUMN_HEADERS = ['Date (Europe/Vilnius)', 'Text', 'Phone number'];

const NO_ENTRIES_MESSAGE = 'Format eldesalarm log: no log entries were recognized on this page.';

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

const ALERT_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: 0 0 auto; margin-top: 2px"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';

const NO_ENTRIES_ALERT = `
  <div role="alert" style="display: flex; align-items: flex-start; gap: 8px; max-width: 720px; padding: 12px 16px; background: #B91C1C; color: #FFFFFF; border: 2px solid #B91C1C; font-family: monospace; font-size: 14px; line-height: 1.4; overflow-wrap: break-word">
    ${ALERT_ICON}
    <span>${NO_ENTRIES_MESSAGE}</span>
  </div>
`;

function renderTable(rows) {
  if (rows.length === 0) {
    return NO_ENTRIES_ALERT;
  }

  const headerCells = COLUMN_HEADERS.map((header) => `<th>${header}</th>`).join('');

  const bodyRows = rows.map(renderRow).join('\n');

  return `${TABLE_STYLE}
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

// Cells are element text, never attribute values, so only &, < and > can start markup. Quotes stay as the
// device wrote them, which keeps cells such as Added user "name" byte-identical to the old output.
function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
