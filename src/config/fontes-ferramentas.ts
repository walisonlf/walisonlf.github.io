export interface FonteFerramenta {
  nome: string;
  url: string;
  descricao: string;
}

export const FONTES_OFICIAIS_BASE: FonteFerramenta[] = [
  {
    nome: 'Receita Federal — Reforma Tributária do Consumo',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    descricao: 'Orientações e perguntas e respostas oficiais da RFB.',
  },
  {
    nome: 'LC 214/2025 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    descricao: 'Institui o IBS, a CBS e o Imposto Seletivo.',
  },
  {
    nome: 'LC 227/2026 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
    descricao: 'Institui o CGIBS e normas gerais complementares.',
  },
  {
    nome: 'CGIBS — Comitê Gestor do IBS',
    url: 'https://www.cgibs.gov.br/',
    descricao: 'Atos, regulamentação e informações sobre o IBS.',
  },
];

const FONTES_MARCOS_2027: FonteFerramenta[] = [
  {
    nome: 'Receita Federal e CGIBS — comunicado conjunto de 23/12/2026 (destaque e cobrança em 01/03/2027)',
    url: 'https://www.gov.br/fazenda/pt-br/canais_atendimento/imprensa/notas-conjuntas/comite-gestor-do-IBS-e-receita-federal-emitem-comunicado-conjunto-sobre-adiamento-da-reforma-tributaria',
    descricao: 'Destaque de CBS 10,4% e IBS 0,1% em teste até 28/02/2027, sem recolhimento; cobrança e destaque do IS a partir de 01/03/2027.',
  },
  {
    nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 28/2026 (conformidade até 28/02/2027)',
    url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230731-ato-conjunto-rfb-cgibs-28-29-12-dou.pdf',
    descricao: 'Estende o Programa Nacional de Conformidade Tributária a jan–fev/2027, com retificação até 28/02/2027.',
  },
  {
    nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 29/2026 (alíquotas de 2027)',
    url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf',
    descricao: 'CBS de referência 10,5% e aplicável 10,4% sem lei específica; IBS 0,05% estadual e 0,05% municipal, com reduções e regimes específicos.',
  },
  {
    nome: 'Receita Federal — comunicado conjunto RFB/CGIBS de 30/12/2026 (split payment gradual)',
    url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/dezembro/comunicado-conjunto-rfb-cgibs',
    descricao: 'Split payment gradual, opcional e B2B na 1ª etapa, conclusão prevista para 2028, sem alterar a cobrança em 01/03/2027.',
  },
];

