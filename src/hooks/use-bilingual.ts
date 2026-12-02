import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { Book } from "@/lib/lectio/types";
import { paragraphs } from "@/lib/lectio/text";
import { translateParagraphs } from "@/lib/lectio/translation.functions";
import { getBilingualState, saveBilingualState } from "@/lib/lectio/translation.storage";
import { translationBatch, type BilingualState } from "@/lib/lectio/translation";

/** Mounted only in the hydrated reader, keyed by book ID. One batch in flight; failures pause the queue. */
export function useBilingual(book: Book) {
  const [state, setState] = useState(() => getBilingualState(book.id));
  const latest = useRef(state);
  const [visible, setVisible] = useState<number[]>([]);
  const [pending, setPending] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const originals = useMemo(() => paragraphs(book.content), [book.content]);
  const translate = useServerFn(translateParagraphs);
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
    if (!state.enabled || state.mode !== "ai" || error || inFlight.current) return;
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
          if (original) next.cache[String(item.index)] = { original, text: item.text };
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
  }, [state, visible, originals, error, revision, translate, book.id, book.language, book.title]);

  return { state, update, originals, onVisible, pending, error, retry: () => setError(null) };
}