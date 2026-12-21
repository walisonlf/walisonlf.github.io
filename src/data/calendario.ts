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
      'Destaque informativo de CBS (0,9%) e IBS (0,1%) nos documentos fiscais, com compensação dos valores na apuração de PIS/Cofins. Período de adaptação de sistemas, cadastros e testes de emissão; a cobrança plena da CBS começa em 2027.',
    categoria: 'Reforma Tributária',
    status: 'regulamentacao',
    fonteNome: 'Receita Federal — Reforma Tributária do Consumo',
    fonteUrl:
      'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    notaData: 'Marco anual de referência (1º de janeiro).',
    destaque: true,
  },
  {
    id: 'reforma-2027-cbs-fim-pis-cofins',
    data: '2027-01-01',
    titulo: 'Início da cobrança da CBS e extinção de PIS e Cofins',
    descricao:
      'PIS e Cofins são extintos e a CBS passa a ser cobrada. A alíquota-padrão de 10,4% está fixada para 2027; para 2028, o percentual depende da alíquota de referência aplicável ao exercício, com o redutor legal de 0,1 ponto percentual. ICMS e ISS continuam sendo cobrados neste período de convivência.',
    categoria: 'Reforma Tributária',
    status: 'publicado',
    fonteNome: 'Planalto — LC 214/2025',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    destaque: true,
  },
  {
    id: 'reforma-2027-split-payment',
    data: '2027-01-01',
    titulo: 'Split payment: implementação gradual conforme atos e normas técnicas',
    descricao:
      'O split payment está previsto na LC 214/2025 e tem implementação gradual conforme o escopo, os procedimentos e os cronogramas dos atos e das normas técnicas aplicáveis. Não deve ser descrito como genericamente facultativo; a aplicação depende da hipótese e do desenho normativo correspondente.',
    categoria: 'Split Payment',
    status: 'regulamentacao',
    fonteNome: 'Planalto — LC 214/2025',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    notaData:
      'Data anual de referência. O cronograma e as regras operacionais devem ser conferidos nos atos e notas técnicas vigentes; não presume aplicação uniforme ou facultatividade geral.',
  },
  {
    id: 'reforma-2027-imposto-seletivo',
    data: '2027-02-02',
    titulo: 'Efeitos do Capítulo IV da Lei 15.588/2026 — Imposto Seletivo',
    descricao:
      'O art. 40, III, da Lei 15.588/2026 estabelece que o Capítulo IV produz efeitos a partir de 02/02/2027. Na NF-e/NFC-e, a NT 2026.013 v1.00 prevê implantação dos campos do IS em produção em 02/02/2027 e implantação das regras de validação em produção em 15/03/2027. A data de vigência legal não deve ser confundida com o calendário técnico de cada validação.',
    categoria: 'Imposto Seletivo',
    status: 'publicado',
    fonteNome: 'Planalto — Lei 15.588/2026 e Portal Nacional da NF-e — NT 2026.013',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15588.htm',
  },
  {
    id: 'reforma-2027-regime-transitorio-ato-15-2026',
    data: '2027-01-01',
    titulo: 'Início dos períodos do regime transitório de recolhimento de IBS e CBS',
    descricao:
      'O Ato Conjunto RFB/CGIBS nº 15/2026 disciplina períodos de apuração de janeiro a outubro de 2027. Prevê saldo estimado com pagamento até o último dia útil do mês seguinte e dispensa do recolhimento estimado quando o saldo definitivo do respectivo tributo é pago integralmente dentro do prazo previsto no ato. A regra não se confunde com split payment nem se aplica aos débitos sobre importação de bens materiais. Datas de pagamento do saldo definitivo variam por tributo e período.',
    categoria: 'Reforma Tributária',
    status: 'publicado',
    fonteNome: 'Receita Federal e CGIBS — Ato Conjunto nº 15/2026',
    fonteUrl: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=155141',
    notaData: 'Regime transitório válido para períodos de apuração de janeiro a outubro de 2027; consulte os arts. 2º a 4º do ato para prazos por tributo e período.',
    destaque: true,
  },
  {
    id: 'nfse-ibs-cbs-2027-01',
    data: '2027-01-01',
    titulo: 'NFS-e para IBS e CBS: início do escalonamento em 1º de janeiro de 2027',
    descricao:
      'Conforme o Ato Conjunto RFB/CGIBS nº 7/2026, o início da obrigatoriedade de emissão da NFS-e vinculada a IBS e CBS foi escalonado entre 1º de janeiro e 1º de março de 2027, conforme a natureza da operação ou do serviço prestado. A primeira faixa começa em 1º de janeiro de 2027; confira a hipótese aplicável na fonte oficial.',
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
      'O escalonamento publicado no Ato Conjunto RFB/CGIBS nº 7/2026 se estende até 1º de março de 2027, a depender da natureza da operação ou do serviço prestado. Confirme a data aplicável ao seu caso e o texto oficial completo antes de decidir.',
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
