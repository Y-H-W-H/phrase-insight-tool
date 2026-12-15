import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { Book } from "@/lib/lectio/types";
import { paragraphs } from "@/lib/lectio/text";
import { alignTranslatedParagraph, translateParagraphs } from "@/lib/lectio/translation.functions";
import { getBilingualState, saveBilingualState } from "@/lib/lectio/translation.storage";
import { bilingualAlignment, bilingualText, ownTranslation, translationBatch, type BilingualState } from "@/lib/lectio/translation";

/** Mounted only in the hydrated reader, keyed by book ID. One batch in flight; failures pause the queue. */
export function useBilingual(book: Book) {
  const [state, setState] = useState(() => getBilingualState(book.id));
  const latest = useRef(state);
  const [visible, setVisible] = useState<number[]>([]);
  const [pending, setPending] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [alignmentRequest, setAlignmentRequest] = useState<number | null>(null);
  const [alignmentErrors, setAlignmentErrors] = useState<Record<string, string>>({});
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const originals = useMemo(() => paragraphs(book.content), [book.content]);
  const translate = useServerFn(translateParagraphs);
  const align = useServerFn(alignTranslatedParagraph);
  const update = useCallback((fn: (s: BilingualState) => BilingualState) => {
    const next = fn(latest.current);
    latest.current = next;
    setState(next);
    try { saveBilingualState(book.id, next); }
    catch { toast.error("Не удалось сохранить перевод: хранилище браузера заполнено."); }
  }, [book.id]);
  const onVisible = useCallback((indices: number[]) => {
    setVisible((old) => old.join(",") === indices.join(",") ? old : indices);
  }, []);

  useEffect(() => {
    if (!state.enabled || inFlight.current) return;
    if (alignmentRequest !== null) {
      const index = alignmentRequest;
      const original = originals[index];
      const text = original ? bilingualText(state, index, original) : undefined;
      const own = state.mode === "own" ? ownTranslation(state, index) : null;
      if (!visible.includes(index) || !original || !text || (own && !own.confirmed)) { setAlignmentRequest(null); return; }
      const mode = state.mode;
      const timer = window.setTimeout(async () => {
        if (inFlight.current) return;
        inFlight.current = true;
        setAlignmentRequest(null);
        setPending([index]);
        try {
          const result = await align({ data: { original, text } });
          if (result.error || !result.alignment) throw new Error(result.error ?? "Не удалось сопоставить предложения.");
          const current = latest.current;
          // Ignore completed matching if a user reassigned/replaced the imported paragraph meanwhile.
          if (mode === "own") {
            const currentOwn = ownTranslation(current, index);
            if (current.own && currentOwn?.confirmed && currentOwn.target === own?.target && currentOwn.text === text) {
              update((s) => s.own ? { ...s, own: { ...s.own, sentenceAlignments: { ...s.own.sentenceAlignments, [String(index)]: result.alignment! } } } : s);
            }
          } else {
            const entry = current.cache[String(index)];
            if (entry?.original === original && entry.text === text) update((s) => ({ ...s, cache: { ...s.cache, [String(index)]: { ...entry, alignment: result.alignment! } } }));
          }
        } catch (cause) {
          if (mounted.current) setAlignmentErrors((old) => ({ ...old, [String(index)]: cause instanceof Error && /[А-Яа-яЁё]/.test(cause.message) ? cause.message : "Не удалось сопоставить предложения. Тексты сохранены; повторите запрос." }));
        } finally {
          inFlight.current = false;
          if (mounted.current) { setPending([]); setRevision((v) => v + 1); }
        }
      }, 0);
      return () => window.clearTimeout(timer);
    }
    if (state.mode !== "ai" || error) return;
    const batch = translationBatch(visible, originals, state);
    if (!batch.length) return;
    const timer = window.setTimeout(async () => {
      if (inFlight.current) return;
      inFlight.current = true;
      setPending(batch.map((p) => p.index));
      try {
        const result = await translate({ data: { language: book.language, title: book.title, paragraphs: batch } });
        if (result.error) throw new Error(result.error);
        // Always cache completed work, even if the reader was closed during the request.
        const next = { ...latest.current, cache: { ...latest.current.cache } };
        for (const item of result.translations) {
          const original = originals[item.index];
          if (original) next.cache[String(item.index)] = { original, text: item.text, alignment: item.alignment };
        }
        latest.current = next;
        saveBilingualState(book.id, next);
        if (mounted.current) setState(next);
      } catch (cause) {
        if (mounted.current) setError(cause instanceof Error && /[А-Яа-яЁё]/.test(cause.message)
          ? cause.message : "Не удалось получить перевод. Проверьте соединение и повторите запрос.");
      } finally {
        inFlight.current = false;
        // Effect can have cleaned up after scrolling; don't leave the mounted reader stuck.
        if (mounted.current) { setPending([]); setRevision((v) => v + 1); }
      }
    }, 450);
    return () => { window.clearTimeout(timer); };
  }, [state, visible, originals, error, revision, translate, align, alignmentRequest, update, book.id, book.language, book.title]);

  const requestAlignment = (index: number) => {
    const original = originals[index];
    if (!original || !visible.includes(index) || bilingualAlignment(latest.current, index, original)) return;
    setAlignmentErrors((old) => Object.fromEntries(Object.entries(old).filter(([key]) => key !== String(index))));
    setAlignmentRequest(index);
  };
  return { state, update, originals, onVisible, pending, error, alignmentErrors, requestAlignment, retry: () => setError(null) };
}