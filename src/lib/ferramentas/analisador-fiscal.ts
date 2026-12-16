/**
 * WLF — Analisador fiscal local de XML e CSV.
 *
 * Lê o conteúdo em memória, não altera o arquivo original e não faz nenhuma
 * requisição de rede. Os achados são estruturais (presença e formato de campos)
 * e não confirmam obrigação, classificação fiscal, crédito ou imposto devido.
 *
 * Revisão editorial: 16/12/2026.
 */

export const LIMITE_BYTES_ANALISE = 2 * 1024 * 1024;
export const LIMITE_LINHAS_CSV = 5000;
export const LIMITE_ARQUIVOS_ANALISE = 10;
export const CHAVE_ANALISADOR_FISCAL = 'wlf-analisador-fiscal-v1';
export const VERSAO_RESUMO_ANALISE = 1;

export type TipoArquivoAnalisado = 'xml-nfe' | 'xml-nfse' | 'csv' | 'desconhecido';
export type SeveridadeAchado = 'alta' | 'media' | 'baixa' | 'info';

export type AchadoAnalise = {
  codigo: string;
  severidade: SeveridadeAchado;
  titulo: string;
  descricao: string;
  evidencia: string;
};

export type ResultadoAnaliseArquivo = {
  nomeArquivo: string;
  tipo: TipoArquivoAnalisado;
  tamanhoBytes: number;
  itensAnalisados: number;
  resumo: {
    chave?: string;
    numero?: string;
    emitente?: string;
    valorTotal?: string;
    linhas?: number;
    colunasReconhecidas?: string[];
  };
  achados: AchadoAnalise[];
  avisos: string[];
};

export type ResumoAnaliseSalvo = {
  versao: 1;
  geradoEm: string;
  arquivos: number;
  achados: number;
  altos: number;
  medios: number;
  baixos: number;
  codigos: string[];
};

export const ROTULOS_SEVERIDADE: Record<SeveridadeAchado, string> = {
  alta: 'Atenção alta',
  media: 'Atenção média',
  baixa: 'Atenção baixa',
  info: 'Informativo',
};

export const DESCRICAO_CODIGOS_ACHADO: Record<string, string> = {
  ARQUIVO_MUITO_GRANDE: 'Arquivo acima do limite local de 2 MB; não foi analisado.',
  ARQUIVO_VAZIO: 'Arquivo vazio ou sem conteúdo legível.',
  XML_NAO_SUPORTADO: 'XML com declaração DOCTYPE/ENTITY não suportada; leitura recusada por segurança.',
  XML_NAO_RECONHECIDO: 'XML lido, mas não reconhecido como NF-e ou NFS-e.',
  CHAVE_ACESSO_AUSENTE_OU_INVALIDA: 'Chave de acesso da NF-e ausente ou fora do padrão de 44 dígitos.',
  SEM_ITENS: 'Nenhum bloco de item (det) localizado no XML de NF-e.',
  NCM_AUSENTE_OU_INVALIDO: 'Itens sem NCM ou com NCM fora do formato de 8 dígitos.',
  CFOP_AUSENTE_OU_INVALIDO: 'Itens sem CFOP ou com CFOP fora do formato de 4 dígitos.',
  CST_AUSENTE: 'Itens sem campo CST ou CSOSN localizado.',
  CCLASSTRIB_NAO_LOCALIZADO: 'Campo cClassTrib não localizado em itens do XML; confira o leiaute aplicável.',
  GRUPO_IBSCBS_AUSENTE: 'Grupo de destaque de IBS/CBS não localizado no XML; confira o leiaute do período.',
  GRUPO_IBSCBS_LOCALIZADO: 'Grupo de destaque de IBS/CBS localizado no XML.',
  XML_NFSE_RECONHECIDO: 'Estrutura básica de XML de NFS-e reconhecida.',
  EMITENTE_NAO_LOCALIZADO: 'Bloco de emitente não localizado no XML.',
  VALOR_NAO_LOCALIZADO: 'Valor total do serviço não localizado no XML de NFS-e.',
  CSV_NAO_RECONHECIDO: 'CSV lido, mas sem cabeçalho ou colunas fiscais reconhecidas.',
  CSV_SEM_LINHAS: 'CSV com cabeçalho reconhecido, mas sem linhas de dados.',
  CSV_LIMITE_LINHAS: 'CSV acima de 5.000 linhas; apenas as primeiras linhas foram analisadas.',
  CSV_COLUNA_NCM_AUSENTE: 'Nenhuma coluna de NCM reconhecida no CSV; formato não conferido.',
  CSV_NCM_AUSENTE_OU_INVALIDO: 'Linhas do CSV com NCM vazio ou fora do formato de 8 dígitos.',
  CSV_COLUNA_CCLASSTRIB_AUSENTE: 'Nenhuma coluna de cClassTrib reconhecida no CSV.',
  CSV_CCLASSTRIB_AUSENTE: 'Linhas do CSV com cClassTrib vazio ou em formato não numérico.',
  CSV_CST_AUSENTE: 'Linhas do CSV com CST/CSOSN vazio.',
  CSV_COLUNA_CST_AUSENTE: 'Nenhuma coluna de CST/CSOSN reconhecida no CSV.',
  CSV_CFOP_INVALIDO: 'Linhas do CSV com CFOP fora do formato de 4 dígitos.',
  ARQUIVO_NAO_RECONHECIDO: 'Formato não reconhecido. Envie XML de NF-e/NFS-e ou CSV com cabeçalho.',
};

