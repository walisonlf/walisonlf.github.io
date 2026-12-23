export type Ferramenta = {
  slug: string;
  nome: string;
  nomeCurto: string;
  tituloSeo?: string;
  descricaoSeo?: string;
  resumo: string;
  /** O que a pessoa leva ao terminar, em linguagem simples. */
  resultado: string;
  descricao: string;
  icone: IconeNome;
  categoria: 'Reforma' | 'Gestão fiscal' | 'Financeiro' | 'Organização' | 'Referência';
  tempo: string;
  destaque?: boolean;
};

export type IconeNome =
  | 'checklist'
  | 'saude'
  | 'caixa'
  | 'simulador'
  | 'retrabalho'
  | 'documentos'
  | 'radar'
  | 'glossario'
  | 'erp'
  | 'diagnostico'
  | 'plano'
  | 'analisador'
  | 'calendario'
  | 'relatorio';

/** Mapeia o ícone simbólico do catálogo para um glifo disponível em Icon.astro. */
export const iconeGlifo: Record<IconeNome, string> = {
  checklist: 'check-circle',
  saude: 'shield',
  caixa: 'wallet',
  simulador: 'percent',
  retrabalho: 'refresh',
  documentos: 'file-text',
  radar: 'target',
  glossario: 'book',
  erp: 'database',
  diagnostico: 'diagnostico',
  plano: 'layers',
  analisador: 'search',
  calendario: 'calendar',
  relatorio: 'printer',
};

