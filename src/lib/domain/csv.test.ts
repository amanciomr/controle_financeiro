import { describe, expect, it } from "vitest";
import { csvCell, detectDelimiter, parseCsv, toCsv } from "./csv";

describe("csvCell", () => {
  it("deixa valores simples como estão", () => {
    expect(csvCell("Mercado")).toBe("Mercado");
    expect(csvCell("1234,56")).toBe("1234,56");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });

  it("põe entre aspas o que tem separador, aspas ou quebra de linha", () => {
    expect(csvCell("Pão; leite")).toBe('"Pão; leite"');
    expect(csvCell('Loja "Boa"')).toBe('"Loja ""Boa"""');
    expect(csvCell("linha 1\nlinha 2")).toBe('"linha 1\nlinha 2"');
  });

  it("neutraliza texto que a planilha executaria como fórmula", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+55 71 9999")).toBe("'+55 71 9999");
    expect(csvCell("-desconto")).toBe("'-desconto");
    expect(csvCell("@usuario")).toBe("'@usuario");
  });

  it("números negativos não são tratados como fórmula", () => {
    expect(csvCell(-5)).toBe("-5");
  });
});

describe("toCsv", () => {
  it("gera cabeçalho, linhas com ; e BOM para o Excel", () => {
    const csv = toCsv(
      [
        { d: "19/10/2026", v: "12,50", t: "Café; pão" },
        { d: "20/10/2026", v: "1.000,00", t: "Aluguel" },
      ],
      [
        { header: "data", value: (r) => r.d },
        { header: "valor", value: (r) => r.v },
        { header: "descrição", value: (r) => r.t },
      ],
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.slice(1)).toBe(
      'data;valor;descrição\r\n19/10/2026;12,50;"Café; pão"\r\n20/10/2026;1.000,00;Aluguel\r\n',
    );
  });

  it("só cabeçalho quando não há linhas", () => {
    expect(toCsv([], [{ header: "a", value: () => "" }])).toBe("\uFEFFa\r\n");
  });
});

describe("detectDelimiter", () => {
  it("reconhece ; , e tab", () => {
    expect(detectDelimiter("data;descrição;valor\n")).toBe(";");
    expect(detectDelimiter("date,description,amount\n")).toBe(",");
    expect(detectDelimiter("a\tb\tc\n")).toBe("\t");
    expect(detectDelimiter('"a,b";c;d')).toBe(";");
  });
});

describe("parseCsv", () => {
  it("lê aspas, aspas duplicadas, quebra de linha dentro de aspas, BOM e CRLF", () => {
    const text =
      '\uFEFFdata;descrição;valor\r\n19/10/2026;"Café; pão";12,50\r\n20/10/2026;"Loja ""Boa""\nfilial";1.000,00\r\n';
    expect(parseCsv(text)).toEqual([
      ["data", "descrição", "valor"],
      ["19/10/2026", "Café; pão", "12,50"],
      ["20/10/2026", 'Loja "Boa"\nfilial', "1.000,00"],
    ]);
  });

  it("descarta linhas vazias e aceita última linha sem quebra", () => {
    expect(parseCsv("a,b\n\n1,2\n,\n3,4", ",")).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("ida e volta com toCsv", () => {
    const rows = [{ a: 'x;"y"', b: "linha\nnova" }];
    const csv = toCsv(rows, [
      { header: "a", value: (r) => r.a },
      { header: "b", value: (r) => r.b },
    ]);
    expect(parseCsv(csv)).toEqual([
      ["a", "b"],
      ['x;"y"', "linha\nnova"],
    ]);
  });
});
