import { type CardCycle, statementForPurchase } from "./card";
import { toCsv } from "./csv";
import { type ISODate, isISODate, makeDate } from "./dates";
import { type Cents, parseBRL } from "./money";

/** Máximo de linhas por arquivo (fora o cabeçalho). */
export const IMPORT_MAX_ROWS = 5000;

export type ImportPaymentMethod =
  "credit_card" | "pix" | "debit" | "cash" | "boleto" | "transfer" | "auto_debit";

export type ImportField =
  | "date"
  | "description"
  | "amount"
  | "type"
  | "category"
  | "subcategory"
  | "paymentMethod"
  | "account"
  | "person"
  | "status"
  | "installment"
  | "notes";

/** Minúsculas, sem acentos, sem "º", espaços normalizados. */
export function normalizeKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[º°ª]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const HEADER_ALIASES: Record<ImportField, string[]> = {
  date: ["data", "data da compra", "dia", "date"],
  description: ["descricao", "historico", "lancamento", "description"],
  amount: ["valor", "valor (r$)", "valor r$", "amount"],
  type: ["tipo", "type"],
  category: ["categoria", "category"],
  subcategory: ["subcategoria", "subcategory"],
  paymentMethod: [
    "forma de pagamento",
    "forma",
    "pagamento",
    "meio de pagamento",
    "payment method",
  ],
  account: ["cartao/conta", "conta/cartao", "conta", "cartao", "account"],
  person: ["pessoa", "de quem", "responsavel", "person"],
  status: ["status", "situacao"],
  installment: [
    "parcela",
    "parcelas",
    "n da parcela",
    "no da parcela",
    "n da parcela/total",
    "parcela/total",
  ],
  notes: ["observacao", "obs", "notas", "notes"],
};

const REQUIRED: ImportField[] = ["date", "description", "amount"];
const FIELD_LABEL: Record<ImportField, string> = {
  date: "data",
  description: "descrição",
  amount: "valor",
  type: "tipo",
  category: "categoria",
  subcategory: "subcategoria",
  paymentMethod: "forma de pagamento",
  account: "cartão/conta",
  person: "pessoa",
  status: "status",
  installment: "parcela",
  notes: "observação",
};

export interface HeaderMapping {
  columns: Partial<Record<ImportField, number>>;
  /** Colunas obrigatórias que faltam (nomes em português). */
  missing: string[];
  /** Colunas do arquivo que o app não usa (ex.: "lançado por" da exportação). */
  ignored: string[];
}

export function mapHeaders(header: string[]): HeaderMapping {
  const columns: Partial<Record<ImportField, number>> = {};
  const ignored: string[] = [];
  header.forEach((raw, index) => {
    const key = normalizeKey(raw);
    const field = (Object.keys(HEADER_ALIASES) as ImportField[]).find((f) =>
      HEADER_ALIASES[f].includes(key),
    );
    if (field && columns[field] === undefined) columns[field] = index;
    else if (raw.trim()) ignored.push(raw.trim());
  });
  const missing = REQUIRED.filter((f) => columns[f] === undefined).map((f) => FIELD_LABEL[f]);
  return { columns, missing, ignored };
}

/** "19/10/2026", "19/10/26", "19-10-2026" ou "2026-10-19". */
export function parseImportDate(input: string): ISODate | null {
  const s = input.trim().split(/[ T]/)[0];
  if (isISODate(s)) return s;
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (!m) return null;
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const date = makeDate(year, Number(m[2]), Number(m[1]));
  return isISODate(date) ? date : null;
}

const TYPE_ALIASES: Record<string, "income" | "expense"> = {
  despesa: "expense",
  saida: "expense",
  gasto: "expense",
  d: "expense",
  expense: "expense",
  receita: "income",
  entrada: "income",
  r: "income",
  income: "income",
};

const METHOD_ALIASES: Record<string, ImportPaymentMethod> = {
  pix: "pix",
  credito: "credit_card",
  "cartao de credito": "credit_card",
  cartao: "credit_card",
  "credit card": "credit_card",
  debito: "debit",
  "cartao de debito": "debit",
  dinheiro: "cash",
  especie: "cash",
  cash: "cash",
  boleto: "boleto",
  transferencia: "transfer",
  ted: "transfer",
  doc: "transfer",
  "debito automatico": "auto_debit",
};

