import { XMLParser } from 'fast-xml-parser';
// O XMLValidator do fast-xml-parser foi depreciado em favor deste pacote
// (tipos locais da v5.12.1); o SyntaxValidator lança em XML malformado.
import { SyntaxValidator } from 'fast-xml-validator';

export const LIMITE_XML_NFE_CARACTERES = 1_000_000;
export const LIMITE_GRUPOS_TRIBUTARIOS_NFE = 30;
/** Teto de itens (det) por NF-e: o leiaute admite nItem de 1 a 990. */
export const LIMITE_ITENS_NFE = 990;

export type GrupoTributarioNFe = {
  ncm: string | null;
  cest: string | null;
  cfop: string | null;
  origem: string | null;
  cstIcms: string | null;
  csosn: string | null;
  aliquotaIcms: number | null;
  cstPis: string | null;
  cstCofins: string | null;
  cstIpi: string | null;
  cstIbsCbs: string | null;
  cClassTrib: string | null;
  aliquotaIbsUf: number | null;
  aliquotaIbsMunicipio: number | null;
  aliquotaCbs: number | null;
  quantidadeItens: number;
  valorProdutos: number;
  baseIcms: number;
  valorIcms: number;
  baseIcmsSt: number;
  valorIcmsSt: number;
  valorIpi: number;
  valorPis: number;
  valorCofins: number;
  baseIbsCbs: number;
  valorIbsUf: number;
  valorIbsMunicipio: number;
  valorCbs: number;
};

export type DocumentoNFeIA = {
  tipo: 'NFE_XML';
  versao: 1;
  modelo: '55';
  emissao: string | null;
  finalidade: string | null;
  tipoOperacao: 'entrada' | 'saida' | 'indefinida';
  ufOrigem: string | null;
  ufDestino: string | null;
  regimeEmitente: string | null;
  indicadorIEdestinatario: string | null;
  quantidadeItens: number;
  gruposTributarios: GrupoTributarioNFe[];
  gruposTributariosOmitidos: number;
  valorProdutosGruposOmitidos: number;
  totais: {
    valorProdutos: number | null;
    valorFrete: number | null;
    valorDesconto: number | null;
    valorIcms: number | null;
    valorIcmsSt: number | null;
    valorIpi: number | null;
    valorPis: number | null;
    valorCofins: number | null;
    valorDocumento: number | null;
  };
  alertas: string[];
};

type Registro = Record<string, unknown>;

function registro(valor: unknown): Registro | null {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor)
    ? valor as Registro
    : null;
}

function filho(no: unknown, nome: string): unknown {
  const objeto = registro(no);
  if (!objeto) return undefined;
  const chave = Object.keys(objeto).find((item) => item.split(':').pop()?.toLowerCase() === nome.toLowerCase());
  return chave ? objeto[chave] : undefined;
}

function buscarNo(no: unknown, nome: string, profundidade = 0): unknown {
  if (profundidade > 18) return undefined;
  const objeto = registro(no);
  if (!objeto) {
    if (Array.isArray(no)) {
      for (const item of no) {
        const encontrado = buscarNo(item, nome, profundidade + 1);
        if (encontrado !== undefined) return encontrado;
      }
    }
    return undefined;
  }
  for (const [chave, valor] of Object.entries(objeto)) {
    if (chave.split(':').pop()?.toLowerCase() === nome.toLowerCase()) return valor;
  }
  for (const valor of Object.values(objeto)) {
    const encontrado = buscarNo(valor, nome, profundidade + 1);
    if (encontrado !== undefined) return encontrado;
  }
  return undefined;
}

function texto(valor: unknown, limite = 100): string | null {
  if (typeof valor !== 'string' && typeof valor !== 'number') return null;
  const limpo = String(valor).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!limpo || limpo.length > limite || /https?:\/\/|<[^>]+>/i.test(limpo)) return null;
  return limpo;
}

