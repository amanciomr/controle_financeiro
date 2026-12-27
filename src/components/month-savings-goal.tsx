"use client";

import { useState, useTransition } from "react";
import { clearMonthlySavingsGoal, setMonthlySavingsGoal } from "@/app/actions/settings";
import type { SavingsGoal } from "@/lib/domain/budget";
import { formatBRL } from "@/lib/domain/money";
import { describeGoal, draftFromGoal, goalFromDraft } from "@/lib/domain/savings-goal";
import { SavingsGoalInput } from "./savings-goal-input";

/**
 * Linha "Meta de poupança" do resumo do mês, com edição: definir uma meta só
 * para este mês ou voltar para a meta padrão da casa.
 */
export function MonthSavingsGoal({
  month,
  monthName,
  amount,
  rule,
  source,
  householdRule,
}: {
  month: string;
  /** "dezembro" */
  monthName: string;
  /** Meta calculada em centavos (já com o % aplicado). */
  amount: number;
  rule: SavingsGoal;
  source: "month" | "household";
  householdRule: SavingsGoal;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFromGoal(rule));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      const g = goalFromDraft(draft);
      const res = await setMonthlySavingsGoal({
        month,
        savingsGoalMode: g.mode,
        savingsGoalValue: g.value,
      });
      if (!res.ok) return setError(res.error);
      setEditing(false);
    });

  const reset = () =>
    start(async () => {
      setError(null);
      const res = await clearMonthlySavingsGoal(month);
      if (!res.ok) return setError(res.error);
      setDraft(draftFromGoal(householdRule));
      setEditing(false);
    });

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <dt>
          Meta de poupança
          <span className="block text-xs text-muted">
            {source === "month" ? `só de ${monthName}: ` : "padrão: "}
            {describeGoal(rule)} ·{" "}
            <button
              type="button"
              className="text-accent underline-offset-2 hover:underline"
              onClick={() => setEditing(!editing)}
            >
              {editing ? "fechar" : "alterar"}
            </button>
          </span>
        </dt>
        <dd>
          <span className="tabular-nums">{formatBRL(-amount)}</span>
        </dd>
      </div>
      {editing && (
        <div className="mt-2 space-y-3 rounded-xl border border-line bg-card-2 p-3">
          <SavingsGoalInput value={draft} onChange={setDraft} />
          {error && (
            <p className="text-sm text-neg" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn-primary w-full" disabled={pending} onClick={save}>
            Salvar só para {monthName}
          </button>
          {source === "month" && (
            <button type="button" className="btn-ghost w-full" disabled={pending} onClick={reset}>
              Voltar à meta padrão ({describeGoal(householdRule)})
            </button>
          )}
          <p className="text-xs text-muted">
            A meta padrão da casa continua valendo para os outros meses (Configurações).
          </p>
        </div>
      )}
    </div>
  );
}