const STATUS_ALIASES: Record<string, "planned" | "done"> = {
  realizado: "done",
  pago: "done",
  recebido: "done",
  done: "done",
  previsto: "planned",
  pendente: "planned",
  "a pagar": "planned",
  planned: "planned",
};

const SHARED_PERSON = new Set(["", "casa", "compartilhado", "todos", "familia"]);

export interface ImportLookups {
  today: ISODate;
  categories: {
    id: string;
    name: string;
    parentId: string | null;
    kind: "income" | "expense";
    archived: boolean;
  }[];
  accounts: {
    id: string;
    name: string;
    kind: string;
    cycle: CardCycle | null;
    archived: boolean;
  }[];
  members: { userId: string; name: string }[];
  /** Descrições já usadas → categoria (sugestão quando a planilha não traz categoria). */
  hints: { description: string; categoryId: string; type: "income" | "expense" }[];
}

export interface ImportRow {
  /** Linha no arquivo (o cabeçalho é a linha 1). */
  line: number;
  date: ISODate | null;
  description: string;
  amount: Cents | null;
  type: "income" | "expense";
  categoryId: string | null;
  /** Chave da categoria desconhecida (ver unknownCategories), resolvida no mapeamento. */
  unknownCategory: string | null;
  paymentMethod: ImportPaymentMethod | null;
  accountId: string | null;
  cashDate: ISODate | null;
  personUserId: string | null;
  status: "planned" | "done";
  installmentNumber: number | null;
  installmentTotal: number | null;
  notes: string | null;
  errors: string[];
  warnings: string[];
  /** Já existe um lançamento igual (data, valor, tipo e descrição). */
  duplicate: boolean;
}

export interface UnknownCategory {
  key: string;
  name: string;
  kind: "income" | "expense";
  count: number;
}

export interface ImportPreview {
  rows: ImportRow[];
  unknownCategories: UnknownCategory[];
  /** Problemas no arquivo inteiro (colunas obrigatórias, linhas demais). */
  fileErrors: string[];
  ignoredColumns: string[];
}

export function unknownCategoryKey(kind: "income" | "expense", name: string): string {
  return `${kind}:${normalizeKey(name)}`;
}

