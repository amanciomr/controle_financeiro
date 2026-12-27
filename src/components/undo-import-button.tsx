"use client";

import { useTransition } from "react";
import { undoImport } from "@/app/actions/import";

export function UndoImportButton({ batchId, count }: { batchId: string; count: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="text-xs text-neg underline"
      disabled={pending}
      onClick={() =>
        confirm(`Desfazer esta importação? Os ${count} lançamentos dela serão apagados.`) &&
        start(async () => {
          const res = await undoImport(batchId);
          if (!res.ok) alert(res.error);
        })
      }
    >
      {pending ? "desfazendo…" : "desfazer"}
    </button>
  );
}
