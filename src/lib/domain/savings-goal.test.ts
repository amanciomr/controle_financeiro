import { describe, expect, it } from "vitest";
import { describeGoal, draftFromGoal, goalFromDraft } from "./savings-goal";

describe("draftFromGoal / goalFromDraft", () => {
  it("ida e volta do percentual em pontos-base", () => {
    expect(draftFromGoal({ mode: "percent", value: 1250 }).percent).toBe("12,5");
    expect(goalFromDraft({ mode: "percent", amount: 0, percent: "12,5" })).toEqual({
      mode: "percent",
      value: 1250,
    });
    expect(goalFromDraft({ mode: "percent", amount: 0, percent: "20" }).value).toBe(2000);
  });

  it("valor fixo em centavos", () => {
    expect(draftFromGoal({ mode: "amount", value: 500000 })).toMatchObject({ amount: 500000 });
    expect(goalFromDraft({ mode: "amount", amount: 500000, percent: "10" })).toEqual({
      mode: "amount",
      value: 500000,
    });
  });

  it("percentual vazio ou inválido vira -1", () => {
    expect(goalFromDraft({ mode: "percent", amount: 0, percent: "" }).value).toBe(-1);
    expect(goalFromDraft({ mode: "percent", amount: 0, percent: "1,2,3" }).value).toBe(-1);
  });
});

describe("describeGoal", () => {
  it("descreve em português", () => {
    expect(describeGoal({ mode: "percent", value: 1000 })).toBe("10% da receita");
    expect(describeGoal({ mode: "percent", value: 1250 })).toBe("12,5% da receita");
    expect(describeGoal({ mode: "amount", value: 150000 })).toBe("R$ 1.500,00");
  });
});
