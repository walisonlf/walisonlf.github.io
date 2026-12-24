type NaturezaFonte = 'oficial' | 'analise_juridica' | 'analise_jornalistica';
type NaturezaConteudo = 'norma' | 'noticia' | 'proposta' | 'analise';
type StatusVerificacao =
  | 'fonte_original_localizada'
  | 'confirmada_fonte_oficial'
  | 'analise_jornalistica_juridica'
  | 'interpretacao_preliminar'
  | 'aguardando_confirmacao';

export interface EntradaTriagemRadar {
  categoria: string;
  titulo?: string;
  resumo?: string;
  resumoOficial?: string;
  naturezaFonte?: NaturezaFonte;
  naturezaConteudo?: NaturezaConteudo;
  statusVerificacao?: StatusVerificacao;
  verificado?: boolean;
  iaVerificacao?: 'confirmada' | 'parcial' | 'nao_verificada';
  origemResumo?: 'automatico' | 'ia';
  url?: string;
  prazo?: string | null;
  acaoSugerida?: string;
}

export type NivelTriagemRadar = 'validar' | 'prioritario' | 'planejar' | 'acompanhar' | 'contexto';

export interface TriagemRadar {
  nivel: NivelTriagemRadar;
  rotulo: string;
  problema: string;
  primeiroPasso: string;
  explicacao: string;
}

interface FocoCategoria {
  problema: string;
  passo: string;
}

const FOCO_CATEGORIA: Record<string, FocoCategoria> = {
  'Reforma Tributária': {
    problema: 'preço, margem, créditos e preparação para IBS/CBS',
    passo: 'Mapeie produtos e serviços, regime tributário, formação de preços e cadastros que podem entrar na transição.',
  },
  IBS: {
    problema: 'créditos, preço e apuração do IBS',
    passo: 'Identifique operações e documentos envolvidos e confira o tratamento aplicável ao seu regime e à fase de transição.',
  },
  CBS: {
    problema: 'créditos, preço e apuração da CBS',
    passo: 'Mapeie receitas, aquisições e documentos fiscais afetados; valide o tratamento e o período de aplicação.',
  },
  'Split Payment': {
    problema: 'fluxo de caixa, recebimentos e conciliação financeira',
    passo: 'Simule o valor líquido a receber e revise conciliação, prazos com clientes e necessidade de capital de giro.',
  },
  'NF-e': {
    problema: 'emissão de notas e parametrização do ERP',
    passo: 'Confira leiaute, campos e cronograma na nota técnica oficial; teste cadastro e emissão em homologação antes de produção.',
  },
  'NFC-e': {
    problema: 'vendas no varejo, PDV e emissão ao consumidor',
    passo: 'Valide a versão do documento, regras do PDV e contingência; teste a emissão antes de atualizar o ambiente de produção.',
  },
  'NFS-e': {
    problema: 'emissão de serviços, ISS e integração do sistema',
    passo: 'Confirme município, código de serviço, campos e cronograma; valide a integração com o emissor e o ERP.',
  },
  'CT-e': {
    problema: 'documentação de transporte e integrações',
    passo: 'Confira leiaute, regras de emissão e vínculo com documentos fiscais; teste o fluxo com a equipe responsável.',
  },
  'MDF-e': {
    problema: 'documentação e controles da operação logística',
    passo: 'Revise emissão, encerramento e vínculo dos documentos da viagem antes de alterar o procedimento.',
  },
  'Tecnologia e ERP': {
    problema: 'sistemas, cadastros e integração fiscal',
    passo: 'Registre a versão e os campos afetados e alinhe com o fornecedor do ERP um teste em homologação.',
  },
  SPED: {
    problema: 'escrituração, fechamento e consistência dos arquivos',
    passo: 'Valide o leiaute e a orientação oficial; teste a geração e concilie os arquivos com documentos e apuração antes da transmissão.',
  },
  EFD: {
    problema: 'escrituração fiscal e conciliação',
    passo: 'Confira registro, leiaute e vigência; valide a geração do arquivo e concilie os dados antes de transmitir.',
  },
  ICMS: {
    problema: 'apuração e operações por estado',
    passo: 'Verifique UF de origem e destino, operação, NCM, CFOP, CST e vigência antes de alterar cálculo ou cadastro.',
  },
  'ICMS-ST': {
    problema: 'substituição tributária, cadastro e ressarcimento',
    passo: 'Confira NCM, CEST, MVA ou pauta, UF e responsabilidade pelo recolhimento na operação alcançada.',
  },
  DIFAL: {
    problema: 'vendas interestaduais e partilha do imposto',
    passo: 'Valide origem, destino, destinatário, base de cálculo, alíquota e responsabilidade pela operação.',
  },
  'PIS/COFINS': {
    problema: 'créditos, apuração e compensação',
    passo: 'Cruze documentos de entrada e saída com a escrituração e confirme o regime e o período a que a regra se aplica.',
  },
  'Benefícios fiscais': {
    problema: 'incentivos, requisitos e impacto na margem',
    passo: 'Confirme vigência, estabelecimentos abrangidos, requisitos e obrigações de manutenção do benefício.',
  },
  'Legislação estadual': {
    problema: 'regras estaduais, operações e obrigações acessórias',
    passo: 'Confirme a UF, a vigência e as operações alcançadas; verifique efeitos em cadastro, apuração e obrigações.',
  },
  'Legislação municipal': {
    problema: 'ISS, local da prestação e obrigações municipais',
    passo: 'Confirme município, atividade, código de serviço, vigência e obrigações para o estabelecimento envolvido.',
  },
  'Simples Nacional': {
    problema: 'enquadramento, DAS, preço e competitividade',
    passo: 'Confira se a regra alcança o anexo, a atividade e o período da empresa antes de rever preço ou forma de apuração.',
  },
  'Importação e exportação': {
    problema: 'custo aduaneiro, tributos e documentação',
    passo: 'Valide mercadoria, classificação, regime aduaneiro e requisitos do benefício ou suspensão na operação concreta.',
  },
};

