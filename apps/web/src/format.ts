export function displayValue(value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (value.includes('T') && !Number.isNaN(Date.parse(value))) {
      return new Date(value).toLocaleDateString();
    }
    return value.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const key of ['name', 'title', 'code', 'registerNo']) {
      if (typeof record[key] === 'string') return record[key];
    }
  }
  return '—';
}
