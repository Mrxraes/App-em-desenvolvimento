/*
 * Política de privacidade e Termos de uso, mostrados DENTRO do app (DocumentosLegais).
 *
 * São o mesmo texto do site (PROJETOS/saldin-site/privacidade.html e termos.html),
 * só com "deste site" trocado por "do site do Saldin".
 * Ao mudar algo aqui, mude também no site (e a data de atualização nos dois).
 *
 * Formato: **negrito** dentro dos textos.
 */

/** E-mail de contato do responsável. Enquanto não houver um definido, fica o marcador. */
export const EMAIL_CONTATO = 'seusaldincontato@gmail.com';

export type BlocoLegal =
  | { tipo: 'paragrafo'; texto: string }
  | { tipo: 'destaque'; texto: string }
  | { tipo: 'lista'; itens: string[] };

export type SecaoLegal = { titulo: string; blocos: BlocoLegal[] };

export type DocumentoLegal = {
  titulo: string;
  atualizacao: string;
  introducao: BlocoLegal[];
  secoes: SecaoLegal[];
};

const p = (texto: string): BlocoLegal => ({ tipo: 'paragrafo', texto });
const lista = (...itens: string[]): BlocoLegal => ({ tipo: 'lista', itens });

export const POLITICA_PRIVACIDADE: DocumentoLegal = {
  titulo: 'Política de privacidade',
  atualizacao: '10 de dezembro de 2026',
  introducao: [
    p(
      'Esta política explica quais dados o **Saldin** (aplicativo para Android e versão para navegador) coleta, para que eles são usados, com quem são compartilhados e quais são os seus direitos, de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).',
    ),
    {
      tipo: 'destaque',
      texto:
        'Resumo: usamos os seus dados só para fazer o Saldin funcionar. Não vendemos dados, não mostramos anúncios e não usamos ferramentas de rastreamento. Você pode excluir a sua conta e todos os seus dados a qualquer momento, pelo próprio aplicativo.',
    },
  ],
  secoes: [
    {
      titulo: '1. Quem é o responsável',
      blocos: [
        p(
          `O responsável pelo tratamento dos dados (controlador) é o desenvolvedor do Saldin. Para qualquer assunto sobre os seus dados, fale com a gente pelo e-mail ${EMAIL_CONTATO}.`,
        ),
      ],
    },
    {
      titulo: '2. Quais dados coletamos',
      blocos: [
        lista(
          '**Dados de cadastro:** nome, sobrenome, e-mail e senha. A senha é guardada apenas em forma criptografada (hash), e ninguém consegue lê-la.',
          '**Login com Google:** se você entrar com a sua conta Google, recebemos do Google o seu nome, e-mail e um identificador da conta. Não temos acesso à sua senha do Google.',
          '**Dados opcionais do perfil:** data de nascimento e salário, se você decidir informar.',
          '**Dados financeiros que você registra:** entradas, gastos, investimentos, categorias, valores, datas e descrições. Esses dados são digitados por você. O Saldin **não** se conecta à sua conta bancária.',
          '**Conversas com o assistente financeiro:** o que você escreve ou grava no chat do assistente e as respostas dele. As conversas ficam salvas na sua conta para você poder voltar a elas. Os áudios não são guardados: servem só para virar texto.',
          '**Dados de acesso e segurança:** sessões de login (data de criação e de último acesso), códigos temporários enviados por e-mail e, em caso de tentativa de login, o e-mail usado, o endereço IP e a data e hora. Esse registro de tentativas serve para bloquear ataques e é apagado automaticamente em até 1 dia.',
        ),
      ],
    },
    {
      titulo: '3. Para que usamos os dados',
      blocos: [
        lista(
          'Criar e manter a sua conta e permitir o seu login.',
          'Mostrar os seus lançamentos, saldos, relatórios e projeções.',
          'Responder as perguntas que você escreve ou grava no assistente financeiro, com base em um resumo das suas finanças, e guardar as suas conversas para você continuar depois.',
          'Enviar e-mails necessários ao serviço: confirmação de cadastro, códigos de acesso, redefinição de senha e confirmação de exclusão de conta.',
          'Proteger a sua conta e o serviço contra acessos indevidos e abusos.',
        ),
        p(
          'As bases legais são a execução do serviço que você pediu ao criar a conta (art. 7º, V, da LGPD) e o legítimo interesse em manter o serviço seguro (art. 7º, IX).',
        ),
      ],
    },
    {
      titulo: '4. Com quem compartilhamos',
      blocos: [
        p('Não vendemos nem alugamos os seus dados. Eles passam apenas pelos fornecedores de que o Saldin precisa para funcionar:'),
        lista(
          '**Render:** hospedagem do servidor do aplicativo.',
          '**Neon:** banco de dados onde as informações ficam guardadas.',
          '**Vercel:** hospedagem da versão para navegador e do site do Saldin.',
          '**Brevo:** envio dos e-mails do serviço.',
          '**Google (login):** apenas se você usar o login com Google.',
          '**Google (Gemini):** quando você escreve uma pergunta no assistente do app, enviamos ao Google a pergunta, as últimas mensagens daquela conversa e um resumo das suas finanças (valores, categorias, datas e nomes dos lançamentos), sem o seu nome, e-mail ou CPF, apenas para gerar a resposta. Quando você grava uma pergunta por áudio, o áudio é enviado ao Google só para ser transcrito em texto. O Google pode usar esse conteúdo para melhorar os serviços dele. Os botões de sugestão do assistente não enviam nenhum dado.',
        ),
        p(
          'Esses fornecedores podem guardar dados em servidores fora do Brasil, como nos Estados Unidos ou na Europa. A transferência acontece só para prestar o serviço e segue o que a LGPD permite (art. 33). Também poderemos compartilhar dados se uma lei ou uma ordem judicial obrigar.',
        ),
      ],
    },
    {
      titulo: '5. Por quanto tempo guardamos',
      blocos: [
        p(
          'Os dados da sua conta e os seus lançamentos ficam guardados enquanto a conta existir. Ao excluir a conta, todos eles são apagados de forma permanente. Registros de tentativas de login são apagados em até 1 dia, e códigos temporários expiram em poucos minutos. As conversas com o assistente ficam guardadas até você excluir a conversa (em Conversas, no chat) ou a conta. Os áudios não são guardados pelo Saldin. O que é enviado ao Google segue as regras de retenção do Google.',
        ),
      ],
    },
    {
      titulo: '6. Como excluir a sua conta',
      blocos: [
        p(
          'No aplicativo, abra **Configurações** e toque em **Excluir minha conta**. Para sua segurança, pedimos um código enviado ao seu e-mail. Depois da confirmação, a conta e todos os dados ligados a ela (lançamentos, sessões e códigos) são apagados de uma vez, sem possibilidade de recuperação.',
        ),
      ],
    },
    {
      titulo: '7. Seus direitos',
      blocos: [
        p(
          `Pela LGPD, você pode, a qualquer momento: confirmar se tratamos os seus dados; acessar os seus dados; corrigir dados incompletos ou errados; pedir a eliminação dos dados; pedir informações sobre com quem os compartilhamos; e revogar o seu consentimento, quando ele for a base do tratamento. A maior parte disso você faz direto no aplicativo. Para o resto, escreva para ${EMAIL_CONTATO}. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
        ),
      ],
    },
    {
      titulo: '8. Segurança',
      blocos: [
        p(
          'Toda a comunicação entre o aplicativo e o servidor é criptografada (HTTPS). As senhas são guardadas com criptografia de mão única, o login tem limite de tentativas e as sessões podem ser encerradas. Nenhum sistema é 100% seguro, mas trabalhamos para proteger os seus dados e avisaremos você e a ANPD caso ocorra um incidente de segurança relevante.',
        ),
      ],
    },
    {
      titulo: '9. Cookies e rastreamento',
      blocos: [
        p(
          'O Saldin não usa cookies de publicidade nem ferramentas de análise ou rastreamento. A versão para navegador guarda no próprio aparelho apenas o necessário para manter você conectado e lembrar as suas preferências, como o tema. O site do Saldin carrega fontes do Google Fonts, o que faz o seu navegador se conectar aos servidores do Google.',
        ),
      ],
    },
    {
      titulo: '10. Mudanças nesta política',
      blocos: [
        p(
          'Podemos atualizar esta política quando o Saldin mudar. A data no topo mostra a versão em vigor. Se a mudança for importante, avisaremos pelo aplicativo ou por e-mail.',
        ),
      ],
    },
  ],
};

export const TERMOS_DE_USO: DocumentoLegal = {
  titulo: 'Termos de uso',
  atualizacao: '10 de dezembro de 2026',
  introducao: [
    p(
      'Estes termos valem para o uso do **Saldin**, no aplicativo para Android e na versão para navegador. Ao criar uma conta ou usar o Saldin, você concorda com eles e com a **Política de privacidade**.',
    ),
  ],
  secoes: [
    {
      titulo: '1. O que é o Saldin',
      blocos: [
        p(
          'O Saldin é uma ferramenta gratuita de organização financeira pessoal. Nele você registra as suas entradas, gastos e investimentos e vê resumos, relatórios e projeções feitos a partir do que você mesmo informou.',
        ),
      ],
    },
    {
      titulo: '2. O Saldin não é instituição financeira',
      blocos: [
        p(
          'O Saldin não é banco, corretora nem consultoria de investimentos. Ele não movimenta dinheiro, não se conecta à sua conta bancária e não faz recomendações de investimento. Saldos, rendimentos estimados e projeções são cálculos informativos, baseados nos dados que você digitou e em taxas de referência, e podem ser diferentes dos valores reais. As decisões sobre o seu dinheiro são suas.',
        ),
        p(
          'O assistente financeiro do chat usa inteligência artificial (Google Gemini) para responder as perguntas escritas, transcrever as perguntas gravadas por áudio e pode cometer erros. O conteúdo dele é educativo: confira as informações importantes antes de tomar uma decisão.',
        ),
      ],
    },
    {
      titulo: '3. Sua conta',
      blocos: [
        lista(
          'Para usar o Saldin, você precisa criar uma conta com e-mail e senha ou com a sua conta Google.',
          'As informações do cadastro devem ser verdadeiras, e o e-mail precisa ser seu.',
          'Você é responsável por manter a sua senha em segredo e pelo que for feito na sua conta.',
          'Se perceber um acesso que não reconhece, troque a sua senha e fale com a gente.',
        ),
      ],
    },
    {
      titulo: '4. Uso permitido',
      blocos: [
        p('Você concorda em não:'),
        lista(
          'tentar acessar contas ou dados de outras pessoas;',
          'atacar, sobrecarregar ou tentar burlar as proteções do serviço, inclusive com robôs ou cadastros em massa;',
          'usar o Saldin para qualquer atividade ilegal;',
          'copiar, modificar ou redistribuir o aplicativo como se fosse seu.',
        ),
      ],
    },
    {
      titulo: '5. Instalação no Android',
      blocos: [
        p(
          'No Android, o Saldin é distribuído como arquivo de instalação (APK) baixado pelo site do Saldin, fora da Google Play. Baixe o arquivo só pelos links oficiais do site. Para instalar, o Android pode pedir que você permita a instalação de apps desta origem.',
        ),
      ],
    },
    {
      titulo: '6. Disponibilidade',
      blocos: [
        p(
          'O Saldin é oferecido gratuitamente e "no estado em que se encontra". Fazemos o possível para mantê-lo funcionando, mas ele pode ficar fora do ar, ficar lento em alguns momentos ou ter erros. Funcionalidades podem ser criadas, alteradas ou retiradas. Recomendamos não usar o Saldin como único lugar onde você guarda informações financeiras importantes.',
        ),
      ],
    },
    {
      titulo: '7. Responsabilidade',
      blocos: [
        p(
          'Na medida permitida pela lei, o Saldin não se responsabiliza por perdas ou decisões financeiras tomadas com base nas informações exibidas, por dados digitados de forma errada nem por indisponibilidades temporárias do serviço. Nada nestes termos limita direitos que o Código de Defesa do Consumidor garante a você.',
        ),
      ],
    },
    {
      titulo: '8. Encerramento da conta',
      blocos: [
        p(
          'Você pode excluir a sua conta quando quiser, em **Configurações**, no próprio aplicativo. A exclusão apaga a conta e todos os dados ligados a ela de forma permanente. Poderemos suspender ou encerrar contas que desrespeitem estes termos.',
        ),
      ],
    },
    {
      titulo: '9. Propriedade intelectual',
      blocos: [
        p(
          'O nome Saldin, o logotipo, o visual e o código do aplicativo pertencem ao seu desenvolvedor. Os dados financeiros que você registra continuam sendo seus.',
        ),
      ],
    },
    {
      titulo: '10. Mudanças nestes termos',
      blocos: [
        p(
          'Podemos atualizar estes termos quando o Saldin mudar. A data no topo mostra a versão em vigor. Se você continuar usando o Saldin depois de uma mudança, ela passa a valer para você.',
        ),
      ],
    },
    {
      titulo: '11. Lei aplicável e contato',
      blocos: [p(`Estes termos seguem as leis do Brasil. Dúvidas, sugestões ou problemas: ${EMAIL_CONTATO}.`)],
    },
  ],
};