function numero(valor: unknown): number | null {
  const bruto = texto(valor, 40);
  if (!bruto) return null;
  const convertido = Number(bruto);
  if (!Number.isFinite(convertido) || convertido < 0 || convertido > 1_000_000_000_000) return null;
  return Math.round((convertido + Number.EPSILON) * 100) / 100;
}

function percentual(valor: unknown): number | null {
  const bruto = texto(valor, 40);
  if (!bruto) return null;
  const convertido = Number(bruto);
  if (!Number.isFinite(convertido) || convertido < 0 || convertido > 100) return null;
  return Math.round((convertido + Number.EPSILON) * 1_000_000) / 1_000_000;
}

function arrayDe(valor: unknown): unknown[] {
  if (valor === undefined || valor === null) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function primeiroObjeto(container: unknown): Registro | null {
  const objeto = registro(container);
  if (!objeto) return registro(container);
  for (const valor of Object.values(objeto)) {
    const candidato = registro(valor);
    if (candidato) return candidato;
  }
  return objeto;
}

function campoTexto(no: unknown, chave: string, limite = 100): string | null {
  return texto(filho(no, chave), limite);
}

function campoNumero(no: unknown, chave: string): number | null {
  return numero(filho(no, chave));
}

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function grupoInicial(): GrupoTributarioNFe {
  return {
    ncm: null, cest: null, cfop: null, origem: null,
    cstIcms: null, csosn: null, aliquotaIcms: null,
    cstPis: null, cstCofins: null, cstIpi: null,
    cstIbsCbs: null, cClassTrib: null,
    aliquotaIbsUf: null, aliquotaIbsMunicipio: null, aliquotaCbs: null,
    quantidadeItens: 0, valorProdutos: 0, baseIcms: 0, valorIcms: 0,
    baseIcmsSt: 0, valorIcmsSt: 0, valorIpi: 0, valorPis: 0,
    valorCofins: 0, baseIbsCbs: 0, valorIbsUf: 0,
    valorIbsMunicipio: 0, valorCbs: 0,
  };
}

/**
 * Lê uma NF-e modelo 55 no navegador, extrai somente dados tributários
 * e não inclui CNPJ/CPF, nomes, endereço, chave de acesso ou identificadores.
 * O XML original nunca é retornado nem armazenado por esta função.
 */
export function extrairResumoNFe(xml: string): DocumentoNFeIA {
  if (typeof xml !== 'string' || xml.trim().length < 20) {
    throw new Error('Selecione um XML de NF-e válido.');
  }
  if (xml.length > LIMITE_XML_NFE_CARACTERES) {
    throw new Error('O XML ultrapassa o limite de 1 MB para leitura no navegador.');
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new Error('O XML contém declarações DTD/ENTITY não permitidas.');
  }
  // Teto de itens antes do parse: evita gastar CPU/memória com XML abusivo.
  const totalDet = (xml.match(/<(?:[A-Za-z_][\w.-]*:)?det[\s>]/g) ?? []).length;
  if (totalDet > LIMITE_ITENS_NFE) {
    throw new Error('A NF-e ultrapassa o limite de ' + LIMITE_ITENS_NFE + ' itens para leitura no navegador.');
  }

  try {
    SyntaxValidator.validate(xml, { allowBooleanAttributes: false });
  } catch {
    throw new Error('O arquivo não contém um XML bem-formado. Verifique o arquivo exportado pelo sistema emissor.');
  }

  let estrutura: unknown;
  try {
    const parser = new XMLParser({
      ignoreAttributes: true,
      removeNSPrefix: true,
      parseTagValue: false,
      trimValues: true,
      allowBooleanAttributes: false,
      processEntities: false,
    });
    estrutura = parser.parse(xml);
  } catch {
    throw new Error('Não foi possível interpretar a estrutura do XML.');
  }

  const informacao = buscarNo(estrutura, 'infNFe');
  if (!registro(informacao)) {
    throw new Error('O XML não contém o grupo infNFe de uma NF-e.');
  }

  const ide = filho(informacao, 'ide');
  const emitente = filho(informacao, 'emit');
  const destinatario = filho(informacao, 'dest');
  const total = filho(informacao, 'total');
  const totaisIcms = filho(total, 'ICMSTot');
  const itensBrutos = arrayDe(filho(informacao, 'det'));
  if (itensBrutos.length > LIMITE_ITENS_NFE) {
    throw new Error('A NF-e ultrapassa o limite de ' + LIMITE_ITENS_NFE + ' itens para leitura no navegador.');
  }

  if (!registro(ide) || !registro(emitente) || !registro(destinatario)
    || !registro(totaisIcms) || itensBrutos.length === 0) {
    throw new Error('A NF-e está incompleta: faltam dados de identificação fiscal, participantes, itens ou totais.');
  }

  const modelo = campoTexto(ide, 'mod', 2);
  if (modelo !== '55') {
    throw new Error(modelo === '65'
      ? 'O arquivo é uma NFC-e modelo 65. Nesta versão, a ferramenta analisa NF-e modelo 55.'
      : 'O XML não é uma NF-e modelo 55.');
  }

  const grupos = new Map<string, GrupoTributarioNFe>();
  const contagemSemNcm = { valor: 0 };
  const contagemSemCfop = { valor: 0 };
  const contagemSemIcms = { valor: 0 };
  let somaProdutosItens = 0;

  for (const itemBruto of itensBrutos) {
    const item = registro(itemBruto);
    if (!item) continue;
    const produto = filho(item, 'prod');
    const imposto = filho(item, 'imposto');
    if (!registro(produto)) continue;

    const icms = primeiroObjeto(filho(imposto, 'ICMS'));
    const pis = primeiroObjeto(filho(imposto, 'PIS'));
    const cofins = primeiroObjeto(filho(imposto, 'COFINS'));
    const ipiContainer = filho(imposto, 'IPI');
    const ipi = primeiroObjeto(filho(ipiContainer, 'IPITrib'))
      ?? primeiroObjeto(filho(ipiContainer, 'IPINT'))
      ?? primeiroObjeto(ipiContainer);
    const ibsCbs = filho(imposto, 'IBSCBS');
    const grupoIbsCbs = filho(ibsCbs, 'gIBSCBS');
    const ibsUf = filho(grupoIbsCbs, 'gIBSUF');
    const ibsMunicipio = filho(grupoIbsCbs, 'gIBSMun');
    const cbs = filho(grupoIbsCbs, 'gCBS');

    const detalheIcms = icms;
    const detalhePis = pis;
    const detalheCofins = cofins;
    const detalheIpi = ipi;
    const valorItem = campoNumero(produto, 'vProd') ?? 0;
    const ncm = campoTexto(produto, 'NCM', 8);
    const cest = campoTexto(produto, 'CEST', 7);
    const cfop = campoTexto(produto, 'CFOP', 4);
    const origem = detalheIcms ? campoTexto(detalheIcms, 'orig', 2) : null;
    const cstIcms = detalheIcms ? campoTexto(detalheIcms, 'CST', 3) : null;
    const csosn = detalheIcms ? campoTexto(detalheIcms, 'CSOSN', 3) : null;
    const aliquotaIcms = detalheIcms ? percentual(filho(detalheIcms, 'pICMS')) : null;
    const cstPis = detalhePis ? campoTexto(detalhePis, 'CST', 2) : null;
    const cstCofins = detalheCofins ? campoTexto(detalheCofins, 'CST', 2) : null;
    const cstIpi = detalheIpi ? campoTexto(detalheIpi, 'CST', 2) : null;
    const cstIbsCbs = campoTexto(ibsCbs, 'CST', 3);
    const cClassTrib = campoTexto(ibsCbs, 'cClassTrib', 6);
    const aliquotaIbsUf = percentual(filho(ibsUf, 'pIBSUF'));
    const aliquotaIbsMunicipio = percentual(filho(ibsMunicipio, 'pIBSMun'));
    const aliquotaCbs = percentual(filho(cbs, 'pCBS'));

    if (!ncm) contagemSemNcm.valor += 1;
    if (!cfop) contagemSemCfop.valor += 1;
    if (!icms) contagemSemIcms.valor += 1;
    somaProdutosItens += valorItem;

    const grupo = grupoInicial();
    Object.assign(grupo, {
      ncm, cest, cfop, origem, cstIcms, csosn, aliquotaIcms,
      cstPis, cstCofins, cstIpi, cstIbsCbs, cClassTrib,
      aliquotaIbsUf, aliquotaIbsMunicipio, aliquotaCbs,
      quantidadeItens: 1,
      valorProdutos: valorItem,
      baseIcms: campoNumero(detalheIcms, 'vBC') ?? 0,
      valorIcms: campoNumero(detalheIcms, 'vICMS') ?? 0,
      baseIcmsSt: campoNumero(detalheIcms, 'vBCST') ?? 0,
      valorIcmsSt: campoNumero(detalheIcms, 'vICMSST') ?? 0,
      valorIpi: campoNumero(detalheIpi, 'vIPI') ?? 0,
      valorPis: campoNumero(detalhePis, 'vPIS') ?? 0,
      valorCofins: campoNumero(detalheCofins, 'vCOFINS') ?? 0,
      baseIbsCbs: campoNumero(grupoIbsCbs, 'vBC') ?? 0,
      valorIbsUf: campoNumero(ibsUf, 'vIBSUF') ?? 0,
      valorIbsMunicipio: campoNumero(ibsMunicipio, 'vIBSMun') ?? 0,
      valorCbs: campoNumero(cbs, 'vCBS') ?? 0,
    });

    const assinatura = [
      grupo.ncm, grupo.cest, grupo.cfop, grupo.origem,
      grupo.cstIcms, grupo.csosn, grupo.aliquotaIcms,
      grupo.cstPis, grupo.cstCofins, grupo.cstIpi,
      grupo.cstIbsCbs, grupo.cClassTrib,
      grupo.aliquotaIbsUf, grupo.aliquotaIbsMunicipio, grupo.aliquotaCbs,
    ].join('|');

    const existente = grupos.get(assinatura);
    if (!existente) {
      grupos.set(assinatura, grupo);
    } else {
      existente.quantidadeItens += 1;
      const camposSomaveis: Array<keyof GrupoTributarioNFe> = [
        'valorProdutos', 'baseIcms', 'valorIcms', 'baseIcmsSt', 'valorIcmsSt',
        'valorIpi', 'valorPis', 'valorCofins', 'baseIbsCbs', 'valorIbsUf',
        'valorIbsMunicipio', 'valorCbs',
      ];
      for (const campo of camposSomaveis) {
        const valorAtual = existente[campo];
        const valorNovo = grupo[campo];
        if (typeof valorAtual === 'number' && typeof valorNovo === 'number') {
          const agregado = existente as unknown as Record<string, number>;
          agregado[campo] = arredondar(valorAtual + valorNovo);
        }
      }
    }
  }

  const todosGrupos = [...grupos.values()].sort((a, b) => b.valorProdutos - a.valorProdutos);
  const gruposTributarios = todosGrupos.slice(0, LIMITE_GRUPOS_TRIBUTARIOS_NFE);
  const gruposTributariosOmitidos = Math.max(0, todosGrupos.length - gruposTributarios.length);
  const valorProdutosGruposOmitidos = arredondar(
    todosGrupos.slice(LIMITE_GRUPOS_TRIBUTARIOS_NFE)
      .reduce((soma, grupo) => soma + grupo.valorProdutos, 0),
  );

  const totalProdutos = campoNumero(totaisIcms, 'vProd');
  const diferencaProdutos = totalProdutos === null
    ? null
    : arredondar(Math.abs(somaProdutosItens - totalProdutos));
  const alertas: string[] = [];
  if (diferencaProdutos !== null && diferencaProdutos > 0.02) {
    alertas.push('A soma dos valores dos itens difere do total de produtos informado no grupo ICMSTot. Confira arredondamentos, itens e o XML de origem.');
  }
  if (contagemSemNcm.valor > 0) {
    alertas.push(contagemSemNcm.valor + ' item(ns) sem NCM identificado no XML.');
  }
  if (contagemSemCfop.valor > 0) {
    alertas.push(contagemSemCfop.valor + ' item(ns) sem CFOP identificado no XML.');
  }
  if (contagemSemIcms.valor > 0) {
    alertas.push(contagemSemIcms.valor + ' item(ns) sem grupo ICMS reconhecido pelo leitor. Isso não comprova irregularidade tributária.');
  }
  if (gruposTributariosOmitidos > 0) {
    alertas.push('O XML possui ' + todosGrupos.length + ' combinações tributárias distintas. Foram incluídos os ' + gruposTributarios.length + ' grupos de maior valor; os demais somam R$ ' + valorProdutosGruposOmitidos.toFixed(2) + '. A análise por grupo será parcial.');
  }
  alertas.push('Este leitor não valida a assinatura digital, o protocolo de autorização, o schema oficial completo nem o status da NF-e na SEFAZ.');
  alertas.push('Leitura estrutural do XML: não equivale à validação fiscal da NF-e nem à confirmação de incidência, crédito ou classificação tributária.');

  const emissaoBruta = campoTexto(ide, 'dhEmi', 40) ?? campoTexto(ide, 'dEmi', 40);
  const emissao = emissaoBruta ? emissaoBruta.slice(0, 10) : null;
  const tipoNf = campoTexto(ide, 'tpNF', 1);
  const tipoOperacao = tipoNf === '0' ? 'entrada' : tipoNf === '1' ? 'saida' : 'indefinida';
  const finalidadeCodigo = campoTexto(ide, 'finNFe', 1);
  const finalidades: Record<string, string> = {
    '1': 'normal', '2': 'complementar', '3': 'ajuste', '4': 'devolucao',
  };
  const finalidade = finalidadeCodigo ? (finalidades[finalidadeCodigo] ?? 'nao_identificada') : null;
  const ufOrigem = campoTexto(filho(emitente, 'enderEmit'), 'UF', 2)?.toUpperCase() ?? null;
  const ufDestino = campoTexto(filho(destinatario, 'enderDest'), 'UF', 2)?.toUpperCase() ?? null;
  const regimeEmitente = campoTexto(emitente, 'CRT', 1);
  const indicadorIEdestinatario = campoTexto(destinatario, 'indIEDest', 1);

  return {
    tipo: 'NFE_XML',
    versao: 1,
    modelo: '55',
    emissao,
    // natOp (natureza da operação) é texto livre do emitente e podia conter
    // nomes, CPF/CNPJ ou e-mail; não integra o resumo estruturado nem o payload.
    finalidade,
    tipoOperacao,
    ufOrigem,
    ufDestino,
    regimeEmitente,
    indicadorIEdestinatario,
    quantidadeItens: itensBrutos.length,
    gruposTributarios,
    gruposTributariosOmitidos,
    valorProdutosGruposOmitidos,
    totais: {
      valorProdutos: totalProdutos,
      valorFrete: campoNumero(totaisIcms, 'vFrete'),
      valorDesconto: campoNumero(totaisIcms, 'vDesc'),
      valorIcms: campoNumero(totaisIcms, 'vICMS'),
      valorIcmsSt: campoNumero(totaisIcms, 'vST'),
      valorIpi: campoNumero(totaisIcms, 'vIPI'),
      valorPis: campoNumero(totaisIcms, 'vPIS'),
      valorCofins: campoNumero(totaisIcms, 'vCOFINS'),
      valorDocumento: campoNumero(totaisIcms, 'vNF'),
    },
    alertas,
  };
}
