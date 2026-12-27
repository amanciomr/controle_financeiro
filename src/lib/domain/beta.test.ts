import { describe, expect, it } from "vitest";
import { isValidBetaCode, parseBetaCodes } from "./beta";

describe("código de convite do beta", () => {
  it("lê a lista da variável", () => {
    expect(parseBetaCodes(" amigos2027, Familia ,, ")).toEqual(["AMIGOS2027", "FAMILIA"]);
    expect(parseBetaCodes(undefined)).toEqual([]);
  });

  it("sem códigos configurados, o cadastro fica aberto", () => {
    expect(isValidBetaCode([], undefined)).toBe(true);
  });

  it("confere sem diferenciar maiúsculas e espaços", () => {
    const codes = parseBetaCodes("AMIGOS2027");
    expect(isValidBetaCode(codes, " amigos2027 ")).toBe(true);
    expect(isValidBetaCode(codes, "errado")).toBe(false);
    expect(isValidBetaCode(codes, "")).toBe(false);
  });
});
