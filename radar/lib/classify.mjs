import { CATEGORIAS, FORA_DO_ESCOPO, termosFiscais } from '../sources.config.mjs';
import { chaveTitulo, truncar } from './util.mjs';

export const SEGMENTOS_AFETADOS = [
  'Indústria',
  'Comércio',
  'Serviços',
  'Transporte',
  'Importação',
  'Exportação',
  'Simples Nacional',
  'MEI',
  'Lucro Presumido',
  'Lucro Real',
  'Tecnologia/ERP',
  'Contabilidade',
  'Consumidor final',
];

/**
 * Termos de até quatro letras que só valem como palavra inteira.
 * Sem isso, "iss" casaria com "comissão" e "mei" com "meio".
 */
const TERMOS_COMO_TOKEN = new Set(['iss', 'issqn', 'pis', 'cbs', 'ibs', 'mei', 'sped', 'efd', 'icms']);

function contemTermo(texto, termo) {
  const alvo = chaveTitulo(termo);
  if (!alvo) return false;
  const tokens = alvo.split(' ');
  if (tokens.length === 1 && TERMOS_COMO_TOKEN.has(alvo)) {
    return texto.split(' ').includes(alvo);
  }
  return texto.includes(alvo);
}

const CATEGORIAS_GENERICAS = new Set([
  'tributario',
  'direito tributario',
  'legislacao federal',
  'legislacao estadual',
  'legislacao municipal',
  'noticias',
  'ultimas noticias',
]);

export function pareceFiscal(item) {
  // Categorias genéricas de seção/editoria não comprovam que uma notícia
  // trate de tributos. Categorias específicas (NFS-e, IBS, NF-e etc.) seguem
  // válidas como sinal; o título continua sendo a principal evidência.
  const categoriaBruta = String(item.categoriaOficial ?? '').trim();
  const categoria = CATEGORIAS_GENERICAS.has(chaveTitulo(categoriaBruta))
    ? ''
    : categoriaBruta;
  const texto = chaveTitulo(`${item.titulo ?? ''} ${categoria}`);
  return termosFiscais.some((termo) => contemTermo(texto, termo));
}

/**
 * Trava editorial estrita do Radar público.
 *
 * "Receita Federal", "arrecadação", "declaração" ou uma categoria genérica
 * não bastam para transformar um comunicado institucional em notícia fiscal.
 * O título precisa tratar diretamente de tributo, obrigação, documento fiscal,
 * regime, crédito tributário ou legislação tributária. O resumo só é usado
 * quando a categoria já é específica (IBS, NFS-e, ICMS etc.).
 */
const ASSUNTO_FISCAL_DIRETO =
  /\b(?:ibs|cbs|cgibs|icms(?:[- \/]?st)?|ipi|irpj|csll|pis|cofins|difal|fcp|irrf|irpf|ir|inss|ipva|iptu|itbi|itcmd|itr|vrte|iof|issqn|iss|cide|mei|dasn?|dirbi|sped|efd|ecd|ecf|dctf(?:web)?|reinf|per\s*\/\s*dcomp|ncm|cst|cfop|cest|nf-e|nfc-e|nfs-e|cgnfs[- ]?e|ct-e|mdf-e)\b|\btribut[a-z]*\b|\bimpostos?\b|\btaxa[cç][aã]o\b|\bcontribui[cç][aã]o(?:es)?\b|\b(?:cr[eé]dito|saldo) (?:tribut[aá]rio|fiscal|presumido|credor)\b|\bbenef[ií]cio(?:s)? fiscal(?:is)?\b|\bincentivo fiscal\b|\bsubstitui[cç][aã]o tribut[aá]ria\b|\bexecu[cç][aã]o fiscal\b|\bcontencioso tribut[aá]rio\b|\bobriga[cç][aã]o acess[oó]ria\b|\bnota fiscal\b|\bdocumento fiscal\b|\bregime tribut[aá]rio\b|\bsimples nacional\b|\blucro real\b|\blucro presumido\b|\baduaneir[oa]\b|\bdrawback\b|\bsiscomex\b/i;

/** Categorias específicas podem complementar um título curto, nunca genérico. */
const CATEGORIAS_FISCAIS_ESPECIFICAS = new Set([
  'reforma tributaria', 'ibs', 'cbs', 'split payment', 'icms', 'icms st', 'issqn',
  'difal', 'pis cofins', 'nf e', 'nfc e', 'nfs e', 'ct e', 'mdf e', 'tecnologia e erp',
  'sped', 'efd', 'beneficios fiscais', 'simples nacional',
]);

