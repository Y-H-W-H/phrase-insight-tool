import { Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bilingualAlignment, bilingualText, ownTranslation, type BilingualState } from "@/lib/lectio/translation";

export type TranslationPart = "label" | "text" | "all";
export function ParallelTranslation({ state, index, original, pending, error, retry, onCorrect,
  onAlign, alignmentError, part = "all",
}: {
  state: BilingualState; index: number; original: string; pending: number[]; error: string | null;
  retry: () => void; onCorrect: (index: number) => void; onAlign: (index: number) => void;
  alignmentError?: string; part?: TranslationPart;
}) {
  const own = state.mode === "own" ? ownTranslation(state, index) : null;
  const text = bilingualText(state, index, original);
  const alignment = state.layout !== "stacked" ? bilingualAlignment(state, index, original) : null;
  const label = (
    <div className="flex min-h-9 items-center justify-between gap-2 font-sans text-xs text-muted-foreground">
      <span>{state.mode === "own" ? `Мой перевод · ${own?.confirmed ? "пара подтверждена" : "пара не подтверждена"}` : "ИИ-перевод · русский"}</span>
      {state.mode === "own" && <Button variant="ghost" size="icon" aria-label={`Уточнить пару ${index + 1}`} title="Уточнить соответствие" onClick={() => onCorrect(index)}><Link2 className="h-4 w-4" /></Button>}
    </div>
  );
  if (part === "label") return label;
  if (alignment && part === "text") return (
    <p lang="ru" className="grid min-w-0 grid-rows-subgrid text-left text-foreground" style={{ gridRow: `2 / span ${alignment.groups.length}`, gridColumn: 2, marginBottom: 0 }}>
      {alignment.groups.map((group, row) => <span key={row} data-testid={`translation-sentence-${index}-${row}`} className="block min-w-0 whitespace-pre-wrap break-words" style={{ gridRow: row + 1 }}>{text!.slice(group.translationStart, group.translationEnd)}</span>)}
    </p>
  );
  return (
    <div className="min-w-0 text-left" lang="ru">
      {part === "all" && <div className="mb-2">{label}</div>}
      {text ? <>
        <p className="whitespace-pre-wrap break-words text-foreground">{text}</p>
        {state.layout !== "stacked" && !alignment && (!own || own.confirmed) && <div className="space-y-1 font-sans text-xs text-muted-foreground">
          {alignmentError && <p role="alert">{alignmentError}</p>}
          <Button variant="outline" size="sm" disabled={pending.length > 0} aria-label={`Выровнять предложения абзаца ${index + 1}`} onClick={() => onAlign(index)}>
            {pending.includes(index) ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" />Сопоставляю…</> : "Выровнять предложения"}
          </Button>
          <div>Сопоставление с помощью ИИ расходует кредиты. Текст не меняется.</div>
        </div>}
      </> : state.mode === "own" ? <p className="text-sm text-muted-foreground">Нет соответствующего абзаца.</p>
      : error ? <div className="space-y-2 font-sans text-sm text-muted-foreground"><p role="alert">{error}</p><Button variant="outline" size="sm" onClick={retry}>Повторить перевод</Button></div>
      : <div className="flex items-center gap-2 font-sans text-sm text-muted-foreground" role="status">{pending.includes(index) && <Loader2 className="h-4 w-4 animate-spin" />}{pending.includes(index) ? "Перевожу…" : "Ожидает перевода…"}</div>}
    </div>
  );
}