/** Valida e interpreta cada linha da planilha (sem acessar o banco). */
export function previewImport(table: string[][], lookups: ImportLookups): ImportPreview {
  if (table.length === 0) {
    return {
      rows: [],
      unknownCategories: [],
      fileErrors: ["O arquivo está vazio."],
      ignoredColumns: [],
    };
  }
  const { columns, missing, ignored } = mapHeaders(table[0]);
  const fileErrors: string[] = [];
  if (missing.length) {
    fileErrors.push(
      `Faltam colunas obrigatórias: ${missing.join(", ")}. Use a planilha modelo como referência.`,
    );
    return { rows: [], unknownCategories: [], fileErrors, ignoredColumns: ignored };
  }
  const body = table.slice(1);
  if (body.length === 0) fileErrors.push("O arquivo só tem o cabeçalho.");
  if (body.length > IMPORT_MAX_ROWS) {
    fileErrors.push(`O arquivo tem ${body.length} linhas; o máximo é ${IMPORT_MAX_ROWS} por vez.`);
    return { rows: [], unknownCategories: [], fileErrors, ignoredColumns: ignored };
  }

  const active = <T extends { archived: boolean }>(list: T[]) => [
    ...list.filter((x) => !x.archived),
    ...list.filter((x) => x.archived),
  ];
  const categories = active(lookups.categories);
  const accounts = active(lookups.accounts);
  const hints = new Map(
    lookups.hints.map((h) => [`${h.type}:${normalizeKey(h.description)}`, h.categoryId]),
  );
  const fallback = (kind: "income" | "expense") =>
    categories.find(
      (c) =>
        c.kind === kind &&
        !c.parentId &&
        normalizeKey(c.name) === (kind === "expense" ? "outros" : "outras receitas"),
    ) ?? categories.find((c) => c.kind === kind && !c.parentId);
  const unknown = new Map<string, UnknownCategory>();

  const rows = body.map((cells, i): ImportRow => {
    const get = (f: ImportField) =>
      columns[f] === undefined ? "" : (cells[columns[f]!] ?? "").trim();
    const errors: string[] = [];
    const warnings: string[] = [];

    const date = parseImportDate(get("date"));
    if (!date) errors.push(get("date") ? `Data inválida: "${get("date")}"` : "Data vazia");

    let description = get("description");
    if (!description) errors.push("Descrição vazia");
    if (description.length > 120) {
      description = description.slice(0, 120);
      warnings.push("Descrição cortada em 120 caracteres");
    }

    const rawAmount = get("amount");
    const parsed = rawAmount ? parseBRL(rawAmount) : null;
    let amount: Cents | null = null;
    if (parsed === null) errors.push(rawAmount ? `Valor inválido: "${rawAmount}"` : "Valor vazio");
    else if (parsed === 0) errors.push("Valor zerado");
    else amount = Math.abs(parsed);

    const rawType = normalizeKey(get("type"));
    let type: "income" | "expense" = "expense";
    if (rawType) {
      const t = TYPE_ALIASES[rawType];
      if (t) type = t;
      else errors.push(`Tipo inválido: "${get("type")}" (use despesa ou receita)`);
    } else if (parsed !== null && parsed > 0 && columns.type !== undefined) {
      warnings.push("Tipo vazio: considerado despesa");
    }

    // Categoria
    let categoryId: string | null = null;
    let unknownCategory: string | null = null;
    const catName = get("category");
    const subName = get("subcategory");
    const byName = (name: string, pred: (c: (typeof categories)[number]) => boolean) =>
      categories.find(
        (c) => c.kind === type && normalizeKey(c.name) === normalizeKey(name) && pred(c),
      );
    if (catName) {
      const parent = byName(catName, (c) => !c.parentId);
      if (subName && parent) {
        const child = byName(subName, (c) => c.parentId === parent.id);
        if (child) categoryId = child.id;
        else {
          categoryId = parent.id;
          warnings.push(`Subcategoria "${subName}" não existe; ficou em "${parent.name}"`);
        }
      } else if (parent) categoryId = parent.id;
      else {
        const any = byName(catName, () => true);
        if (any) categoryId = any.id;
        else {
          unknownCategory = unknownCategoryKey(type, catName);
          const u = unknown.get(unknownCategory) ?? {
            key: unknownCategory,
            name: catName,
            kind: type,
            count: 0,
          };
          u.count++;
          unknown.set(unknownCategory, u);
        }
      }
    } else {
      const hinted = description ? hints.get(`${type}:${normalizeKey(description)}`) : undefined;
      if (hinted && categories.some((c) => c.id === hinted)) categoryId = hinted;
      else {
        const f = fallback(type);
        categoryId = f?.id ?? null;
        if (f) warnings.push(`Sem categoria: ficou em "${f.name}"`);
        else errors.push("Sem categoria");
      }
    }

    // Forma de pagamento
    const rawMethod = get("paymentMethod");
    let paymentMethod: ImportPaymentMethod | null = null;
    if (rawMethod) {
      paymentMethod = METHOD_ALIASES[normalizeKey(rawMethod)] ?? null;
      if (!paymentMethod)
        warnings.push(`Forma de pagamento "${rawMethod}" não reconhecida (ficou em branco)`);
    }

    // Conta ou cartão
    const rawAccount = get("account");
    let accountId: string | null = null;
    let cashDate: ISODate | null = date;
    if (rawAccount) {
      const acc = accounts.find((a) => normalizeKey(a.name) === normalizeKey(rawAccount));
      if (!acc) warnings.push(`Conta/cartão "${rawAccount}" não encontrado (ficou em branco)`);
      else {
        accountId = acc.id;
        if (acc.kind === "credit_card" && acc.cycle && date && type === "expense") {
          // No cartão o dinheiro sai no vencimento da fatura.
          cashDate = statementForPurchase(date, acc.cycle).dueDate;
          paymentMethod ??= "credit_card";
        }
      }
    }

    // Pessoa
    const rawPerson = get("person");
    let personUserId: string | null = null;
    if (!SHARED_PERSON.has(normalizeKey(rawPerson))) {
      const key = normalizeKey(rawPerson);
      const member =
        lookups.members.find((m) => normalizeKey(m.name) === key) ??
        lookups.members.find((m) => normalizeKey(m.name).split(" ")[0] === key.split(" ")[0]);
      if (member) personUserId = member.userId;
      else warnings.push(`Pessoa "${rawPerson}" não encontrada (ficou como Casa)`);
    }

    // Status
    const rawStatus = get("status");
    let status: "planned" | "done" = date && date > lookups.today ? "planned" : "done";
    if (rawStatus) {
      const s = STATUS_ALIASES[normalizeKey(rawStatus)];
      if (s) status = s;
      else warnings.push(`Status "${rawStatus}" não reconhecido (usei a data)`);
    }

    // Parcela "3/10" ou "3 de 10"
    let installmentNumber: number | null = null;
    let installmentTotal: number | null = null;
    const rawInstallment = get("installment");
    if (rawInstallment) {
      const m = /^(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})$/i.exec(rawInstallment);
      const n = m ? Number(m[1]) : 0;
      const t = m ? Number(m[2]) : 0;
      if (m && n >= 1 && n <= t) {
        if (t > 1) {
          installmentNumber = n;
          installmentTotal = t;
        }
      } else warnings.push(`Parcela "${rawInstallment}" ignorada (use o formato 3/10)`);
    }

    let notes: string | null = get("notes") || null;
    if (notes && notes.length > 500) {
      notes = notes.slice(0, 500);
      warnings.push("Observação cortada em 500 caracteres");
    }

    return {
      line: i + 2,
      date,
      description,
      amount,
      type,
      categoryId,
      unknownCategory,
      paymentMethod,
      accountId,
      cashDate,
      personUserId,
      status,
      installmentNumber,
      installmentTotal,
      notes,
      errors,
      warnings,
      duplicate: false,
    };
  });

  return { rows, unknownCategories: [...unknown.values()], fileErrors, ignoredColumns: ignored };
}

