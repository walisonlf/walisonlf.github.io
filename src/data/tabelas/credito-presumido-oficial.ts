/**
 * Snapshot da Tabela de Código de Crédito Presumido do IBS e da CBS (cCredPres).
 * Referência: IT 2025.002 v1.70, publicado em 01/10/2026.
 * Fonte operacional: Portal da Conformidade Fácil / SVRS.
 * O registro de código e indicadores não comprova, isoladamente, direito ao crédito.
 */
export type VigenciaCreditoPresumido = {
  aplicavel: boolean;
  inicioVigencia: string | null;
  fimVigencia: string | null;
};

export type CreditoPresumidoOficial = {
  codigo: string;
  descricao: string;
  apropriaDfe: boolean;
  apropriaEvento: boolean;
  deduzCreditoPresumido: boolean;
  declaracaoPagamento: boolean;
  documentos: {
    nfe: boolean;
    nfce: boolean;
    cte: boolean;
    nfse: boolean;
  };
  ibs: VigenciaCreditoPresumido;
  cbs: VigenciaCreditoPresumido;
};

export const CREDITO_PRESUMIDO_OFICIAL = {
  versao: 'IT 2025.002 v1.70',
  ato: 'Tabela de Código de Crédito Presumido do IBS e da CBS — IT 2025.002 v1.70',
  publicadoEm: '2026-10-01',
  fonteNome: 'Portal da Conformidade Fácil — SEFAZ Virtual do Rio Grande do Sul (SVRS)',
  fonteUrl: 'https://dfe-portal.svrs.rs.gov.br/CFF/TabelaCreditoPresumido',
  totalCodigos: 13,
  hashConteudo: '47174dd79f5421d2f69ca9e1bc8cdfded8bb0e125998b0bd1d5f95f6c2790a98',
  consultadoEm: '2026-12-21',
} as const;

export const CREDITO_PRESUMIDO_IBSCBS: ReadonlyArray<CreditoPresumidoOficial> = [
  {
    codigo: '1',
    descricao: 'Crédito presumido da aquisição de bens e serviços de produtor rural e produtor rural integrado não contribuinte, observado o art. 168 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: true,
    documentos: { nfe: true, nfce: false, cte: false, nfse: true },
    ibs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '2',
    descricao: 'Crédito presumido da aquisição de serviço de transportador autônomo de carga pessoa física não contribuinte, observado o art. 169 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: true,
    documentos: { nfe: false, nfce: false, cte: true, nfse: true },
    ibs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '3',
    descricao: 'Crédito presumido da aquisição de resíduos e demais materiais destinados à reciclagem, reutilização ou logística reversa adquiridos de pessoa física, cooperativa ou outra forma de organização popular, observado o art. 170 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: true,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2029-01-01', fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '4',
    descricao: 'Crédito presumido da aquisição de bens móveis usados de pessoa física não contribuinte para revenda, observado o art. 171 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: true,
    deduzCreditoPresumido: true,
    declaracaoPagamento: true,
    documentos: { nfe: true, nfce: true, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '5',
    descricao: 'Crédito presumido no regime automotivo, observado o art. 311 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '6',
    descricao: 'Crédito presumido no regime automotivo, observado o art. 312 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '7',
    descricao: 'Crédito presumido na aquisição por contribuinte na Zona Franca de Manaus, observado o art. 444 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: true,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
    cbs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
  },
  {
    codigo: '8',
    descricao: 'Crédito presumido na aquisição por contribuinte na Zona Franca de Manaus, observado o art. 447 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: null, fimVigencia: null },
    cbs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
  },
  {
    codigo: '9',
    descricao: 'Crédito presumido na aquisição por contribuinte na Zona Franca de Manaus, observado o art. 449 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2029-01-01', fimVigencia: null },
    cbs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
  },
  {
    codigo: '10',
    descricao: 'Crédito presumido na aquisição por contribuinte na Zona Franca de Manaus, observado o art. 450 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
  {
    codigo: '11',
    descricao: 'Crédito presumido na aquisição por contribuinte na Área de Livre Comércio, observado o art. 462 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: true,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
    cbs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
  },
  {
    codigo: '12',
    descricao: 'Crédito presumido na aquisição por contribuinte na Área de Livre Comércio, observado o art. 465 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: false,
    apropriaEvento: true,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: true, inicioVigencia: '2029-01-01', fimVigencia: null },
    cbs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
  },
  {
    codigo: '13',
    descricao: 'Crédito presumido na aquisição pela indústria na Área de Livre Comércio, observado o art. 467 da Lei Complementar nº 214, de 2025.',
    apropriaDfe: true,
    apropriaEvento: false,
    deduzCreditoPresumido: false,
    declaracaoPagamento: false,
    documentos: { nfe: true, nfce: false, cte: false, nfse: false },
    ibs: { aplicavel: false, inicioVigencia: null, fimVigencia: null },
    cbs: { aplicavel: true, inicioVigencia: '2027-01-01', fimVigencia: null },
  },
] as const;
