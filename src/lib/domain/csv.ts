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

/** Separador mais provável, olhando a primeira linha (fora de aspas). */
export function detectDelimiter(text: string): ";" | "," | "\t" {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  let inQuotes = false;
  const counts = { ";": 0, ",": 0, "\t": 0 };
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch as keyof typeof counts]++;
  }
  if (counts["\t"] > counts[";"] && counts["\t"] > counts[","]) return "\t";
  return counts[","] > counts[";"] ? "," : ";";
}

/**
 * Lê CSV (RFC 4180 com separador configurável): aspas, aspas duplicadas,
 * quebras de linha dentro de aspas, BOM e CRLF. Linhas totalmente vazias
 * são descartadas.
 */
export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell === "") inQuotes = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