const ORDEM_SEVERIDADE: Record<SeveridadeAchado, number> = {
  alta: 0,
  media: 1,
  baixa: 2,
  info: 3,
};

function ordenarAchados(achados: AchadoAnalise[]): AchadoAnalise[] {
  return achados
    .map((achado, indice) => ({ achado, indice }))
    .sort((a, b) => {
      const diferenca = ORDEM_SEVERIDADE[a.achado.severidade] - ORDEM_SEVERIDADE[b.achado.severidade];
      return diferenca !== 0 ? diferenca : a.indice - b.indice;
    })
    .map((item) => item.achado);
}

function limparNomeArquivo(nome: string): string {
  const base = (nome || 'arquivo')
    .replace(/\\/g, '/')
    .split('/')
    .pop() ?? 'arquivo';
  // Remove caracteres de controle e limita o tamanho para exibição.
  return base.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 140) || 'arquivo';
}

function limparEvidencia(texto: string, max = 140): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  return `${limpo.slice(0, max - 1)}…`;
}

function tagInterna(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const encontrado = xml.match(regex);
  return encontrado?.[1]?.trim();
}

function textoTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)<\\/${tag}>`, 'i');
  const encontrado = xml.match(regex);
  const valor = encontrado?.[1]?.trim();
  return valor ? valor : undefined;
}

function baseResultado(
  nomeArquivo: string,
  tipo: TipoArquivoAnalisado,
  tamanhoBytes: number,
): ResultadoAnaliseArquivo {
  return {
    nomeArquivo: limparNomeArquivo(nomeArquivo),
    tipo,
    tamanhoBytes,
    itensAnalisados: 0,
    resumo: {},
    achados: [],
    avisos: ['Análise estrutural local em memória. O arquivo original não foi alterado nem enviado.'],
  };
}

function formatarAmostras(itens: string[]): string {
  return itens.slice(0, 3).join('; ');
}

function analisarXmlNfe(
  nomeArquivo: string,
  xml: string,
  tamanhoBytes: number,
): ResultadoAnaliseArquivo {
  const resultado = baseResultado(nomeArquivo, 'xml-nfe', tamanhoBytes);
  const achados = resultado.achados;

  const chaveDireta = textoTag(xml, 'chNFe');
  const chaveAtributo = xml.match(/\bId=["']NFe(\d{44})["']/i)?.[1];
  const chave = chaveDireta ?? chaveAtributo;
  if (chave && /^\d{44}$/.test(chave)) {
    resultado.resumo.chave = chave;
  } else {
    achados.push({
      codigo: 'CHAVE_ACESSO_AUSENTE_OU_INVALIDA',
      severidade: 'media',
      titulo: 'Chave de acesso não confirmada',
      descricao:
        'Não foi localizada uma chave de acesso com 44 dígitos. Confira se o XML está completo e se o leiaute é o esperado.',
      evidencia: chave ? `Valor encontrado: "${limparEvidencia(chave, 60)}"` : 'Tag chNFe ou atributo Id da NF-e ausente.',
    });
  }

  const numero = textoTag(xml, 'nNF');
  if (numero) resultado.resumo.numero = numero;

  const emitenteBloco = tagInterna(xml, 'emit');
  const emitente = emitenteBloco ? textoTag(emitenteBloco, 'xNome') : undefined;
  if (emitente) resultado.resumo.emitente = limparEvidencia(emitente, 100);

  const totais = tagInterna(xml, 'ICMSTot');
  const valorTotal = totais ? textoTag(totais, 'vNF') : undefined;
  if (valorTotal) resultado.resumo.valorTotal = valorTotal;

  const itens = Array.from(xml.matchAll(/<det\b[^>]*>([\s\S]*?)<\/det>/gi)).map((m) => m[1] ?? '');
  resultado.itensAnalisados = itens.length;

  if (itens.length === 0) {
    achados.push({
      codigo: 'SEM_ITENS',
      severidade: 'alta',
      titulo: 'Nenhum item localizado',
      descricao:
        'Não foi possível localizar blocos de item (det) no XML. O arquivo pode estar truncado ou não ser uma NF-e completa.',
      evidencia: 'Nenhuma ocorrência de <det>…</det> no conteúdo analisado.',
    });
  }

  const ncmFalhas: string[] = [];
  const cfopFalhas: string[] = [];
  const cstFalhas: string[] = [];
  const cclassFalhas: string[] = [];
  let itensComGrupoIbsCbs = 0;

  itens.forEach((bloco, indice) => {
    const numeroItem = indice + 1;
    const prod = tagInterna(bloco, 'prod') ?? bloco;
    const ncmBruto = textoTag(prod, 'NCM') ?? '';
    const ncmDigitos = ncmBruto.replace(/\D/g, '');
    if (ncmDigitos.length !== 8) {
      ncmFalhas.push(`item ${numeroItem} (NCM "${limparEvidencia(ncmBruto || 'vazio', 24)}")`);
    }

    const cfopBruto = textoTag(prod, 'CFOP') ?? '';
    if (!/^\d{4}$/.test(cfopBruto.trim())) {
      cfopFalhas.push(`item ${numeroItem} (CFOP "${limparEvidencia(cfopBruto || 'vazio', 16)}")`);
    }

    const cst = textoTag(bloco, 'CST') ?? textoTag(prod, 'CST') ?? textoTag(bloco, 'CSOSN') ?? textoTag(prod, 'CSOSN');
    if (!cst || !cst.trim()) {
      cstFalhas.push(`item ${numeroItem}`);
    }

    const cclass = textoTag(bloco, 'cClassTrib') ?? textoTag(prod, 'cClassTrib');
    if (!cclass || !cclass.trim()) {
      cclassFalhas.push(`item ${numeroItem}`);
    }

    if (/<(?:IBSCBS|gIBSCBS)(?:\s|>)/i.test(bloco)) itensComGrupoIbsCbs += 1;
  });

  if (ncmFalhas.length > 0) {
    achados.push({
      codigo: 'NCM_AUSENTE_OU_INVALIDO',
      severidade: 'alta',
      titulo: 'NCM ausente ou fora do formato de 8 dígitos',
      descricao:
        'A conferência estrutural encontrou itens sem NCM ou com quantidade de dígitos diferente de 8. Isso não define a classificação correta do produto: revise o cadastro e a ficha técnica com responsável técnico.',
      evidencia: `${ncmFalhas.length} de ${itens.length} itens. Exemplos: ${formatarAmostras(ncmFalhas)}.`,
    });
  }

  if (cfopFalhas.length > 0) {
    achados.push({
      codigo: 'CFOP_AUSENTE_OU_INVALIDO',
      severidade: 'media',
      titulo: 'CFOP ausente ou fora do formato de 4 dígitos',
      descricao:
        'Itens sem CFOP ou com formato diferente de quatro dígitos dificultam a conferência da natureza da operação.',
      evidencia: `${cfopFalhas.length} de ${itens.length} itens. Exemplos: ${formatarAmostras(cfopFalhas)}.`,
    });
  }

  if (cstFalhas.length > 0) {
    achados.push({
      codigo: 'CST_AUSENTE',
      severidade: 'media',
      titulo: 'CST ou CSOSN não localizado em itens',
      descricao:
        'O grupo de tributação do item não apresentou CST ou CSOSN reconhecível. Confira o leiaute e o cadastro antes de concluir qualquer obrigação.',
      evidencia: `${cstFalhas.length} de ${itens.length} itens. Exemplos: ${formatarAmostras(cstFalhas)}.`,
    });
  }

  if (itens.length > 0 && cclassFalhas.length > 0) {
    achados.push({
      codigo: 'CCLASSTRIB_NAO_LOCALIZADO',
      severidade: 'media',
      titulo: 'cClassTrib não localizado em itens',
      descricao:
        'Campo cClassTrib não foi encontrado em parte ou em todos os itens. A presença e o formato dependem do tipo de documento e do leiaute aplicável ao período; confira a nota técnica oficial antes de alterar o cadastro.',
      evidencia: `${cclassFalhas.length} de ${itens.length} itens sem cClassTrib localizado.`,
    });
  }

  if (itensComGrupoIbsCbs > 0) {
    achados.push({
      codigo: 'GRUPO_IBSCBS_LOCALIZADO',
      severidade: 'info',
      titulo: 'Grupo de IBS/CBS localizado',
      descricao:
        'O XML contém grupo IBSCBS em pelo menos parte dos itens. A existência do grupo não confirma cálculo correto nem dispensa conferência dos valores e do leiaute.',
      evidencia: `${itensComGrupoIbsCbs} de ${itens.length} itens com grupo IBSCBS localizado.`,
    });
  } else if (itens.length > 0) {
    achados.push({
      codigo: 'GRUPO_IBSCBS_AUSENTE',
      severidade: 'baixa',
      titulo: 'Grupo de IBS/CBS não localizado',
      descricao:
        'Não foi localizado o grupo IBSCBS no XML. Verifique se o leiaute e o período de emissão exigem esse grupo; este achado é estrutural e não afirma obrigação.',
      evidencia: 'Nenhuma ocorrência de <IBSCBS> ou <gIBSCBS> nos itens analisados.',
    });
  }

  resultado.achados = ordenarAchados(achados);
  return resultado;
}

function analisarXmlNfse(
  nomeArquivo: string,
  xml: string,
  tamanhoBytes: number,
): ResultadoAnaliseArquivo {
  const resultado = baseResultado(nomeArquivo, 'xml-nfse', tamanhoBytes);
  const achados = resultado.achados;
  resultado.itensAnalisados = 1;

  const numero = textoTag(xml, 'nNFSe') ?? textoTag(xml, 'Numero');
  if (numero) resultado.resumo.numero = numero;

  const emitenteBloco = tagInterna(xml, 'emit') ?? tagInterna(xml, 'prest');
  const emitente = emitenteBloco ? textoTag(emitenteBloco, 'xNome') : undefined;
  if (emitente) resultado.resumo.emitente = limparEvidencia(emitente, 100);
  else {
    achados.push({
      codigo: 'EMITENTE_NAO_LOCALIZADO',
      severidade: 'media',
      titulo: 'Emitente não localizado',
      descricao:
        'Não foi localizado bloco de emitente/prestador com nome no XML. O leiaute pode variar; confira o padrão nacional da NFS-e aplicável.',
      evidencia: 'Bloco emit/prest ou tag xNome ausente.',
    });
  }

  const valor =
    textoTag(xml, 'vNFSe') ??
    textoTag(tagInterna(xml, 'Serv') ?? '', 'vServ') ??
    textoTag(xml, 'vServ');
  if (valor) resultado.resumo.valorTotal = valor;
  else {
    achados.push({
      codigo: 'VALOR_NAO_LOCALIZADO',
      severidade: 'baixa',
      titulo: 'Valor total do serviço não localizado',
      descricao:
        'Não foi encontrado valor total nas tags consultadas (vNFSe ou vServ). Confira o leiaute e os campos do documento.',
      evidencia: 'Tags vNFSe e vServ ausentes.',
    });
  }

  achados.push({
    codigo: 'XML_NFSE_RECONHECIDO',
    severidade: 'info',
    titulo: 'XML de NFS-e reconhecido',
    descricao:
      'A análise local confirmou apenas a estrutura básica do XML de NFS-e. Ela não valida município, serviço, alíquota, retenção ou obrigação acessória.',
    evidencia: 'Estrutura infNFSe/NFSe identificada.',
  });

  resultado.achados = ordenarAchados(achados);
  return resultado;
}

function normalizarCabecalho(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function dividirLinhaCsv(linha: string, delimitador: string): string[] {
  const campos: string[] = [];
  let atual = '';
  let dentroAspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const caractere = linha[i] ?? '';
    if (caractere === '"') {
      if (dentroAspas && linha[i + 1] === '"') {
        atual += '"';
        i += 1;
      } else {
        dentroAspas = !dentroAspas;
      }
    } else if (caractere === delimitador && !dentroAspas) {
      campos.push(atual.trim());
      atual = '';
    } else {
      atual += caractere;
    }
  }
  campos.push(atual.trim());
  return campos;
}

type CampoFiscal = 'descricao' | 'ncm' | 'cclasstrib' | 'cst' | 'cfop' | 'preco';

const ALIASES_CSV: Record<CampoFiscal, string[]> = {
  descricao: ['descricao', 'descricao_produto', 'descricao_servico', 'produto', 'item', 'servico', 'nome'],
  ncm: ['ncm', 'ncm_produto', 'ncm_servico', 'codigo_ncm'],
  cclasstrib: ['cclasstrib', 'c_class_trib', 'cclasstrib_produto', 'classificacao_tributaria', 'classificacao'],
  cst: ['cst', 'csosn', 'cst_icms', 'situacao_tributaria'],
  cfop: ['cfop'],
  preco: ['preco', 'preco_unitario', 'valor', 'valor_unitario'],
};

function pareceCabecalhoCsv(linha: string): boolean {
  const delimitador = linha.includes(';') ? ';' : ',';
  const cabecalho = dividirLinhaCsv(linha, delimitador).map(normalizarCabecalho);
  return (Object.keys(ALIASES_CSV) as CampoFiscal[]).some((campo) =>
    cabecalho.some((coluna) => ALIASES_CSV[campo].includes(coluna)),
  );
}

function analisarCsv(
  nomeArquivo: string,
  conteudo: string,
  tamanhoBytes: number,
): ResultadoAnaliseArquivo {
  const linhasBrutas = conteudo
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);

  const resultado = baseResultado(nomeArquivo, 'csv', tamanhoBytes);
  const achados = resultado.achados;

  if (linhasBrutas.length < 2) {
    const tipo = linhasBrutas.length === 0 ? 'desconhecido' : 'csv';
    const vazio = baseResultado(nomeArquivo, tipo, tamanhoBytes);
    vazio.achados = [
      {
        codigo: 'CSV_SEM_LINHAS',
        severidade: 'media',
        titulo: 'CSV sem linhas de dados',
        descricao: 'O conteúdo tem menos de duas linhas ou não apresenta cabeçalho seguido de dados.',
        evidencia: `${linhasBrutas.length} linha(s) não vazia(s) encontrada(s).`,
      },
    ];
    return vazio;
  }

  const cabecalhoLinha = linhasBrutas[0] ?? '';
  const pontoEVirgula = (cabecalhoLinha.match(/;/g) ?? []).length;
  const virgula = (cabecalhoLinha.match(/,/g) ?? []).length;
  const delimitador = pontoEVirgula >= virgula && pontoEVirgula > 0 ? ';' : ',';

  const cabecalho = dividirLinhaCsv(cabecalhoLinha, delimitador).map(normalizarCabecalho);
  const indices: Partial<Record<CampoFiscal, number>> = {};
  const colunasReconhecidas: string[] = [];

  (Object.keys(ALIASES_CSV) as CampoFiscal[]).forEach((campo) => {
    const indice = cabecalho.findIndex((coluna) => ALIASES_CSV[campo].includes(coluna));
    if (indice >= 0) {
      indices[campo] = indice;
      colunasReconhecidas.push(cabecalho[indice] ?? campo);
    }
  });

  const colunasFiscais = Boolean(
    indices.ncm !== undefined || indices.cclasstrib !== undefined || indices.cst !== undefined || indices.cfop !== undefined,
  );

  if (!colunasFiscais) {
    achados.push({
      codigo: 'CSV_NAO_RECONHECIDO',
      severidade: 'media',
      titulo: 'Nenhuma coluna fiscal reconhecida no CSV',
      descricao:
        'O arquivo foi lido como CSV, mas o cabeçalho não apresentou colunas reconhecidas de NCM, cClassTrib, CST/CSOSN ou CFOP. Use cabeçalhos simples como descricao, ncm, cClassTrib, cst, cfop e preco.',
      evidencia: `Cabeçalho lido: ${limparEvidencia(cabecalho.join(delimitador === ';' ? '; ' : ', '), 120)}`,
    });
    resultado.resumo.colunasReconhecidas = colunasReconhecidas;
    resultado.resumo.linhas = linhasBrutas.length - 1;
    resultado.itensAnalisados = linhasBrutas.length - 1;
    resultado.tipo = 'desconhecido';
    resultado.achados = ordenarAchados(achados);
    return resultado;
  }

  const linhasDados = linhasBrutas.slice(1).map((linha) => dividirLinhaCsv(linha, delimitador));
  const totalLinhas = linhasDados.length;
  const linhasAnalisadas = linhasDados.slice(0, LIMITE_LINHAS_CSV);
  if (totalLinhas > LIMITE_LINHAS_CSV) {
    resultado.avisos.push(`O arquivo tem ${totalLinhas} linhas; apenas as primeiras ${LIMITE_LINHAS_CSV} foram analisadas.`);
    achados.push({
      codigo: 'CSV_LIMITE_LINHAS',
      severidade: 'baixa',
      titulo: 'Análise limitada às primeiras linhas',
      descricao: `O CSV possui ${totalLinhas} linhas de dados; a análise local considerou ${LIMITE_LINHAS_CSV} para manter o processamento leve.`,
      evidencia: `${totalLinhas} linhas de dados; ${LIMITE_LINHAS_CSV} analisadas.`,
    });
  }

  resultado.resumo.colunasReconhecidas = colunasReconhecidas;
  resultado.resumo.linhas = totalLinhas;
  resultado.itensAnalisados = linhasAnalisadas.length;
  resultado.tipo = 'csv';

  const valorCampo = (linha: string[], campo: CampoFiscal): string | undefined => {
    const indice = indices[campo];
    if (indice === undefined) return undefined;
    return (linha[indice] ?? '').replace(/^"|"$/g, '').trim();
  };

  const ncmVazios: number[] = [];
  const ncmInvalidos: string[] = [];
  const cclassVazios: number[] = [];
  const cclassInvalidos: string[] = [];
  const cstVazios: number[] = [];
  const cfopInvalidos: string[] = [];

  linhasAnalisadas.forEach((linha, indice) => {
    const numeroLinha = indice + 2;
    if (indices.ncm !== undefined) {
      const ncm = valorCampo(linha, 'ncm') ?? '';
      if (!ncm) ncmVazios.push(numeroLinha);
      else if (ncm.replace(/\D/g, '').length !== 8) {
        ncmInvalidos.push(`linha ${numeroLinha} ("${limparEvidencia(ncm, 20)}")`);
      }
    }
    if (indices.cclasstrib !== undefined) {
      const cclass = valorCampo(linha, 'cclasstrib') ?? '';
      if (!cclass) cclassVazios.push(numeroLinha);
      else if (!/^\d+$/.test(cclass)) {
        cclassInvalidos.push(`linha ${numeroLinha} ("${limparEvidencia(cclass, 20)}")`);
      }
    }
    if (indices.cst !== undefined) {
      const cst = valorCampo(linha, 'cst') ?? '';
      if (!cst) cstVazios.push(numeroLinha);
    }
    if (indices.cfop !== undefined) {
      const cfop = valorCampo(linha, 'cfop') ?? '';
      if (!/^\d{4}$/.test(cfop)) {
        cfopInvalidos.push(`linha ${numeroLinha} ("${limparEvidencia(cfop || 'vazio', 16)}")`);
      }
    }
  });

  if (linhasAnalisadas.length === 0) {
    achados.push({
      codigo: 'CSV_SEM_LINHAS',
      severidade: 'media',
      titulo: 'CSV sem linhas de dados',
      descricao: 'O cabeçalho foi reconhecido, mas não há linhas de dados para analisar.',
      evidencia: 'Nenhuma linha de dados após o cabeçalho.',
    });
  }

  if (indices.ncm === undefined) {
    achados.push({
      codigo: 'CSV_COLUNA_NCM_AUSENTE',
      severidade: 'baixa',
      titulo: 'Coluna de NCM não reconhecida',
      descricao:
        'Não foi possível conferir o formato do NCM porque nenhuma coluna com nome reconhecido foi encontrada.',
      evidencia: `Colunas lidas: ${limparEvidencia(cabecalho.join(', '), 120)}`,
    });
  } else if (ncmVazios.length > 0 || ncmInvalidos.length > 0) {
    achados.push({
      codigo: 'CSV_NCM_AUSENTE_OU_INVALIDO',
      severidade: 'alta',
      titulo: 'NCM vazio ou fora do formato de 8 dígitos',
      descricao:
        'A análise estrutural encontrou linhas com NCM vazio ou com quantidade de dígitos diferente de 8. O achado não define a classificação correta.',
      evidencia: `${ncmVazios.length} vazio(s) e ${ncmInvalidos.length} com formato inesperado em ${linhasAnalisadas.length} linha(s). Exemplos: ${formatarAmostras(ncmInvalidos.length > 0 ? ncmInvalidos : ncmVazios.map((n) => `linha ${n} (vazio)`))}.`,
    });
  }

  if (indices.cclasstrib === undefined) {
    achados.push({
      codigo: 'CSV_COLUNA_CCLASSTRIB_AUSENTE',
      severidade: 'baixa',
      titulo: 'Coluna de cClassTrib não reconhecida',
      descricao:
        'Nenhuma coluna de cClassTrib foi encontrada no cabeçalho. Se a sua planilha usa outro nome, ajuste o cabeçalho antes de reanalisar.',
      evidencia: `Colunas lidas: ${limparEvidencia(cabecalho.join(', '), 120)}`,
    });
  } else if (cclassVazios.length > 0 || cclassInvalidos.length > 0) {
    achados.push({
      codigo: 'CSV_CCLASSTRIB_AUSENTE',
      severidade: 'media',
      titulo: 'cClassTrib vazio ou em formato inesperado',
      descricao:
        'A análise encontrou linhas com cClassTrib vazio ou com caracteres não numéricos. Confira o leiaute oficial e o preenchimento do cadastro.',
      evidencia: `${cclassVazios.length} vazio(s) e ${cclassInvalidos.length} com formato inesperado em ${linhasAnalisadas.length} linha(s). Exemplos: ${formatarAmostras(cclassInvalidos.length > 0 ? cclassInvalidos : cclassVazios.map((n) => `linha ${n} (vazio)`))}.`,
    });
  }

  if (indices.cst === undefined) {
    achados.push({
      codigo: 'CSV_COLUNA_CST_AUSENTE',
      severidade: 'baixa',
      titulo: 'Coluna de CST/CSOSN não reconhecida',
      descricao: 'Nenhuma coluna de CST ou CSOSN foi encontrada no cabeçalho do CSV.',
      evidencia: `Colunas lidas: ${limparEvidencia(cabecalho.join(', '), 120)}`,
    });
  } else if (cstVazios.length > 0) {
    achados.push({
      codigo: 'CSV_CST_AUSENTE',
      severidade: 'media',
      titulo: 'CST/CSOSN vazio em linhas do CSV',
      descricao:
        'Há linhas sem preenchimento na coluna de CST/CSOSN. Confira se o campo se aplica a todos os itens da planilha.',
      evidencia: `${cstVazios.length} de ${linhasAnalisadas.length} linha(s) sem CST/CSOSN. Exemplos: ${formatarAmostras(cstVazios.map((n) => `linha ${n}`))}.`,
    });
  }

  if (indices.cfop !== undefined && cfopInvalidos.length > 0) {
    achados.push({
      codigo: 'CSV_CFOP_INVALIDO',
      severidade: 'media',
      titulo: 'CFOP fora do formato de 4 dígitos',
      descricao: 'A análise encontrou linhas com CFOP vazio ou diferente de quatro dígitos.',
      evidencia: `${cfopInvalidos.length} de ${linhasAnalisadas.length} linha(s). Exemplos: ${formatarAmostras(cfopInvalidos)}.`,
    });
  }

  resultado.achados = ordenarAchados(achados);
  return resultado;
}

export function analisarArquivoFiscal(
  nomeArquivo: string,
  conteudo: string,
  tamanhoBytes?: number,
): ResultadoAnaliseArquivo {
  const texto = typeof conteudo === 'string' ? conteudo : '';
  const bytes =
    typeof tamanhoBytes === 'number' && Number.isFinite(tamanhoBytes) && tamanhoBytes >= 0
      ? tamanhoBytes
      : new TextEncoder().encode(texto).length;
  const nomeLimpo = limparNomeArquivo(nomeArquivo);

  if (bytes > LIMITE_BYTES_ANALISE) {
    const resultado = baseResultado(nomeLimpo, 'desconhecido', bytes);
    resultado.achados = [
      {
        codigo: 'ARQUIVO_MUITO_GRANDE',
        severidade: 'alta',
        titulo: 'Arquivo acima do limite local',
        descricao:
          'O arquivo ultrapassa 2 MB e não foi analisado. Divida a amostra em arquivos menores ou selecione uma amostra representativa.',
        evidencia: `Tamanho informado: ${bytes} bytes; limite: ${LIMITE_BYTES_ANALISE} bytes.`,
      },
    ];
    return resultado;
  }

  const conteudoLimpo = texto.replace(/^\uFEFF/, '').trim();
  if (!conteudoLimpo) {
    const resultado = baseResultado(nomeLimpo, 'desconhecido', bytes);
    resultado.achados = [
      {
        codigo: 'ARQUIVO_VAZIO',
        severidade: 'media',
        titulo: 'Arquivo vazio',
        descricao: 'Não há conteúdo legível para analisar.',
        evidencia: 'Conteúdo vazio após remoção de espaços iniciais.',
      },
    ];
    return resultado;
  }

  if (/<!DOCTYPE|<!ENTITY/i.test(conteudoLimpo)) {
    const resultado = baseResultado(nomeLimpo, 'desconhecido', bytes);
    resultado.achados = [
      {
        codigo: 'XML_NAO_SUPORTADO',
        severidade: 'alta',
        titulo: 'Declaração XML não suportada',
        descricao:
          'O arquivo contém DOCTYPE ou ENTITY. Por segurança, a ferramenta não processa esse tipo de declaração e não faz resolução de entidades externas.',
        evidencia: 'Ocorrência de <!DOCTYPE ou <!ENTITY detectada.',
      },
    ];
    return resultado;
  }

  if (/^</.test(conteudoLimpo)) {
    if (/<infNFe\b|<NFe\b/i.test(conteudoLimpo)) {
      return analisarXmlNfe(nomeLimpo, conteudoLimpo, bytes);
    }
    if (/<infNFSe\b|<NFSe\b|<CompNfse\b/i.test(conteudoLimpo)) {
      return analisarXmlNfse(nomeLimpo, conteudoLimpo, bytes);
    }
    const resultado = baseResultado(nomeLimpo, 'desconhecido', bytes);
    resultado.achados = [
      {
        codigo: 'XML_NAO_RECONHECIDO',
        severidade: 'media',
        titulo: 'XML não reconhecido como NF-e ou NFS-e',
        descricao:
          'O conteúdo parece um XML, mas não foram localizadas estruturas de NF-e (infNFe/NFe) ou NFS-e (infNFSe/NFSe/CompNfse).',
        evidencia: 'Nenhuma tag raiz reconhecida entre as suportadas.',
      },
    ];
    return resultado;
  }

  if (
    /(,|;)/.test(conteudoLimpo) &&
    (/\r?\n/.test(conteudoLimpo) || pareceCabecalhoCsv(conteudoLimpo))
  ) {
    return analisarCsv(nomeLimpo, conteudoLimpo, bytes);
  }

  const resultado = baseResultado(nomeLimpo, 'desconhecido', bytes);
  resultado.achados = [
    {
      codigo: 'ARQUIVO_NAO_RECONHECIDO',
      severidade: 'media',
      titulo: 'Formato não reconhecido',
      descricao:
        'A ferramenta aceita XML de NF-e/NFS-e ou CSV com cabeçalho e linhas de dados separados por vírgula ou ponto e vírgula.',
      evidencia: 'O conteúdo não apresentou estrutura XML nem CSV reconhecível.',
    },
  ];
  return resultado;
}

export function resumirAnaliseParaSalvar(
  resultados: ResultadoAnaliseArquivo[],
  geradoEm: string = new Date().toISOString(),
): ResumoAnaliseSalvo {
  if (Number.isNaN(Date.parse(geradoEm))) {
    throw new Error('Data de geração inválida.');
  }
  const achados = resultados.flatMap((resultado) => resultado.achados);
  const codigos = Array.from(
    new Set(
      achados
        .filter((achado) => achado.severidade !== 'info')
        .map((achado) => achado.codigo),
    ),
  ).slice(0, 50);

  return {
    versao: VERSAO_RESUMO_ANALISE,
    geradoEm,
    arquivos: resultados.length,
    achados: achados.length,
    altos: achados.filter((achado) => achado.severidade === 'alta').length,
    medios: achados.filter((achado) => achado.severidade === 'media').length,
    baixos: achados.filter((achado) => achado.severidade === 'baixa').length,
    codigos,
  };
}

export function serializarResumoAnalise(resumo: ResumoAnaliseSalvo): string {
  return JSON.stringify(resumo);
}

function inteiroNaoNegativo(valor: unknown, limite = 100000): number | null {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 0 || valor > limite) {
    return null;
  }
  return valor;
}

export function parsearResumoAnaliseSalvo(texto: string | null | undefined): ResumoAnaliseSalvo | null {
  if (!texto) return null;
  try {
    const dados = JSON.parse(texto) as Record<string, unknown>;
    if (!dados || typeof dados !== 'object') return null;
    if (dados.versao !== VERSAO_RESUMO_ANALISE) return null;
    if (typeof dados.geradoEm !== 'string' || Number.isNaN(Date.parse(dados.geradoEm))) return null;
    const arquivos = inteiroNaoNegativo(dados.arquivos, 1000);
    const achados = inteiroNaoNegativo(dados.achados);
    const altos = inteiroNaoNegativo(dados.altos);
    const medios = inteiroNaoNegativo(dados.medios);
    const baixos = inteiroNaoNegativo(dados.baixos);
    if (arquivos === null || achados === null || altos === null || medios === null || baixos === null) {
      return null;
    }
    if (!Array.isArray(dados.codigos)) return null;
    const codigos = Array.from(
      new Set(
        dados.codigos.filter(
          (codigo): codigo is string =>
            typeof codigo === 'string' && codigo.length > 0 && codigo.length <= 60 && /^[A-Z0-9_]+$/.test(codigo),
        ),
      ),
    ).slice(0, 50);
    return {
      versao: 1,
      geradoEm: dados.geradoEm,
      arquivos,
      achados,
      altos,
      medios,
      baixos,
      codigos,
    };
  } catch {
    return null;
  }
}
