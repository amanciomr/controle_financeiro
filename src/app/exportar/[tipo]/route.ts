import { type NextRequest, NextResponse } from "next/server";
import { cardsOf } from "@/lib/data/cards";
import { getAppContext, memberName } from "@/lib/data/context";
import { fetchAll, type Transaction } from "@/lib/data/month";
import { type CsvColumn, toCsv } from "@/lib/domain/csv";
import { formatDateBR, isISODate } from "@/lib/domain/dates";
import { formatDecimal } from "@/lib/domain/money";
import { ACCOUNT_KINDS, frequencyDescription, paymentMethodLabel } from "@/lib/labels";

const TIPOS = ["lancamentos", "recorrentes", "categorias", "contas"] as const;
type Tipo = (typeof TIPOS)[number];

const when = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia",
  dateStyle: "short",
  timeStyle: "short",
});

/**
 * Exporta os dados da casa em CSV (Excel/Planilhas em pt-BR).
 * /exportar/lancamentos?de=AAAA-MM-DD&ate=AAAA-MM-DD (período opcional),
 * /exportar/recorrentes, /exportar/categorias, /exportar/contas.
 */
export async function GET(request: NextRequest, ctxRoute: RouteContext<"/exportar/[tipo]">) {
  const { tipo } = await ctxRoute.params;
  if (!TIPOS.includes(tipo as Tipo)) {
    return NextResponse.json({ error: "Tipo de exportação inválido" }, { status: 404 });
  }
  const ctx = await getAppContext();
  const categories = new Map(ctx.categories.map((c) => [c.id, c]));
  const accounts = new Map(ctx.accounts.map((a) => [a.id, a]));
  const parentName = (id: string) => {
    const c = categories.get(id);
    if (!c) return "";
    return c.parent_id ? (categories.get(c.parent_id)?.name ?? "") : c.name;
  };
  const subName = (id: string) => {
    const c = categories.get(id);
    return c?.parent_id ? c.name : "";
  };
  const money = (cents: number) => formatDecimal(cents);
  let csv: string;

  switch (tipo as Tipo) {
    case "lancamentos": {
      const de = request.nextUrl.searchParams.get("de");
      const ate = request.nextUrl.searchParams.get("ate");
      const rows = await fetchAll<Transaction>((from, to) => {
        let q = ctx.supabase
          .from("transactions")
          .select("*")
          .eq("household_id", ctx.household.id)
          .neq("status", "skipped");
        if (de && isISODate(de)) q = q.gte("date", de);
        if (ate && isISODate(ate)) q = q.lte("date", ate);
        return q.order("date").order("created_at").range(from, to);
      });
      const columns: CsvColumn<Transaction>[] = [
        { header: "data", value: (t) => formatDateBR(t.date) },
        { header: "descrição", value: (t) => t.description },
        { header: "valor", value: (t) => money(t.amount) },
        { header: "tipo", value: (t) => (t.type === "income" ? "receita" : "despesa") },
        { header: "categoria", value: (t) => parentName(t.category_id) },
        { header: "subcategoria", value: (t) => subName(t.category_id) },
        {
          header: "forma de pagamento",
          value: (t) => (t.payment_method ? paymentMethodLabel(t.payment_method) : ""),
        },
        {
          header: "cartão/conta",
          value: (t) => (t.account_id ? (accounts.get(t.account_id)?.name ?? "") : ""),
        },
        { header: "pessoa", value: (t) => memberName(ctx, t.person_user_id) },
        { header: "status", value: (t) => (t.status === "done" ? "realizado" : "previsto") },
        {
          header: "parcela",
          value: (t) =>
            t.installment_total && t.installment_total > 1
              ? `${t.installment_number}/${t.installment_total}`
              : "",
        },
        { header: "vencimento (caixa)", value: (t) => formatDateBR(t.cash_date) },
        { header: "observação", value: (t) => t.notes ?? "" },
        {
          header: "origem",
          value: (t) =>
            t.purchase_id
              ? "cartão"
              : t.recurrence_id
                ? "recorrência"
                : t.import_batch_id
                  ? "importado"
                  : "manual",
        },
        {
          header: "lançado por",
          value: (t) => (t.created_by ? memberName(ctx, t.created_by) : ""),
        },
        { header: "lançado em", value: (t) => when.format(new Date(t.created_at)) },
      ];
      csv = toCsv(rows, columns);
      break;
    }
    case "recorrentes": {
      const { data } = await ctx.supabase
        .from("recurrences")
        .select("*")
        .eq("household_id", ctx.household.id)
        .order("type")
        .order("description");
      type R = NonNullable<typeof data>[number];
      csv = toCsv<R>(data ?? [], [
        { header: "descrição", value: (r) => r.description },
        { header: "tipo", value: (r) => (r.type === "income" ? "receita" : "despesa") },
        { header: "valor", value: (r) => money(r.amount) },
        { header: "valor estimado", value: (r) => (r.is_estimate ? "sim" : "não") },
        { header: "categoria", value: (r) => parentName(r.category_id) },
        { header: "subcategoria", value: (r) => subName(r.category_id) },
        { header: "frequência", value: (r) => frequencyDescription(r) },
        { header: "início", value: (r) => formatDateBR(r.start_date) },
        { header: "fim", value: (r) => (r.end_date ? formatDateBR(r.end_date) : "") },
        { header: "total de parcelas", value: (r) => r.total_installments ?? "" },
        {
          header: "forma de pagamento",
          value: (r) => (r.payment_method ? paymentMethodLabel(r.payment_method) : ""),
        },
        {
          header: "conta",
          value: (r) => (r.account_id ? (accounts.get(r.account_id)?.name ?? "") : ""),
        },
        { header: "pessoa", value: (r) => memberName(ctx, r.person_user_id) },
        { header: "ativa", value: (r) => (r.active ? "sim" : "não") },
        { header: "observação", value: (r) => r.notes ?? "" },
      ]);
      break;
    }
    case "categorias": {
      type C = (typeof ctx.categories)[number];
      csv = toCsv<C>(ctx.categories, [
        { header: "categoria", value: (c) => (c.parent_id ? parentName(c.id) : c.name) },
        { header: "subcategoria", value: (c) => (c.parent_id ? c.name : "") },
        { header: "tipo", value: (c) => (c.kind === "income" ? "receita" : "despesa") },
        { header: "natureza", value: (c) => (c.nature === "fixed" ? "fixa" : "variável") },
        {
          header: "orçamento mensal",
          value: (c) => (c.monthly_budget != null ? money(c.monthly_budget) : ""),
        },
        { header: "ícone", value: (c) => c.icon },
        { header: "arquivada", value: (c) => (c.archived ? "sim" : "não") },
      ]);
      break;
    }
    case "contas": {
      const cards = new Map(cardsOf(ctx.accounts).map((c) => [c.id, c]));
      type A = (typeof ctx.accounts)[number];
      csv = toCsv<A>(ctx.accounts, [
        { header: "nome", value: (a) => a.name },
        {
          header: "tipo",
          value: (a) =>
            a.kind === "credit_card"
              ? "cartão de crédito"
              : (ACCOUNT_KINDS.find((k) => k.value === a.kind)?.label ?? a.kind),
        },
        { header: "titular", value: (a) => memberName(ctx, a.owner_user_id) },
        {
          header: "saldo inicial",
          value: (a) => (a.kind === "credit_card" ? "" : money(a.opening_balance)),
        },
        {
          header: "data do saldo",
          value: (a) => (a.kind === "credit_card" ? "" : formatDateBR(a.opening_date)),
        },
        { header: "dia do fechamento", value: (a) => cards.get(a.id)?.cycle.closingDay ?? "" },
        { header: "dia do vencimento", value: (a) => cards.get(a.id)?.cycle.dueDay ?? "" },
        { header: "limite", value: (a) => (a.credit_limit != null ? money(a.credit_limit) : "") },
        { header: "arquivada", value: (a) => (a.archived ? "sim" : "não") },
      ]);
      break;
    }
  }

  const filename = `financas-${tipo}-${ctx.today}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