const FOCO_PADRAO: FocoCategoria = {
  problema: 'abrangência da regra e obrigações da operação',
  passo: 'Identifique o estabelecimento, a atividade, o regime e a operação alcançada; confirme vigência e exceções na publicação original.',
};

const REGEX_PROPOSTA =
  /projeto de lei|\bplp?\s*n?[ºo.]?\s*\d|\bpec\s*n?[ºo.]?\s*\d|proposta de emenda|anteprojeto|minuta|consulta p[uú]blica|em tramita[cç][aã]o|segue para (o senado|a c[aâ]mara|san[cç][aã]o)|vai [aà] san[cç][aã]o|aprovado (na c[aâ]mara|no senado|em comiss[aã]o)|comiss[aã]o aprova|c[aâ]mara aprova|senado aprova|proposta (prev[eê]|reserva|dispensa|altera|cria|institui)/i;

function naturezaDoConteudo(item: EntradaTriagemRadar): NaturezaConteudo {
  if (item.naturezaConteudo) return item.naturezaConteudo;
  if ((item.naturezaFonte ?? 'oficial') !== 'oficial') return 'analise';
  return REGEX_PROPOSTA.test(item.titulo ?? '') ? 'proposta' : 'noticia';
}

function statusDaVerificacao(item: EntradaTriagemRadar): StatusVerificacao {
  if (item.statusVerificacao) return item.statusVerificacao;
  if (naturezaDoConteudo(item) === 'proposta') return 'aguardando_confirmacao';
  if ((item.naturezaFonte ?? 'oficial') !== 'oficial') return 'analise_jornalistica_juridica';
  if (item.verificado === true && item.iaVerificacao === 'confirmada') {
    return 'confirmada_fonte_oficial';
  }
  if (item.origemResumo === 'ia' && item.iaVerificacao !== 'confirmada') {
    return 'interpretacao_preliminar';
  }
  return item.url ? 'fonte_original_localizada' : 'aguardando_confirmacao';
}

/**
 * Converte metadados estruturados da notícia em uma fila de verificação prática.
 * A função não calcula tributos nem presume aplicabilidade a uma empresa específica.
 * A ordem privilegia qualidade da evidência antes de recomendar ação operacional.
 */
export function avaliarPrioridadeEmpresarial(item: EntradaTriagemRadar): TriagemRadar {
  const foco = FOCO_CATEGORIA[item.categoria] ?? FOCO_PADRAO;
  const natureza = naturezaDoConteudo(item);
  const status = statusDaVerificacao(item);

  if (item.naturezaFonte && item.naturezaFonte !== 'oficial') {
    return {
      nivel: 'contexto',
      rotulo: 'Contexto complementar',
      problema: foco.problema,
      primeiroPasso: 'Localize a norma, ato ou decisão mencionada e confirme o conteúdo na fonte oficial competente antes de considerar qualquer mudança.',
      explicacao: 'Análise externa não é ato oficial e, isoladamente, não cria obrigação tributária.',
    };
  }

  if (natureza === 'proposta') {
    return {
      nivel: 'contexto',
      rotulo: 'Monitorar tramitação',
      problema: foco.problema,
      primeiroPasso: 'Acompanhe a tramitação e aguarde aprovação, publicação e vigência; não altere a operação apenas com base em uma proposta.',
      explicacao: 'Proposição em andamento não equivale a norma aprovada ou obrigação vigente.',
    };
  }

  if (status !== 'confirmada_fonte_oficial') {
    return {
      nivel: 'validar',
      rotulo: 'Confirmar antes de agir',
      problema: foco.problema,
      primeiroPasso: 'Abra a publicação original e confirme texto, vigência, abrangência e exceções. Não altere preço, cadastro, apuração ou sistema apenas com base nesta síntese.',
      explicacao: 'A fonte original foi localizada, mas a confirmação de fidelidade ainda não foi registrada no Radar.',
    };
  }

  if (item.prazo) {
    return {
      nivel: 'prioritario',
      rotulo: 'Prioridade: conferir prazo',
      problema: foco.problema,
      primeiroPasso: 'Confira o prazo citado no ato, identifique os estabelecimentos e operações alcançados e defina um responsável pela verificação.',
      explicacao: 'A ficha registra prazo e confirmação em fonte oficial; a aplicação concreta ainda depende do enquadramento da empresa.',
    };
  }

  if (item.acaoSugerida) {
    return {
      nivel: 'prioritario',
      rotulo: 'Prioridade: verificar ação',
      problema: foco.problema,
      primeiroPasso: item.acaoSugerida,
      explicacao: 'A publicação foi confirmada em fonte oficial e a ficha registra uma ação de verificação operacional.',
    };
  }

  if (foco !== FOCO_PADRAO) {
    return {
      nivel: 'planejar',
      rotulo: 'Mapear impacto na operação',
      problema: foco.problema,
      primeiroPasso: foco.passo,
      explicacao: 'Tema confirmado em fonte oficial; a empresa deve avaliar se a regra alcança sua atividade, regime e operações.',
    };
  }

  return {
    nivel: 'acompanhar',
    rotulo: 'Acompanhar publicação',
    problema: foco.problema,
    primeiroPasso: foco.passo,
    explicacao: 'Não há prazo ou ação operacional estruturada nesta ficha.',
  };
}
