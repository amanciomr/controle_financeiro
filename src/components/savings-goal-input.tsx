"use client";

import type { GoalDraft } from "@/lib/domain/savings-goal";
import { MoneyInput } from "./money-input";
import { cx } from "./ui";

/** Seletor "% da receita / valor fixo" + campo do valor. */
export function SavingsGoalInput({
  value,
  onChange,
}: {
  value: GoalDraft;
  onChange: (draft: GoalDraft) => void;
}) {
  return (
    <div>
      <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-card-2 p-1">
        {(
          [
            ["percent", "% da receita"],
            ["amount", "Valor fixo"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={value.mode === mode}
            onClick={() => onChange({ ...value, mode })}
            className={cx(
              "rounded-lg py-2 text-sm font-semibold",
              value.mode === mode ? "bg-card text-fg shadow-sm" : "text-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {value.mode === "amount" ? (
        <MoneyInput
          value={value.amount}
          onChange={(amount) => onChange({ ...value, amount })}
          aria-label="Valor da meta"
        />
      ) : (
        <div className="flex items-center gap-2">
          <input
            className="field w-28 text-right"
            inputMode="decimal"
            value={value.percent}
            onChange={(e) => onChange({ ...value, percent: e.target.value.replace(/[^\d,]/g, "") })}
            aria-label="Percentual da meta"
          />
          <span className="text-muted">% da receita prevista do mês</span>
        </div>
      )}
    </div>
  );
}
