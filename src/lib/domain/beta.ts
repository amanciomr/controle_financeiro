/**
 * Código de convite do beta: lista separada por vírgula (ex.: "AMIGOS2027, FAMILIA").
 * Lista vazia = cadastro aberto.
 */
export function parseBetaCodes(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
}

/** Confere o código digitado (sem diferenciar maiúsculas e espaços nas pontas). */
export function isValidBetaCode(codes: string[], input: string | undefined): boolean {
  if (codes.length === 0) return true;
  return codes.includes((input ?? "").trim().toUpperCase());
}
