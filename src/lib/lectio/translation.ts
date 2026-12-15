/** Separate from Analysis and research evidence: a translation is not a source quotation. */
import { validSentenceAlignment, type SentenceAlignment } from "./sentence-alignment";
export const TRANSLATION_LANGUAGE = "ru";
export const TRANSLATION_VERSION = 1;
export type BilingualLayout = "columns" | "stacked";
export type TranslationEntry = { original: string; text: string; alignment?: SentenceAlignment };
export type BilingualState = {
  version: 1;
  enabled: boolean;
  layout?: BilingualLayout;
  mode: "ai" | "own";
  cache: Record<string, TranslationEntry>;
  own: { title: string; paragraphs: string[]; alignment: Record<string, number>; sentenceAlignments?: Record<string, SentenceAlignment> } | null;
};
export function emptyBilingualState(): BilingualState {
  return { version: 1, enabled: false, layout: "columns", mode: "ai", cache: {}, own: null };
}
export function cachedTranslation(state: BilingualState, index: number, original: string) {
  const entry = state.cache[String(index)];
  return entry?.original === original ? entry.text : undefined;
}
export function ownTranslation(state: BilingualState, index: number) {
  const own = state.own;
  if (!own) return null;
  const confirmed = Object.hasOwn(own.alignment, String(index));
  const target = own.alignment[String(index)] ?? index;
  return { text: own.paragraphs[target] ?? "", target, confirmed };
}
export function bilingualText(state: BilingualState, index: number, original: string) {
  return state.mode === "own" ? ownTranslation(state, index)?.text : cachedTranslation(state, index, original);
}
export function bilingualAlignment(state: BilingualState, index: number, original: string) {
  const text = bilingualText(state, index, original);
  if (!text || (state.mode === "own" && !ownTranslation(state, index)?.confirmed)) return null;
  const value = state.mode === "own" ? state.own?.sentenceAlignments?.[String(index)] : state.cache[String(index)]?.alignment;
  return validSentenceAlignment(value, original, text);
}
export function translationBatch(indices: number[], originals: string[], state: BilingualState) {
  return [...new Set(indices)]
    .sort((a, b) => a - b)
    .filter((i) => originals[i] && !cachedTranslation(state, i, originals[i] ?? ""))
    .slice(0, 4)
    .map((index) => ({ index, text: originals[index] ?? "" }));
}
