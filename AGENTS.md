<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep bilingual translation models/cache separate from Analysis and research evidence; generated translations are never primary-source quotations.
- Mount bilingual reading state only after hydration, keyed by book ID; local book data and legacy vocabulary/history must remain independent.
- Persist bilingual layout in the existing per-book bilingual namespace with a columns default for older records; this preserves cached translations and makes layout independent of viewport width.
- Translate only visible original paragraphs with one batch in flight, exact-text cache validation, and explicit retry after failure; this prevents duplicate cost and stale translations.
- Restore reader positions through per-book original paragraph/character anchors after hydration, with legacy pixel fallback; the reader alone owns scroll restoration so translation and typography cannot change the saved location.
- Keep sentence alignment as optional exact-text bilingual metadata with contiguous coverage; retain one original paragraph node and absolute character offsets so parallel rows cannot corrupt selection or reading anchors.
- Align existing translations only on explicit request and share the single bilingual AI queue; ID-only matching preserves imported and cached wording without silent retranslations.
