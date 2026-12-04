import { afterEach, describe, expect, it, vi } from "vitest";
import { getBilingualState, saveBilingualState } from "./translation.storage";
import {
  TRANSLATION_LANGUAGE,
  cachedTranslation,
  emptyBilingualState,
  ownTranslation,
  translationBatch,
} from "./translation";

describe("bilingual reading rules", () => {
  afterEach(() => vi.unstubAllGlobals());
  function browserStorage() {
    const items = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => {
          items.set(key, value);
        },
      },
    });
  }
  it("defaults old saved books to columns without losing cached or own translations", () => {
    browserStorage();
    const legacy = emptyBilingualState();
    delete legacy.layout;
    legacy.cache["0"] = { original: "A", text: "А" };
    legacy.own = { title: "Перевод", paragraphs: ["А"], alignment: { "0": 0 } };
    saveBilingualState("old-book", legacy);
    expect(getBilingualState("old-book")).toEqual({ ...legacy, layout: "columns" });
  });
  it("restores each book's selected layout independently", () => {
    browserStorage();
    saveBilingualState("one", { ...emptyBilingualState(), layout: "stacked" });
    saveBilingualState("two", { ...emptyBilingualState(), layout: "columns" });
    expect(getBilingualState("one").layout).toBe("stacked");
    expect(getBilingualState("two").layout).toBe("columns");
  });
  it("uses Russian for this stage", () => {
    expect(TRANSLATION_LANGUAGE).toBe("ru");
  });
  it("translates only visible uncached paragraphs", () => {
    const state = emptyBilingualState();
    state.cache["1"] = { original: "B", text: "Б" };
    expect(translationBatch([2, 1, 2], ["A", "B", "C", "D"], state)).toEqual([
      { index: 2, text: "C" },
    ]);
  });
  it("does not reuse a translation for changed original text", () => {
    const state = emptyBilingualState();
    state.cache["0"] = { original: "A", text: "А" };
    expect(cachedTranslation(state, 0, "B")).toBeUndefined();
    expect(cachedTranslation(state, 0, "A")).toBe("А");
  });
  it("applies manual alignment rather than an unconfirmed positional pair", () => {
    const state = emptyBilingualState();
    state.own = { title: "Перевод", paragraphs: ["А", "Б"], alignment: {} };
    expect(ownTranslation(state, 0)).toEqual({ text: "А", target: 0, confirmed: false });
    state.own.alignment["0"] = 1;
    expect(ownTranslation(state, 0)).toEqual({ text: "Б", target: 1, confirmed: true });
  });
});
