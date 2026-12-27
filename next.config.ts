import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App 100% dinâmico (dados por usuário, em tempo real): usamos o modelo
  // clássico de renderização dinâmica, sem Cache Components.
  cacheComponents: false,
  experimental: {
    // Importação de histórico envia a planilha (até 5.000 linhas) numa Server Action.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
