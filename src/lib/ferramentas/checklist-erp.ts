/**
 * Ferramenta 9 — Checklist de Adequação de ERP e Cadastro.
 * Apoia a conversa com o fornecedor do ERP e com a equipe fiscal.
 * Não afirma classificação fiscal, crédito ou tratamento tributário definitivo.
 */

export interface ItemErp {
  id: string;
  grupo: string;
  texto: string;
  detalhe: string;
  critico: boolean;
}

export interface PendenciaErp {
  id: string;
  grupo: string;
  texto: string;
  critico: boolean;
}

export interface ResultadoErp {
  total: number;
  marcados: number;
  percentual: number;
  nivel: 'organizado' | 'atencao' | 'critico';
  rotuloNivel: string;
  resumo: string;
  pendentesPorGrupo: { grupo: string; itens: PendenciaErp[] }[];
  prioridades: PendenciaErp[];
}

export const itensErp: ItemErp[] = [
  // Cadastro de produtos
  {
    id: 'cad-1',
    grupo: 'Cadastro de produtos',
    texto: 'O ERP permite exportar o cadastro completo de produtos com os campos fiscais.',
    detalhe: 'A exportação é necessária para revisar NCM, CST, CEST e demais atributos em lote.',
    critico: true,
  },
  {
    id: 'cad-2',
    grupo: 'Cadastro de produtos',
    texto: 'Existe rotina para incluir, revisar e inativar produtos sem duplicar registros.',
    detalhe: 'Itens duplicados e inativos contaminam relatórios e regras de tributação.',
    critico: false,
  },
  {
    id: 'cad-3',
    grupo: 'Cadastro de produtos',
    texto: 'O campo de descrição do produto é claro o suficiente para justificar a classificação fiscal.',
    detalhe: 'Descrições genéricas dificultam a validação do NCM e do tratamento tributário.',
    critico: false,
  },
  // NCM, CST e cClassTrib
  {
    id: 'campos-1',
    grupo: 'Campos tributários',
    texto: 'NCM, CST e origem estão disponíveis como campos estruturados, e não em texto livre.',
    detalhe: 'Campos estruturados permitem regras, validações e relatórios confiáveis.',
    critico: true,
  },
  {
    id: 'campos-2',
    grupo: 'Campos tributários',
    texto: 'O fornecedor informou quais campos de IBS/CBS e cClassTrib serão incluídos no ERP.',
    detalhe: 'Peça a lista de campos, a versão prevista e as dependências de cadastro.',
    critico: true,
  },
  {
    id: 'campos-3',
    grupo: 'Campos tributários',
    texto: 'Existe controle de vigência das regras tributárias por data e por UF.',
    detalhe: 'Regras que mudam ao longo do tempo precisam de histórico para não reescrever o passado.',
    critico: true,
  },
  // Regras de entrada
  {
    id: 'entrada-1',
    grupo: 'Regras de entrada',
    texto: 'As regras de entrada consideram CST, crédito, ST e benefícios do fornecedor.',
    detalhe: 'A regra de entrada afeta custo, crédito e estoque.',
    critico: false,
  },
  {
    id: 'entrada-2',
    grupo: 'Regras de entrada',
    texto: 'É possível simular o impacto de uma compra antes de escriturá-la.',
    detalhe: 'Simulação reduz erros e apoia decisões de compra e precificação.',
    critico: false,
  },
  // Regras de saída
  {
    id: 'saida-1',
    grupo: 'Regras de saída',
    texto: 'As regras de saída estão organizadas por operação, UF de destino e tipo de cliente.',
    detalhe: 'Uma regra única para toda a operação é fonte comum de erro em DIFAL e ST.',
    critico: true,
  },
  {
    id: 'saida-2',
    grupo: 'Regras de saída',
    texto: 'A empresa consegue revisar e versionar as regras de saída sem depender de uma única pessoa.',
    detalhe: 'Concentração de conhecimento em uma pessoa é risco operacional.',
    critico: false,
  },
  // Documentos fiscais
  {
    id: 'doc-1',
    grupo: 'Documentos fiscais',
    texto: 'O ERP emite NF-e, NFC-e e demais documentos exigidos pela operação.',
    detalhe: 'Considere também CT-e, MDF-e e NFS-e quando aplicáveis.',
    critico: true,
  },
  {
    id: 'doc-2',
    grupo: 'Documentos fiscais',
    texto: 'Cancelamentos, devoluções e inutilizações têm fluxo e permissões definidos.',
    detalhe: 'Eventos fiscais mal controlados geram divergência entre nota, estoque e escrituração.',
    critico: false,
  },
  // Atualizações do sistema
  {
    id: 'atual-1',
    grupo: 'Atualizações do sistema',
    texto: 'Existe um calendário de atualização do ERP alinhado às mudanças fiscais.',
    detalhe: 'Inclua notas técnicas, layouts e prazos de homologação.',
    critico: true,
  },
  {
    id: 'atual-2',
    grupo: 'Atualizações do sistema',
    texto: 'Ambiente de homologação está disponível para testar versões antes da produção.',
    detalhe: 'Testar antes evita parada de emissão e retrabalho.',
    critico: true,
  },
  // Testes de emissão
  {
    id: 'teste-1',
    grupo: 'Testes de emissão',
    texto: 'Há um roteiro de testes de emissão para os principais tipos de operação.',
    detalhe: 'Inclua venda interna, interestadual, devolução, ST e consumidor final.',
    critico: true,
  },
  {
    id: 'teste-2',
    grupo: 'Testes de emissão',
    texto: 'Os testes cobrem os campos e regras novos antes de entrar em produção.',
    detalhe: 'Validar apenas o total da nota não identifica erro de classificação.',
    critico: true,
  },
  // Validação de XML
  {
    id: 'xml-1',
    grupo: 'Validação de XML',
    texto: 'A empresa valida o XML emitido contra o schema e as regras de negócio vigentes.',
    detalhe: 'A validação evita rejeição e identifica campos obrigatórios ausentes.',
    critico: true,
  },
  {
    id: 'xml-2',
    grupo: 'Validação de XML',
    texto: 'Os XMLs recebidos e emitidos são armazenados pelo prazo exigido e de forma recuperável.',
    detalhe: 'Guarda e recuperação são necessárias para auditorias, créditos e contingência.',
    critico: false,
  },
  // Integrações
  {
    id: 'integ-1',
    grupo: 'Integrações',
    texto: 'As integrações com marketplaces, e-commerce e emissores terceiros foram mapeadas.',
    detalhe: 'Cada integração pode alterar o emissor, o responsável e o fluxo de tributos.',
    critico: false,
  },
  {
    id: 'integ-2',
    grupo: 'Integrações',
    texto: 'Falhas de integração geram alerta e têm plano de contingência.',
    detalhe: 'Nota não transmitida por falha técnica precisa de tratamento rápido.',
    critico: false,
  },
  // Relatórios
  {
    id: 'rel-1',
    grupo: 'Relatórios',
    texto: 'O ERP gera relatórios de notas, tributos, créditos e divergências por período.',
    detalhe: 'Relatórios prontos reduzem o retrabalho de extração manual.',
    critico: false,
  },
  {
    id: 'rel-2',
    grupo: 'Relatórios',
    texto: 'Os relatórios permitem filtrar por NCM, CFOP, CST e UF de destino.',
    detalhe: 'Sem filtros, a análise de risco fica limitada a amostras pequenas.',
    critico: true,
  },
  // SPED
  {
    id: 'sped-1',
    grupo: 'SPED',
    texto: 'A geração do SPED Fiscal e da EFD Contribuições é feita pelo ERP com validação prévia.',
    detalhe: 'Validar antes de transmitir reduz retificações.',
    critico: true,
  },
  {
    id: 'sped-2',
    grupo: 'SPED',
    texto: 'A empresa concilia o SPED com a NF-e e com a contabilidade antes da transmissão.',
    detalhe: 'Conciliação prévia evita divergências e questionamentos.',
    critico: true,
  },
];

