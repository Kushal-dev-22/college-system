import { describe, expect, it } from 'vitest';
import { displayValue } from './format';

describe('displayValue', () => {
  it('formats status labels and flags for campus tables', () => {
    expect(displayValue('UNDER_REVIEW')).toBe('Under review');
    expect(displayValue(true)).toBe('Yes');
  });

  it('uses a readable label for related records', () => {
    expect(displayValue({ name: 'Computer Science' })).toBe('Computer Science');
    expect(displayValue(null)).toBe('—');
  });
});