export const ferramentas: Ferramenta[] = [
  {
    slug: 'checklist-reforma-2027',
    nome: 'Checklist de Prontidão para a Reforma 2027',
    nomeCurto: 'Prontidão para a Reforma 2027',
    tituloSeo: 'Checklist da Reforma 2027: IBS e CBS',
    resumo:
      'Avalie o quanto sua operação está preparada para cadastros, documentos e créditos na transição para o IBS e a CBS.',
    descricao:
      'Doze blocos de verificação cobrindo cadastro de produtos, NCM, CST, cClassTrib, ERP, NF-e, créditos, precificação, margem, caixa, contabilidade e processos internos.',
    resultado: 'nota de prontidão e lista do que falta preparar',
    icone: 'checklist',
    categoria: 'Reforma',
    tempo: '6 a 10 minutos',
    destaque: true,
  },
  {
    slug: 'diagnostico-guiado',
    nome: 'Diagnóstico Guiado de Exposição à Reforma Tributária',
    nomeCurto: 'Diagnóstico guiado',
    tituloSeo: 'Diagnóstico guiado da Reforma',
    resumo:
      'Responda sete dimensões de gestão e receba um mapa de exposição, prioridades iniciais, plano sugerido e relatório executivo imprimível.',
    descricao:
      'Autoavaliação orientada por margem, caixa, preço, contratos, sistemas, dados e governança, com pontuação de 0 a 21, leitura por dimensão e integração com planos e WhatsApp.',
    resultado: 'mapa de exposição, prioridades e relatório imprimível',
    icone: 'diagnostico',
    categoria: 'Reforma',
    tempo: '4 a 6 minutos',
  },
  {
    slug: 'checklist-saude-fiscal',
    nome: 'Checklist de Saúde Fiscal',
    nomeCurto: 'Saúde Fiscal',
    tituloSeo: 'Checklist de saúde fiscal da empresa',
    descricaoSeo:
      'Checklist gratuito de saúde fiscal: cadastro, SPED, NF-e, ICMS-ST, DIFAL e créditos, com pontuação e prioridades para a sua empresa.',
    resumo:
      'Uma leitura orientativa de oito frentes da rotina fiscal, com pontuação, indicadores e prioridades de atenção.',
    descricao:
      'Avalia cadastro de produtos, SPED, NF-e, ICMS-ST, DIFAL, créditos, divergências e controles internos.',
    resultado: 'pontuação por frente e prioridades de atenção',
    icone: 'saude',
    categoria: 'Gestão fiscal',
    tempo: '5 a 8 minutos',
    destaque: true,
  },
  {
    slug: 'calculadora-split-payment',
    nome: 'Calculadora de Impacto do Split Payment no Caixa',
    nomeCurto: 'Split Payment no caixa',
    tituloSeo: 'Calculadora de split payment no caixa',
    resumo:
      'Estime quanto capital de giro pode ficar comprometido com a retenção de tributos no momento do pagamento.',
    descricao:
      'Simulação com premissas editáveis, cenários e análise de sensibilidade sobre receita, vendas B2B e prazo médio de recebimento.',
    resultado: 'estimativa do caixa comprometido no pagamento',
    icone: 'caixa',
    categoria: 'Financeiro',
    tempo: '3 a 5 minutos',
    destaque: true,
  },
  {
    slug: 'simulador-cbs-ibs-margem',
    nome: 'Simulador IBS/CBS — margem e preço',
    nomeCurto: 'Simulador IBS/CBS',
    tituloSeo: 'Simulador IBS/CBS: margem e preço',
    descricaoSeo:
      'Simulador IBS/CBS gratuito: estime margem e preço com premissas suas e alíquotas de referência oficiais datadas. Estimativa, sem promessa de resultado.',
    resumo:
      'Estime a margem em dois cenários de carga tributária e veja a variação e o preço necessário para preservar o resultado.',
    descricao:
      'Simulação educativa com premissas informadas por você e referências oficiais datadas. Não calcula imposto devido, não indica regime e não promete resultado.',
    resultado: 'margem nos dois cenários e preço para preservá-la',
    icone: 'simulador',
    categoria: 'Financeiro',
    tempo: '4 a 6 minutos',
  },
  {
    slug: 'calculadora-retrabalho-fiscal',
    nome: 'Calculadora de Retrabalho Fiscal',
    nomeCurto: 'Retrabalho fiscal',
    tituloSeo: 'Calculadora de retrabalho fiscal',
    descricaoSeo:
      'Calcule quanto o retrabalho fiscal custa por mês e por ano em horas da equipe. Ferramenta gratuita, sem cadastro e sem enviar dados.',
    resumo:
      'Transforme horas gastas corrigindo erros fiscais em custo mensal e anual estimado.',
    descricao:
      'Considera horas de retrabalho, custo por hora e número de pessoas envolvidas.',
    resultado: 'custo mensal e anual estimado do retrabalho',
    icone: 'retrabalho',
    categoria: 'Gestão fiscal',
    tempo: '2 a 3 minutos',
  },
  {
    slug: 'organizador-documentos',
    nome: 'Organizador de Documentos para Diagnóstico',
    nomeCurto: 'Organizador de documentos',
    tituloSeo: 'Organizador de documentos fiscais',
    descricaoSeo:
      'Monte a lista de documentos para o diagnóstico fiscal — XML, SPED, EFD e cadastros — e imprima o que falta. Grátis, sem cadastro.',
    resumo:
      'Monte a lista de documentos necessários, marque o que já está pronto e imprima o que falta.',
    descricao:
      'Checklist marcável com XML de NF-e, SPED Fiscal, EFD Contribuições, cadastro de produtos, naturezas de operação, regime tributário, ERP e contatos.',
    resultado: 'lista do que já tem e do que falta, para imprimir',
    icone: 'documentos',
    categoria: 'Organização',
    tempo: '3 a 5 minutos',
  },
  {
    slug: 'radar-complexidade-operacional',
    nome: 'Radar de Complexidade Operacional',
    nomeCurto: 'Complexidade operacional',
    tituloSeo: 'Complexidade fiscal da operação',
    descricaoSeo:
      'Descubra quais fatores da sua operação aumentam a complexidade fiscal: estados, SKUs, marketplaces e regimes. Grátis e sem cadastro.',
    resumo:
      'Identifique os fatores da sua operação que mais aumentam a complexidade fiscal.',
    descricao:
      'Avalia estados de venda, SKUs, devoluções, marketplaces, fornecedores, regimes e operações interestaduais.',
    resultado: 'os fatores que mais complicam o seu fiscal',
    icone: 'radar',
    categoria: 'Gestão fiscal',
    tempo: '3 a 4 minutos',
  },
  {
    slug: 'glossario',
    nome: 'Glossário da Reforma e Termos Fiscais',
    nomeCurto: 'Glossário fiscal',
    tituloSeo: 'Glossário IBS, CBS e termos fiscais',
    descricaoSeo:
      'Glossário prático da Reforma Tributária: IBS, CBS, split payment, cClassTrib, DIFAL, ICMS-ST e SPED explicados sem juridiquês.',
    resumo:
      'Definições práticas de IBS, CBS, split payment, cClassTrib, DIFAL, ICMS-ST, SPED e outros termos.',
    descricao:
      'Cada termo traz definição, explicação prática, exemplo educativo e relação com a operação da empresa.',
    resultado: 'o termo explicado em linguagem simples, com fonte',
    icone: 'glossario',
    categoria: 'Referência',
    tempo: 'Consulta livre',
  },
  {
    slug: 'checklist-erp-cadastro',
    nome: 'Checklist de Adequação de ERP e Cadastro',
    nomeCurto: 'ERP e cadastro',
    tituloSeo: 'Checklist ERP e cadastro para a Reforma',
    descricaoSeo:
      'Checklist para preparar ERP e cadastro de produtos para IBS e CBS: NCM, CST, cClassTrib, XML e testes. Grátis e sem cadastro.',
    resumo:
      'Prepare a conversa com o fornecedor de ERP e com a equipe fiscal sobre campos, regras e testes.',
    descricao:
      'Checklist de cadastro de produtos, campos tributários, NCM, CST, cClassTrib, regras de entrada e saída, documentos, testes, XML, integrações, relatórios e SPED.',
    resultado: 'roteiro de campos, regras e testes para o ERP',
    icone: 'erp',
    categoria: 'Reforma',
    tempo: '5 a 8 minutos',
  },
  {
    slug: 'plano-preparacao-reforma',
    nome: 'Meu Plano de Preparação para a Reforma Tributária',
    nomeCurto: 'Plano de preparação',
    tituloSeo: 'Plano de preparação para a Reforma',
    resumo:
      'Organize a preparação em dez etapas, marque o que já avançou e imprima um roteiro com ações, evidências e ferramentas de apoio.',
    descricao:
      'Roteiro com dez etapas de preparação — governança, escopo, classificação fiscal, documentos, ERP, preço, caixa, contratos, conciliação e revisão regulatória — com progresso salvo apenas no navegador.',
    resultado: 'roteiro em 10 etapas, com o que já avançou',
    icone: 'plano',
    categoria: 'Reforma',
    tempo: '10 a 15 minutos',
  },
  {
    slug: 'analisador-fiscal',
    nome: 'Analisador Fiscal Local de XML e CSV',
    nomeCurto: 'Analisador fiscal',
    tituloSeo: 'Analisador local de XML e CSV',
    resumo:
      'Leia XMLs de NF-e/NFS-e e CSV no próprio navegador e encontre achados estruturais de cadastro com severidade e evidência, sem upload.',
    descricao:
      'Conferência estrutural de chave de acesso, itens, NCM, CFOP, CST/CSOSN, cClassTrib e grupo IBSCBS em XMLs, e de colunas fiscais em CSV. Processamento em memória, sem envio nem alteração do arquivo original.',
    resultado: 'achados de cadastro nos seus XML/CSV, sem upload',
    icone: 'analisador',
    categoria: 'Gestão fiscal',
    tempo: '3 a 6 minutos',
  },
  {
    slug: 'gerador-relatorio',
    nome: 'Gerador de Relatório Executivo Educativo',
    nomeCurto: 'Relatório executivo',
    tituloSeo: 'Gerador de relatório executivo educativo',
    resumo:
      'Combine diagnóstico guiado, plano de preparação e resumo da análise local em um relatório educativo imprimível de 11 seções.',
    descricao:
      'Documento montado localmente com identificação, sumário executivo, dados fornecidos, leituras por regras, prioridades, origem da informação, limitações, plano 30/60/90 e fontes oficiais.',
    resultado: 'relatório educativo imprimível em 11 seções',
    icone: 'relatorio',
    categoria: 'Organização',
    tempo: '2 a 4 minutos',
  },
  {
    slug: 'dossie-pesquisa',
    nome: 'Dossiê de Pesquisa Fiscal',
    nomeCurto: 'Dossiê de pesquisa',
    tituloSeo: 'Dossiê de pesquisa fiscal',
    resumo:
      'Reúna referências públicas da Pesquisa Tributária em um dossiê local, organizado e pronto para impressão.',
    descricao:
      'Guarda somente títulos, trechos públicos, origem, links e termos correspondentes escolhidos por você. O dossiê fica neste navegador, não recebe perguntas, arquivos ou dados de clientes e pode ser impresso ou limpo a qualquer momento.',
    resultado: 'dossiê local das referências que você escolheu',
    icone: 'documentos',
    categoria: 'Organização',
    tempo: 'Consulta livre',
  },
  {
    slug: 'consulta-cnae-ibge',
    nome: 'Consulta de CNAE oficial — IBGE',
    nomeCurto: 'Consulta CNAE · IBGE',
    tituloSeo: 'Consulta de CNAE oficial pelo IBGE',
    resumo: 'Localize subclasses CNAE pelo código ou pela descrição da atividade e confira a hierarquia diretamente na classificação pública do IBGE.',
    descricao: 'Busca pelo código ou por palavras da atividade na CNAE oficial do IBGE. A pesquisa textual filtra o catálogo público no navegador; o texto digitado não é enviado ao IBGE. Exibe descrição, hierarquia, notas e atividades relacionadas, sem consultar CNPJ nem dados empresariais.',
    resultado: 'subclasse CNAE e hierarquia oficial do IBGE',
    icone: 'analisador',
    categoria: 'Referência',
    tempo: '1 minuto',
  },
  {
    slug: 'consulta-iss',
    nome: 'Consulta de alíquota de ISS por município e serviço',
    nomeCurto: 'Consulta ISS',
    tituloSeo: 'Consulta de alíquota de ISS por município',
    descricaoSeo:
      'Consulte a alíquota de ISS do município por código de serviço da LC 116, no extrato oficial do Portal da NFS-e de 03/09/2026. Confirme na lei municipal.',
    resumo:
      'Encontre a alíquota de ISS cadastrada para o município e o código de serviço, a partir do extrato oficial do Portal da NFS-e.',
    descricao:
      'Busca por estado, município e código de serviço da lista da LC 116 sobre o extrato oficial de alíquotas de ISSQN do Portal da NFS-e (03/09/2026), com 5.341 municípios. Mostra a faixa de alíquotas do município e o valor por serviço, com data e fonte. A base é carregada por estado, sob demanda, e a busca roda no navegador.',
    resultado: 'alíquota de ISS do município por código de serviço, com fonte e data',
    icone: 'analisador',
    categoria: 'Referência',
    tempo: '1 minuto',
  },
  {
    slug: 'checklist-imposto-seletivo',
    nome: 'Checklist de Preparação para o Imposto Seletivo 2027',
    nomeCurto: 'Imposto Seletivo 2027',
    tituloSeo: 'Checklist Imposto Seletivo 2027 (IS)',
    resumo: 'Organize cadastro, classificação, ERP e testes para os novos campos do Imposto Seletivo na NF-e e NFC-e.',
    descricao: 'Checklist operacional local baseado no IT 2026.004 v1.00 e na NT 2026.013 v1.00. Orienta o mapeamento de NCM/EXTIPI, cClassTribIS, CSTIS, grupos do XML, testes e cronograma. Não substitui a consulta às planilhas oficiais nem classifica produtos automaticamente.',
    resultado: 'roteiro de cadastro e testes do Imposto Seletivo',
    icone: 'checklist',
    categoria: 'Reforma',
    tempo: '5 a 8 minutos',
  },
  {
    slug: 'assistente-fiscal',
    nome: 'Pesquisa Tributária WLF',
    nomeCurto: 'Pesquisa tributária',
    tituloSeo: 'Pesquisa Tributária WLF: fontes públicas',
    resumo:
      'Localize referências tributárias na base WLF e, opcionalmente, pesquise fontes públicas com autorização por consulta.',
    descricao:
      'Pesquisa por palavras-chave na base pública versionada da WLF, com trechos, referências, datas e limitações. A pesquisa externa é separada, opcional e consentida a cada busca. A geração assistida por IA também é opcional e exige consentimento específico; usa somente a pergunta atual e até quatro trechos públicos selecionados da base WLF, sem enviar arquivos, histórico, workspace ou dados de clientes. A resposta pode conter imprecisões, cita as referências utilizadas e exige revisão humana; não emite parecer. XML, CSV e SPED são processados localmente e não são enviados.',
    resultado: 'trechos com fonte, data e limites de cada referência',
    icone: 'analisador',
    categoria: 'Referência',
    tempo: 'Consulta livre',
  },
  {
    slug: 'calendario-obrigacoes-fiscais',
    nome: 'Calendário de Obrigações Fiscais Recorrentes',
    nomeCurto: 'Obrigações fiscais',
    tituloSeo: 'Calendário de obrigações fiscais',
    descricaoSeo:
      'Prazos recorrentes de DAS, DCTFWeb, EFD, eSocial, FGTS e IRPJ/CSLL com regra, base legal e fonte oficial para conferir a data do mês. Grátis.',
    resumo:
      'Consulte a regra de prazo das principais obrigações mensais, trimestrais e anuais, com base legal e fonte oficial de cada item.',
    descricao:
      'Tabela de prazos recorrentes — DAS/PGDAS-D, eSocial, EFD-Reinf, DCTFWeb, FGTS Digital, PIS/Cofins, IPI, EFD-Contribuições, EFD ICMS/IPI, IRPJ/CSLL, DIRBI, DEFIS, ECD e ECF — filtrável por periodicidade e regime. Mostra a regra, não a data de um ano específico: a data exata deve ser conferida no calendário oficial do mês.',
    resultado: 'regra de prazo e fonte oficial de cada obrigação',
    icone: 'calendario',
    categoria: 'Organização',
    tempo: 'Consulta livre',
  },
  {
    slug: 'busca-ncm-cclasstrib',
    nome: 'Busca de NCM e cClassTrib nas Tabelas Oficiais',
    nomeCurto: 'Busca NCM e cClassTrib',
    tituloSeo: 'Busca NCM e cClassTrib oficial',
    descricaoSeo:
      'Confira se um NCM de 8 dígitos existe na tabela oficial vigente e busque códigos cClassTrib e CST do IBS/CBS pelo código ou pelo nome oficial. Grátis.',
    resumo:
      'Confira a existência de um NCM na tabela oficial vigente e localize cClassTrib e CST do IBS/CBS pelo código ou pelo nome oficial.',
    descricao:
      'Busca local nas tabelas oficiais já versionadas pela WLF: códigos NCM de 8 dígitos do Portal Único Siscomex (existência e prefixo, sem descrição) e tabela de classificação tributária IBS/CBS com cClassTrib, CST vinculado e nome oficial. Não classifica produto nem escolhe a classificação da operação.',
    resultado: 'se o NCM existe e o cClassTrib pelo nome oficial',
    icone: 'analisador',
    categoria: 'Referência',
    tempo: '1 minuto',
  },
];

export const ferramentasPorSlug = new Map(ferramentas.map((f) => [f.slug, f]));

export function caminhoFerramenta(slug: string): string {
  return `/ferramentas/${slug}/`;
}
