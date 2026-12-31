// Same rule as `mentioned_handles()` in the database: @name, but not inside e-mail addresses or links.
const MENTION =
  /(^|[^A-Za-z0-9_@./-])@([A-Za-z0-9][A-Za-z0-9_-]{2,29})(?![A-Za-z0-9_@-])/g;

export function mentionedHandles(text: string): string[] {
  return [
    ...new Set([...text.matchAll(MENTION)].map((m) => m[2]!.toLowerCase())),
  ];
}

export type TextPart = { text: string; handle?: string };

/** Splits a text into plain parts and mentions of the given (lower-case) handles. */
export function splitMentions(
  text: string,
  linkable: readonly string[],
): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const m of text.matchAll(MENTION)) {
    const handle = m[2]!.toLowerCase();
    if (!linkable.includes(handle)) continue;
    const at = m.index + m[1]!.length;
    if (at > from) parts.push({ text: text.slice(from, at) });
    from = at + 1 + m[2]!.length;
    parts.push({ text: text.slice(at, from), handle });
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

/** The unfinished @name right before the caret, or null. */
export function mentionAtCaret(
  text: string,
  caret: number,
): { query: string; start: number } | null {
  const m = /(?:^|[^A-Za-z0-9_@./-])@([A-Za-z0-9][A-Za-z0-9_-]{1,29})$/.exec(
    text.slice(0, caret),
  );
  return m ? { query: m[1]!, start: caret - m[1]!.length - 1 } : null;
}
