import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, Owner } from "@/components/legal-page";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Termos de Uso" };

export default function TermsPage() {
  return (
    <LegalPage title="Termos de Uso">
      <p>
        Ao usar o {APP_NAME}, você concorda com estes termos e com a{" "}
        <Link href="/privacidade" className="text-accent underline">
          Política de Privacidade
        </Link>
        . O serviço é oferecido por <Owner />.
      </p>

      <section>
        <h2>1. O que é o serviço</h2>
        <p>
          O {APP_NAME} é uma ferramenta para organizar as finanças pessoais e da família: lançar
          gastos e receitas, acompanhar metas, faturas e previsões. Ele está em fase de testes
          (beta), é gratuito nesta fase e pode mudar, ganhar ou perder funções, ou ser interrompido,
          com aviso sempre que possível.
        </p>
      </section>

      <section>
        <h2>2. Não é consultoria financeira</h2>
        <p>
          Metas, previsões e projeções são estimativas calculadas a partir dos dados que você
          informa. Elas não são recomendação de investimento, crédito ou consultoria financeira, e
          as decisões tomadas com base nelas são suas.
        </p>
      </section>

      <section>
        <h2>3. Sua conta e sua casa</h2>
        <ul>
          <li>Use um e-mail seu; quem tiver acesso a ele consegue entrar na sua conta.</li>
          <li>
            Quem você convida para a sua casa passa a ver e editar todos os dados dela. Convide só
            quem deve ter esse acesso.
          </li>
          <li>Você é responsável pela veracidade do que lança e importa.</li>
        </ul>
      </section>

      <section>
        <h2>4. Uso permitido</h2>
        <p>
          Não use o app para fins ilegais, não tente acessar dados de outras casas ou burlar a
          segurança, e não sobrecarregue o serviço com acessos automatizados.
        </p>
      </section>

      <section>
        <h2>5. Seus dados são seus</h2>
        <p>
          Você continua dono das informações que lança. Você nos autoriza apenas a guardá-las e
          processá-las para prestar o serviço. Você pode baixar tudo em Configurações → Seus dados.
        </p>
      </section>

      <section>
        <h2>6. Disponibilidade e cópias de segurança</h2>
        <p>
          Fazemos o possível para manter o app no ar e os dados seguros, mas, como serviço em teste,
          não garantimos funcionamento ininterrupto nem ausência de erros. Recomendamos exportar
          seus dados de tempos em tempos.
        </p>
      </section>

      <section>
        <h2>7. Encerramento</h2>
        <p>
          Você pode parar de usar quando quiser e pedir a exclusão da conta pelo contato abaixo.
          Podemos suspender contas que violem estes termos, avisando quando possível.
        </p>
      </section>

      <section>
        <h2>8. Responsabilidade</h2>
        <p>
          Nos limites permitidos pela lei, não respondemos por prejuízos indiretos decorrentes de
          decisões tomadas com base nos cálculos do app, de indisponibilidade temporária ou de dados
          informados incorretamente. Nada aqui limita os direitos garantidos pelo Código de Defesa
          do Consumidor.
        </p>
      </section>

      <section>
        <h2>9. Lei e foro</h2>
        <p>
          Estes termos seguem as leis do Brasil. Fica eleito o foro do seu domicílio para resolver
          qualquer questão.
        </p>
      </section>

      <section>
        <h2>10. Contato e mudanças</h2>
        <p>
          Dúvidas, sugestões ou pedidos: <Contact />. Se estes termos mudarem de forma relevante,
          avisaremos no app.
        </p>
      </section>
    </LegalPage>
  );
}
