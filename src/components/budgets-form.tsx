"use client";

import { useState, useTransition } from "react";
import { saveBudgets } from "@/app/actions/categories";
import { suggestBudget } from "@/lib/domain/category-budget";
import { formatBRL } from "@/lib/domain/money";
import { MoneyInput } from "./money-input";

export interface BudgetRow {
  categoryId: string;
  name: string;
  icon: string;
  nature: "fixed" | "variable";
  budget: number;
  /** Gasto do mês atual (realizado + previsto). */
  used: number;
  /** Média mensal dos 3 meses anteriores. */
  average: number;
}

export function BudgetsForm({ rows }: { rows: BudgetRow[] }) {
  const [values, setValues] = useState(() => new Map(rows.map((r) => [r.categoryId, r.budget])));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const total = [...values.values()].reduce((s, v) => s + v, 0);
  const set = (id: string, v: number) => setValues((prev) => new Map(prev).set(id, v));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        start(async () => {
          const res = await saveBudgets(
            rows.map((r) => ({
              categoryId: r.categoryId,
              budget: values.get(r.categoryId) || null,
            })),
          );
          setMessage(
            res.ok ? { ok: true, text: "Orçamentos salvos ✓" } : { ok: false, text: res.error },
          );
        });
      }}
    >
      <div className="divide-y divide-line rounded-2xl border border-line bg-card px-4">
        {rows.map((r) => {
          const suggestion = suggestBudget(Math.max(r.average, r.used));
          return (
            <div key={r.categoryId} className="py-3">
              <div className="mb-2 flex items-center gap-2">
                <span aria-hidden>{r.icon}</span>
                <label htmlFor={`b-${r.categoryId}`} className="flex-1 font-medium">
                  {r.name}
                </label>
                <span className="text-xs text-muted">
                  {r.nature === "fixed" ? "fixa" : "variável"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MoneyInput
                  id={`b-${r.categoryId}`}
                  value={values.get(r.categoryId) ?? 0}
                  onChange={(v) => set(r.categoryId, v)}
                  className="py-2"
                />
                {suggestion > 0 && suggestion !== values.get(r.categoryId) && (
                  <button
                    type="button"
                    className="chip shrink-0 text-xs"
                    onClick={() => set(r.categoryId, suggestion)}
                    title="Usar a sugestão (média dos 3 meses anteriores ou o gasto deste mês, o que for maior)"
                  >
                    usar {formatBRL(suggestion).replace(",00", "")}
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">
                Este mês: {formatBRL(r.used)} · média 3 meses: {formatBRL(r.average)}
              </p>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between px-1 text-sm">
        <span className="text-muted">Total orçado</span>
        <strong>{formatBRL(total)}</strong>
      </div>
      {message && (
        <p className={message.ok ? "text-sm text-pos" : "text-sm text-neg"} role="status">
          {message.text}
        </p>
      )}
      <button className="btn-primary w-full py-3" disabled={pending}>
        {pending ? "Salvando…" : "Salvar orçamentos"}
      </button>
    </form>
  );
}