export function duplicateKey(t: {
  date: string;
  amount: number;
  type: string;
  description: string;
}): string {
  return `${t.date}|${t.amount}|${t.type}|${normalizeKey(t.description)}`;
}

/**
 * Marca como duplicadas as linhas iguais a lançamentos que já existem
 * (data, valor, tipo e descrição). Linhas repetidas dentro do próprio
 * arquivo só ganham um aviso: duas compras iguais no mesmo dia acontecem.
 */
export function markDuplicates(rows: ImportRow[], existingKeys: Set<string>): void {
  const seen = new Map<string, number>();
  for (const r of rows) {
    if (r.errors.length || !r.date || r.amount === null) continue;
    const key = duplicateKey({
      date: r.date,
      amount: r.amount,
      type: r.type,
      description: r.description,
    });
    if (existingKeys.has(key)) r.duplicate = true;
    const first = seen.get(key);
    if (first !== undefined) r.warnings.push(`Igual à linha ${first} do arquivo`);
    else seen.set(key, r.line);
  }
}

/** Planilha modelo para download, com exemplos. */
export function importTemplateCsv(): string {
  const rows = [
    [
      "05/10/2026",
      "Salário",
      "8.500,00",
      "receita",
      "Salário",
      "",
      "Transferência",
      "Conta principal",
      "Rafael",
      "realizado",
      "",
      "",
    ],
    [
      "06/10/2026",
      "Mercado",
      "312,45",
      "despesa",
      "Alimentação/Mercado",
      "",
      "Débito",
      "",
      "Casa",
      "realizado",
      "",
      "",
    ],
    [
      "08/10/2026",
      "Notebook",
      "480,00",
      "despesa",
      "Compras",
      "",
      "Crédito",
      "",
      "Ana",
      "realizado",
      "2/10",
      "parcela de compra antiga",
    ],
  ];
  const headers = [
    "data",
    "descrição",
    "valor",
    "tipo",
    "categoria",
    "subcategoria",
    "forma de pagamento",
    "cartão/conta",
    "pessoa",
    "status",
    "parcela",
    "observação",
  ];
  return toCsv(
    rows,
    headers.map((header, i) => ({ header, value: (r: string[]) => r[i] })),
  );
}
