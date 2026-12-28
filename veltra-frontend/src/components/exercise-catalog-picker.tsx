"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  exerciseCatalogImageUrl,
  searchExerciseCatalog,
} from "@/lib/api/exercise-catalog";
import type { ExerciseCatalogItem } from "@/lib/api/types";
import { STRENGTH_WORKOUT_INPUT_CLASS } from "@/lib/strength-workout-form";

interface ExerciseCatalogPickerProps {
  onSelect: (name: string) => void;
  onUseFreeName: () => void;
}

type PickerStatus = "idle" | "loading" | "success" | "empty" | "error";

const SEARCH_DEBOUNCE_MS = 300;

function CatalogCard({
  item,
  onSelect,
}: {
  item: ExerciseCatalogItem;
  onSelect: (name: string) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.name)}
      className="flex w-full items-start gap-3 rounded-md border border-surface-container-highest bg-surface-container-low p-3 text-left transition-colors hover:border-primary hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {!imageFailed && (
        <img
          src={exerciseCatalogImageUrl(item.id)}
          alt={`Imagem de ${item.name}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="h-20 w-20 shrink-0 rounded-md bg-surface-container object-cover"
        />
      )}
      <span className="min-w-0 space-y-1">
        <span className="block font-geist text-sm font-medium text-on-surface">
          {item.name}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Atribuição: {item.attribution}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Autor: {item.author}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Licença: {item.license}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Imagem — atribuição: {item.imageAttribution}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Imagem — autor: {item.imageAuthor}
        </span>
        <span className="block text-xs text-on-surface-variant">
          Imagem — licença: {item.imageLicense}
        </span>
      </span>
    </button>
  );
}

export function ExerciseCatalogPicker({
  onSelect,
  onUseFreeName,
}: ExerciseCatalogPickerProps) {
  const inputId = useId();
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState<PickerStatus>("idle");
  const [items, setItems] = useState<ExerciseCatalogItem[]>([]);
  const [lastTerm, setLastTerm] = useState("");
  const requestSeq = useRef(0);

  async function runSearch(query: string) {
    const seq = ++requestSeq.current;
    setLastTerm(query);
    setStatus("loading");
    setItems([]);
    try {
      const results = await searchExerciseCatalog(query);
      if (seq !== requestSeq.current) return;
      setItems(results);
      setStatus(results.length > 0 ? "success" : "empty");
    } catch {
      if (seq !== requestSeq.current) return;
      setItems([]);
      setStatus("error");
    }
  }

  useEffect(() => {
    const trimmed = term.trim();
    requestSeq.current += 1;
    setItems([]);
    if (!trimmed) {
      setStatus("idle");
      setLastTerm("");
      return;
    }
    setStatus("idle");
    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  useEffect(() => {
    return () => {
      requestSeq.current += 1;
    };
  }, []);

  return (
    <div className="mt-3 space-y-3 rounded-md border border-surface-container-highest bg-surface-container-lowest p-3">
      <div>
        <label
          htmlFor={inputId}
          className="mb-1 block text-xs text-on-surface-variant"
        >
          Buscar exercício
        </label>
        <div className="flex items-center gap-2">
          <Search
            size={16}
            className="shrink-0 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="search"
            value={term}
            placeholder="Ex: supino"
            autoComplete="off"
            onChange={(event) => setTerm(event.target.value)}
            className={STRENGTH_WORKOUT_INPUT_CLASS}
          />
        </div>
      </div>

      {status === "loading" && (
        <p role="status" className="text-xs text-on-surface-variant">
          Carregando catálogo de exercícios…
        </p>
      )}

      {status === "empty" && (
        <p className="text-xs text-on-surface-variant">
          Nenhum exercício encontrado no catálogo.
        </p>
      )}

      {status === "error" && (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-error/30 bg-error-container px-3 py-2"
        >
          <p className="text-xs text-on-error-container">
            Não foi possível carregar o catálogo de exercícios. Tente novamente.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void runSearch(lastTerm)}
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {status === "success" && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id}>
              <CatalogCard item={item} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}

      <Button type="button" variant="ghost" size="sm" onClick={onUseFreeName}>
        Usar nome livre
      </Button>
    </div>
  );
}
