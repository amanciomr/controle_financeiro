"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { commitImport, previewImportAction } from "@/app/actions/import";
import { parseCsv } from "@/lib/domain/csv";
import { formatDayMonth } from "@/lib/domain/dates";
import type { ImportPreview, ImportRow } from "@/lib/domain/import";
import { formatBRL } from "@/lib/domain/money";
import { cx } from "./ui";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const PAGE = 100;

type Filter = "all" | "errors" | "warnings" | "duplicates";

export interface WizardCategory {
  id: string;
  name: string;
  kind: "income" | "expense";
  parentName: string | null;
}

/** Lê o arquivo como UTF-8; se vier do Excel em codificação antiga, tenta Windows-1252. */
async function readText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(buffer) : utf8;
}

export function ImportWizard({ categories }: { categories: WizardCategory[] }) {
  const [step, setStep] = useState<"pick" | "preview" | "done">("pick");
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [included, setIncluded] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [pending, start] = useTransition();

  const categoryName = useMemo(() => {
    const map = new Map(
      categories.map((c) => [c.id, c.parentName ? `${c.parentName} › ${c.name}` : c.name]),
    );
    return (row: ImportRow) =>
      row.categoryId
        ? (map.get(row.categoryId) ?? "—")
        : (preview?.unknownCategories.find((u) => u.key === row.unknownCategory)?.name ?? "—");
  }, [categories, preview]);

  function reset() {
    setStep("pick");
    setPreview(null);
    setTable([]);
    setMappings({});
    setIncluded(new Set());
    setFilter("all");
    setShown(PAGE);
    setError(null);
  }

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      return setError(
        'Esse arquivo é de planilha. No Excel ou Google Planilhas, use "Salvar como / Fazer download → CSV" e envie o .csv.',
      );
    }
    if (file.size > MAX_FILE_BYTES)
      return setError("Arquivo grande demais (máximo 2 MB). Divida em partes.");
    const parsed = parseCsv(await readText(file));
    start(async () => {
      const res = await previewImportAction(parsed);
      if (!res.ok) return setError(res.error);
      setFileName(file.name);
      setTable(parsed);
      setPreview(res.data);
      setMappings(Object.fromEntries(res.data.unknownCategories.map((u) => [u.key, "create"])));
      setStep("preview");
    });
  }

  function confirm() {
    if (!preview) return;
    start(async () => {
      setError(null);
      const res = await commitImport({
        table,
        fileName,
        mappings,
        includeDuplicates: [...included],
      });
      if (!res.ok) return setError(res.error);
      setResult({ imported: res.data.imported, skipped: res.data.skipped });
      setStep("done");
    });
  }

  if (step === "done" && result) {
    return (
      <div className="space-y-3 rounded-2xl border border-accent/40 bg-accent/5 p-4 text-center">
        <div className="text-4xl">✅</div>
        <p className="text-lg font-semibold">{result.imported} lançamentos importados</p>
        {result.skipped > 0 && (
          <p className="text-sm text-muted">
            {result.skipped} linhas ficaram de fora (erro ou duplicadas).
          </p>
        )}
        <div className="flex gap-2">
          <Link href="/lancamentos" className="btn-primary flex-1">
            Ver lançamentos
          </Link>
          <button type="button" className="btn-ghost flex-1" onClick={reset}>
            Importar outro
          </button>
        </div>
        <p className="text-xs text-muted">
          Se algo não ficou certo, use “desfazer” no histórico abaixo.
        </p>
      </div>
    );
  }

  if (step === "pick" || !preview) {
    return (
      <div className="space-y-3">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-card p-6 text-center">
          <span className="text-3xl" aria-hidden>
            📄
          </span>
          <span className="font-semibold">
            {pending ? "Lendo o arquivo…" : "Escolher arquivo CSV"}
          </span>
          <span className="text-xs text-muted">Até 5.000 linhas e 2 MB</span>
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {error && (
          <p className="rounded-xl border border-neg/40 p-3 text-sm text-neg" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  const rows = preview.rows;
  const counts = {
    ready: rows.filter((r) => !r.errors.length && !r.duplicate).length,
    warnings: rows.filter((r) => !r.errors.length && r.warnings.length).length,
    errors: rows.filter((r) => r.errors.length).length,
    duplicates: rows.filter((r) => !r.errors.length && r.duplicate).length,
  };
  const toImport =
    counts.ready +
    [...included].filter((l) => rows.some((r) => r.line === l && r.duplicate)).length;
  const confirmButton = (
    <button
      type="button"
      className="btn-primary w-full py-3 text-base"
      disabled={pending || toImport === 0}
      onClick={confirm}
    >
      {pending
        ? "Importando…"
        : `Importar ${toImport} ${toImport === 1 ? "lançamento" : "lançamentos"}`}
    </button>
  );
  const visible = rows.filter((r) =>
    filter === "errors"
      ? r.errors.length
      : filter === "warnings"
        ? !r.errors.length && r.warnings.length
        : filter === "duplicates"
          ? !r.errors.length && r.duplicate
          : true,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate">
          📄 <strong>{fileName}</strong> · {rows.length} linhas
        </span>
        <button type="button" className="shrink-0 text-accent" onClick={reset}>
          trocar arquivo
        </button>
      </div>

      {preview.fileErrors.length > 0 ? (
        <div className="rounded-xl border border-neg/40 p-3 text-sm text-neg" role="alert">
          {preview.fileErrors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      ) : (
        <>
          <p className="text-sm">
            <strong>
              {toImport} {toImport === 1 ? "lançamento pronto" : "lançamentos prontos"} para
              importar
            </strong>
            {counts.errors > 0 && ` · ${counts.errors} com erro`}
            {counts.duplicates > 0 && ` · ${counts.duplicates} já existem`}
          </p>
          <div className="grid grid-cols-2 gap-2 text-sm" role="group" aria-label="Filtrar linhas">
            {(
              [
                ["all", `Todas (${rows.length})`],
                ["warnings", `⚠️ Avisos (${counts.warnings})`],
                ["errors", `⛔ Erros (${counts.errors})`],
                ["duplicates", `🔁 Já existem (${counts.duplicates})`],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                className="chip justify-center"
                onClick={() => {
                  setFilter(f);
                  setShown(PAGE);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {counts.errors > 0 && (
            <p className="text-xs text-muted">
              Linhas com erro não entram. Corrija na planilha e envie de novo, ou importe só as
              outras agora.
            </p>
          )}
          {preview.ignoredColumns.length > 0 && (
            <p className="text-xs text-muted">
              Colunas ignoradas: {preview.ignoredColumns.join(", ")}.
            </p>
          )}

          {preview.unknownCategories.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
              <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
                Categorias novas na planilha
              </h2>
              {preview.unknownCategories.map((u) => (
                <div key={u.key}>
                  <label className="label" htmlFor={`map-${u.key}`}>
                    “{u.name}” ({u.kind === "expense" ? "despesa" : "receita"}, {u.count}{" "}
                    {u.count === 1 ? "linha" : "linhas"})
                  </label>
                  <select
                    id={`map-${u.key}`}
                    className="field"
                    value={mappings[u.key] ?? "create"}
                    onChange={(e) => setMappings((m) => ({ ...m, [u.key]: e.target.value }))}
                  >
                    <option value="create">Criar categoria “{u.name}”</option>
                    {categories
                      .filter((c) => c.kind === u.kind)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Usar {c.parentName ? `${c.parentName} › ${c.name}` : c.name}
                        </option>
                      ))}
                  </select>
                </div>
              ))}
            </section>
          )}

          {confirmButton}

          <ul className="divide-y divide-line rounded-2xl border border-line bg-card px-4">
            {visible.slice(0, shown).map((r) => (
              <li key={r.line} className={cx("py-3", r.errors.length > 0 && "opacity-80")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.description || "(sem descrição)"}</div>
                    <div className="text-xs text-muted">
                      linha {r.line} ·{" "}
                      {r.date ? formatDayMonth(r.date) + "/" + r.date.slice(0, 4) : "—"} ·{" "}
                      {categoryName(r)}
                      {r.installmentTotal ? ` · ${r.installmentNumber}/${r.installmentTotal}` : ""}
                    </div>
                  </div>
                  <span
                    className={cx(
                      "shrink-0 text-sm font-semibold tabular-nums",
                      r.type === "income" && "text-pos",
                    )}
                  >
                    {r.amount !== null
                      ? formatBRL(r.type === "income" ? r.amount : -r.amount)
                      : "—"}
                  </span>
                </div>
                {r.errors.map((e) => (
                  <p key={e} className="mt-1 text-xs text-neg">
                    ⛔ {e}
                  </p>
                ))}
                {r.warnings.map((w) => (
                  <p key={w} className="mt-1 text-xs text-warn">
                    ⚠️ {w}
                  </p>
                ))}
                {r.duplicate && !r.errors.length && (
                  <label className="mt-1 flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={included.has(r.line)}
                      onChange={(e) =>
                        setIncluded((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(r.line);
                          else next.delete(r.line);
                          return next;
                        })
                      }
                    />
                    🔁 Já existe um lançamento igual. Importar mesmo assim
                  </label>
                )}
              </li>
            ))}
            {visible.length === 0 && (
              <li className="py-6 text-center text-sm text-muted">Nada aqui.</li>
            )}
          </ul>
          {visible.length > shown && (
            <button
              type="button"
              className="btn-ghost w-full"
              onClick={() => setShown((s) => s + PAGE)}
            >
              Mostrar mais ({visible.length - shown})
            </button>
          )}
        </>
      )}

      {error && (
        <p className="rounded-xl border border-neg/40 p-3 text-sm text-neg" role="alert">
          {error}
        </p>
      )}
      {preview.fileErrors.length === 0 && visible.length > 10 && confirmButton}
    </div>
  );
}
