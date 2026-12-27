import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, Owner } from "@/components/legal-page";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de Privacidade">
      <p>
        Esta política explica quais dados o {APP_NAME} coleta, para que usa e quais são os seus
        direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).
      </p>

      <section>
        <h2>1. Quem cuida dos seus dados</h2>
        <p>
          O controlador dos dados é <Owner />. Para qualquer assunto sobre seus dados pessoais,
          inclusive pedidos de acesso, correção ou exclusão, escreva para <Contact />.
        </p>
      </section>

      <section>
        <h2>2. Quais dados coletamos</h2>
        <ul>
          <li>
            <strong>Conta:</strong> seu e-mail (usado para entrar com código, sem senha) e o nome
            que você escolhe para aparecer no app.
          </li>
          <li>
            <strong>Casa:</strong> nome da casa, quem faz parte dela e os e-mails de quem você
            convida.
          </li>
          <li>
            <strong>Dados financeiros que você informa:</strong> lançamentos (data, descrição,
            valor, categoria, forma de pagamento, pessoa, observações), contas e saldos informados,
            cartões (nome, dia de fechamento e vencimento, limite), compras parceladas,
            recorrências, orçamentos, metas e planilhas importadas.
          </li>
          <li>
            <strong>Dados técnicos:</strong> cookies necessários para manter você conectado e
            registros técnicos dos provedores (como endereço IP e horário de acesso), usados para
            segurança.
          </li>
        </ul>
        <p>
          Não pedimos senha, número de cartão, senha de banco nem acesso à sua conta bancária. O app
          não se conecta ao seu banco: só existe o que você mesmo lança ou importa.
        </p>
      </section>

      <section>
        <h2>3. Para que usamos</h2>
        <ul>
          <li>
            Prestar o serviço: calcular metas, previsões e faturas e mostrar seus lançamentos.
          </li>
          <li>Compartilhar os dados da casa com as pessoas que fazem parte dela.</li>
          <li>Enviar os códigos de acesso por e-mail.</li>
          <li>Manter a segurança, prevenir abusos e corrigir erros.</li>
          <li>Responder seus contatos e melhorar o app com base nas sugestões.</li>
        </ul>
        <p>
          As bases legais são a execução do contrato com você (art. 7º, V, da LGPD) e o legítimo
          interesse para segurança e melhoria do serviço (art. 7º, IX). Não usamos seus dados para
          publicidade e não os vendemos.
        </p>
      </section>

      <section>
        <h2>4. Com quem os dados são compartilhados</h2>
        <ul>
          <li>
            <strong>Pessoas da sua casa:</strong> todos os membros veem e editam os dados da casa.
            Convide apenas quem deve ter esse acesso.
          </li>
          <li>
            <strong>Provedores que operam o serviço:</strong> Supabase (banco de dados e login),
            Vercel (hospedagem do app) e o serviço de envio de e-mails dos códigos. Eles tratam os
            dados apenas para prestar esses serviços e podem processá-los fora do Brasil, com as
            salvaguardas previstas na LGPD.
          </li>
          <li>Autoridades, quando houver obrigação legal ou ordem judicial.</li>
        </ul>
      </section>

      <section>
        <h2>5. Quem mais tem acesso</h2>
        <p>
          Por ser responsável técnico pelo serviço, <Owner /> pode acessar o banco de dados para
          manutenção, correção de erros, suporte que você pedir ou cumprimento de obrigação legal, e
          se compromete a não usar esse acesso para nenhuma outra finalidade.
        </p>
      </section>

      <section>
        <h2>6. Por quanto tempo guardamos</h2>
        <p>
          Enquanto sua conta existir. Depois de um pedido de exclusão, os dados são apagados em até
          30 dias; cópias de segurança dos provedores podem durar um período adicional curto e são
          apagadas automaticamente.
        </p>
      </section>

      <section>
        <h2>7. Seus direitos</h2>
        <p>Pela LGPD (art. 18), você pode a qualquer momento:</p>
        <ul>
          <li>confirmar se tratamos seus dados e acessá-los;</li>
          <li>corrigir dados incompletos ou errados (a maioria você edita no próprio app);</li>
          <li>
            levar seus dados para outro serviço: em Configurações → <strong>Seus dados</strong> você
            baixa tudo em planilha;
          </li>
          <li>pedir a exclusão da sua conta e dos seus dados;</li>
          <li>saber com quem compartilhamos e revogar consentimentos.</li>
        </ul>
        <p>
          Para exercer esses direitos, escreva para <Contact />. Respondemos em até 15 dias.
        </p>
      </section>

      <section>
        <h2>8. Segurança</h2>
        <p>
          As conexões são criptografadas (HTTPS), o login é feito por código enviado ao seu e-mail e
          o banco de dados isola cada casa, de modo que uma casa não consegue ler dados de outra.
          Nenhum sistema é totalmente imune a falhas; se houver um incidente que possa afetar você,
          avisaremos e informaremos a Autoridade Nacional de Proteção de Dados quando exigido.
        </p>
      </section>

      <section>
        <h2>9. Cookies</h2>
        <p>
          Usamos apenas cookies necessários para manter você conectado e guardar preferências (como
          o tema e o filtro por pessoa). Não usamos cookies de publicidade nem rastreamento de
          terceiros.
        </p>
      </section>

      <section>
        <h2>10. Idade mínima</h2>
        <p>O {APP_NAME} é destinado a maiores de 18 anos.</p>
      </section>

      <section>
        <h2>11. Mudanças nesta política</h2>
        <p>
          Se esta política mudar de forma relevante, avisaremos no app. Veja também os{" "}
          <Link href="/termos" className="text-accent underline">
            Termos de Uso
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}
