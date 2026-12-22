/**
 * Checklist de preparação operacional para o Imposto Seletivo.
 * Não classifica NCM/produtos nem valida a incidência; organiza evidências e testes.
 */
export type ItemPreparacaoIS = {
  id: string;
  area: 'Produtos e classificação' | 'ERP e documentos' | 'Testes e governança';
  titulo: string;
  evidencia: string;
  prioridade: 'essencial' | 'importante';
};

export const ITENS_PREPARACAO_IS: ItemPreparacaoIS[] = [
  {
    id: 'inventario-produtos',
    area: 'Produtos e classificação',
    titulo: 'Inventariar produtos com NCM e EXTIPI atualizados',
    evidencia: 'Relatório de produtos ativos, NCM de 8 dígitos, EXTIPI quando aplicável e responsável pela classificação; a conferência deve ser cruzada com a tabela NCMIS oficial.',
    prioridade: 'essencial',
  },
  {
    id: 'mapear-ncmis',
    area: 'Produtos e classificação',
    titulo: 'Conferir cada produto na tabela oficial NCMIS (NCM × EXTIPI)',
    evidencia: 'Cópia da linha oficial consultada, inclusive vigência, alíquota, regra de alíquota e indicadores. Não inferir incidência apenas pelo capítulo ou descrição.',
    prioridade: 'essencial',
  },
  {
    id: 'mapear-cclasstribis',
    area: 'Produtos e classificação',
    titulo: 'Mapear cClassTribIS conforme operação e NCM aplicável',
    evidencia: 'Matriz por operação com código, fundamento legal, NCM aplicável e tipo de alíquota conforme aba cClassIS.',
    prioridade: 'essencial',
  },
  {
    id: 'conferir-cstis',
    area: 'Produtos e classificação',
    titulo: 'Validar CST-IS e indicadores de preenchimento',
    evidencia: 'Conferência da aba CSTIS: ind_gIS e ind_gRed, além das datas inicial e final de vigência.',
    prioridade: 'essencial',
  },
  {
    id: 'regras-base',
    area: 'Produtos e classificação',
    titulo: 'Documentar alíquota, redução e regra de base de cálculo',
    evidencia: 'Registro da origem da alíquota (produto ou cClassIS), pRedIS, regra de redução, regra de base e precedência entre as duas regras.',
    prioridade: 'essencial',
  },
  {
    id: 'campos-xml',
    area: 'ERP e documentos',
    titulo: 'Confirmar suporte do ERP aos grupos e campos do Imposto Seletivo',
    evidencia: 'Evidência do fornecedor para UB01/IS, CSTIS, cClassTribIS, gIS, gRed, gTribRegular e demais campos aplicáveis da NT 2026.013.',
    prioridade: 'essencial',
  },
  {
    id: 'nfe-nfce',
    area: 'ERP e documentos',
    titulo: 'Separar cenários de NF-e modelo 55 e NFC-e modelo 65',
    evidencia: 'Matriz de cenários e documentos em que cada código/indicador é permitido, sem presumir que a regra de um modelo vale para o outro.',
    prioridade: 'importante',
  },
  {
    id: 'homologacao',
    area: 'Testes e governança',
    titulo: 'Executar testes em homologação com XML e cenários representativos',
    evidencia: 'XMLs de teste, retornos do autorizador, cenários de incidência, não incidência, redução, suspensão e tributação regular quando aplicáveis.',
    prioridade: 'essencial',
  },
  {
    id: 'cronograma',
    area: 'Testes e governança',
    titulo: 'Controlar separadamente as datas de campos e regras de validação',
    evidencia: 'Plano de testes: ambiente de teste previsto para 25/01/2027; campos em produção em 02/02/2027; regras de validação em produção em 15/03/2027. Confirmar novas versões antes de cada marco.',
    prioridade: 'essencial',
  },
  {
    id: 'governanca',
    area: 'Testes e governança',
    titulo: 'Manter trilha de revisão e atualização das tabelas oficiais',
    evidencia: 'Versão, data de consulta, hash do arquivo, responsável pela revisão, histórico de mudanças e evidência da fonte oficial.',
    prioridade: 'importante',
  },
];

export const FONTES_IS = {
  informeTecnico: {
    titulo: 'Informe Técnico 2026.004 v1.00 — tabelas cClassTribIS, CSTIS e NCMIS',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=7%2FpL4JcNqWM%3D',
  },
  notaTecnica: {
    titulo: 'Nota Técnica 2026.013 v1.00 — leiaute e regras do Imposto Seletivo na NF-e/NFC-e',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=BEIigWk%2BJUg%3D',
  },
  portalTabelas: {
    titulo: 'Portal Nacional da NF-e — Documentos / Diversos (planilhas oficiais)',
    url: 'https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=%2FNJarYc9nus%3D',
  },
} as const;
