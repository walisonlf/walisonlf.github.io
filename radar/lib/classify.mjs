import { CATEGORIAS, FORA_DO_ESCOPO, termosFiscais } from '../sources.config.mjs';
import { chaveTitulo, truncar } from './util.mjs';

/**
 * Termos de até quatro letras que só valem como palavra inteira.
 * Sem isso, "iss" casaria com "comissão" e "mei" com "meio".
 */
const TERMOS_COMO_TOKEN = new Set(['iss', 'pis', 'cbs', 'ibs', 'mei', 'sped', 'efd', 'icms']);

function contemTermo(texto, termo) {
  const alvo = chaveTitulo(termo);
  if (!alvo) return false;
  const tokens = alvo.split(' ');
  if (tokens.length === 1 && TERMOS_COMO_TOKEN.has(alvo)) {
    return texto.split(' ').includes(alvo);
  }
  return texto.includes(alvo);
}

export function pareceFiscal(item) {
  // Avalia apenas título e categoria oficial: o corpo HTML de feeds amplos
  // costuma citar "tributário" em rodapés e menus, o que geraria ruído.
  const texto = chaveTitulo(`${item.titulo ?? ''} ${item.categoriaOficial ?? ''}`);
  return termosFiscais.some((termo) => contemTermo(texto, termo));
}

/** Publicações mais antigas que esta janela não entram no Radar. */
export const JANELA_MAXIMA_DIAS = 1095;

/**
 * Títulos de reunião ou evento podem carregar um ato normativo aprovado.
 * Nesse caso, o marcador normativo prevalece sobre o bloqueio editorial.
 */
const MARCADOR_NORMATIVO =
  /resolu[cç][aã]o|portaria|instru[cç][aã]o normativa|ato conjunto|ato declarat[oó]rio|conv[eê]nio|decreto|lei complementar|nota t[eé]cnica|regulamenta|al[ií]quota|obrigatoriedade/i;

export function motivoForaDoEscopo(titulo) {
  const texto = String(titulo ?? '');
  const achado = texto.match(new RegExp(FORA_DO_ESCOPO, 'i'));
  if (!achado) return null;
  if (MARCADOR_NORMATIVO.test(texto)) return null;
  return achado[0];
}

export function foraDaJanelaTemporal(item, referencia = Date.now(), maxDias = JANELA_MAXIMA_DIAS) {
  if (!item.publicadoEm) return false;
  const data = Date.parse(item.publicadoEm);
  if (!Number.isFinite(data)) return false;
  return referencia - data > maxDias * 24 * 60 * 60 * 1000;
}

/**
 * Motivo pelo qual o item não deve entrar no Radar, ou null quando está no escopo.
 * Reúne bloqueio editorial e janela temporal em um único ponto testável.
 */
export function itemForaDoRadar(item, referencia = Date.now()) {
  const motivo = motivoForaDoEscopo(item.titulo);
  if (motivo) return motivo;
  if (foraDaJanelaTemporal(item, referencia)) return 'publicação antiga';
  return null;
}

/**
 * Regras de categoria em ordem de prioridade (empate fica com a primeira).
 * `peso` é o multiplicador para ocorrência no título.
 */
