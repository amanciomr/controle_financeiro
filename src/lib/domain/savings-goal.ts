import type { SavingsGoal } from "./budget";
import { formatBRL } from "./money";

/** Meta em edição: valor em centavos ou percentual como texto ("12,5"). */
export interface GoalDraft {
  mode: SavingsGoal["mode"];
  amount: number;
  percent: string;
}

export function draftFromGoal(goal: SavingsGoal): GoalDraft {
  return {
    mode: goal.mode,
    amount: goal.mode === "amount" ? goal.value : 0,
    // pontos-base → texto com até 2 casas (1250 → "12,5")
    percent: goal.mode === "percent" ? String(goal.value / 100).replace(".", ",") : "10",
  };
}

/** Converte o rascunho em meta; percentual vazio ou inválido vira -1 (o servidor rejeita). */
export function goalFromDraft(draft: GoalDraft): SavingsGoal {
  if (draft.mode === "amount") return { mode: "amount", value: draft.amount };
  const text = draft.percent.trim().replace(",", ".");
  const bp = text === "" ? NaN : Math.round(Number(text) * 100);
  return { mode: "percent", value: Number.isFinite(bp) ? bp : -1 };
}

/** "10% da receita" ou "R$ 1.500,00". */
export function describeGoal(goal: SavingsGoal): string {
  return goal.mode === "percent"
    ? `${String(goal.value / 100).replace(".", ",")}% da receita`
    : formatBRL(goal.value);
}
