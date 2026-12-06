/** A position in the original, independent of translation and page dimensions. */
export type ReadingPosition = {
  version: 1;
  paragraphIndex: number;
  characterOffset: number;
  viewportOffset: number;
};

export function validReadingPosition(value: unknown, originals: string[]): ReadingPosition | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<ReadingPosition>;
  if (v.version !== 1 || !Number.isInteger(v.paragraphIndex) ||
      typeof v.paragraphIndex !== "number" || v.paragraphIndex < 0 ||
      !Number.isInteger(v.characterOffset) || typeof v.characterOffset !== "number" ||
      v.characterOffset < 0 || typeof v.viewportOffset !== "number" ||
      !Number.isFinite(v.viewportOffset)) return null;
  const text = originals[v.paragraphIndex];
  if (!text || v.characterOffset >= text.length) return null;
  return { version: 1, paragraphIndex: v.paragraphIndex,
    characterOffset: v.characterOffset, viewportOffset: v.viewportOffset };
}

export function originalProgress(originals: string[], position: ReadingPosition): number {
  const total = originals.reduce((sum, p) => sum + p.length, 0);
  if (!total) return 0;
  const before = originals.slice(0, position.paragraphIndex).reduce((sum, p) => sum + p.length, 0);
  return Math.min(1, Math.max(0, (before + position.characterOffset) / total));
}

export function legacyScrollTop(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}