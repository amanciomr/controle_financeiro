/**
 * CSV no formato que o Excel e o Google Planilhas em português abrem direto:
 * separador ";" (a vírgula é o separador decimal), BOM UTF-8 para os
 * acentos e quebras de linha CRLF.
 */
export const CSV_SEPARATOR = ";";
const BOM = "\uFEFF";

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

/**
 * Escapa uma célula. Texto que começa com = + - @ (ou tab/CR) recebe um
 * apóstrofo na frente para a planilha não executá-lo como fórmula
 * ("CSV injection"); números não passam por isso.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[";\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [
    columns.map((c) => csvCell(c.header)).join(CSV_SEPARATOR),
    ...rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(CSV_SEPARATOR)),
  ];
  return BOM + lines.join("\r\n") + "\r\n";
}
