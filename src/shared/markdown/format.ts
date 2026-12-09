/** Markdown toolbar actions for the note editor: wrap the selection or toggle a line prefix. */

export type Selection = { start: number; end: number };
export type FormatKind = 'bold' | 'italic' | 'heading' | 'bullet' | 'task';

const WRAPS: Partial<Record<FormatKind, string>> = { bold: '**', italic: '*' };
const PREFIXES: Partial<Record<FormatKind, string>> = { heading: '## ', bullet: '- ', task: '- [ ] ' };
/** Any list or heading prefix, replaced when another prefix is chosen. */
const ANY_PREFIX = /^(\s*)(#{1,3} |[-*+] \[[ xX]\] |[-*+] )?/;

export function applyFormat(
  text: string,
  selection: Selection,
  kind: FormatKind,
): { text: string; selection: Selection } {
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  const wrap = WRAPS[kind];
  if (wrap !== undefined) {
    const before = text.slice(0, start);
    const inner = text.slice(start, end);
    const after = text.slice(end);
    // Already wrapped → unwrap.
    if (before.endsWith(wrap) && after.startsWith(wrap) && inner !== '') {
      return {
        text: before.slice(0, -wrap.length) + inner + after.slice(wrap.length),
        selection: { start: start - wrap.length, end: end - wrap.length },
      };
    }
    return {
      text: `${before}${wrap}${inner}${wrap}${after}`,
      selection: { start: start + wrap.length, end: end + wrap.length },
    };
  }

  const prefix = PREFIXES[kind] ?? '';
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const nextBreak = text.indexOf('\n', end);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const lines = text.slice(lineStart, lineEnd).split('\n');
  const allHave = lines.every((l) => l.trimStart().startsWith(prefix));
  let delta = 0;
  let firstDelta = 0;
  const changed = lines.map((line, index) => {
    const match = ANY_PREFIX.exec(line);
    const indent = match?.[1] ?? '';
    const existing = match?.[2] ?? '';
    const body = line.slice(indent.length + existing.length);
    const next = allHave ? `${indent}${body}` : `${indent}${prefix}${body}`;
    const d = next.length - line.length;
    if (index === 0) firstDelta = d;
    delta += d;
    return next;
  });
  return {
    text: text.slice(0, lineStart) + changed.join('\n') + text.slice(lineEnd),
    selection: { start: Math.max(lineStart, start + firstDelta), end: Math.max(lineStart, end + delta) },
  };
}

/**
 * Enter in a list continues it ("- ", "- [ ] ", "1. "); Enter on an empty item ends the list.
 * Returns null when the change was not a single newline at the end of a list line.
 */
export function continueList(previous: string, next: string): { text: string; cursor: number } | null {
  if (next.length !== previous.length + 1) return null;
  let at = 0;
  while (at < previous.length && previous[at] === next[at]) at += 1;
  if (next[at] !== '\n') return null;
  const lineStart = previous.lastIndexOf('\n', at - 1) + 1;
  const line = previous.slice(lineStart, at);
  const match = /^(\s*)([-*+] \[[ xX]\] |[-*+] |(\d{1,9})([.)]) )(.*)$/.exec(line);
  if (match === null) return null;
  const [, indent = '', marker = '', num, sep, body = ''] = match;
  if (body.trim() === '') {
    // Empty item: remove the marker instead of continuing.
    const text = previous.slice(0, lineStart) + indent + previous.slice(at);
    return { text, cursor: lineStart + indent.length };
  }
  const nextMarker = num !== undefined ? `${Number(num) + 1}${sep} ` : marker.replace(/\[[xX]\]/, '[ ]');
  const insert = `\n${indent}${nextMarker}`;
  return { text: previous.slice(0, at) + insert + previous.slice(at), cursor: at + insert.length };
}
