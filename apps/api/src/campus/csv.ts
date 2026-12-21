export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const raw = value == null ? '' : String(value);
          const text = typeof value === 'string' && /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
          return `"${text.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\r\n');
}
