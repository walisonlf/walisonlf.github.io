/**
 * Ferramenta 6 — Organizador de Documentos para Diagnóstico.
 * Checklist marcável, sem coleta ou envio de arquivos.
 */

export interface DocumentoDiagnostico {
  id: string;
  grupo: string;
  nome: string;
  descricao: string;
  formato: string;
  dica: string;
  essencial: boolean;
}

export interface GrupoOrganizador {
  grupo: string;
  prontos: DocumentoDiagnostico[];
  pendentes: DocumentoDiagnostico[];
}

export interface ResultadoOrganizador {
  total: number;
  prontos: number;
  pendentes: number;
  percentual: number;
  situacao: 'completo' | 'em-andamento' | 'inicial';
  rotuloSituacao: string;
  resumo: string;
  grupos: GrupoOrganizador[];
  essenciaisPendentes: DocumentoDiagnostico[];
}

export const documentosDiagnostico: DocumentoDiagnostico[] = [
  {
    id: 'xml-nfe-saidas',
    grupo: 'Documentos fiscais',
    nome: 'XML de NF-e de saída',
    descricao: 'Notas emitidas pela empresa no período analisado.',
    formato: 'Arquivos .xml, organizados por mês',
    dica: 'Exporte pelo ERP ou pelo portal da SEFAZ. Preserve o XML original, não apenas o DANFE em PDF.',
    essencial: true,
  },
  {
    id: 'xml-nfe-entradas',
    grupo: 'Documentos fiscais',
    nome: 'XML de NF-e de entrada',
    descricao: 'Notas de compra e de serviços tomados que impactam créditos e custos.',
    formato: 'Arquivos .xml, organizados por mês',
    dica: 'Inclua notas de aquisição, frete, energia e demais documentos com direito a crédito.',
    essencial: true,
  },
  {
    id: 'sped-fiscal',
    grupo: 'Obrigações',
    nome: 'SPED Fiscal (EFD ICMS/IPI)',
    descricao: 'Escrituração fiscal digital do período.',
    formato: 'Arquivo .txt gerado pelo ERP',
    dica: 'Envie o arquivo transmitido, não uma prévia ou relatório resumido.',
    essencial: true,
  },
  {
    id: 'efd-contribuicoes',
    grupo: 'Obrigações',
    nome: 'EFD Contribuições',
    descricao: 'Escrituração de PIS/COFINS, quando aplicável ao regime da empresa.',
    formato: 'Arquivo .txt gerado pelo ERP',
    dica: 'Se a empresa não entrega, informe o regime e o motivo para que a análise considere o cenário correto.',
    essencial: false,
  },
  {
    id: 'cadastro-produtos',
    grupo: 'Cadastros',
    nome: 'Cadastro de produtos',
    descricao: 'Base com descrição, NCM, CST, CEST, CFOP, unidade e origem dos itens ativos.',
    formato: 'Planilha .xlsx ou .csv exportada do ERP',
    dica: 'Inclua também os itens que concentram faturamento, mesmo que o cadastro tenha milhares de linhas.',
    essencial: true,
  },
  {
    id: 'naturezas-operacao',
    grupo: 'Cadastros',
    nome: 'Naturezas de operação e CFOPs utilizados',
    descricao: 'Lista das naturezas fiscais e códigos de operação usados na emissão.',
    formato: 'Planilha ou relatório do ERP',
    dica: 'Ajuda a identificar operações com tratamento tributário divergente ou regras duplicadas.',
    essencial: true,
  },
  {
    id: 'regime-tributario',
    grupo: 'Contexto',
    nome: 'Regime tributário e enquadramento',
    descricao: 'Regime de apuração (Simples, Presumido ou Real) e atividades da empresa.',
    formato: 'Descrição objetiva, contrato social ou última declaração',
    dica: 'Informe também benefícios fiscais, incentivos e regimes especiais vigentes.',
    essencial: true,
  },
  {
    id: 'erp',
    grupo: 'Contexto',
    nome: 'ERP utilizado',
    descricao: 'Nome, versão, fornecedor e responsável interno pelo sistema.',
    formato: 'Descrição objetiva',
    dica: 'Informe se há integração com marketplace, emissor terceirizado ou sistema legado.',
    essencial: true,
  },
  {
    id: 'contato-fiscal',
    grupo: 'Contexto',
    nome: 'Contato fiscal da empresa',
    descricao: 'Pessoa responsável por responder dúvidas e validar informações.',
    formato: 'Nome, cargo e canal de contato',
    dica: 'Defina um substituto para evitar atrasos durante a análise.',
    essencial: true,
  },
  {
    id: 'contato-contabil',
    grupo: 'Contexto',
    nome: 'Contato contábil',
    descricao: 'Contador ou escritório responsável pela escrituração e pelas obrigações.',
    formato: 'Nome, empresa e canal de contato',
    dica: 'A participação da contabilidade acelera a conciliação de saldos e a leitura do SPED.',
    essencial: false,
  },
];

export function resumirOrganizador(marcados: string[]): ResultadoOrganizador {
  const conjunto = new Set(marcados);
  const prontos = documentosDiagnostico.filter((doc) => conjunto.has(doc.id));
  const pendentes = documentosDiagnostico.filter((doc) => !conjunto.has(doc.id));
  const total = documentosDiagnostico.length;
  const percentual = total > 0 ? Math.round((prontos.length / total) * 100) : 0;

  const gruposNomes = Array.from(new Set(documentosDiagnostico.map((doc) => doc.grupo)));
  const grupos: GrupoOrganizador[] = gruposNomes.map((grupo) => ({
    grupo,
    prontos: prontos.filter((doc) => doc.grupo === grupo),
    pendentes: pendentes.filter((doc) => doc.grupo === grupo),
  }));

  const essenciaisPendentes = pendentes.filter((doc) => doc.essencial);

  let situacao: ResultadoOrganizador['situacao'];
  let rotuloSituacao: string;
  let resumo: string;

  if (pendentes.length === 0) {
    situacao = 'completo';
    rotuloSituacao = 'Documentos organizados';
    resumo =
      'Todos os itens do organizador estão marcados. Confirme com a WLF o escopo do plano contratado antes de enviar os arquivos.';
  } else if (prontos.length === 0) {
    situacao = 'inicial';
    rotuloSituacao = 'Organização inicial';
    resumo =
      'Nenhum item foi marcado. Comece pelos documentos essenciais: XML de NF-e, SPED Fiscal, cadastro de produtos e regime tributário.';
  } else {
    situacao = 'em-andamento';
    rotuloSituacao = 'Organização em andamento';
    resumo = `Você já tem ${prontos.length} de ${total} itens organizados. Restam ${pendentes.length}, sendo ${essenciaisPendentes.length} essenciais para iniciar um diagnóstico.`;
  }

  return {
    total,
    prontos: prontos.length,
    pendentes: pendentes.length,
    percentual,
    situacao,
    rotuloSituacao,
    resumo,
    grupos,
    essenciaisPendentes,
  };
}
