import { useRef, useState } from "react";
import { Columns2, Rows2, FileUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { parseEpub } from "@/lib/lectio/epub";
import { paragraphs } from "@/lib/lectio/text";
import { ownTranslation, type BilingualState } from "@/lib/lectio/translation";

type Props = {
  state: BilingualState;
  update: (fn: (s: BilingualState) => BilingualState) => void;
  original: string[];
  correcting: number | null;
  onCorrect: (index: number | null) => void;
};
export function BilingualTools({ state, update, original, correcting, onCorrect }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [target, setTarget] = useState("0");
  const importFile = async (file: File) => {
    setImporting(true);
    try {
      if (!/\.(epub|txt)$/i.test(file.name)) throw new Error("Выберите TXT или EPUB.");
      const parsed = /\.epub$/i.test(file.name)
        ? await parseEpub(file)
        : { content: await file.text(), title: file.name };
      const texts = paragraphs(parsed.content);
      if (!texts.length) throw new Error("В файле нет текста.");
      update((s) => ({
        ...s,
        enabled: true,
        mode: "own",
        own: { title: parsed.title ?? file.name, paragraphs: texts, alignment: {} },
      }));
      toast.success("Перевод загружен");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось загрузить перевод.");
    } finally {
      setImporting(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".txt,.epub"
        className="hidden"
        aria-label="Файл перевода"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importFile(f);
        }}
      />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant={state.enabled ? "secondary" : "ghost"}
            size="icon"
            aria-label="Билингвальное чтение"
            title="Билингвальное чтение"
          >
            <Columns2 className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 space-y-4">
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Оригинал и перевод</span>
            <Switch
              checked={state.enabled}
              onCheckedChange={(enabled) => update((s) => ({ ...s, enabled }))}
            />
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Расположение</span>
            <div className="flex gap-1" role="group" aria-label="Расположение перевода">
              <Button
                size="icon"
                variant={state.layout !== "stacked" ? "secondary" : "ghost"}
                aria-label="Рядом"
                title="Рядом"
                aria-pressed={state.layout !== "stacked"}
                onClick={() => update((s) => ({ ...s, layout: "columns" }))}
              >
                <Columns2 className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant={state.layout === "stacked" ? "secondary" : "ghost"}
                aria-label="Друг под другом"
                title="Друг под другом"
                aria-pressed={state.layout === "stacked"}
                onClick={() => update((s) => ({ ...s, layout: "stacked" }))}
              >
                <Rows2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Русский</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={state.mode === "ai" ? "default" : "outline"}
              onClick={() => update((s) => ({ ...s, mode: "ai", enabled: true }))}
            >
              ИИ-перевод
            </Button>
            <Button
              size="sm"
              disabled={!state.own}
              variant={state.mode === "own" ? "default" : "outline"}
              onClick={() => update((s) => ({ ...s, mode: "own", enabled: true }))}
            >
              Мой перевод
            </Button>
          </div>
          {state.own && (
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
                {state.own.title}
              </p>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Удалить мой перевод"
                onClick={() => update((s) => ({ ...s, own: null, mode: "ai" }))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
          <Button
            variant="outline"
            className="w-full"
            disabled={importing}
            onClick={() => input.current?.click()}
          >
            {importing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="mr-2 h-4 w-4" />
            )}
            Загрузить TXT / EPUB
          </Button>
        </PopoverContent>
      </Popover>
      <Dialog
        open={correcting !== null}
        onOpenChange={(open) => {
          if (!open) onCorrect(null);
        }}
      >
        <DialogContent
          className="max-h-[85dvh] overflow-y-auto"
          onOpenAutoFocus={() => {
            if (correcting !== null)
              setTarget(String(ownTranslation(state, correcting)?.target ?? correcting));
          }}
        >
          <DialogHeader>
            <DialogTitle>Соответствие абзацев</DialogTitle>
          </DialogHeader>
          <p className="font-serif text-sm leading-relaxed">
            {correcting !== null ? original[correcting] : ""}
          </p>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger aria-label="Абзац перевода">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {state.own?.paragraphs.map((p, i) => (
                <SelectItem key={i} value={String(i)}>
                  {i + 1}. {p.slice(0, 70)}
                  {p.length > 70 ? "…" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {state.own?.paragraphs[Number(target)]}
          </p>
          <Button
            onClick={() => {
              if (correcting === null || !state.own?.paragraphs[Number(target)]) return;
              const index = correcting;
              update((s) =>
                s.own
                  ? {
                      ...s,
                      own: {
                        ...s.own,
                        alignment: { ...s.own.alignment, [String(index)]: Number(target) },
                        sentenceAlignments: Object.fromEntries(Object.entries(s.own.sentenceAlignments ?? {}).filter(([key]) => key !== String(index))),
                      },
                    }
                  : s,
              );
              onCorrect(null);
            }}
          >
            Подтвердить пару
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
