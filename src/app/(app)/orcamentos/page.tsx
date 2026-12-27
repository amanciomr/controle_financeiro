import type { Metadata } from "next";
import { BudgetsForm } from "@/components/budgets-form";
import { PageHeader } from "@/components/ui";
import { getAppContext } from "@/lib/data/context";
import { loadCategoryBudgets } from "@/lib/data/month";
import { monthOf } from "@/lib/domain/dates";

export const metadata: Metadata = { title: "Orçamentos" };

export default async function BudgetsPage() {
  const ctx = await getAppContext();
  const { averages, used } = await loadCategoryBudgets(ctx, monthOf(ctx.today));
  const rows = ctx.categories
    .filter((c) => c.kind === "expense" && !c.parent_id && !c.archived)
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      icon: c.icon,
      nature: c.nature,
      budget: c.monthly_budget ?? 0,
      used: used.get(c.id) ?? 0,
      average: averages.get(c.id) ?? 0,
    }))
    // Primeiro as que mais pesam no bolso.
    .sort((a, b) => Math.max(b.used, b.average) - Math.max(a.used, a.average));

  return (
    <div className="space-y-4">
      <PageHeader title="Orçamentos" back="/mais" />
      <p className="px-1 text-sm text-muted">
        Defina um limite mensal para as categorias que quiser acompanhar (deixe R$ 0,00 para não ter
        limite). Subcategorias contam na categoria principal. O app avisa quando passar de 80%.
      </p>
      <BudgetsForm rows={rows} />
    </div>
  );
}
