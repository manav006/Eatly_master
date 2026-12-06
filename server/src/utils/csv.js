function cell(value) {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

// rows: array of plain objects. Columns come from the first row unless given.
export function toCsv(rows, columns) {
  if (!rows || rows.length === 0) return '';
  const headers = columns || Object.keys(rows[0]);
  const lines = [headers.map(cell).join(',')];
  for (const row of rows) lines.push(headers.map((header) => cell(row[header])).join(','));
  return lines.join('\n') + '\n';
}
