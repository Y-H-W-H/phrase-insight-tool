import { describe, expect, it } from "vitest";
import { TRANSLATION_LANGUAGE, cachedTranslation, emptyBilingualState, ownTranslation, translationBatch } from "./translation";

describe("bilingual reading rules", () => {
  it("uses Russian for this stage", () => { expect(TRANSLATION_LANGUAGE).toBe("ru"); });
  it("translates only visible uncached paragraphs", () => {
    const state = emptyBilingualState();
    state.cache["1"] = { original: "B", text: "Б" };
    expect(translationBatch([2, 1, 2], ["A", "B", "C", "D"], state)).toEqual([{ index: 2, text: "C" }]);
  });
  it("does not reuse a translation for changed original text", () => {
    const state = emptyBilingualState(); state.cache["0"] = { original: "A", text: "А" };
    expect(cachedTranslation(state, 0, "B")).toBeUndefined();
    expect(cachedTranslation(state, 0, "A")).toBe("А");
  });
  it("applies manual alignment rather than an unconfirmed positional pair", () => {
    const state = emptyBilingualState(); state.own = { title: "Перевод", paragraphs: ["А", "Б"], alignment: {} };
    expect(ownTranslation(state, 0)).toEqual({ text: "А", target: 0, confirmed: false });
    state.own.alignment["0"] = 1;
    expect(ownTranslation(state, 0)).toEqual({ text: "Б", target: 1, confirmed: true });
  });
});