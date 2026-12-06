import { useLayoutEffect, useMemo, useRef } from "react";
import type { Book } from "@/lib/lectio/types";
import { paragraphs } from "@/lib/lectio/text";
import { updateBook } from "@/lib/lectio/storage";
import { legacyScrollTop, originalProgress, validReadingPosition, type ReadingPosition } from "@/lib/lectio/reading-position";

/** Resolve a character through all text nodes, including studied-word spans. */
function characterRange(element: HTMLElement, offset: number): Range | null {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode();
  while (node) {
    const length = node.textContent?.length ?? 0;
    if (remaining < length) {
      const range = document.createRange();
      range.setStart(node, remaining);
      range.setEnd(node, remaining + 1);
      return range;
    }
    remaining -= length;
    node = walker.nextNode();
  }
  return null;
}

/** First character on the line crossing the reading guide; logarithmic in paragraph length. */
function offsetAtLine(element: HTMLElement, guide: number): number {
  let lo = 0;
  let hi = Math.max(0, (element.textContent?.length ?? 1) - 1);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const rect = characterRange(element, mid)?.getBoundingClientRect();
    if (rect && rect.bottom <= guide) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Mounted in the hydrated, book-keyed reader. Never stores positions in translation/research. */
export function useReadingPosition(book: Book) {
  const readerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const initialBook = useRef(book);
  const originals = useMemo(() => paragraphs(book.content), [book.content]);

  useLayoutEffect(() => {
    const root = readerRef.current;
    const header = headerRef.current;
    if (!root || !header) return;
    const snapshot = initialBook.current;
    let anchor = validReadingPosition(snapshot.readingPosition, originals);
    let alive = true;
    let initialized = false;
    let adjusting = false;
    let frame = 0;
    let releaseFrame = 0;
    let saveTimer = 0;
    let manualUntil = 0;
    let dirty = false;
    let savedScroll = legacyScrollTop(snapshot.scrollTop);
    const elements = Array.from(root.querySelectorAll<HTMLElement>("p[data-para]"));
    const guide = () => header.getBoundingClientRect().bottom + 12;

    const capture = () => {
      const y = guide();
      // In a translation-only gap, retain the last preceding original character.
      const element = elements.find((p) => p.getBoundingClientRect().bottom > y) ?? elements.at(-1);
      if (!element) return;
      const index = Number(element.dataset["para"]);
      const offset = offsetAtLine(element, y);
      const rect = characterRange(element, offset)?.getBoundingClientRect();
      if (!rect) return;
      anchor = { version: 1, paragraphIndex: index, characterOffset: offset, viewportOffset: rect.top - y };
      savedScroll = window.scrollY;
      dirty = true;
    };
    const persist = () => {
      window.clearTimeout(saveTimer);
      saveTimer = 0;
      if (!initialized || !anchor || !dirty) return;
      dirty = false;
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      updateBook(snapshot.id, { readingPosition: anchor, scrollTop: savedScroll,
        progress: atEnd ? 1 : originalProgress(originals, anchor) });
    };
    const scheduleSave = () => {
      if (!saveTimer) saveTimer = window.setTimeout(persist, 250);
    };
    const restore = () => {
      if (!alive) return;
      frame = 0;
      if (performance.now() < manualUntil) return;
      let target = savedScroll;
      if (anchor) {
        const element = elements[anchor.paragraphIndex];
        const rect = element ? characterRange(element, anchor.characterOffset)?.getBoundingClientRect() : undefined;
        if (rect) target = window.scrollY + rect.top - guide() - anchor.viewportOffset;
      }
      adjusting = true;
      window.cancelAnimationFrame(releaseFrame);
      window.scrollTo({ top: Math.max(0, target), behavior: "instant" });
      // Keep the original character and offset through all subsequent layout changes.
      savedScroll = window.scrollY;
      if (!anchor) capture();
      initialized = true;
      dirty = true;
      releaseFrame = window.requestAnimationFrame(() => {
        releaseFrame = window.requestAnimationFrame(() => { adjusting = false; scheduleSave(); });
      });
    };
    const scheduleRestore = () => {
      if (!frame) frame = window.requestAnimationFrame(restore);
    };
    const manualInput = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) return;
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable], [role=slider]")) return;
      }
      manualUntil = performance.now() + 180;
      adjusting = false;
      initialized = true;
      window.cancelAnimationFrame(frame);
      frame = 0;
      window.cancelAnimationFrame(releaseFrame);
    };
    const onScroll = () => {
      if (!initialized || adjusting) return;
      // Includes scrollbar dragging and external scroll commands, not just wheel/touch.
      manualUntil = performance.now() + 180;
      capture();
      scheduleSave();
    };
    const flush = () => persist();
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    const observer = new ResizeObserver(scheduleRestore);
    observer.observe(root);
    observer.observe(header);
    // The reader owns anchoring, not the browser's translation-dependent scroll anchor.
    const previousOverflowAnchor = document.documentElement.style.overflowAnchor;
    document.documentElement.style.overflowAnchor = "none";
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", manualInput, { passive: true });
    window.addEventListener("touchmove", manualInput, { passive: true });
    window.addEventListener("keydown", manualInput);
    window.addEventListener("resize", scheduleRestore);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    document.fonts.addEventListener("loadingdone", scheduleRestore);
    // Defer to the first frame after mounting so route navigation has settled.
    scheduleRestore();
    return () => {
      alive = false;
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(releaseFrame);
      flush();
      window.clearTimeout(saveTimer);
      document.documentElement.style.overflowAnchor = previousOverflowAnchor;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", manualInput);
      window.removeEventListener("touchmove", manualInput);
      window.removeEventListener("keydown", manualInput);
      window.removeEventListener("resize", scheduleRestore);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      document.fonts.removeEventListener("loadingdone", scheduleRestore);
    };
  }, [book.id, originals]);

  return { readerRef, headerRef };
}