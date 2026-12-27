import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions/settings";
import { Card, PageHeader } from "@/components/ui";
import { APP_NAME, CONTACT_EMAIL, FEEDBACK_WHATSAPP } from "@/lib/brand";
import { getAppContext } from "@/lib/data/context";

export const metadata: Metadata = { title: "Mais" };

const LINKS = [
  { href: "/cartoes", icon: "💳", label: "Cartões", hint: "Faturas, parcelas e limite" },
  {
    href: "/recorrentes",
    icon: "🔁",
    label: "Recorrentes",
    hint: "Salários, aluguel, financiamentos",
  },
  { href: "/orcamentos", icon: "🎯", label: "Orçamentos", hint: "Limite mensal por categoria" },
  { href: "/categorias", icon: "🏷️", label: "Categorias", hint: "Fixas e variáveis" },
  {
    href: "/importar",
    icon: "📥",
    label: "Importar histórico",
    hint: "Trazer lançamentos de uma planilha",
  },
  {
    href: "/configuracoes",
    icon: "⚙️",
    label: "Configurações",
    hint: "Casa, membros, meta, contas",
  },
];

export default async function MorePage() {
  const ctx = await getAppContext();
  // Sugestões vão para o WhatsApp ou o e-mail do responsável, se configurados.
  const message = `Sugestão/problema no ${APP_NAME} (${ctx.email}):\n\n`;
  const feedbackHref = FEEDBACK_WHATSAPP
    ? `https://wa.me/${FEEDBACK_WHATSAPP}?text=${encodeURIComponent(message)}`
    : CONTACT_EMAIL
      ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Sugestão para o ${APP_NAME}`)}&body=${encodeURIComponent(message)}`
      : null;
  return (
    <div className="space-y-4">
      <PageHeader title="Mais" />
      <Card className="divide-y divide-line py-1">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="flex items-center gap-3 py-3">
            <span className="text-2xl" aria-hidden>
              {l.icon}
            </span>
            <span className="flex-1">
              <span className="block font-medium">{l.label}</span>
              <span className="block text-xs text-muted">{l.hint}</span>
            </span>
            <span className="text-muted">›</span>
          </Link>
        ))}
      </Card>
      {feedbackHref && (
        <a
          href={feedbackHref}
          target={FEEDBACK_WHATSAPP ? "_blank" : undefined}
          rel="noreferrer"
          className="btn-ghost w-full"
        >
          💬 Enviar sugestão ou problema
        </a>
      )}
      <p className="px-1 text-xs text-muted">
        Para baixar seus dados em planilha, veja Configurações → Seus dados.
      </p>
      <form action={signOut}>
        <button className="btn-ghost w-full">Sair ({ctx.email})</button>
      </form>
      <p className="text-center text-xs text-muted">
        <Link href="/privacidade" className="underline">
          Privacidade
        </Link>{" "}
        ·{" "}
        <Link href="/termos" className="underline">
          Termos de Uso
        </Link>
      </p>
    </div>
  );
}