const REGRAS_CATEGORIA = [
  { categoria: 'Split Payment', padrao: /\bsplit payment\b|pagamento dividido|segrega[cç][aã]o.*pagamento|reten[cç][aã]o.*pagamento/i },
  { categoria: 'ICMS-ST', padrao: /\bicms[- ]?st\b|substitui[cç][aã]o tribut[aá]ria/i },
  { categoria: 'DIFAL', padrao: /\bdifal\b|diferencial de al[ií]quota/i },
  { categoria: 'Simples Nacional', padrao: /simples nacional|microempreendedor|\bmei\b|das[- ]?nacional|fator r/i },
  { categoria: 'Benefícios fiscais', padrao: /benef[ií]cio fiscal|benef[ií]cios fiscais|incentivo fiscal|isen[cç][aã]o|regime especial|zona franca|redu[cç][aã]o de al[ií]quota/i },
  { categoria: 'NFC-e', padrao: /\bnfc-e\b|nota fiscal de consumidor/i },
  { categoria: 'NFS-e', padrao: /\bnfs-e\b|\bnfse\b|nota fiscal de servi[cç]o/i },
  { categoria: 'MDF-e', padrao: /\bmdf-e\b|manifesto eletr[aô]nico/i },
  { categoria: 'CT-e', padrao: /\bct-e\b|conhecimento de transporte/i },
  { categoria: 'NF-e', padrao: /\bnf-e\b|nota fiscal eletr[aô]nica|\bdanfe\b/i },
  { categoria: 'PIS/COFINS', padrao: /\bpis\b|\bcofins\b|programa de integra[cç][aã]o social/i },
  { categoria: 'IBS', padrao: /\bibs\b|imposto sobre bens e servi[cç]os|\bcgibs\b|comit[eê] gestor do ibs/i },
  { categoria: 'CBS', padrao: /\bcbs\b|contribui[cç][aã]o sobre bens e servi[cç]os/i },
  { categoria: 'SPED', padrao: /\bsped\b/i },
  { categoria: 'EFD', padrao: /\befd\b|escritura[cç][aã]o fiscal digital/i },
  { categoria: 'Importação e exportação', padrao: /importa[cç][aã]o|exporta[cç][aã]o|aduaneir|com[eé]rcio exterior|drawback|siscomex/i },
  { categoria: 'ICMS', padrao: /\bicms\b/i },
  { categoria: 'Tecnologia e ERP', padrao: /\berp\b|sistema(s)? de gest[aã]o|software|layout|nota t[eé]cnica|\bapi\b|integra[cç][aã]o(ões)? de sistema|homologa[cç][aã]o|release/i },
  { categoria: 'Reforma Tributária', padrao: /reforma tribut[aá]ria|transi[cç][aã]o tribut[aá]ria|ec 132|lc 214|lc 227|tributa[cç][aã]o do consumo|imposto seletivo/i },
  { categoria: 'Legislação estadual', padrao: /estadual|\bsefaz\b|secretaria (da|de) fazenda|conv[eê]nio|\bconfaz\b|ajuste sinief|governo do estado/i },
  { categoria: 'Legislação municipal', padrao: /\biss\b|imposto sobre servi[cç]os|municipal|prefeitura|secretaria municipal/i },
  { categoria: 'Legislação federal', padrao: /instru[cç][aã]o normativa|portaria|decreto|lei complementar|medida provis[oó]ria|receita federal|di[aá]rio oficial|ato conjunto|solu[cç][aã]o de consulta/i },
];

