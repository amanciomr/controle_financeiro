"use client";

import { useState, useTransition } from "react";
import { acceptInvite, createHousehold } from "@/app/actions/settings";
import { BRAZIL_TIMEZONES } from "@/lib/domain/dates";

/** Fuso do navegador, se for um dos fusos do Brasil; senão, Brasília. */
function browserTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return BRAZIL_TIMEZONES.some((t) => t.value === tz) ? tz : "America/Sao_Paulo";
  } catch {
    return "America/Sao_Paulo";
  }
}

export function CreateHouseholdForm({ requiresCode }: { requiresCode: boolean }) {
  const [name, setName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState(browserTimezone);
  const [betaCode, setBetaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await createHousehold({ name, displayName, timezone, betaCode });
          if (res && !res.ok) setError(res.error);
        });
      }}
    >
      <p className="text-sm text-muted">
        Crie a casa e depois convide quem vai dividir as finanças com você em Configurações.
      </p>
      <div>
        <label className="label" htmlFor="display">
          Seu nome
        </label>
        <input
          id="display"
          className="field"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Como quer ser chamado(a)"
          autoFocus
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="house">
          Nome da casa
        </label>
        <input
          id="house"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Casa da Família Silva"
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="tz">
          Fuso horário
        </label>
        <select
          id="tz"
          className="field"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
        >
          {BRAZIL_TIMEZONES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      {requiresCode && (
        <div>
          <label className="label" htmlFor="beta">
            Código de convite
          </label>
          <input
            id="beta"
            className="field uppercase"
            value={betaCode}
            onChange={(e) => setBetaCode(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            required
          />
          <p className="mt-1 text-xs text-muted">
            O app está em teste fechado. Foi convidado(a) para a casa de alguém? Peça o link do
            convite em vez do código.
          </p>
        </div>
      )}
      {error && <p className="text-sm text-neg">{error}</p>}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Criando…" : "Criar casa"}
      </button>
    </form>
  );
}

export function AcceptInviteForm(props: {
  token: string;
  householdName: string;
  invitedBy: string | null;
  suggestedName: string;
}) {
  const [displayName, setDisplayName] = useState(props.suggestedName);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-4 rounded-2xl border border-line bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await acceptInvite({ token: props.token, displayName });
          if (res && !res.ok) setError(res.error);
        });
      }}
    >
      <p>
        {props.invitedBy ? <strong>{props.invitedBy}</strong> : "Alguém"} convidou você para{" "}
        <strong>{props.householdName}</strong>.
      </p>
      <div>
        <label className="label" htmlFor={`name-${props.token}`}>
          Seu nome
        </label>
        <input
          id={`name-${props.token}`}
          className="field"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
      </div>
      {error && <p className="text-sm text-neg">{error}</p>}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar na casa"}
      </button>
    </form>
  );
}