const porSlug: Record<string, FonteFerramenta[]> = {
  'checklist-reforma-2027': FONTES_OFICIAIS_BASE,
  'checklist-saude-fiscal': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Notas técnicas, layouts e regras dos documentos fiscais eletrônicos.',
    },
    {
      nome: 'CONFAZ',
      url: 'https://www.confaz.fazenda.gov.br/',
      descricao: 'Convênios, ajustes e legislação estadual.',
    },
  ],
  'checklist-erp-cadastro': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Notas técnicas, layouts e regras dos documentos fiscais eletrônicos.',
    },
    {
      nome: 'Portal Nacional da NFS-e',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Padrão nacional da nota fiscal de serviço eletrônica.',
    },
  ],
  'calculadora-split-payment': [...FONTES_OFICIAIS_BASE, ...FONTES_MARCOS_2027],
  'simulador-cbs-ibs-margem': [
    ...FONTES_OFICIAIS_BASE,
    ...FONTES_MARCOS_2027,
    {
      nome: 'Planalto — EC 132/2023',
      url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
      descricao: 'Base constitucional da reforma tributária do consumo e da transição.',
    },
    {
      nome: 'Senado Federal — Resolução nº 61/2026',
      url: 'https://legis.senado.leg.br/norma/44612226/publicacao/44616287',
      descricao: 'Fixa a alíquota de referência da CBS em 10,5% para 2027 (redutor legal de 0,1 p.p.).',
    },
    {
      nome: 'AGU — homologação do acordo sobre o início da Reforma (21/12/2026)',
      url: 'https://www.gov.br/agu/pt-br/comunicacao/noticias/ministro-toffoli-homologa-acordo-e-adia-inicio-da-reforma-tributaria-1',
      descricao: 'Eficácia imediata, cobrança efetiva em 01/03/2027 e submissão a referendo do Plenário do STF.',
    },
  ],
  'calculadora-retrabalho-fiscal': FONTES_OFICIAIS_BASE,
  'organizador-documentos': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Documentos e layout da NF-e.',
    },
    {
      nome: 'Portal Nacional da NFS-e',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Documentos e padrão nacional da NFS-e.',
    },
  ],
  'radar-complexidade-operacional': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'CONFAZ',
      url: 'https://www.confaz.fazenda.gov.br/',
      descricao: 'Convênios, ajustes e legislação estadual.',
    },
  ],
  glossario: [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Termos e layouts dos documentos fiscais eletrônicos.',
    },
  ],
  'diagnostico-guiado': FONTES_OFICIAIS_BASE,
  'plano-preparacao-reforma': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Notas técnicas, layouts e regras dos documentos fiscais eletrônicos.',
    },
    {
      nome: 'Portal Nacional da NFS-e',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Padrão nacional da nota fiscal de serviço eletrônica.',
    },
  ],
  'analisador-fiscal': [
    ...FONTES_OFICIAIS_BASE,
    {
      nome: 'Portal Nacional da NF-e — Imposto Seletivo (IT 2026.004 v.1.00)',
      url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=7%2FpL4JcNqWM%3D',
      descricao: 'Informe Técnico oficial que descreve as tabelas cClassTribIS/CSTIS e NCMIS, publicadas em 18/12/2026. Homologação prevista para 21/01/2027 e produção para 02/02/2027; referência preparatória, não validação produtiva automática.',
    },
    {
      nome: 'Portal Nacional da NF-e — Tabela CFOP (IT 2023.002 v.2.10)',
      url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=GyPA%2FcEjrMk%3D',
      descricao: 'Informe Técnico oficial 2023.002 v.2.10. A planilha atualizada deve ser obtida na área Documentos > Diversos do Portal Nacional da NF-e; o relatório não substitui a planilha de dados.',
    },
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Notas técnicas, layouts e regras dos documentos fiscais eletrônicos.',
    },
    {
      nome: 'Portal Nacional da NFS-e',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Padrão nacional da nota fiscal de serviço eletrônica.',
    },
  ],
  'gerador-relatorio': FONTES_OFICIAIS_BASE,
  'consulta-cnae-ibge': [
    {
      nome: 'IBGE — API da Classificação Nacional de Atividades Econômicas (CNAE)',
      url: 'https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2',
      descricao: 'Consulta pública JSON de subclasses CNAE e sua hierarquia de classificação.',
    },
    {
      nome: 'CONCLA — Comissão Nacional de Classificação',
      url: 'https://concla.ibge.gov.br/',
      descricao: 'Portal institucional de classificações econômicas e materiais de apoio à CNAE.',
    },
    {
      nome: 'IBGE — Classificação Nacional de Atividades Econômicas',
      url: 'https://www.ibge.gov.br/estatisticas/metodos-e-classificacoes/classificacoes-e-listas-estatisticas/9078-classificacao-nacional-de-atividades-economicas.html',
      descricao: 'Página institucional do IBGE sobre a classificação CNAE.',
    },
  ],
  'consulta-iss': [
    {
      nome: 'Portal da NFS-e — Alíquotas de ISSQN (extrato de 03/09/2026)',
      url: 'https://www.gov.br/nfse/pt-br/biblioteca/aliquotas',
      descricao:
        'Arquivo oficial com as alíquotas de ISSQN cadastradas na plataforma nacional, por município e código de serviço. O extrato baixável traz 5.341 municípios.',
    },
    {
      nome: 'Lei Complementar nº 116/2003 — lista de serviços do ISSQN',
      url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm',
      descricao: 'Lista de serviços tributáveis pelo ISSQN e regras gerais do imposto municipal.',
    },
    {
      nome: 'Portal da NFS-e — página oficial do padrão nacional',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Biblioteca, manuais e orientações oficiais da nota fiscal de serviço eletrônica nacional.',
    },
  ],
  'calendario-obrigacoes-fiscais': [
    {
      nome: 'Receita Federal — Agenda Tributária',
      url: 'https://www.gov.br/receitafederal/pt-br/assuntos/agenda-tributaria',
      descricao: 'Prazos federais oficiais de cada mês, publicados por ato declaratório executivo.',
    },
    {
      nome: 'Portal do Simples Nacional',
      url: 'https://www8.receita.fazenda.gov.br/simplesnacional/',
      descricao: 'PGDAS-D, DAS, DEFIS, DASN-SIMEI e opção pelo regime.',
    },
    {
      nome: 'Ministério do Trabalho e Emprego — FGTS Digital',
      url: 'https://www.gov.br/trabalho-e-emprego/pt-br/servicos/empregador/fgtsdigital/conheca-o-fgts-digital/direto-ao-ponto',
      descricao: 'Vencimento da guia mensal do FGTS Digital.',
    },
    {
      nome: 'CONFAZ',
      url: 'https://www.confaz.fazenda.gov.br/',
      descricao: 'Ajustes SINIEF e legislação estadual do ICMS, incluindo a EFD ICMS/IPI.',
    },
  ],
  'busca-ncm-cclasstrib': [
    {
      nome: 'Receita Federal — Download NCM (Portal Único Siscomex)',
      url: 'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/classificacao-fiscal-de-mercadorias/download-ncm-nomenclatura-comum-do-mercosul',
      descricao: 'Tabela oficial de códigos NCM de 8 dígitos vigentes.',
    },
    {
      nome: 'Portal DF-e SVRS — Tabela de Classificação Tributária',
      url: 'https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria',
      descricao: 'Planilha oficial de CST e cClassTrib do IBS e da CBS.',
    },
    {
      nome: 'WLF — Fontes e tabelas oficiais',
      url: 'https://wlfsolucoesfiscais.online/fontes-e-tabelas/',
      descricao: 'Origem, ato, vigência, hash e limitações das tabelas versionadas neste site.',
    },
  ],
  'assistente-fiscal': [
    ...FONTES_OFICIAIS_BASE,
    ...FONTES_MARCOS_2027,
    {
      nome: 'Portal Nacional da NF-e',
      url: 'https://www.nfe.fazenda.gov.br/',
      descricao: 'Notas técnicas, layouts e regras dos documentos fiscais eletrônicos.',
    },
    {
      nome: 'Portal Nacional da NFS-e',
      url: 'https://www.gov.br/nfse/pt-br',
      descricao: 'Padrão nacional da nota fiscal de serviço eletrônica.',
    },
  ],
};

export function fontesDaFerramenta(slug: string): FonteFerramenta[] {
  return porSlug[slug] ?? FONTES_OFICIAIS_BASE;
}