/**
 * Ato administrativo interno do órgão (remuneração, gratificação, jeton,
 * diárias e deslocamentos de servidores/membros) não é pauta empresarial,
 * mesmo quando o título cita CGIBS/IBS. O padrão é estreito de propósito:
 * "remuneração" sozinha continua fiscal quando trata de dedutibilidade,
 * lucro real etc. Varre título + resumo porque os títulos desses atos são
 * genéricos ("RESOLUÇÃO CGIBS Nº 25...") e o tema só aparece no resumo.
 */
const ADMINISTRATIVO_INTERNO =
  /vantagens remunerat|gratifica[cç][aã]o de exerc[ií]cio|servidores (?:de carreira )?cedidos|\bjeton\b|di[aá]rias?.{0,80}(?:deslocamento|servidores|membros do conselho)|deslocamentos institucionais|custeio.{0,40}deslocamento/i;

const CONTEUDO_INSTITUCIONAL_SEM_NOTICIA =
  /\bcoletiva de imprensa\b|\bcomenta(?:r)? a arrecada[cç][aã]o do m[eê]s\b|\barrecada[cç][aã]o de novembro\b|\b(?:temporariamente )?indispon[ií]vel\b|\bportal .*?(?:indispon[ií]vel|fora do ar)\b|\b(?:forum|f[oó]rum) discute\b|\b5 tend[eê]ncias governamentais\b/i;

const TITULO_DE_EVENTO =
  /\b(?:f[oó]rum|semin[aá]rio|congresso|webinar|palestra|evento|encontro|confer[eê]ncia)\b/i;
const MARCADOR_DE_ATO_OU_MUDANCA =
  /\b(?:lei|decreto|portaria|resolu[cç][aã]o|ato conjunto|ato t[eé]cnico|instru[cç][aã]o normativa|conv[eê]nio|al[ií]quota|obrigatoriedade|regulamenta|entra em vigor|prorroga prazo)\b/i;

/**
 * Decide se um item pertence ao Radar público. Recebe campos do coletor ou
 * do frontmatter do Astro; categorias genéricas nunca são evidência suficiente.
 */
