import type { EventoCalendario } from '../lib/calendario';

/**
 * Coleção editorial de datas de referência da Reforma Tributária e obrigações
 * monitoradas. Não é coleta automática de calendário oficial: cada item cita a
 * fonte e deve ser confirmado no texto vigente.
 *
 * Marcos anuais usam 1º de janeiro apenas como referência de calendário e
 * trazem `notaData` explicando isso.
 */
export const eventosCalendario: EventoCalendario[] = [
  {
    id: 'reforma-2026-ano-de-teste',
    data: '2026-01-01',
    titulo: 'Ano de teste da Reforma Tributária: CBS e IBS em destaque informativo',
    descricao:
      'Destaque informativo de CBS (0,9%) e IBS (0,1%) nos documentos fiscais. Por decisão individual de 21/12/2026, com eficácia imediata, o período de testes foi estendido a janeiro e fevereiro de 2027, mantendo-se nesse bimestre o regime tributário vigente em 31/12/2026. A cobrança efetiva dos novos tributos foi deslocada para 01/03/2027.',
    categoria: 'Reforma Tributária',
    status: 'regulamentacao',
    fonteNome: 'Receita Federal — Reforma Tributária do Consumo',
    fonteUrl:
      'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    notaData: 'Marco anual de referência (1º de janeiro).',
    destaque: true,
  },
  {
    id: 'reforma-2027-periodo-teste-estendido',
    data: '2027-01-01',
    titulo: 'Continuidade dos testes e manutenção do regime tributário de 2026',
    descricao:
      'A decisão individual do ministro Dias Toffoli, de 21/12/2026, homologou acordo com eficácia imediata para manter, em janeiro e fevereiro de 2027, o regime tributário vigente em 31/12/2026: PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS. O bimestre será destinado à continuidade dos testes, adaptação dos sistemas e complementação normativa. A sessão virtual foi interrompida por pedido de destaque do ministro Flávio Dino; o julgamento seguirá no Plenário presencial, sem data definida. A decisão individual de Toffoli continua eficaz enquanto isso; acompanhe eventual nova deliberação e atos complementares.',
    categoria: 'Reforma Tributária',
    status: 'regulamentacao',
    fonteNome: 'Agência Brasil e Folha — decisão e andamento processual de 21/12/2026',
    fonteUrl: 'https://www1.folha.uol.com.br/mercado/2026/12/fux-segue-toffoli-e-vota-por-adiar-reforma-tributaria-para-marco.shtml',
    notaData: 'Marco inicial do bimestre de testes estendido; não representa início de cobrança dos novos tributos.',
    destaque: true,
  },
  {
    id: 'reforma-2027-cbs-fim-pis-cofins',
    data: '2027-03-01',
    titulo: 'Início previsto da cobrança efetiva de CBS, IBS e Imposto Seletivo',
    descricao:
      'A decisão individual de 21/12/2026 do ministro Dias Toffoli homologou acordo que desloca para 01/03/2027 o início da cobrança efetiva da CBS, das novas alíquotas do IBS e do Imposto Seletivo. Até 28/02/2027, permanecem exigíveis PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS. A decisão individual tem eficácia imediata. Em 21/12/2026, pedido de destaque do ministro Flávio Dino interrompeu a sessão virtual; o julgamento seguirá no Plenário presencial, sem data definida. Segundo a informação pública disponível, a decisão individual continua eficaz; acompanhe a nova deliberação e os atos complementares antes de parametrizar sistemas e apurações.',
    categoria: 'Reforma Tributária',
    status: 'regulamentacao',
    fonteNome: 'Agência Brasil e Folha — homologação e destaque no STF em 21/12/2026',
    fonteUrl: 'https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/toffoli-homologa-acordo-que-adia-reforma-tributaria-em-dois-meses',
    notaData: 'Data definida em decisão individual com eficácia imediata; sessão virtual interrompida por pedido de destaque em 21/12/2026, com julgamento presencial ainda sem data definida.',
    destaque: true,
  },
  {
    id: 'reforma-2027-split-payment',
    data: '2027-01-01',
    titulo: 'Split payment: 1ª etapa gradual, opcional e só B2B (comunicado de 30/12/2026)',
    descricao:
      'Comunicado conjunto RFB/CGIBS de 30/12/2026: a primeira etapa do split payment, previsto na LC 214/2025, será implementada gradualmente a partir de 2027, com conclusão prevista para 2028. Nessa etapa o uso é opcional e restrito às operações entre empresas (B2B), sem aplicação às vendas para consumidores finais pessoas físicas. A expectativa oficial é que, no segundo semestre de 2027, as principais instituições financeiras estejam aptas a oferecer a funcionalidade. A implementação gradual não altera o início da cobrança da CBS e do IBS em 01/03/2027, e o crédito não depende só do split payment.',
    categoria: 'Split Payment',
    status: 'regulamentacao',
    fonteNome: 'Receita Federal e CGIBS — comunicado conjunto de 30/12/2026',
    fonteUrl: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/dezembro/comunicado-conjunto-rfb-cgibs',
    notaData:
      'Data anual de referência da primeira etapa. Opcional e só B2B vale para esta etapa; etapas seguintes dependem de atos e normas técnicas vigentes.',
  },
  {
    id: 'reforma-2027-imposto-seletivo',
    data: '2027-02-02',
    titulo: 'Efeitos do Capítulo IV da Lei 15.588/2026 — Imposto Seletivo',
    descricao:
      'O art. 40, III, da Lei 15.588/2026 estabelece produção de efeitos do Capítulo IV a partir de 02/02/2027. Separadamente, a decisão individual de 21/12/2026 deslocou para 01/03/2027 a cobrança efetiva do Imposto Seletivo, com eficácia imediata; sessão virtual interrompida por pedido de destaque em 21/12/2026 e julgamento presencial ainda sem data definida. Na NF-e/NFC-e, a NT 2026.013 v1.00 prevê campos em produção em 02/02/2027 e regras de validação em 15/03/2027. Vigência legal, cobrança efetiva e cronograma técnico são marcos distintos.',
    categoria: 'Imposto Seletivo',
    status: 'publicado',
    fonteNome: 'Planalto — Lei 15.588/2026 e Portal Nacional da NF-e — NT 2026.013',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15588.htm',
  },
  {
    id: 'reforma-2027-regime-transitorio-ato-15-2026',
    data: '2027-01-01',
    titulo: 'Regime transitório de IBS/CBS — aplicação após decisão do STF',
    descricao:
      'O Ato Conjunto RFB/CGIBS nº 15/2026 foi publicado para períodos de apuração de janeiro a outubro de 2027 e prevê recolhimento estimado, com regras próprias de dispensa e saldo definitivo. A decisão individual de 21/12/2026, porém, mantém o regime tributário anterior em janeiro e fevereiro e desloca a cobrança efetiva dos novos tributos para 01/03/2027. A aplicação do ato aos períodos posteriores e os ajustes operacionais devem ser conferidos em atos complementares; não presuma recolhimento de IBS/CBS no primeiro bimestre. O mecanismo não se confunde com split payment nem se aplica aos débitos sobre importação de bens materiais.',
    categoria: 'Reforma Tributária',
    status: 'regulamentacao',
    fonteNome: 'Receita Federal e CGIBS — Ato Conjunto nº 15/2026 e decisão STF de 21/12/2026',
    fonteUrl: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=155141',
    notaData: 'O ato foi publicado para períodos de apuração de janeiro a outubro de 2027. A aplicação aos meses de janeiro e fevereiro deve ser lida à luz da decisão individual de 21/12/2026 e de eventuais atos complementares; não presuma recolhimento de CBS/IBS nesse bimestre.',
    destaque: true,
  },
  {
    id: 'nfse-ibs-cbs-2027-01',
    data: '2027-01-01',
    titulo: 'NFS-e para IBS e CBS: início do escalonamento em 1º de janeiro de 2027',
    descricao:
      'Conforme o Ato Conjunto RFB/CGIBS nº 7/2026, o início da obrigatoriedade de emissão da NFS-e vinculada a IBS e CBS foi escalonado entre 1º de janeiro e 1º de março de 2027, conforme a natureza da operação ou do serviço prestado. A primeira faixa foi originalmente prevista para 1º de janeiro de 2027; a decisão judicial de 21/12/2026 prorrogou os testes e adiou a cobrança efetiva, mas não deve ser interpretada automaticamente como revogação do cronograma de emissão. Confirme eventual orientação complementar e a hipótese aplicável na fonte oficial.',
    categoria: 'NFS-e',
    status: 'publicado',
    fonteNome: 'Portal Nacional da NFS-e — Notícias',
    fonteUrl:
      'https://www.gov.br/nfse/pt-br/noticias/cgnfs-e-informa-ato-conjunto-rfb-cgibs-no-7-2026-atualiza-o-cronograma-de-obrigatoriedade-de-emissao-da-nfs-e-para-ibs-e-cbs',
    noticiaSlug:
      '2026-11-13-cgnfs-e-informa-ato-conjunto-rfb-cgibs-n-7-2026-atualiza-o-cronogram-f2bdbc38',
    destaque: true,
  },
  {
    id: 'nfse-ibs-cbs-2027-03',
    data: '2027-03-01',
    titulo: 'NFS-e para IBS e CBS: prazo final do escalonamento em 1º de março de 2027',
    descricao:
      'O escalonamento publicado no Ato Conjunto RFB/CGIBS nº 7/2026 se estende até 1º de março de 2027, a depender da natureza da operação ou do serviço prestado. Esta data trata da obrigação de emissão e do cronograma operacional da NFS-e; não deve ser confundida com a data de início da cobrança efetiva dos novos tributos, deslocada para 01/03/2027 pela decisão individual de 21/12/2026, com julgamento presencial ainda sem data definida.',
    categoria: 'NFS-e',
    status: 'publicado',
    fonteNome: 'Portal Nacional da NFS-e — Notícias',
    fonteUrl:
      'https://www.gov.br/nfse/pt-br/noticias/cgnfs-e-informa-ato-conjunto-rfb-cgibs-no-7-2026-atualiza-o-cronograma-de-obrigatoriedade-de-emissao-da-nfs-e-para-ibs-e-cbs',
    noticiaSlug:
      '2026-11-13-cgnfs-e-informa-ato-conjunto-rfb-cgibs-n-7-2026-atualiza-o-cronogram-f2bdbc38',
  },
  {
    id: 'reforma-2029-transicao-icms-iss',
    data: '2029-01-01',
    titulo: 'Início da redução gradual de ICMS e ISS e aumento do IBS',
    descricao:
      'Transição gradual de ICMS e ISS para o IBS: redução proporcional das alíquotas dos tributos antigos e crescimento correspondente do IBS, ano a ano, até a substituição completa em 2033. Benefícios fiscais e saldos acumulados exigem acompanhamento específico.',
    categoria: 'Reforma Tributária',
    status: 'publicado',
    fonteNome: 'Planalto — EC 132/2023',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    notaData:
      'Marco anual de referência (1º de janeiro). Percentuais anuais e regras de compensação devem ser conferidos na legislação e na regulamentação.',
    destaque: true,
  },
  {
    id: 'reforma-2033-ibs-integral',
    data: '2033-01-01',
    titulo: 'IBS em vigor integral, com extinção de ICMS e ISS',
    descricao:
      'O IBS passa a vigorar integralmente, com a extinção do ICMS e do ISS. O novo desenho tributário do consumo está completo, com regras e sistemas consolidados.',
    categoria: 'Reforma Tributária',
    status: 'publicado',
    fonteNome: 'Planalto — EC 132/2023',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    notaData: 'Marco anual de referência (1º de janeiro).',
    destaque: true,
  },
];
