import { afterEach, describe, expect, it, vi } from "vitest";
import { legacyScrollTop, originalProgress, validReadingPosition, type ReadingPosition } from "./reading-position";
import { getBooks, updateBook } from "./storage";

const position: ReadingPosition = { version: 1, paragraphIndex: 1, characterOffset: 450, viewportOffset: -7 };
const originals = ["a".repeat(100), "b".repeat(900)];

describe("original-text reading positions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps a character within a long paragraph, not just its beginning", () => {
    expect(validReadingPosition(position, originals)).toEqual(position);
    expect(originalProgress(originals, position)).toBe(0.55);
  });
  it("progress depends on original characters, not viewport offsets or translations", () => {
    expect(originalProgress(originals, { ...position, viewportOffset: 700 })).toBe(0.55);
    expect(originalProgress(originals, { ...position, characterOffset: 650 })).toBe(0.75);
  });
  it("retains pixel fallback for old books without a text position", () => {
    expect(validReadingPosition(undefined, originals)).toBeNull();
    expect(legacyScrollTop(1234)).toBe(1234);
  });
  it("rejects missing paragraphs and out-of-range characters", () => {
    expect(validReadingPosition({ ...position, paragraphIndex: 2 }, originals)).toBeNull();
    expect(validReadingPosition({ ...position, characterOffset: 900 }, originals)).toBeNull();
    expect(validReadingPosition({ ...position, characterOffset: -1 }, originals)).toBeNull();
    expect(validReadingPosition({ ...position, viewportOffset: NaN }, originals)).toBeNull();
    expect(validReadingPosition({ ...position, version: 2 }, originals)).toBeNull();
    expect(legacyScrollTop(Infinity)).toBe(0);
  });
  it("updates one book without changing another or legacy personal data", () => {
    const items = new Map<string, string>([
      ["lectio.seeded.v1", "true"],
      ["lectio.books.v1", JSON.stringify([
        { id: "one", content: "A", scrollTop: 40, progress: 0.1 },
        { id: "two", content: "B", scrollTop: 80, progress: 0.2 },
      ])],
      ["lectio.vocab.v1", "legacy-vocab"],
      ["lectio.history.v1", "legacy-history"],
      ["lectio.bilingual.ru.v1:one", "cached-translation"],
    ]);
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
    } });
    updateBook("one", { readingPosition: position, scrollTop: 1234, progress: 0.55 });
    expect(getBooks().find((b) => b.id === "one")?.readingPosition).toEqual(position);
    expect(getBooks().find((b) => b.id === "two")).toEqual({ id: "two", content: "B", scrollTop: 80, progress: 0.2 });
    expect(items.get("lectio.vocab.v1")).toBe("legacy-vocab");
    expect(items.get("lectio.history.v1")).toBe("legacy-history");
    expect(items.get("lectio.bilingual.ru.v1:one")).toBe("cached-translation");
  });
});