import "server-only";
import {
  duplicateKey,
  type ImportLookups,
  type ImportPreview,
  markDuplicates,
  previewImport,
} from "@/lib/domain/import";
import { cardsOf } from "./cards";
import type { AppContext } from "./context";
import { getFormOptions } from "./form-options";
import { fetchAll } from "./month";

export async function importLookups(ctx: AppContext): Promise<ImportLookups> {
  const options = await getFormOptions();
  const cycles = new Map(cardsOf(ctx.accounts).map((c) => [c.id, c.cycle]));
  return {
    today: ctx.today,
    categories: ctx.categories.map((c) => ({
      id: c.id,
      name: c.name,
      parentId: c.parent_id,
      kind: c.kind,
      archived: c.archived,
    })),
    accounts: ctx.accounts.map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      cycle: cycles.get(a.id) ?? null,
      archived: a.archived,
    })),
    members: ctx.members.map((m) => ({ userId: m.user_id, name: m.display_name })),
    hints: options.hints,
  };
}

/** Valida a planilha e marca as linhas que já existem como lançamento. */
export async function buildImportPreview(
  ctx: AppContext,
  table: string[][],
): Promise<ImportPreview> {
  const preview = previewImport(table, await importLookups(ctx));
  const dates = preview.rows
    .filter((r) => r.date && r.errors.length === 0)
    .map((r) => r.date!)
    .sort();
  if (dates.length) {
    const existing = await fetchAll((from, to) =>
      ctx.supabase
        .from("transactions")
        .select("date, amount, type, description")
        .eq("household_id", ctx.household.id)
        .neq("status", "skipped")
        .gte("date", dates[0])
        .lte("date", dates[dates.length - 1])
        .order("id")
        .range(from, to),
    );
    markDuplicates(preview.rows, new Set(existing.map(duplicateKey)));
  }
  return preview;
}
