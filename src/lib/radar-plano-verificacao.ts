export interface EntradaPlanoVerificacaoRadar {
  naturezaFonte?: string | null;
  naturezaConteudo?: string | null;
  statusVerificacao?: string | null;
  quemAfetado?: readonly string[] | null;
  prazo?: string | null;
  acaoSugerida?: string | null;
}

export interface EtapaPlanoVerificacaoRadar {
  id: 'fonte' | 'alcance' | 'prazo' | 'acao' | 'confirmacao';
  titulo: string;
  detalhe: string;
}

export interface PlanoVerificacaoRadar {
  rotulo: string;
  aviso: string;
  etapas: EtapaPlanoVerificacaoRadar[];
}

function textoSeguro(valor: string | null | undefined, limite = 420): string {
  return String(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, limite);
}

function listarPublicos(valores: readonly string[] | null | undefined): string[] {
  const unicos = new Set<string>();
  for (const valor of valores ?? []) {
    const texto = textoSeguro(valor, 60);
    if (!texto) continue;
    unicos.add(texto);
    if (unicos.size >= 8) break;
  }
  return [...unicos];
}

/**
 * Converte a ficha do Radar em etapas de verificação interna.
 * Não calcula tributos, não decide enquadramento e não recomenda alterar a
 * operação sem confirmação da fonte e análise do caso concreto.
 */
export function gerarPlanoVerificacaoRadar(
  entrada: EntradaPlanoVerificacaoRadar,
): PlanoVerificacaoRadar {
  const naturezaFonte = entrada.naturezaFonte ?? 'oficial';
  const externo = naturezaFonte !== 'oficial';
  const proposta = entrada.naturezaConteudo === 'proposta';
  const confirmado =
    !externo &&
    !proposta &&
    entrada.statusVerificacao === 'confirmada_fonte_oficial';

  let rotulo: string;
  let aviso: string;

  if (externo) {
    rotulo = 'Contexto complementar';
    aviso =
      'Esta publicação é uma análise externa, não um ato oficial. Use o plano para localizar a fonte competente e confirmar o conteúdo antes de considerar qualquer mudança.';
  } else if (proposta) {
    rotulo = 'Acompanhar, sem executar';
    aviso =
      'Proposta em tramitação não equivale a uma regra vigente. Acompanhe aprovação, publicação e vigência; não altere a operação com base apenas nesta proposta.';
  } else if (!confirmado) {
    rotulo = 'Confirmar antes de agir';
    aviso =
      'A fonte original foi localizada, mas a confirmação de fidelidade do resumo ainda não foi registrada. Confira o texto integral e eventuais atualizações antes de tomar decisões.';
  } else {
    rotulo = 'Fonte oficial conferida';
    aviso =
      'O resumo foi conferido contra uma fonte oficial. Isso não certifica conformidade nem determina, por si só, a aplicação da regra à sua empresa.';
  }

  const publicos = listarPublicos(entrada.quemAfetado);
  const prazo = textoSeguro(entrada.prazo);
  const acao = textoSeguro(entrada.acaoSugerida);

  const etapas: EtapaPlanoVerificacaoRadar[] = [
    {
      id: 'fonte',
      titulo: externo || proposta
        ? 'Localizar a publicação oficial competente'
        : confirmado
          ? 'Conferir a versão vigente na fonte original'
          : 'Ler a publicação original antes de agir',
      detalhe: externo
        ? 'Identifique o ato, decisão ou orientação oficial citada pela análise. A fonte externa é apenas contexto complementar.'
        : proposta
          ? 'Verifique a tramitação e procure o ato oficial somente depois de aprovação e publicação. Projeto ou proposta não é regra vigente.'
          : confirmado
            ? 'Confira se houve retificação, atualização posterior ou regra complementar que altere a leitura.'
            : 'Compare o texto integral com o resumo do Radar e confirme data, vigência, abrangência e exceções.',
    },
    {
      id: 'alcance',
      titulo: 'Verificar se sua empresa está no público alcançado',
      detalhe: publicos.length
        ? `A ficha do Radar aponta estes públicos como possivelmente relacionados: ${publicos.join(' · ')}. São pistas para conferência, não prova de enquadramento da sua empresa.`
        : 'Compare atividade, regime tributário, estabelecimento, localidade e operação com o alcance descrito na fonte oficial.',
    },
    prazo
      ? {
          id: 'prazo',
          titulo: externo || proposta
            ? 'Confirmar a data indicada em fonte oficial'
            : 'Conferir o prazo e o período de aplicação',
          detalhe: externo || proposta
            ? `Data ou marco citado na publicação complementar: ${prazo} Trate como referência de acompanhamento, não como prazo de cumprimento confirmado.`
            : `Prazo registrado na ficha: ${prazo} Confirme a data e a aplicação ao seu caso na fonte original.`,
        }
      : {
          id: 'prazo',
          titulo: 'Confirmar vigência, abrangência e exceções',
          detalhe: 'Identifique quando a regra começa a produzir efeitos e quais operações, estabelecimentos ou regimes estão incluídos ou excluídos.',
        },
    confirmado && acao
      ? {
          id: 'acao',
          titulo: 'Avaliar a ação de verificação indicada',
          detalhe: `${acao} Trate como ponto de partida para revisão interna; não altere cadastros, apuração ou sistemas sem validar a aplicação concreta.`,
        }
      : {
          id: externo || proposta || !confirmado ? 'confirmacao' : 'acao',
          titulo: externo || proposta || !confirmado
            ? 'Aguardar confirmação antes de alterar rotinas'
            : 'Registrar a conclusão da conferência',
          detalhe: externo || proposta || !confirmado
            ? 'Se a fonte oficial ainda não confirmar a regra ou sua vigência, mantenha a análise em acompanhamento e não tome decisões com base apenas nesta síntese.'
            : 'Registre internamente se o assunto se aplica, não se aplica ou exige análise adicional. As marcações deste plano não substituem esse registro.',
        },
  ];

  return { rotulo, aviso, etapas };
}