export function ehNoticiaFiscalTributaria(item = {}) {
  const titulo = String(item.titulo ?? '').trim();
  const publicadoEm = item.publicadoEm ?? null;
  if (!titulo) return false;
  if (itemForaDoRadar({ titulo, publicadoEm })) return false;
  if (CONTEUDO_INSTITUCIONAL_SEM_NOTICIA.test(titulo)) return false;
  const resumoAdministrativo = [item.resumo, item.resumoOficial, item.resumoOriginal]
    .filter(Boolean)
    .join(' ');
  // Manchete com assunto fiscal forte além do nome do órgão (IRRF sobre
  // diárias, contribuição sobre jeton) é pauta empresarial e não cai aqui;
  // o ato interno tem título genérico, só com o nome do órgão.
  const tituloSemOrgao = titulo.replace(/\b(?:cgibs|ibs|cbs)\b/gi, ' ');
  if (!ASSUNTO_FISCAL_DIRETO.test(tituloSemOrgao)
    && ADMINISTRATIVO_INTERNO.test(`${titulo} ${resumoAdministrativo}`)) return false;

  const tituloFiscal = ASSUNTO_FISCAL_DIRETO.test(titulo);
  if (tituloFiscal) {
    // Eventos e fóruns só entram quando a manchete informa ato ou mudança concreta.
    if (TITULO_DE_EVENTO.test(titulo) && !MARCADOR_DE_ATO_OU_MUDANCA.test(titulo)) {
      return false;
    }
    return true;
  }

  const categoria = chaveTitulo(item.categoria ?? item.categoriaOficial ?? '');
  const categoriaPadrao = chaveTitulo(item.categoriaPadrao ?? '');
  const resumo = String(item.resumo ?? item.resumoOficial ?? item.resumoOriginal ?? '');
  return (CATEGORIAS_FISCAIS_ESPECIFICAS.has(categoria) || CATEGORIAS_FISCAIS_ESPECIFICAS.has(categoriaPadrao)) &&
    ASSUNTO_FISCAL_DIRETO.test(resumo);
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
  // Portarias puramente administrativas (ex.: comissão de ética) não viram
  // pauta empresarial apenas por conterem um marcador normativo no título.
  if (/comiss[aã]o de [eé]tica|instala[cç][aã]o de comiss[aã]o de [eé]tica/i.test(texto)) {
    return achado[0];
  }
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
export function itemForaDoRadar(item, referencia = Date.now(), maxDias = JANELA_MAXIMA_DIAS) {
  const motivo = motivoForaDoEscopo(item.titulo);
  if (motivo) return motivo;
  if (foraDaJanelaTemporal(item, referencia, maxDias)) return 'publicação antiga';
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
  { categoria: 'ISSQN', padrao: /\bissqn\b|imposto sobre servi[cç]os de qualquer natureza/i },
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
  // Categorias territoriais não podem ser inferidas apenas de menções à prefeitura,
  // à Receita Federal ou a uma secretaria; exige-se um ato ou tema fiscal específico.
  { categoria: 'Legislação estadual', padrao: /conv[eê]nio|\bconfaz\b|ajuste sinief/i },
  { categoria: 'Legislação municipal', padrao: /decreto municipal|lei municipal|portaria municipal|resolu[cç][aã]o municipal/i },
  { categoria: 'Legislação federal', padrao: /instru[cç][aã]o normativa|portaria|decreto|lei complementar|medida provis[oó]ria|di[aá]rio oficial|ato conjunto|solu[cç][aã]o de consulta/i },
];

const DICAS_CATEGORIA = {
  'Reforma Tributária':
    'O que observar: se a publicação altera regras de transição, cronograma, classificação tributária ou obrigações de IBS e CBS. Verifique a vigência e a aplicabilidade ao regime e às operações da empresa.',
  IBS:
    'O que observar: se o ato muda regras do IBS, do CGIBS, de classificação tributária, alíquotas ou obrigações acessórias. Avalie o impacto em cadastro, documentos fiscais, créditos e precificação.',
  ISSQN:
    'O que observar: municípios, vigência e requisitos de programas de regularização do ISSQN. Confirme se o débito, a atividade e o cadastro da empresa estão abrangidos pelo ato municipal.',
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

/**
 * Possível impacto empresarial por categoria. É sempre leitura preliminar,
 * sem prometer economia nem afirmar aplicação automática ao caso do leitor.
 */
const IMPACTOS_CATEGORIA = {
  'Reforma Tributária':
    'mudanças no cronograma e nas regras de transição podem exigir revisão de cadastro, documentos fiscais, precificação e sistemas.',
  ISSQN:
    'programas municipais de regularização podem afetar débitos de ISSQN e taxas vinculadas ao cadastro mobiliário, conforme edital, prazo e requisitos.',
  IBS:
    'regras do IBS podem afetar documentos fiscais, créditos, precificação e obrigações acessórias.',
  CBS:
    'regras da CBS podem afetar apuração, créditos, obrigações federais e previsão de caixa.',
  'Split Payment':
    'a segregação no pagamento pode alterar o fluxo de caixa, a conciliação financeira e a previsão de recebimentos.',
  ICMS:
    'a regra estadual pode afetar operações, créditos, benefícios fiscais e obrigações acessórias no estado de atuação.',
  'ICMS-ST':
    'mudanças na substituição tributária podem exigir revisão de cadastro, cálculo por NCM e UF e controle de ressarcimento.',
  DIFAL:
    'vendas interestaduais a consumidor final podem exigir revisão de cálculo, emissão e partilha entre estados.',
  'PIS/COFINS':
    'a apuração, os créditos e o regime de PIS/COFINS podem demandar revisão de rotinas e conciliações.',
  'NF-e':
    'alterações de layout, campos ou prazos exigem testes e ajustes no sistema emissor e no ERP.',
  'NFC-e':
    'mudanças podem afetar PDV, contingência, emissão ao consumidor e integração fiscal do varejo.',
  'NFS-e':
    'mudanças no padrão nacional, campos de IBS/CBS ou prazos podem exigir ajustes no sistema emissor e no ERP.',
  'CT-e':
    'alterações de layout ou regras de emissão podem impactar transportadores, integrações e documentos vinculados.',
  'MDF-e':
    'mudanças de emissão, encerramento ou vinculação de documentos podem exigir revisão da operação logística.',
  SPED:
    'mudanças de leiaute, prazo ou orientação de preenchimento podem afetar fechamento, geração de arquivos e conciliações.',
  EFD:
    'mudanças de leiaute, prazo ou regra podem impactar a geração de arquivos e a conciliação fiscal.',
  'Benefícios fiscais':
    'alterações em incentivos, isenções ou regimes especiais podem afetar preço, crédito e planejamento, conforme requisitos e vigência.',
  'Legislação federal':
    'a publicação pode afetar obrigações federais, rotinas de apuração e documentos fiscais, conforme o alcance do ato.',
  'Legislação estadual':
    'a regra estadual pode afetar operações, créditos e obrigações acessórias no estado de atuação, conforme vigência e abrangência.',
  'Legislação municipal':
    'a regra municipal pode afetar a prestação de serviços, o recolhimento de ISS e obrigações acessórias locais.',
  'Simples Nacional':
    'optantes podem precisar reavaliar enquadramento, DAS, preço e competitividade diante das novas regras.',
  'Importação e exportação':
    'operações internacionais podem exigir revisão de tributos, despacho aduaneiro, drawback ou obrigações de comércio exterior.',
  'Tecnologia e ERP':
    'sistemas, layouts, integrações e prazos de homologação podem exigir testes e ajustes técnicos.',
};

const IMPACTO_GENERICO =
  'o tema pode afetar rotinas fiscais, documentos, sistemas e decisões de preço; avalie a aplicabilidade ao regime e às operações da empresa.';

const REGRAS_SEGMENTOS = [
  { segmento: 'Indústria', padrao: /ind[uú]stria|industrial|f[aá]brica|fabricante|produtor|insumo/ },
  { segmento: 'Comércio', padrao: /com[eé]rcio|comerciante|varejo|varejista|loja|revenda/ },
  { segmento: 'Serviços', padrao: /servi[cç]os|prestador|prestadora|advocacia|escrit[oó]rio|sa[uú]de|educa[cç][aã]o/ },
  { segmento: 'Transporte', padrao: /transport|frete|log[ií]stica|\bct-e\b|\bmdf-e\b|rodovi[aá]rio/ },
  { segmento: 'Importação', padrao: /importa[cç][aã]o|importad|importar|aduaneir/ },
  { segmento: 'Exportação', padrao: /exporta[cç][aã]o|exportad|exportar/ },
  { segmento: 'Simples Nacional', padrao: /simples nacional|das[- ]nacional|optante pelo simples|fator r/ },
  { segmento: 'MEI', padrao: /\bmei\b|microempreendedor/ },
  { segmento: 'Lucro Presumido', padrao: /lucro presumido/ },
  { segmento: 'Lucro Real', padrao: /lucro real/ },
  { segmento: 'Tecnologia/ERP', padrao: /\berp\b|software|sistema|tecnologia|big tech|plataforma digital|\bapi\b|nota fiscal|nfs-e|nf-e|nfc-e/ },
  { segmento: 'Contabilidade', padrao: /contabil|contador|escrit[oó]rio cont[aá]bil/ },
  { segmento: 'Consumidor final', padrao: /consumidor final|cashback|pessoa f[ií]sica|e-commerce|com[eé]rcio eletr[oô]nico/ },
];

/**
 * Sugere públicos afetados por palavras-chave, dentro do vocabulário
 * controlado. É uma sugestão automática, revisável pela IA e pela curadoria.
 */
export function sugerirSegmentos(item, { analise = false } = {}) {
  const texto = chaveTitulo(`${item.titulo ?? ''} ${item.resumoOriginal ?? ''} ${item.categoriaOficial ?? ''}`);
  const encontrados = [];
  for (const regra of REGRAS_SEGMENTOS) {
    if (regra.padrao.test(texto) && !encontrados.includes(regra.segmento)) {
      encontrados.push(regra.segmento);
    }
  }
  if (encontrados.length === 0 && analise) {
    return ['Comércio', 'Serviços'];
  }
  return encontrados.slice(0, 6);
}

function escolherCategoria(item, fonte) {
  const titulo = item.titulo ?? '';
  const corpo = item.resumoOriginal ?? '';
  const categoriaOficial = item.categoriaOficial ?? '';
  let melhor = null;

  for (const regra of REGRAS_CATEGORIA) {
    let pontos = 0;
    if (regra.padrao.test(titulo)) pontos += 3;
    if (regra.padrao.test(categoriaOficial)) pontos += 2;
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
  const textoImpacto = [titulo, corpo].join(' ');

  // Benefício tributário voltado à aquisição pessoal de veículos por público
  // específico: informar sem promovê-lo a prioridade geral do Radar empresarial.
  const beneficioIndividual =
    /pessoa com defici[eê]ncia|transtorno do espectro autista/i.test(textoImpacto) &&
    /aquisi[cç][aã]o de autom[oó]veis|compra de autom[oó]veis/i.test(textoImpacto) &&
    /redu[cç][aã]o a zero das al[ií]quotas|al[ií]quotas? zero/i.test(textoImpacto);
  if (beneficioIndividual) {
    return {
      relevancia: 'Atenção',
      motivo: 'Classificação automática: Atenção. A regra trata de benefício tributário para aquisição pessoal de veículos por público específico; pode interessar a segmentos relacionados, mas não é uma prioridade geral de gestão fiscal empresarial. A classificação é indicativa e não representa urgência legal.',
    };
  }

  // Delegação interna de competência para decidir ou aprovar atos futuros
  // não equivale, por si só, à criação de obrigação para contribuintes.
  const competenciaDelegada =
    /atribui compet[eê]ncias?.{0,180}(?:presidente|diretoria executiva|diretorias?)/i.test(textoImpacto) &&
    /(?:decidir|aprova[cç][aã]o de atos t[eé]cnicos|teor e limites)/i.test(textoImpacto);
  if (competenciaDelegada) {
    return {
      relevancia: 'Atenção',
      motivo: 'Classificação automática: Atenção. A publicação trata de delegação de competência administrativa para decisão ou aprovação de atos; sem impacto empresarial explícito decorrente da própria delegação; não altera, por si só, prazo, cálculo ou obrigação do contribuinte. Acompanhe os atos posteriores que vierem a definir as regras operacionais.',
    };
  }

  const urgentes = [
    { padrao: /entra em vigor (hoje|amanh[ãa]|nesta)|prazo final|último dia|ultimo dia|suspens[ãa]o imediata|revoga[cç][ãa]o imediata|indisponibilidade|fora do ar/i, termo: 'prazo imediato ou indisponibilidade' },
  ];
  for (const regra of urgentes) {
    const achado = titulo.match(regra.padrao);
    if (achado) {
      return {
        relevancia: 'Urgente',
        motivo: 'Classificação automática: Urgente. O título indica "' + achado[0] + '" — tema com potencial efeito imediato na operação. A classificação é indicativa e não representa urgência legal.',
      };
    }
  }

  const decisaoCronograma = titulo.match(
    /homologa(?:ção)? (?:o )?acordo|adia (?:a |o )?(?:reforma|cobrança|implementação|início)|prorroga (?:o )?(?:período de testes|cronograma|início)/i,
  );
  if (decisaoCronograma) {
    return {
      relevancia: 'Relevante',
      motivo: 'Classificação automática: Relevante. A publicação indica decisão que pode alterar o cronograma de cobrança ou implementação; confirme o alcance na fonte oficial. A classificação é indicativa e não representa urgência legal.',
    };
  }

  // Ato oficial só é "Relevante" quando o título ou o resumo demonstram
  // efeito operacional, financeiro ou tributário concreto. A forma do ato,
  // sozinha, permanece em "Atenção".
  const sinaisImpactoDireto = [
    /\bobrigatoriedade\b.{0,90}\b(?:emiss[aã]o|entrega|apresenta[cç][aã]o|escritura[cç][aã]o|declara[cç][aã]o|recolhimento)\b/i,
    /\b(?:emiss[aã]o|entrega|apresenta[cç][aã]o)\b.{0,80}\bdocumentos? fiscais? eletr[oô]nicos?\b/i,
    /\bprazo\b.{0,100}\b(?:retorno|devolu[cç][aã]o|entrega|recolhimento|ades[aã]o|implanta[cç][aã]o|emiss[aã]o)\b/i,
    /\bdata[s]? de in[ií]cio da obrigatoriedade\b/i,
    /\bexig[eê]ncia de emiss[aã]o de documento fiscal\b.{0,120}\bproduzir[aã]o efeitos a partir\b/i,
    /\bal[ií]quota\b|\bbase de c[aá]lculo\b/i,
    /\b(?:aloca[cç][aã]o|apropria[cç][aã]o|veda[cç][aã]o|aproveitamento|compensa[cç][aã]o|transfer[eê]ncia)\b.{0,90}\bcr[eé]ditos?\b|\bcr[eé]ditos?.{0,90}\b(?:da|de|do)\s*(?:cbs|ibs)\b/i,
    /\bsuspens[aã]o\b.{0,80}\b(?:pagamento|cbs|ibs)\b|\bposterga[cç][aã]o do pagamento\b/i,
    /\bregime transit[oó]rio de recolhimento\b|\brecolhimento\b.{0,50}\b(?:cbs|ibs)\b/i,
    /\bfator(?:es)? de redu[cç][aã]o\b|\bmargens? presumidas?\b|\bvalor de mercado como base de c[aá]lculo\b/i,
    /\batualiza[cç][aã]o monet[aá]ria\b.{0,80}\bvalores?\b/i,
    /\brec[aá]lcul[oa]\b|\bredutor de ajuste\b/i,
    /\bn[aã]o incid[eê]ncia\b.{0,80}\b(?:cbs|ibs|tribut[aá]ria?)\b/i,
    /\b(?:drawback|reporto)\b/i,
    /\bprograma nacional de conformidade tribut[aá]ria\b|\bconformidade tribut[aá]ria\b/i,
    /\btransa[cç][aã]o por ades[aã]o\b|\bregulariza[cç][aã]o de d[eé]bitos\b|\bregularizar d[ií]vidas\b|\bredu[cç][aã]o de 100% das multas\b/i,
    /\bcronograma\b.{0,70}\b(?:emiss[aã]o|implanta[cç][aã]o|obriga[cç][aã]o)\b/i,
  ];
  const impactoDireto = sinaisImpactoDireto
    .map((padrao) => textoImpacto.match(padrao))
    .find(Boolean);
  if (impactoDireto) {
    return {
      relevancia: 'Relevante',
      motivo: 'Classificação automática: Relevante. Foi identificado sinal de impacto empresarial ("' + impactoDireto[0].trim() + '"). Confira a obrigação, a vigência e a aplicabilidade na fonte oficial. A classificação é indicativa e não representa urgência legal.',
    };
  }

  const atencao = [
    { padrao: /consulta p[uú]blica|ambiente de testes|homologa[cç][aã]o|release/i, termo: 'consulta pública, testes ou homologação' },
    { padrao: /nota t[eé]cnica|ato conjunto|ato t[eé]cnico|instru[cç][aã]o normativa|resolu[cç][aã]o|portaria|decreto|lei complementar|medida provis[oó]ria|conv[eê]nio/i, termo: 'ato normativo sem impacto empresarial explícito no título ou resumo' },
    { padrao: /prazo|agenda|evento|webinar|orienta[cç][aã]o|manual|atualiza|disponibiliz|treinamento|esclarecimento/i, termo: 'prazo, orientação ou atualização operacional' },
  ];
  for (const regra of atencao) {
    const achado = titulo.match(regra.padrao);
    if (achado) {
      return {
        relevancia: 'Atenção',
        motivo: 'Classificação automática: Atenção. O título menciona "' + achado[0] + '", termo associado a ' + regra.termo + '. A classificação é indicativa e não representa urgência legal.',
      };
    }
  }

  if (/entra em vigor|prazo|al[ií]quota|cr[eé]dito|base de c[aá]lculo|redu[cç][aã]o|suspens[aã]o|atualiza[cç][aã]o monet[aá]ria/i.test(corpo)) {
    return {
      relevancia: 'Atenção',
      motivo: 'Classificação automática: Atenção. O resumo oficial menciona prazo, vigência, alíquota, crédito ou alteração operacional sem demonstrar, por si só, uma nova obrigação empresarial. A classificação é indicativa e não representa urgência legal.',
    };
  }

  return {
    relevancia: 'Informativo',
    motivo: 'Classificação automática: Informativo. Não foram identificados, no título ou no resumo disponível, sinais suficientes de impacto operacional direto. A classificação é indicativa e não representa urgência legal.',
  };
}

export function classificarItem(item, fonte) {
  const naturezaFonte = fonte.naturezaFonte ?? 'oficial';
  const ehAnalise = naturezaFonte !== 'oficial';
  const ehJornalistica = naturezaFonte === 'analise_jornalistica';
  const rotuloAnalise = ehJornalistica ? 'Análise jornalística' : 'Análise jurídica';
  const tipoAnalise = ehJornalistica ? 'jornalístico' : 'jurídico';
  const categoria = escolherCategoria(item, fonte);
  let { relevancia, motivo } = escolherRelevancia(item);

  // Análise jornalística/jurídica não deve soar como alerta urgente oficial.
  if (ehAnalise && relevancia === 'Urgente') {
    relevancia = 'Relevante';
    motivo = `${motivo} Em conteúdo complementar, o Radar não usa a classificação urgente de forma automática; confirme o prazo na fonte oficial.`;
  }

  const resumoOriginal = truncar(item.resumoOriginal ?? '', 600);
  const dica = DICAS_CATEGORIA[categoria] ?? DICA_GENERICA;
  const impacto = IMPACTOS_CATEGORIA[categoria] ?? IMPACTO_GENERICO;
  const quemAfetado = sugerirSegmentos(item, { analise: ehAnalise });
  const dataNota = item.publicadoEm
    ? 'data indicada na fonte'
    : 'data não informada pela fonte';

  if (ehAnalise) {
    // Resumo automático de análise gerado por regras: não reproduz o corpo
    // nem copia a sinopse do veículo e nunca se apresenta como análise da WLF.
    const resumo = truncar(
      `${rotuloAnalise} da ${fonte.nome} sobre "${item.titulo}". Resumo automático gerado por regras a partir do título e da sinopse do feed; não é texto do veículo nem análise da WLF. O conteúdo é camada complementar, nunca confirmação oficial. Consulte a íntegra no link original e confirme a norma ou decisão em fonte oficial.`,
      640,
    );

    const analiseWlf = [
      dica,
      `A ${fonte.nome} publicou este conteúdo em ${dataNota}. Trata-se de conteúdo ${tipoAnalise} complementar, não de ato oficial nem de confirmação de obrigação tributária; o texto pode refletir a perspectiva do veículo e do autor.`,
      'Leitura gerada automaticamente pela WLF. Não é parecer nem orientação fiscal para caso concreto.',
    ].join(' ');

    return {
      categoria,
      relevancia,
      motivoRelevancia: motivo,
      resumo,
      analiseWlf,
      origemResumo: 'automatico',
      naturezaFonte,
      quemAfetado,
      oQueInforma: `A publicação da ${fonte.nome} informa o tema "${item.titulo}" e apresenta conteúdo ${tipoAnalise} sobre ${categoria.toLowerCase()}.`,
      interpretacaoAnalise: `${dica} O conteúdo é interpretativo, de caráter ${tipoAnalise}, e não substitui a leitura da norma, do ato ou da decisão comentada.`,
      impactoEmpresarial: `Possível impacto empresarial, a avaliar no contexto da empresa: ${impacto}`,
      confirmacaoOficial:
        `A ${fonte.nome} é ${ehJornalistica ? 'fonte jornalística complementar' : 'fonte de análise jurídica complementar'} e não confirma obrigação tributária por si só. Confirme a norma, o ato ou a decisão citada na fonte oficial competente (como Diário Oficial, portal do órgão ou tribunal) antes de qualquer decisão.`,
    };
  }

  const resumo = resumoOriginal.length >= 60
    ? `Resumo automático a partir do texto oficial: ${truncar(resumoOriginal, 460)}`
    : `Publicação oficial de ${fonte.orgao} intitulada "${item.titulo}". O conteúdo completo está disponível no link original. Este resumo foi montado automaticamente a partir do conteúdo coletado.`;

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
    naturezaFonte,
    quemAfetado,
    oQueInforma: `A fonte informa, em síntese: ${truncar(resumoOriginal || item.titulo, 480)}`,
    interpretacaoAnalise: `${dica} Interpretação preliminar gerada automaticamente; confirme a leitura na fonte oficial.`,
    impactoEmpresarial: `Possível impacto empresarial, a avaliar no contexto da empresa: ${impacto}`,
    confirmacaoOficial:
      'Antes de qualquer decisão, confirme na fonte oficial a íntegra, a vigência, a abrangência, as exceções e eventuais regulamentações aplicáveis.',
  };
}
