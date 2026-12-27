import type { Metadata } from "next";
import { ImportWizard } from "@/components/import-wizard";
import { Card, PageHeader, SectionTitle } from "@/components/ui";
import { UndoImportButton } from "@/components/undo-import-button";
import { getAppContext, memberName } from "@/lib/data/context";

export const metadata: Metadata = { title: "Importar histórico" };

const when = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia",
  dateStyle: "short",
  timeStyle: "short",
});

export default async function ImportPage() {
  const ctx = await getAppContext();
  const { data: batches, error } = await ctx.supabase
    .from("import_batches")
    .select("*")
    .eq("household_id", ctx.household.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const missingTable = error?.code === "PGRST205" || error?.code === "42P01";
  const byId = new Map(ctx.categories.map((c) => [c.id, c]));
  const categories = ctx.categories
    .filter((c) => !c.archived)
    .map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
      parentName: c.parent_id ? (byId.get(c.parent_id)?.name ?? null) : null,
    }));

  return (
    <div className="space-y-4">
      <PageHeader title="Importar histórico" back="/mais" />
      <Card className="space-y-2 text-sm">
        <p>
          Traga lançamentos antigos de uma planilha. Use a planilha modelo ou um CSV exportado pelo
          app. No Excel ou no Google Planilhas, salve como <strong>CSV</strong>.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Obrigatórias: data, descrição e valor. As outras colunas são opcionais.</li>
          <li>Você confere tudo antes de importar; linhas com erro ficam de fora.</li>
          <li>Lançamentos que já existem são apontados e ficam de fora, se você não marcar.</li>
          <li>Cada importação pode ser desfeita inteira no histórico abaixo.</li>
        </ul>
        <a href="/importar/modelo" download className="btn-ghost w-full">
          ⬇ Baixar planilha modelo
        </a>
      </Card>

      {missingTable ? (
        <p className="rounded-xl border border-warn/50 p-3 text-sm text-warn" role="alert">
          ⚠️ Falta atualizar o banco para usar a importação: rode no Supabase o SQL
          <code> 20261228000001_import_batches.sql</code> (veja o README).
        </p>
      ) : (
        <ImportWizard categories={categories} />
      )}

      {(batches?.length ?? 0) > 0 && (
        <Card>
          <SectionTitle>Importações anteriores</SectionTitle>
          <ul className="divide-y divide-line text-sm">
            {batches!.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{b.file_name}</span>
                  <span className="block text-xs text-muted">
                    {when.format(new Date(b.created_at))} · {b.row_count} lançamentos ·{" "}
                    {memberName(ctx, b.created_by)}
                  </span>
                </span>
                {b.undone_at ? (
                  <span className="shrink-0 text-xs text-muted">desfeita</span>
                ) : (
                  <UndoImportButton batchId={b.id} count={b.row_count} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
