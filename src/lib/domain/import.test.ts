import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import {
  duplicateKey,
  IMPORT_MAX_ROWS,
  type ImportLookups,
  importTemplateCsv,
  mapHeaders,
  markDuplicates,
  normalizeKey,
  parseImportDate,
  previewImport,
} from "./import";

const lookups: ImportLookups = {
  today: "2026-10-20",
  categories: [
    {
      id: "mercado",
      name: "Alimentação/Mercado",
      parentId: null,
      kind: "expense",
      archived: false,
    },
    { id: "padaria", name: "Padaria", parentId: "mercado", kind: "expense", archived: false },
    { id: "compras", name: "Compras", parentId: null, kind: "expense", archived: false },
    { id: "outros", name: "Outros", parentId: null, kind: "expense", archived: false },
    { id: "salario", name: "Salário", parentId: null, kind: "income", archived: false },
    { id: "outras-rec", name: "Outras receitas", parentId: null, kind: "income", archived: false },
  ],
  accounts: [
    { id: "conta", name: "Conta principal", kind: "checking", cycle: null, archived: false },
    {
      id: "nubank",
      name: "Nubank Rafael",
      kind: "credit_card",
      cycle: { closingDay: 3, dueDay: 10 },
      archived: false,
    },
  ],
  members: [
    { userId: "u-rafael", name: "Rafael" },
    { userId: "u-ana", name: "Ana Sydor" },
  ],
  hints: [{ description: "Uber", categoryId: "compras", type: "expense" }],
};

const HEADER =
  "data;descrição;valor;tipo;categoria;subcategoria;forma de pagamento;cartão/conta;pessoa;status;parcela;observação";
const preview = (...lines: string[]) =>
  previewImport(parseCsv([HEADER, ...lines].join("\n")), lookups);

describe("normalizeKey e mapHeaders", () => {
  it("ignora acentos, maiúsculas e espaços", () => {
    expect(normalizeKey("  Descrição  ")).toBe("descricao");
    expect(normalizeKey("Nº da Parcela")).toBe("n da parcela");
  });

  it("reconhece variações de nome e aponta colunas extras e faltantes", () => {
    const m = mapHeaders(["Data", "Histórico", "Valor (R$)", "Forma", "lançado por"]);
    expect(m.columns).toMatchObject({ date: 0, description: 1, amount: 2, paymentMethod: 3 });
    expect(m.ignored).toEqual(["lançado por"]);
    expect(mapHeaders(["data", "valor"]).missing).toEqual(["descrição"]);
  });
});

describe("parseImportDate", () => {
  it("aceita DD/MM/AAAA, DD/MM/AA, com hífen e ISO", () => {
    expect(parseImportDate("19/10/2026")).toBe("2026-10-19");
    expect(parseImportDate("5/1/26")).toBe("2026-01-05");
    expect(parseImportDate("19-10-2026")).toBe("2026-10-19");
    expect(parseImportDate("2026-10-19")).toBe("2026-10-19");
    expect(parseImportDate("2026-10-19 00:00:00")).toBe("2026-10-19");
  });

  it("rejeita datas inexistentes", () => {
    expect(parseImportDate("31/02/2026")).toBeNull();
    expect(parseImportDate("ontem")).toBeNull();
    expect(parseImportDate("")).toBeNull();
  });
});

