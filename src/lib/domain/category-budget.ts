import type { MonthContext } from "./budget";
import type { ISODate } from "./dates";
import type { Cents } from "./money";

/** Uma despesa do mês, já com a categoria agrupada (subcategoria → principal). */
export interface CategorySpend {
  date: ISODate;
  amount: Cents;
  categoryId: string;
  status: "planned" | "done";
  /** Comprometido (fixo, recorrência, parcela antiga, previsto): não entra no ritmo. */
  committed: boolean;
}

export type CategoryBudgetLevel = "ok" | "warning" | "over";

export interface CategoryBudgetStatus {
  categoryId: string;
  budget: Cents;
  /** Realizado no mês. */
  spent: Cents;
  /** Ainda previsto no mês (boletos, recorrências não confirmadas). */
  planned: Cents;
  /** Realizado + previsto. */
  used: Cents;
  remaining: Cents;
  /** used ÷ budget (1 = 100%). */
  ratio: number;
  /** Fechamento estimado da categoria: usado + ritmo dos gastos variáveis nos dias que faltam. */
  projected: Cents;
  level: CategoryBudgetLevel;
  /** Ainda dentro, mas no ritmo atual passa do limite até o fim do mês. */
  willExceed: boolean;
}

/** A partir de quanto do orçamento o app avisa. */
export const BUDGET_WARNING_RATIO = 0.8;
/** Dias completos necessários para projetar pelo ritmo (igual ao forecast). */
const MIN_DAYS_FOR_PACE = 3;

export function budgetLevel(ratio: number): CategoryBudgetLevel {
  if (ratio > 1) return "over";
  if (ratio >= BUDGET_WARNING_RATIO) return "warning";
  return "ok";
}

/**
 * Situação de cada categoria que tem orçamento no mês. A projeção só
 * extrapola gastos variáveis já realizados antes de hoje; fixos, parcelas e
 * previstos contam pelo valor que já se sabe.
 */
export function categoryBudgets(input: {
  items: CategorySpend[];
  budgets: Map<string, Cents>;
  context: MonthContext;
}): CategoryBudgetStatus[] {
  const { items, budgets, context } = input;
  const canProject = context.phase === "current" && context.elapsedDays >= MIN_DAYS_FOR_PACE;
  const daysAfterToday = Math.max(0, context.remainingDays - 1);

  const result: CategoryBudgetStatus[] = [];
  for (const [categoryId, budget] of budgets) {
    if (budget <= 0) continue;
    let spent = 0;
    let planned = 0;
    let paceBase = 0;
    for (const i of items) {
      if (i.categoryId !== categoryId) continue;
      if (i.status === "done") spent += i.amount;
      else planned += i.amount;
      if (i.status === "done" && !i.committed && i.date < context.today) paceBase += i.amount;
    }
    const used = spent + planned;
    const pace = canProject ? paceBase / context.elapsedDays : 0;
    const projected = used + Math.round(pace * daysAfterToday);
    const ratio = used / budget;
    const level = budgetLevel(ratio);
    result.push({
      categoryId,
      budget,
      spent,
      planned,
      used,
      remaining: budget - used,
      ratio,
      projected,
      level,
      willExceed: level !== "over" && projected > budget,
    });
  }
  // Mais apertadas primeiro.
  return result.sort((a, b) => b.ratio - a.ratio);
}

/** Sugestão de orçamento: média mensal arredondada para cima em R$ 10. */
export function suggestBudget(monthlyAverage: Cents): Cents {
  if (monthlyAverage <= 0) return 0;
  return Math.ceil(monthlyAverage / 1000) * 1000;
}