const DICAS_CATEGORIA = {
  'Reforma Tributária':
    'O que observar: se a publicação altera regras de transição, cronograma, classificação tributária ou obrigações de IBS e CBS. Verifique a vigência e a aplicabilidade ao regime e às operações da empresa.',
  IBS:
    'O que observar: se o ato muda regras do IBS, do CGIBS, de classificação tributária, alíquotas ou obrigações acessórias. Avalie o impacto em cadastro, documentos fiscais, créditos e precificação.',
  CBS:
    'O que observar: se a publicação afeta a apuração da CBS, hipóteses de crédito, alíquotas ou obrigações federais. Compare com o cronograma de transição e com o regime da empresa.',
  'Split Payment':
    'O que observar: abrangência, cronograma, meios de pagamento alcançados e regras de segregação. O tema pode afetar o fluxo de caixa e a previsão de recebimentos em vendas com prazo.',
  ICMS:
    'O que observar: abrangência estadual, vigência e efeito sobre operações interestaduais, benefícios fiscais e créditos. Regras de ICMS convivem com o IBS durante a transição.',
  'ICMS-ST':
    'O que observar: se há alteração de regras de substituição tributária, MVA, pauta, responsabilidade ou ressarcimento. O tema exige revisão de cadastro e de cálculo por NCM e UF.',
  DIFAL:
    'O que observar: se a mudança alcança vendas interestaduais a consumidor final não contribuinte, base de cálculo ou partilha entre estados. E-commerces e varejistas devem revisar regras de emissão.',
  'PIS/COFINS':
    'O que observar: se a publicação altera apuração, créditos ou regimes de PIS/COFINS no período de transição para a CBS. Confirme a aplicabilidade ao regime tributário da empresa.',
  'NF-e':
    'O que observar: se há nota técnica, novo campo, layout ou prazo de implantação. Confirme o cronograma com o fornecedor do ERP e teste a emissão em ambiente de homologação.',
  'NFC-e':
    'O que observar: se a publicação afeta vendas ao consumidor final, PDV, contingência ou novos campos. Varejistas e e-commerces devem testar emissão e integração.',
  'NFS-e':
    'O que observar: se a publicação altera o padrão nacional da NFS-e, campos de IBS/CBS, prazos de obrigatoriedade ou integrações. Prestadores de serviços devem verificar o cronograma e o sistema emissor.',
  'CT-e':
    'O que observar: se há alteração de layout, campos, regras de emissão ou obrigações para transportadores. Verifique impacto em integrações e documentos vinculados.',
  'MDF-e':
    'O que observar: se a publicação altera regras de emissão, encerramento, vinculação de documentos ou contingência. A logística precisa revisar procedimentos e sistemas.',
  SPED:
    'O que observar: se há alteração de leiaute, prazo, obrigatoriedade ou orientação de preenchimento. Avalie o efeito em rotinas de fechamento e conciliação.',
  EFD:
    'O que observar: se a publicação altera leiautes, prazos ou regras da EFD ICMS/IPI ou da EFD Contribuições. Confirme o impacto na geração de arquivos e nas conciliações.',
  'Benefícios fiscais':
    'O que observar: se a publicação altera incentivos, isenções, reduções ou regimes especiais. Avalie vigência, requisitos e impacto em preço, crédito e planejamento.',
  'Legislação federal':
    'O que observar: se o ato foi publicado e está vigente, qual o alcance e quais obrigações cria para pessoas jurídicas. Confira o texto oficial e a regulamentação aplicável.',
  'Legislação estadual':
    'O que observar: abrangência do estado, vigência e efeitos sobre operações, créditos e obrigações acessórias. A legislação estadual tem alcance territorial próprio.',
  'Legislação municipal':
    'O que observar: abrangência do município, vigência e efeitos sobre a prestação de serviços e o recolhimento de ISS. Confirme a applicabilidade à atividade da empresa.',
  'Simples Nacional':
    'O que observar: se a publicação altera regras do Simples Nacional, do DAS, do enquadramento ou da relação com IBS e CBS. Optantes devem avaliar impacto em preço, crédito e competitividade.',
  'Importação e exportação':
    'O que observar: se a mudança alcança tributos, despacho aduaneiro, drawback ou obrigações de comércio exterior. Operações internacionais exigem análise específica.',
  'Tecnologia e ERP':
    'O que observar: se a publicação envolve sistemas, layouts, integrações ou homologação. Confirme prazos e requisitos com o fornecedor do ERP e com a equipe de TI.',
};

const DICA_GENERICA =
  'O que observar: verifique a abrangência, a vigência e as obrigações decorrentes da publicação antes de tomar qualquer decisão.';

function escolherCategoria(item, fonte) {
  const titulo = item.titulo ?? '';
  const corpo = item.resumoOriginal ?? '';
  let melhor = null;

  for (const regra of REGRAS_CATEGORIA) {
    let pontos = 0;
    if (regra.padrao.test(titulo)) pontos += 3;
    if (regra.padrao.test(corpo)) pontos += 1;
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) {
      melhor = { categoria: regra.categoria, pontos };
    }
  }

  if (melhor) return melhor.categoria;
  if (CATEGORIAS.includes(fonte.categoriaPadrao)) return fonte.categoriaPadrao;
  return 'Legislação federal';
}

