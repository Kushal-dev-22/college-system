import { toCsv } from './csv';

describe('toCsv', () => {
  it('escapes separators, quotes, and formula-like text', () => {
    expect(toCsv([['Name', 'Note'], ['Alex', '=HYPERLINK("https://example.test")']])).toBe(
      '"Name","Note"\r\n"Alex","\'=HYPERLINK(""https://example.test"")"'
    );
  });
});
