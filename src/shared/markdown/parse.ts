/**
 * Small Markdown subset for notes (PROMPT.md §7.11), parsed to blocks the app renders natively:
 * headings (#, ##, ###), paragraphs, bullet lists (-, *, +) with tasks (- [ ] / - [x]), numbered lists,
 * quotes (>), fenced code (```), rules (---); inline **bold**, *italic* or _italic_, ~~strike~~, `code`,
 * [links](https://…) and bare https:// links. Everything else stays plain text. No HTML.
 */

export type Inline =
  | { type: 'text'; text: string; bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean }
  | { type: 'link'; text: string; url: string };

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; inlines: Inline[] }
  | { type: 'paragraph'; inlines: Inline[] }
  /** `line` is the source line, for toggling tasks in place. */
  | { type: 'bullet'; depth: number; inlines: Inline[]; checked: boolean | null; line: number }
  | { type: 'ordered'; depth: number; number: number; inlines: Inline[] }
  | { type: 'quote'; inlines: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'rule' };

type Style = { bold?: boolean; italic?: boolean; strike?: boolean };

const SAFE_URL = /^(https?:\/\/|mailto:|tel:)/i;

/** Only web, mail and phone links are opened. */
export function isSafeUrl(url: string): boolean {
  return SAFE_URL.test(url.trim());
}

function pushText(out: Inline[], text: string, style: Style) {
  if (text === '') return;
  const last = out[out.length - 1];
  if (
    last?.type === 'text' &&
    !last.code &&
    last.bold === style.bold &&
    last.italic === style.italic &&
    last.strike === style.strike
  ) {
    last.text += text;
    return;
  }
  out.push({ type: 'text', text, ...style });
}

const MARKERS: { open: string; key: keyof Style }[] = [
  { open: '**', key: 'bold' },
  { open: '__', key: 'bold' },
  { open: '~~', key: 'strike' },
  { open: '*', key: 'italic' },
  { open: '_', key: 'italic' },
];

function parseInlineInto(src: string, style: Style, out: Inline[]): void {
  let i = 0;
  let plain = '';
  const flush = () => {
    pushText(out, plain, style);
    plain = '';
  };
  while (i < src.length) {
    const rest = src.slice(i);
    if (rest.startsWith('\\') && rest.length > 1) {
      plain += rest[1];
      i += 2;
      continue;
    }
    if (rest.startsWith('`')) {
      const end = src.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: 'text', text: src.slice(i + 1, end), code: true });
        i = end + 1;
        continue;
      }
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest);
    if (link !== null) {
      flush();
      const [whole, text = '', url = ''] = link;
      if (isSafeUrl(url)) out.push({ type: 'link', text, url });
      else pushText(out, text, style);
      i += whole.length;
      continue;
    }
    const bare = /^https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/.exec(rest);
    if (bare !== null && (i === 0 || /\s|\(/.test(src[i - 1] ?? ''))) {
      flush();
      out.push({ type: 'link', text: bare[0], url: bare[0] });
      i += bare[0].length;
      continue;
    }
    const marker = MARKERS.find((m) => rest.startsWith(m.open));
    if (marker !== undefined) {
      const end = src.indexOf(marker.open, i + marker.open.length);
      const inner = end === -1 ? '' : src.slice(i + marker.open.length, end);
      // Needs content that does not start or end with a space ("2 * 3 * 4" stays text).
      const intraword = marker.open === '_' && /\w/.test(src[i - 1] ?? '');
      if (end !== -1 && inner !== '' && !/^\s|\s$/.test(inner) && !intraword) {
        flush();
        parseInlineInto(inner, { ...style, [marker.key]: true }, out);
        i = end + marker.open.length;
        continue;
      }
    }
    plain += src[i];
    i += 1;
  }
  flush();
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  parseInlineInto(src, {}, out);
  return out;
}

const indentOf = (s: string) => Math.floor(s.replace(/\t/g, '  ').length / 2);

export function parseMarkdown(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', inlines: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };

  for (let n = 0; n < lines.length; n += 1) {
    const line = lines[n] ?? '';
    if (/^\s*```/.test(line)) {
      flushParagraph();
      const code: string[] = [];
      n += 1;
      while (n < lines.length && !/^\s*```/.test(lines[n] ?? '')) {
        code.push(lines[n] ?? '');
        n += 1;
      }
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    if (line.trim() === '') {
      flushParagraph();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading !== null) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: (heading[1]?.length ?? 1) as 1 | 2 | 3,
        inlines: parseInline((heading[2] ?? '').replace(/\s+#+\s*$/, '')),
      });
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      blocks.push({ type: 'rule' });
      continue;
    }
    const task = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(line);
    if (task !== null) {
      flushParagraph();
      blocks.push({
        type: 'bullet',
        depth: indentOf(task[1] ?? ''),
        inlines: parseInline(task[3] ?? ''),
        checked: task[2] !== ' ',
        line: n,
      });
      continue;
    }
    const bullet = /^(\s*)[-*+]\s+(.*)$/.exec(line);
    if (bullet !== null) {
      flushParagraph();
      blocks.push({
        type: 'bullet',
        depth: indentOf(bullet[1] ?? ''),
        inlines: parseInline(bullet[2] ?? ''),
        checked: null,
        line: n,
      });
      continue;
    }
    const ordered = /^(\s*)(\d{1,9})[.)]\s+(.*)$/.exec(line);
    if (ordered !== null) {
      flushParagraph();
      blocks.push({
        type: 'ordered',
        depth: indentOf(ordered[1] ?? ''),
        number: Number(ordered[2]),
        inlines: parseInline(ordered[3] ?? ''),
      });
      continue;
    }
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote !== null) {
      flushParagraph();
      const last = blocks[blocks.length - 1];
      const text = quote[1] ?? '';
      if (last?.type === 'quote') last.inlines.push({ type: 'text', text: ' ' }, ...parseInline(text));
      else blocks.push({ type: 'quote', inlines: parseInline(text) });
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  return blocks;
}

/** Flips "- [ ]" ↔ "- [x]" on source line `line`. */
export function toggleTask(md: string, line: number): string {
  const lines = md.split('\n');
  const current = lines[line];
  if (current === undefined) return md;
  lines[line] = current.replace(
    /^(\s*[-*+]\s+\[)([ xX])(\])/,
    (_m, a: string, mark: string, b: string) => `${a}${mark === ' ' ? 'x' : ' '}${b}`,
  );
  return lines.join('\n');
}

/** Plain text of the first lines (list previews, search results). */
export function plainPreview(md: string, maxLength = 140): string {
  const text = parseMarkdown(md)
    .map((b) => {
      if (b.type === 'code') return b.text;
      if (b.type === 'rule') return '';
      return b.inlines.map((i) => i.text).join('');
    })
    .filter((t) => t.trim() !== '')
    .join(' · ');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}
