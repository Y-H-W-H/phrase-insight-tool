/** Pure bilingual metadata; never research evidence or Analysis input. Offsets are UTF-16. */
export type TextSpan = { start: number; end: number; text: string };
export type SentenceGroup = { originalStart: number; originalEnd: number; translationStart: number; translationEnd: number };
export type SentenceAlignment = { version: 1; original: string; text: string; groups: SentenceGroup[] };

/** Preserve every character, including inter-sentence whitespace. */
export function sentenceSpans(text: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const boundary = /[.!?…]+["'’”»\)\]]*(?:\s+|$)/gu;
  let start = 0;
  for (const match of text.matchAll(boundary)) {
    const punctuationEnd = match.index + match[0].trimEnd().length;
    const prefix = text.slice(start, punctuationEnd).replace(/["'’”»\)\]]+$/u, "");
    // Titles, initials and dotted abbreviations must not become independent rows.
    if (match[0].trim() === "." && /(?:\b(?:M|Mme|Mlle|Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|e\.g|i\.e)|\b\p{Lu})\.$/u.test(prefix)) continue;
    const end = match.index + match[0].length;
    if (text.slice(start, end).trim()) { spans.push({ start, end, text: text.slice(start, end) }); start = end; }
  }
  if (start < text.length) {
    if (text.slice(start).trim()) spans.push({ start, end: text.length, text: text.slice(start) });
    else if (spans.length) { const last = spans[spans.length - 1]!; last.end = text.length; last.text = text.slice(last.start); }
  }
  return spans;
}

export function orderedCoverage(ids: number[], count: number): boolean {
  return ids.length === count && ids.every((id, i) => Number.isInteger(id) && id === i);
}

/** Old/cache data is untrusted: require exact text, contiguous coverage, and original sentence boundaries. */
export function validSentenceAlignment(value: unknown, original: string, text: string): SentenceAlignment | null {
  if (!value || typeof value !== "object") return null;
  const a = value as Partial<SentenceAlignment>;
  if (a.version !== 1 || a.original !== original || a.text !== text || !Array.isArray(a.groups) || !a.groups.length) return null;
  const spans = sentenceSpans(original);
  const starts = new Set(spans.map((s) => s.start));
  const ends = new Set(spans.map((s) => s.end));
  let o = 0; let t = 0;
  for (const g of a.groups) {
    if (!g || ![g.originalStart, g.originalEnd, g.translationStart, g.translationEnd].every(Number.isInteger) ||
      g.originalStart !== o || g.translationStart !== t || g.originalEnd <= o || g.translationEnd <= t ||
      g.originalEnd > original.length || g.translationEnd > text.length ||
      !starts.has(o) || !ends.has(g.originalEnd) || !text.slice(t, g.translationEnd).trim()) return null;
    o = g.originalEnd; t = g.translationEnd;
  }
  return o === original.length && t === text.length ? a as SentenceAlignment : null;
}

/** A newly translated group can represent one or several consecutive original sentences. */
export function translatedSentenceGroups(original: string, pairs: { originalIds: number[]; text: string }[]) {
  const spans = sentenceSpans(original);
  if (!pairs.length || pairs.some((p) => !p.originalIds.length || !p.text.trim()) ||
      !orderedCoverage(pairs.flatMap((p) => p.originalIds), spans.length)) throw new Error("Invalid sentence coverage");
  const text = pairs.map((p) => p.text.trim()).join(" ");
  let cursor = 0;
  const groups = pairs.map((pair, i) => {
    const first = spans[pair.originalIds[0] ?? -1]!;
    const last = spans[pair.originalIds.at(-1) ?? -1]!;
    const end = cursor + pair.text.trim().length + (i < pairs.length - 1 ? 1 : 0);
    const group = { originalStart: first.start, originalEnd: last.end, translationStart: cursor, translationEnd: end };
    cursor = end;
    return group;
  });
  const alignment = validSentenceAlignment({ version: 1, original, text, groups }, original, text);
  if (!alignment) throw new Error("Invalid translation alignment");
  return { text, alignment };
}

/** Align an existing translation by IDs only: the AI cannot rewrite either text. */
export function existingSentenceGroups(original: string, text: string,
  pairs: { originalIds: number[]; translationIds: number[] }[]): SentenceAlignment {
  const os = sentenceSpans(original); const ts = sentenceSpans(text);
  if (!pairs.length || pairs.some((p) => !p.originalIds.length || !p.translationIds.length) ||
    !orderedCoverage(pairs.flatMap((p) => p.originalIds), os.length) ||
    !orderedCoverage(pairs.flatMap((p) => p.translationIds), ts.length)) throw new Error("Invalid sentence coverage");
  const groups = pairs.map((p) => ({
    originalStart: os[p.originalIds[0] ?? -1]!.start, originalEnd: os[p.originalIds.at(-1) ?? -1]!.end,
    translationStart: ts[p.translationIds[0] ?? -1]!.start, translationEnd: ts[p.translationIds.at(-1) ?? -1]!.end,
  }));
  const alignment = validSentenceAlignment({ version: 1, original, text, groups }, original, text);
  if (!alignment) throw new Error("Invalid existing alignment");
  return alignment;
}
