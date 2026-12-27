/**
 * Marca e contatos do app, configuráveis por variáveis de ambiente (Vercel →
 * Settings → Environment Variables). Sem elas, vale a marca atual.
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Finanças Amâncio";

/** Nome curto (ícone no celular). */
export const APP_SHORT_NAME =
  process.env.NEXT_PUBLIC_APP_SHORT_NAME?.trim() || APP_NAME.split(" ")[0];

/** Quem responde pelo app e pelos dados (Política de Privacidade). */
export const OWNER_NAME = process.env.NEXT_PUBLIC_OWNER_NAME?.trim() || "";

/** E-mail para dúvidas, pedidos sobre dados pessoais e sugestões. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";

/** WhatsApp para sugestões (só dígitos, com DDI: 5571999999999). */
export const FEEDBACK_WHATSAPP = (process.env.NEXT_PUBLIC_FEEDBACK_WHATSAPP ?? "").replace(
  /\D/g,
  "",
);