export function avaliarErp(marcados: string[]): ResultadoErp {
  const conjunto = new Set(marcados);
  const total = itensErp.length;
  const marcadosCount = itensErp.filter((item) => conjunto.has(item.id)).length;
  const percentual = total > 0 ? Math.round((marcadosCount / total) * 100) : 0;

  const pendentes = itensErp.filter((item) => !conjunto.has(item.id));
  const prioridades = [...pendentes].sort((a, b) => {
    if (a.critico !== b.critico) return a.critico ? -1 : 1;
    return 0;
  });

  const grupos = Array.from(new Set(itensErp.map((item) => item.grupo)));
  const pendentesPorGrupo = grupos
    .map((grupo) => ({
      grupo,
      itens: pendentes
        .filter((item) => item.grupo === grupo)
        .map((item) => ({
          id: item.id,
          grupo: item.grupo,
          texto: item.texto,
          critico: item.critico,
        })),
    }))
    .filter((g) => g.itens.length > 0);

  let nivel: ResultadoErp['nivel'];
  let rotuloNivel: string;
  let resumo: string;

  if (percentual >= 85) {
    nivel = 'organizado';
    rotuloNivel = 'ERP e cadastro organizados';
    resumo = `Checklist com ${percentual}% dos itens validados. Mantenha o roteiro de testes e o calendário de atualizações ativos durante a transição.`;
  } else if (percentual >= 55) {
    nivel = 'atencao';
    rotuloNivel = 'Atenção em ERP e cadastro';
    resumo = `Checklist com ${percentual}% dos itens validados. Ainda há lacunas em campos, regras ou testes que podem gerar rejeição e retrabalho.`;
  } else {
    nivel = 'critico';
    rotuloNivel = 'Lacunas relevantes';
    resumo = `Checklist com ${percentual}% dos itens validados. Estruturas básicas de cadastro, regras ou testes ainda não estão confirmadas — priorize os itens críticos antes de avançar.`;
  }

  return {
    total,
    marcados: marcadosCount,
    percentual,
    nivel,
    rotuloNivel,
    resumo,
    pendentesPorGrupo,
    prioridades: prioridades.map((item) => ({
      id: item.id,
      grupo: item.grupo,
      texto: item.texto,
      critico: item.critico,
    })),
  };
}
