import { NextResponse } from "next/server";
import { getUser } from "@/lib/data/context";
import { importTemplateCsv } from "@/lib/domain/import";

/** Planilha modelo da importação (CSV com exemplos). */
export async function GET() {
  await getUser();
  return new NextResponse(importTemplateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="modelo-importacao.csv"',
      "Cache-Control": "no-store",
    },
  });
}
