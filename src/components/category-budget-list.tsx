import Link from "next/link";
import type { Category } from "@/lib/data/context";
import type { CategoryBudgetStatus } from "@/lib/domain/category-budget";
import { formatBRL } from "@/lib/domain/money";
import { cx } from "./ui";

const LEVEL = {
  ok: { bar: "bg-pos", icon: "✅", text: "" },
  warning: { bar: "bg-warn", icon: "⚠️", text: "perto do limite" },
  over: { bar: "bg-neg", icon: "⛔", text: "passou do limite" },
} as const;

/** Barras de orçamento por categoria: usado × limite, com ícone e texto além da cor. */
export function CategoryBudgetList({
  statuses,
  categories,
  showProjection,
}: {
  statuses: CategoryBudgetStatus[];
  categories: Map<string, Category>;
  /** Mostrar o "no ritmo atual fecha em…" (só faz sentido no mês corrente). */
  showProjection: boolean;
}) {
  return (
    <ul className="space-y-3">
      {statuses.map((s) => {
        const c = categories.get(s.categoryId);
        const l = LEVEL[s.level];
        const pct = Math.round(s.ratio * 100);
        return (
          <li key={s.categoryId}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">
                <span aria-hidden>{c?.icon} </span>
                {c?.name ?? "Categoria"}
              </span>
              <span className="shrink-0 text-xs text-muted tabular-nums">
                {formatBRL(s.used)} de {formatBRL(s.budget)}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-card-2"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${c?.name}: ${pct}% do orçamento`}
            >
              <div
                className={cx("h-full rounded-full", l.bar)}
                style={{ width: `${Math.min(100, s.ratio * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              {l.icon} {pct}%{l.text && ` · ${l.text}`}
              {s.level === "over"
                ? ` (${formatBRL(-s.remaining)} acima)`
                : ` · restam ${formatBRL(s.remaining)}`}
              {s.planned > 0 && ` · inclui ${formatBRL(s.planned)} previsto`}
              {showProjection && s.willExceed && (
                <span className="font-semibold text-warn">
                  {" "}
                  · no ritmo atual fecha em {formatBRL(s.projected)}
                </span>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function BudgetsLink({ label = "Definir orçamentos" }: { label?: string }) {
  return (
    <Link href="/orcamentos" className="text-sm text-accent">
      {label}
    </Link>
  );
}
