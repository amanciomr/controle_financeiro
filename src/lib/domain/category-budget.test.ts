import { describe, expect, it } from "vitest";
import { monthContext } from "./budget";
import { budgetLevel, type CategorySpend, categoryBudgets, suggestBudget } from "./category-budget";

const spend = (
  date: string,
  amount: number,
  categoryId: string,
  extra: Partial<CategorySpend> = {},
): CategorySpend => ({ date, amount, categoryId, status: "done", committed: false, ...extra });

describe("budgetLevel", () => {
  it("ok abaixo de 80%, aviso de 80% a 100%, estourado acima", () => {
    expect(budgetLevel(0.79)).toBe("ok");
    expect(budgetLevel(0.8)).toBe("warning");
    expect(budgetLevel(1)).toBe("warning");
    expect(budgetLevel(1.01)).toBe("over");
  });
});

describe("categoryBudgets", () => {
  // Outubro/2026 (31 dias), hoje = 11/10 → 10 dias completos, 21 restantes contando hoje.
  const context = monthContext("2026-10", "2026-10-11");
  const items: CategorySpend[] = [
    spend("2026-10-02", 10000, "restaurantes"),
    spend("2026-10-05", 20000, "restaurantes"),
    spend("2026-10-11", 5000, "restaurantes"), // hoje: conta no usado, não no ritmo
    spend("2026-10-10", 280000, "moradia", { committed: true }), // aluguel
    spend("2026-10-25", 30000, "moradia", { status: "planned", committed: true }), // energia prevista
    spend("2026-10-03", 99999, "lazer"), // sem orçamento: ignorado
  ];
  const budgets = new Map([
    ["restaurantes", 60000],
    ["moradia", 300000],
  ]);
  const result = categoryBudgets({ items, budgets, context });

  it("soma realizado e previsto da categoria", () => {
    const moradia = result.find((r) => r.categoryId === "moradia")!;
    expect(moradia).toMatchObject({
      spent: 280000,
      planned: 30000,
      used: 310000,
      remaining: -10000,
    });
    expect(moradia.level).toBe("over");
  });

  it("projeta só gastos variáveis pelo ritmo dos dias já encerrados", () => {
    const rest = result.find((r) => r.categoryId === "restaurantes")!;
    expect(rest.used).toBe(35000);
    expect(rest.ratio).toBeCloseTo(35000 / 60000);
    expect(rest.level).toBe("ok");
    // ritmo = 30000 / 10 dias = 3000/dia × 20 dias depois de hoje
    expect(rest.projected).toBe(35000 + 3000 * 20);
    expect(rest.willExceed).toBe(true);
  });

  it("fixos não são extrapolados", () => {
    expect(result.find((r) => r.categoryId === "moradia")!.projected).toBe(310000);
  });

  it("ordena das mais apertadas para as mais folgadas e ignora categorias sem orçamento", () => {
    expect(result.map((r) => r.categoryId)).toEqual(["moradia", "restaurantes"]);
  });

  it("nos 3 primeiros dias do mês não projeta", () => {
    const early = categoryBudgets({
      items: [spend("2026-10-01", 50000, "restaurantes")],
      budgets,
      context: monthContext("2026-10", "2026-10-03"),
    });
    expect(early[0].projected).toBe(50000);
    expect(early[0].willExceed).toBe(false);
  });

  it("mês passado: projeção é o realizado", () => {
    const past = categoryBudgets({
      items,
      budgets,
      context: monthContext("2026-10", "2026-11-05"),
    });
    expect(past.find((r) => r.categoryId === "restaurantes")!.projected).toBe(35000);
  });

  it("orçamento zero ou negativo é ignorado", () => {
    expect(categoryBudgets({ items, budgets: new Map([["restaurantes", 0]]), context })).toEqual(
      [],
    );
  });
});

describe("suggestBudget", () => {
  it("arredonda a média para cima em R$ 10", () => {
    expect(suggestBudget(54321)).toBe(55000);
    expect(suggestBudget(50000)).toBe(50000);
    expect(suggestBudget(0)).toBe(0);
  });
});
