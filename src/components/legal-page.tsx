import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME, CONTACT_EMAIL, OWNER_NAME } from "@/lib/brand";

export const LEGAL_UPDATED_AT = "28 de dezembro de 2026";

/** Contato do responsável, ou um aviso visível de que falta configurar. */
export function Contact() {
  return CONTACT_EMAIL ? (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
      {CONTACT_EMAIL}
    </a>
  ) : (
    <em>(e-mail de contato ainda não configurado)</em>
  );
}

export function Owner() {
  return OWNER_NAME ? <strong>{OWNER_NAME}</strong> : <>o responsável pelo {APP_NAME}</>;
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Link href="/" className="text-sm text-accent">
        ← {APP_NAME}
      </Link>
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Última atualização: {LEGAL_UPDATED_AT}</p>
      <div className="mt-6 space-y-6 text-[15px] leading-relaxed [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
      <p className="mt-10 text-sm text-muted">
        Dúvidas: <Contact />
      </p>
    </main>
  );
}
