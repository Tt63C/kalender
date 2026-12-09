import { isSafeUrl, parseInline, parseMarkdown, plainPreview, toggleTask } from './parse';

describe('parseInline', () => {
  it('parses bold, italic, strike and code', () => {
    expect(parseInline('a **fett** und *kursiv* ~~weg~~ `x`')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'text', text: 'fett', bold: true },
      { type: 'text', text: ' und ' },
      { type: 'text', text: 'kursiv', italic: true },
      { type: 'text', text: ' ' },
      { type: 'text', text: 'weg', strike: true },
      { type: 'text', text: ' ' },
      { type: 'text', text: 'x', code: true },
    ]);
  });

  it('nests styles', () => {
    expect(parseInline('**fett _beides_**')).toEqual([
      { type: 'text', text: 'fett ', bold: true },
      { type: 'text', text: 'beides', bold: true, italic: true },
    ]);
  });

  it('leaves lone markers and math as text', () => {
    expect(parseInline('2 * 3 * 4')).toEqual([{ type: 'text', text: '2 * 3 * 4' }]);
    expect(parseInline('snake_case_name')).toEqual([{ type: 'text', text: 'snake_case_name' }]);
    expect(parseInline('\\*kein\\*')).toEqual([{ type: 'text', text: '*kein*' }]);
  });

  it('parses safe links only', () => {
    expect(parseInline('[Drehplan](https://example.com/plan) und https://x.de/a.')).toEqual([
      { type: 'link', text: 'Drehplan', url: 'https://example.com/plan' },
      { type: 'text', text: ' und ' },
      { type: 'link', text: 'https://x.de/a', url: 'https://x.de/a' },
      { type: 'text', text: '.' },
    ]);
    expect(parseInline('[böse](javascript:alert(1))')).toEqual([{ type: 'text', text: 'böse)' }]);
    expect(isSafeUrl('mailto:a@b.de')).toBe(true);
    expect(isSafeUrl('file:///etc')).toBe(false);
  });
});

describe('parseMarkdown', () => {
  it('parses block types', () => {
    const md = [
      '# Drehtag',
      '',
      'Erster Satz',
      'geht weiter.',
      '',
      '- Kamera',
      '  - Akku',
      '- [ ] Licht',
      '- [x] Ton',
      '1. Aufbau',
      '> Zitat',
      '> zweite Zeile',
      '---',
      '```',
      'code **bleibt**',
      '```',
    ].join('\n');
    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'bullet',
      'bullet',
      'bullet',
      'bullet',
      'ordered',
      'quote',
      'rule',
      'code',
    ]);
    expect(blocks[1]).toEqual({
      type: 'paragraph',
      inlines: [{ type: 'text', text: 'Erster Satz geht weiter.' }],
    });
    expect(blocks[3]).toMatchObject({ depth: 1, checked: null });
    expect(blocks[4]).toMatchObject({ checked: false, line: 7 });
    expect(blocks[5]).toMatchObject({ checked: true });
    expect(blocks[9]).toEqual({ type: 'code', text: 'code **bleibt**' });
  });

  it('handles empty input and windows line endings', () => {
    expect(parseMarkdown('')).toEqual([]);
    expect(parseMarkdown('## A\r\nB')).toHaveLength(2);
  });
});

describe('helpers', () => {
  it('toggles a task in the source', () => {
    expect(toggleTask('a\n- [ ] Licht\n- [x] Ton', 1)).toBe('a\n- [x] Licht\n- [x] Ton');
    expect(toggleTask('- [X] Ton', 0)).toBe('- [ ] Ton');
    expect(toggleTask('kein Task', 0)).toBe('kein Task');
  });

  it('builds a plain preview', () => {
    expect(plainPreview('# Titel\n\n**Fett** und [Link](https://x.de)\n\n- Punkt')).toBe(
      'Titel · Fett und Link · Punkt',
    );
    expect(plainPreview('a'.repeat(200), 10)).toBe('aaaaaaaaa…');
  });
});
