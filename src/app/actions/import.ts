"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionResult, dbError, fail, ok, validationError } from "@/lib/action";
import { getAppContext } from "@/lib/data/context";
import { buildImportPreview } from "@/lib/data/import";
import { IMPORT_MAX_ROWS, type ImportPreview } from "@/lib/domain/import";
import type { Database } from "@/lib/supabase/database.types";
import { id } from "@/lib/schemas";

type TxInsert = Database["public"]["Tables"]["transactions"]["Insert"];

const table = z
  .array(z.array(z.string().max(2000)).max(60))
  .min(1, "O arquivo está vazio.")
  .max(IMPORT_MAX_ROWS + 1, `O máximo é ${IMPORT_MAX_ROWS} linhas por vez.`);

const MISSING_TABLE = new Set(["PGRST205", "42P01"]);
const MISSING_TABLE_MESSAGE =
  "Falta atualizar o banco: rode o SQL da importação no Supabase (veja o README).";

/** Pré-visualização: valida cada linha e aponta possíveis duplicados. Não grava nada. */
export async function previewImportAction(raw: string[][]): Promise<ActionResult<ImportPreview>> {
  const parsed = table.safeParse(raw);
  if (!parsed.success) return validationError(parsed.error);
  const ctx = await getAppContext();
  return ok(await buildImportPreview(ctx, parsed.data));
}

const commitInput = z.object({
  table,
  fileName: z.string().trim().min(1).max(200),
  /** Categoria desconhecida → "create" (criar) ou id de uma existente. */
  mappings: z.record(z.string(), z.union([z.literal("create"), id])),
  /** Linhas (número no arquivo) marcadas como duplicadas que devem entrar mesmo assim. */
  includeDuplicates: z.array(z.int()).max(IMPORT_MAX_ROWS),
});
export type CommitImportInput = z.input<typeof commitInput>;

/**
 * Importa a planilha. Valida tudo de novo no servidor (não confia no que a
 * tela mandou), cria as categorias escolhidas, grava um lote e os
 * lançamentos marcados com ele. Linhas com erro e duplicadas não marcadas
 * ficam de fora.
 */
export async function commitImport(
  raw: CommitImportInput,
): Promise<ActionResult<{ batchId: string; imported: number; skipped: number }>> {
  const parsed = commitInput.safeParse(raw);
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;
  const ctx = await getAppContext();
  const preview = await buildImportPreview(ctx, input.table);
  if (preview.fileErrors.length) return fail(preview.fileErrors[0]);

  const include = new Set(input.includeDuplicates);
  const rows = preview.rows.filter(
    (r) => r.errors.length === 0 && (!r.duplicate || include.has(r.line)),
  );
  if (rows.length === 0) return fail("Nenhuma linha para importar.");

  // Categorias desconhecidas: criar ou usar uma existente do mesmo tipo.
  const resolved = new Map<string, string>();
  const created: string[] = [];
  const needed = new Set(rows.map((r) => r.unknownCategory).filter((k) => k !== null));
  for (const u of preview.unknownCategories) {
    if (!needed.has(u.key)) continue;
    const choice = input.mappings[u.key];
    if (!choice) return fail(`Escolha o que fazer com a categoria "${u.name}".`);
    if (choice !== "create") {
      const existing = ctx.categories.find((c) => c.id === choice && c.kind === u.kind);
      if (!existing) return fail(`Categoria inválida para "${u.name}".`);
      resolved.set(u.key, existing.id);
      continue;
    }
    const { data, error } = await ctx.supabase
      .from("categories")
      .insert({
        household_id: ctx.household.id,
        name: u.name.slice(0, 40),
        kind: u.kind,
        nature: "variable",
        sort_order: 1000,
      })
      .select("id")
      .single();
    if (error) return dbError(error);
    resolved.set(u.key, data.id);
    created.push(data.id);
  }

  const { data: batch, error: batchError } = await ctx.supabase
    .from("import_batches")
    .insert({
      household_id: ctx.household.id,
      file_name: input.fileName,
      row_count: rows.length,
      created_category_ids: created,
      created_by: ctx.userId,
    })
    .select("id")
    .single();
  if (batchError) {
    return MISSING_TABLE.has(batchError.code) ? fail(MISSING_TABLE_MESSAGE) : dbError(batchError);
  }

  const toInsert: TxInsert[] = rows.map((r) => ({
    household_id: ctx.household.id,
    date: r.date!,
    cash_date: r.cashDate ?? r.date!,
    description: r.description,
    amount: r.amount!,
    type: r.type,
    category_id: r.categoryId ?? resolved.get(r.unknownCategory!)!,
    payment_method: r.paymentMethod,
    account_id: r.accountId,
    person_user_id: r.personUserId,
    status: r.status,
    notes: r.notes,
    installment_number: r.installmentNumber,
    installment_total: r.installmentTotal,
    import_batch_id: batch.id,
  }));
  for (let i = 0; i < toInsert.length; i += 500) {
    const { error } = await ctx.supabase.from("transactions").insert(toInsert.slice(i, i + 500));
    if (error) {
      // Desfaz o que entrou: apagar o lote apaga os lançamentos dele.
      await ctx.supabase.from("import_batches").delete().eq("id", batch.id);
      return dbError(error);
    }
  }

  revalidatePath("/", "layout");
  return ok({
    batchId: batch.id,
    imported: toInsert.length,
    skipped: preview.rows.length - toInsert.length,
  });
}

/**
 * Desfaz uma importação inteira: apaga os lançamentos, as categorias que ela
 * criou (se ninguém mais usa) e guarda no histórico.
 */
export async function undoImport(batchId: string): Promise<ActionResult<{ removed: number }>> {
  if (!id.safeParse(batchId).success) return fail("Importação inválida.");
  const ctx = await getAppContext();
  const { data, error } = await ctx.supabase
    .from("transactions")
    .delete()
    .eq("import_batch_id", batchId)
    .select("id");
  if (error) return dbError(error);
  const { data: batch } = await ctx.supabase
    .from("import_batches")
    .select("created_category_ids")
    .eq("id", batchId)
    .single();
  for (const categoryId of batch?.created_category_ids ?? []) {
    // Falha com 23503 se algum lançamento ou recorrência passou a usar a categoria: aí ela fica.
    await ctx.supabase.from("categories").delete().eq("id", categoryId);
  }
  const { error: markError } = await ctx.supabase
    .from("import_batches")
    .update({ undone_at: new Date().toISOString(), undone_by: ctx.userId })
    .eq("id", batchId);
  if (markError) return dbError(markError);
  revalidatePath("/", "layout");
  return ok({ removed: data?.length ?? 0 });
}