function escolherRelevancia(item) {
  const titulo = item.titulo ?? '';
  const corpo = item.resumoOriginal ?? '';

  const urgentes = [
    { padrao: /entra em vigor (hoje|amanh[ãa]|nesta)|prazo final|último dia|ultimo dia|suspens[ãa]o imediata|revoga[cç][ãa]o imediata|indisponibilidade|fora do ar/i, termo: 'prazo imediato ou indisponibilidade' },
  ];
  for (const regra of urgentes) {
    const achado = titulo.match(regra.padrao);
    if (achado) {
      return {
        relevancia: 'Urgente',
        motivo: `Classificação automática: Urgente. O título indica "${achado[0]}" — tema com potencial efeito imediato na operação. A classificação é indicativa e não representa urgência legal.`,
      };
    }
  }

  const relevantes = [
    { padrao: /obrigatoriedade|obrigat[oó]rio|obrigat[oó]ria/i, termo: 'obrigatoriedade' },
    { padrao: /nota t[eé]cnica|ato conjunto|ato t[eé]cnico/i, termo: 'nota técnica ou ato conjunto' },
    { padrao: /instru[cç][ãa]o normativa|resolu[cç][ãa]o|portaria|decreto|lei complementar|medida provis[oó]ria|conv[eê]nio/i, termo: 'ato normativo' },
    { padrao: /al[ií]quota|cronograma|regulamenta|nova regra|novas regras|split payment|transi[cç][ãa]o/i, termo: 'regra, alíquota ou cronograma' },
    { padrao: /rejei[cç][ãa]o|layout|vers[ãa]o|vig[eê]ncia|publicad[oa]/i, termo: 'layout, vigência ou publicação' },
  ];
  for (const regra of relevantes) {
    const achado = titulo.match(regra.padrao);
    if (achado) {
      return {
        relevancia: 'Relevante',
        motivo: `Classificação automática: Relevante. O título menciona "${achado[0]}", termo associado a ${regra.termo}. A classificação é indicativa e não representa urgência legal.`,
      };
    }
  }

  const atencao = [
    { padrao: /consulta p[uú]blica|ambiente de testes|homologa[cç][ãa]o|release/i, termo: 'consulta pública, testes ou homologação' },
    { padrao: /prazo|agenda|evento|webinar|orienta[cç][ãa]o|manual|atualiza|disponibiliz|treinamento|esclarecimento/i, termo: 'prazo, orientação ou atualização operacional' },
  ];
  for (const regra of atencao) {
    const achado = titulo.match(regra.padrao);
    if (achado) {
      return {
        relevancia: 'Atenção',
        motivo: `Classificação automática: Atenção. O título menciona "${achado[0]}", termo associado a ${regra.termo}. A classificação é indicativa e não representa urgência legal.`,
      };
    }
  }

  // Relevância moderada identificada apenas no resumo, sem alarmar.
  if (/entra em vigor|obrigat[oó]ri|prazo|al[ií]quota/i.test(corpo)) {
    return {
      relevancia: 'Atenção',
      motivo: 'Classificação automática: Atenção. O resumo oficial menciona prazo, vigência, obrigação ou alíquota, sem termo equivalente no título. A classificação é indicativa e não representa urgência legal.',
    };
  }

  return {
    relevancia: 'Informativo',
    motivo: 'Classificação automática: Informativo. Não foram identificados, no título, termos de obrigação, prazo ou alteração normativa. A classificação é indicativa e não representa urgência legal.',
  };
}

export function classificarItem(item, fonte) {
  const categoria = escolherCategoria(item, fonte);
  const { relevancia, motivo } = escolherRelevancia(item);
  const resumoOriginal = truncar(item.resumoOriginal ?? '', 600);

  const resumo = resumoOriginal.length >= 60
    ? `Resumo automático a partir do texto oficial: ${truncar(resumoOriginal, 460)}`
    : `Publicação oficial de ${fonte.orgao} intitulada "${item.titulo}". O conteúdo completo está disponível no link original. Este resumo foi montado automaticamente a partir do conteúdo coletado.`;

  const dica = DICAS_CATEGORIA[categoria] ?? DICA_GENERICA;
  const analiseWlf = [
    dica,
    `${fonte.orgao} divulgou a publicação em ${item.publicadoEm ? 'data indicada na fonte oficial' : 'data não informada pela fonte'}; confirme no link original a abrangência, a vigência e as exceções.`,
    'Leitura gerada automaticamente pela WLF. Não é parecer nem orientação fiscal para caso concreto.',
  ].join(' ');

  return {
    categoria,
    relevancia,
    motivoRelevancia: motivo,
    resumo,
    analiseWlf,
    origemResumo: 'automatico',
  };
}
