import { applyFormat, continueList } from './format';

describe('applyFormat', () => {
  it('wraps and unwraps the selection', () => {
    expect(applyFormat('ein Wort hier', { start: 4, end: 8 }, 'bold')).toEqual({
      text: 'ein **Wort** hier',
      selection: { start: 6, end: 10 },
    });
    expect(applyFormat('ein **Wort** hier', { start: 6, end: 10 }, 'bold')).toEqual({
      text: 'ein Wort hier',
      selection: { start: 4, end: 8 },
    });
    expect(applyFormat('ab', { start: 1, end: 1 }, 'italic')).toEqual({
      text: 'a**b',
      selection: { start: 2, end: 2 },
    });
  });

  it('toggles line prefixes over all selected lines', () => {
    expect(applyFormat('Kamera\nLicht', { start: 0, end: 12 }, 'task').text).toBe(
      '- [ ] Kamera\n- [ ] Licht',
    );
    expect(applyFormat('- [ ] Kamera\n- [ ] Licht', { start: 0, end: 5 }, 'task').text).toBe(
      'Kamera\n- [ ] Licht',
    );
    expect(applyFormat('- Punkt', { start: 3, end: 3 }, 'heading')).toEqual({
      text: '## Punkt',
      selection: { start: 4, end: 4 },
    });
    expect(applyFormat('a\nb', { start: 2, end: 2 }, 'bullet').text).toBe('a\n- b');
  });
});

describe('continueList', () => {
  it('continues bullets, tasks and numbers', () => {
    expect(continueList('- Kamera', '- Kamera\n')).toEqual({ text: '- Kamera\n- ', cursor: 11 });
    expect(continueList('- [x] Ton', '- [x] Ton\n')).toEqual({ text: '- [x] Ton\n- [ ] ', cursor: 16 });
    expect(continueList('  3. Aufbau', '  3. Aufbau\n')?.text).toBe('  3. Aufbau\n  4. ');
  });

  it('ends the list on an empty item and ignores other edits', () => {
    expect(continueList('a\n- ', 'a\n- \n')).toEqual({ text: 'a\n', cursor: 2 });
    expect(continueList('Text', 'Text\n')).toBeNull();
    expect(continueList('- a', '- ab')).toBeNull();
  });
});