describe("previewImport", () => {
  it("interpreta uma linha completa", () => {
    const [row] = preview(
      "06/10/2026;Pão;12,50;despesa;Alimentação/Mercado;Padaria;Pix;Conta principal;Ana;realizado;;troco",
    ).rows;
    expect(row).toMatchObject({
      line: 2,
      date: "2026-10-06",
      description: "Pão",
      amount: 1250,
      type: "expense",
      categoryId: "padaria",
      paymentMethod: "pix",
      accountId: "conta",
      cashDate: "2026-10-06",
      personUserId: "u-ana",
      status: "done",
      notes: "troco",
      errors: [],
      warnings: [],
    });
  });

  it("aponta erros por linha sem derrubar as outras", () => {
    const { rows } = preview(
      "31/02/2026;Errada;10;despesa;;;;;;;;",
      ";Sem data;10;despesa;;;;;;;;",
      "06/10/2026;;10;despesa;;;;;;;;",
      "06/10/2026;Valor ruim;abc;despesa;;;;;;;;",
      "06/10/2026;Zero;0;despesa;;;;;;;;",
      "06/10/2026;Tipo ruim;10;talvez;;;;;;;;",
      "06/10/2026;Ok;10;despesa;Compras;;;;;;;",
    );
    expect(rows.map((r) => r.errors[0] ?? "ok")).toEqual([
      'Data inválida: "31/02/2026"',
      "Data vazia",
      "Descrição vazia",
      'Valor inválido: "abc"',
      "Valor zerado",
      'Tipo inválido: "talvez" (use despesa ou receita)',
      "ok",
    ]);
  });

  it("valor negativo vira positivo; tipo vazio vira despesa com aviso", () => {
    const { rows } = preview(
      "06/10/2026;Estorno?;-25,90;;Compras;;;;;;;",
      "06/10/2026;Algo;30;;Compras;;;;;;;",
    );
    expect(rows[0]).toMatchObject({ amount: 2590, type: "expense", warnings: [] });
    expect(rows[1].warnings).toContain("Tipo vazio: considerado despesa");
  });

  it("aceita receita e categoria de receita", () => {
    const [row] = preview(
      "05/10/2026;Salário;8.500,00;receita;Salário;;Transferência;;Rafael;;;",
    ).rows;
    expect(row).toMatchObject({
      type: "income",
      amount: 850000,
      categoryId: "salario",
      paymentMethod: "transfer",
    });
  });

  it("agrupa categorias desconhecidas por tipo e nome (sem acento/maiúscula)", () => {
    const { rows, unknownCategories } = preview(
      "06/10/2026;Ração;80;despesa;Pet;;;;;;;",
      "07/10/2026;Vet;200;despesa;pet;;;;;;;",
      "08/10/2026;Venda;50;receita;Pet;;;;;;;",
    );
    expect(rows[0]).toMatchObject({ categoryId: null, unknownCategory: "expense:pet" });
    expect(unknownCategories).toEqual([
      { key: "expense:pet", name: "Pet", kind: "expense", count: 2 },
      { key: "income:pet", name: "Pet", kind: "income", count: 1 },
    ]);
  });

  it("sem categoria: usa o histórico pela descrição ou 'Outros' com aviso", () => {
    const { rows } = preview(
      "06/10/2026;uber;18;despesa;;;;;;;;",
      "06/10/2026;Coisa;5;despesa;;;;;;;;",
      "06/10/2026;Pix recebido;5;receita;;;;;;;;",
    );
    expect(rows[0]).toMatchObject({ categoryId: "compras", warnings: [] });
    expect(rows[1]).toMatchObject({
      categoryId: "outros",
      warnings: ['Sem categoria: ficou em "Outros"'],
    });
    expect(rows[2].categoryId).toBe("outras-rec");
  });

  it("subcategoria inexistente cai na categoria principal com aviso", () => {
    const [row] = preview("06/10/2026;Feira;40;despesa;Alimentação/Mercado;Hortifruti;;;;;;").rows;
    expect(row.categoryId).toBe("mercado");
    expect(row.warnings[0]).toContain("Hortifruti");
  });

  it("cartão de crédito: caixa no vencimento da fatura", () => {
    const [row] = preview("05/10/2026;Tênis;300;despesa;Compras;;;Nubank Rafael;;;;").rows;
    expect(row).toMatchObject({
      accountId: "nubank",
      paymentMethod: "credit_card",
      cashDate: "2026-11-10",
    });
  });

  it("parcela, pessoa pelo primeiro nome, status por data e avisos de campos não reconhecidos", () => {
    const { rows } = preview(
      "08/10/2026;Notebook;480;despesa;Compras;;Crédito;;ana;;2/10;",
      "25/12/2026;Futuro;10;despesa;Compras;;Cheque;Banco X;Zé;;sei la;",
      "08/10/2026;Previsto;10;despesa;Compras;;;;;pendente;1/1;",
    );
    expect(rows[0]).toMatchObject({
      installmentNumber: 2,
      installmentTotal: 10,
      personUserId: "u-ana",
      status: "done",
    });
    expect(rows[1]).toMatchObject({
      status: "planned",
      paymentMethod: null,
      accountId: null,
      personUserId: null,
      installmentNumber: null,
    });
    expect(rows[1].warnings).toHaveLength(4);
    expect(rows[2]).toMatchObject({ status: "planned", installmentNumber: null });
  });

  it("problemas no arquivo inteiro", () => {
    expect(previewImport([], lookups).fileErrors[0]).toBe("O arquivo está vazio.");
    expect(previewImport([["data", "valor"]], lookups).fileErrors[0]).toContain("descrição");
    const many = [
      ["data", "descrição", "valor"],
      ...Array.from({ length: IMPORT_MAX_ROWS + 1 }, () => ["06/10/2026", "x", "1"]),
    ];
    expect(previewImport(many, lookups).fileErrors[0]).toContain(String(IMPORT_MAX_ROWS));
  });

  it("lê o CSV exportado pelo próprio app (colunas extras ignoradas)", () => {
    const exported =
      "\uFEFFdata;descrição;valor;tipo;categoria;subcategoria;forma de pagamento;cartão/conta;pessoa;status;parcela;vencimento (caixa);observação;origem;lançado por;lançado em\r\n" +
      "15/10/2026;Notebook;480,00;despesa;Compras;;Crédito;Nubank Rafael;Rafael;realizado;1/10;10/11/2026;;cartão;Rafael;27/12/2026, 12:22\r\n";
    const p = previewImport(parseCsv(exported), lookups);
    expect(p.fileErrors).toEqual([]);
    expect(p.ignoredColumns).toEqual(["vencimento (caixa)", "origem", "lançado por", "lançado em"]);
    expect(p.rows[0]).toMatchObject({
      amount: 48000,
      accountId: "nubank",
      installmentNumber: 1,
      installmentTotal: 10,
      errors: [],
    });
  });
});

describe("markDuplicates", () => {
  it("marca iguais a lançamentos existentes e avisa repetidas no arquivo", () => {
    const { rows } = preview(
      "06/10/2026;Mercado;312,45;despesa;Compras;;;;;;;",
      "06/10/2026;mercado;312,45;despesa;Compras;;;;;;;",
      "06/10/2026;Café;5;despesa;Compras;;;;;;;",
    );
    const existing = new Set([
      duplicateKey({ date: "2026-10-06", amount: 31245, type: "expense", description: "MERCADO" }),
    ]);
    markDuplicates(rows, existing);
    expect(rows.map((r) => r.duplicate)).toEqual([true, true, false]);
    expect(rows[1].warnings).toContain("Igual à linha 2 do arquivo");
  });
});

describe("importTemplateCsv", () => {
  it("a planilha modelo passa na própria validação", () => {
    const p = previewImport(parseCsv(importTemplateCsv()), lookups);
    expect(p.fileErrors).toEqual([]);
    expect(p.rows.every((r) => r.errors.length === 0)).toBe(true);
    expect(p.rows).toHaveLength(3);
  });
});
