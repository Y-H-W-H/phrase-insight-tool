import { emptyBilingualState, type BilingualState } from "./translation";

// Keep local personal-book storage independent of legacy history/vocabulary and research.
const key = (bookId: string) => `lectio.bilingual.ru.v1:${bookId}`;
export function getBilingualState(bookId: string): BilingualState {
  if (typeof window === "undefined") return emptyBilingualState();
  try {
    const raw = window.localStorage.getItem(key(bookId));
    if (!raw) return emptyBilingualState();
    const value = JSON.parse(raw) as BilingualState;
    if (
      value.version !== 1 ||
      !value.cache ||
      typeof value.enabled !== "boolean" ||
      !["ai", "own"].includes(value.mode)
    )
      return emptyBilingualState();
    return { ...value, layout: value.layout === "stacked" ? "stacked" : "columns" };
  } catch {
    return emptyBilingualState();
  }
}
export function saveBilingualState(bookId: string, state: BilingualState) {
  // Unlike the legacy writer, report quota failures instead of silently claiming persistence.
  window.localStorage.setItem(key(bookId), JSON.stringify(state));
}
