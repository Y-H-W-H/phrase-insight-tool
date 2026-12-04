import { Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cachedTranslation, ownTranslation, type BilingualState } from "@/lib/lectio/translation";

export function ParallelTranslation({
  state,
  index,
  original,
  pending,
  error,
  retry,
  onCorrect,
}: {
  state: BilingualState;
  index: number;
  original: string;
  pending: number[];
  error: string | null;
  retry: () => void;
  onCorrect: (index: number) => void;
}) {
  const own = state.mode === "own" ? ownTranslation(state, index) : null;
  const text = own ? own.text : cachedTranslation(state, index, original);
  return (
    <div className="min-w-0 text-left" lang="ru">
      <div className="mb-2 flex min-h-9 items-center justify-between gap-2 font-sans text-xs text-muted-foreground">
        <span>
          {state.mode === "own"
            ? `Мой перевод · ${own?.confirmed ? "пара подтверждена" : "пара не подтверждена"}`
            : "ИИ-перевод · русский"}
        </span>
        {state.mode === "own" && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Уточнить пару ${index + 1}`}
            title="Уточнить соответствие"
            onClick={() => onCorrect(index)}
          >
            <Link2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      {text ? (
        <p className="whitespace-pre-wrap break-words text-foreground">{text}</p>
      ) : state.mode === "own" ? (
        <p className="text-sm text-muted-foreground">Нет соответствующего абзаца.</p>
      ) : error ? (
        <div className="space-y-2 font-sans text-sm text-muted-foreground">
          <p role="alert">{error}</p>
          <Button variant="outline" size="sm" onClick={retry}>
            Повторить перевод
          </Button>
        </div>
      ) : (
        <div
          className="flex items-center gap-2 font-sans text-sm text-muted-foreground"
          role="status"
        >
          {pending.includes(index) && <Loader2 className="h-4 w-4 animate-spin" />}{" "}
          {pending.includes(index) ? "Перевожу…" : "Ожидает перевода…"}
        </div>
      )}
    </div>
  );
}
