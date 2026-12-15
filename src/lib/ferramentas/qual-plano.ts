/**
 * WLF — Mini-quiz "Qual plano faz sentido para o meu momento?".
 *
 * Lógica pura, executada no navegador. Sem backend, sem cadastro, sem LGPD
 * complicada. O resultado é uma recomendação de plano com justificativa curta
 * e uma mensagem pré-montada para o WhatsApp.
 */

export type RespostaQuiz = 'a' | 'b' | 'c';
export type PlanoQuizId = 'essencial' | 'completo' | 'correcao-assistida';
type PesoQuiz = 'essencial' | 'completo' | 'correcao';

export type PerguntaQuiz = {
  id: string;
  pergunta: string;
  opcoes: {
    id: RespostaQuiz;
    texto: string;
    peso: PesoQuiz;
  }[];
};

export type ResultadoQuiz = {
  plano: PlanoQuizId;
  justificativa: string;
  whatsappContexto: string;
};

export const perguntasQuiz: PerguntaQuiz[] = [
  {
    id: 'q1',
    pergunta:
      'Qual é a situação dos cadastros fiscais da sua empresa hoje (NCM, CEST, CFOP, cClassTrib)?',
    opcoes: [
      {
        id: 'a',
        texto: 'Estão organizados e revisados recentemente.',
        peso: 'essencial',
      },
      {
        id: 'b',
        texto: 'Preciso revisar e classificar produtos, mas não sei por onde começar.',
        peso: 'completo',
      },
      {
        id: 'c',
        texto: 'Estão desatualizados e já sei que preciso corrigir vários itens.',
        peso: 'correcao',
      },
    ],
  },
  {
    id: 'q2',
    pergunta:
      'O que você espera alcançar com o diagnóstico fiscal?',
    opcoes: [
      {
        id: 'a',
        texto: 'Um primeiro retrato rápido, com baixo investimento, para decidir os próximos passos.',
        peso: 'essencial',
      },
      {
        id: 'b',
        texto: 'Uma análise aprofundada de tributos, créditos e impacto na margem e caixa para a Reforma 2027.',
        peso: 'completo',
      },
      {
        id: 'c',
        texto: 'Além do diagnóstico, preciso de apoio para executar e validar as correções com minha equipe ou contador.',
        peso: 'correcao',
      },
    ],
  },
  {
    id: 'q3',
    pergunta:
      'Quem fará as alterações nos sistemas e cadastros após o diagnóstico?',
    opcoes: [
      {
        id: 'a',
        texto: 'Minha equipe ou contador já tem capacidade para fazer os ajustes.',
        peso: 'essencial',
      },
      {
        id: 'b',
        texto: 'Preciso de um plano de ação claro para minha equipe ou contador seguir.',
        peso: 'completo',
      },
      {
        id: 'c',
        texto: 'Quero orientação técnica, treinamento e validação das alterações pela WLF.',
        peso: 'correcao',
      },
    ],
  },
];

export function avaliarQuiz(respostas: RespostaQuiz[]): ResultadoQuiz {
  const contagem: Record<PesoQuiz, number> = { essencial: 0, completo: 0, correcao: 0 };

  for (let i = 0; i < respostas.length; i++) {
    const resposta = respostas[i];
    const pergunta = perguntasQuiz[i];
    if (!pergunta) continue;
    const opcao = pergunta.opcoes.find((o) => o.id === resposta);
    if (opcao) {
      contagem[opcao.peso] += 1;
    }
  }

  let plano: PlanoQuizId;
  let justificativa: string;

  if (contagem.correcao >= contagem.completo && contagem.correcao >= contagem.essencial) {
    plano = 'correcao-assistida';
    justificativa =
      'Seus cadastros precisam de correção e você quer apoio na execução. O Completo + Correção Assistida inclui plano priorizado, treinamento e validação das alterações.';
  } else if (contagem.completo >= contagem.essencial) {
    plano = 'completo';
    justificativa =
      'Você precisa de uma visão aprofundada de tributos, créditos e impacto financeiro. O Diagnóstico Completo Reforma 2027 é o mais indicado.';
  } else {
    plano = 'essencial';
    justificativa =
      'Um primeiro retrato objetivo da operação, com menor investimento, é o ponto de partida ideal. O Diagnóstico Essencial traz mapa inicial de riscos e prioridades.';
  }

  const contextoWhatsApp: Record<PlanoQuizId, string> = {
    essencial: 'planoEssencial',
    completo: 'planoCompleto',
    'correcao-assistida': 'planoCorrecao',
  };

  return {
    plano,
    justificativa,
    whatsappContexto: contextoWhatsApp[plano],
  };
}

export function resultadoTexto(plano: PlanoQuizId): string {
  const nomes: Record<PlanoQuizId, string> = {
    essencial: 'Diagnóstico Essencial',
    completo: 'Diagnóstico Completo Reforma 2027',
    'correcao-assistida': 'Completo + Correção Assistida',
  };
  return nomes[plano];
}