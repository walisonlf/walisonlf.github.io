/**
 * Núcleo de monitoramento das fontes oficiais ainda não integradas como base
 * estruturada (CFOP, SPED, NFS-e) e das fontes já integradas (NCM, classificação).
 * Apenas verifica disponibilidade e formato mínimo; não altera dados.
 */

export const FONTES_MONITORADAS = [
  {
    id: 'ncm',
    nome: 'Tabela oficial de NCM (Portal Único Siscomex)',
    orgao: 'Receita Federal — Portal Único Siscomex',
    urls: ['https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json'],
    tipo: 'api-json',
    marcadores: ['Nomenclaturas', 'Data_Ultima_Atualizacao_NCM'],
    observacao: 'Fonte estruturada integrada; a atualização controlada é feita por scripts/tabelas/atualizar-ncm.mjs.',
  },
  {
    id: 'classificacao',
    nome: 'Tabela de Classificação Tributária IBS/CBS (Portal DF-e SVRS)',
    orgao: 'Receita Federal e CGIBS — Portal DF-e SVRS',
    urls: ['https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria'],
    tipo: 'html-json-embutido',
    marcadores: ['dadosOriginais'],
    observacao: 'Fonte sem endpoint JSON/CSV documentado; extração do bloco dadosOriginais por scripts/tabelas/atualizar-classificacao.mjs.',
  },
  {
    id: 'cfop',
    nome: 'Anexo II do Convênio SINIEF — CFOP (redação do Ajuste SINIEF 03/2024)',
    orgao: 'CONFAZ — Conselho Nacional de Política Fazendária',
    urls: [
      'https://www.confaz.fazenda.gov.br/legislacao/ajustes/sinief/cfop_cvsn_1-6.24',
      'https://www.sefaz.pb.gov.br/legislacao/35-decretos-estaduais/59-icms/361-icms-2024/14898-decreto-n-45-126-de-31-de-maio-de-2024',
      'https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=%2FNJarYc9nus%3D',
    ],
    tipo: 'html-consolidado',
    marcadores: ['CFOP_CVSN_1.6.24', 'Ajuste SINIEF 03/24', 'efeitos a partir de 01.06.24'],
    marcadoresAlternativos: [
      ['DECRETO Nº 45.126 DE 31 DE MAIO DE 2024', 'Ajuste SINIEF 03/24', 'ANEXO 07'],
      ['Tabela de CFOP', 'Publicada em 04/09/2026'],
    ],
    marcadoresProibidos: ['Revogado pelo Ajuste SINIEF 03/22', 'Revogado, a partir de 01.06.22'],
    observacao: 'Fonte primária: Anexo II do CONFAZ na redação do Ajuste SINIEF 03/2024. Como o CONFAZ e o Portal Nacional da NF-e podem apresentar timeout em automação, usa também a reprodução oficial do Anexo 07 publicada pela SEFAZ-PB (Decreto 45.126/2024), baseada no Ajuste SINIEF 03/24. A alteração específica do CFOP 7.667 pelo Ajuste SINIEF 39/2025 é monitorada separadamente; a tabela completa ainda não está integrada como base local.',
  },
  {
    id: 'cfop-ajuste-39-25',
    nome: 'Ajuste SINIEF 39/2025 — alteração do CFOP 7.667',
    orgao: 'CONFAZ — Conselho Nacional de Política Fazendária',
    urls: [
      'https://www.confaz.fazenda.gov.br/legislacao/ajustes/2025/AJ039_25',
      'https://www.sefaz.pb.gov.br/legislacao/397-decretos-estaduais/icms/icms-2026/17247-decreto-n-47-809-de-29-de-janeiro-de-2026',
    ],
    tipo: 'ato-html',
    marcadores: ['AJUSTE SINIEF 39/25', 'CFOP - 7.667'],
    marcadoresAlternativos: [['DECRETO Nº 47.809 DE 29 DE JANEIRO DE 2026', 'Ajuste SINIEF 39/25', 'CFOP - 7.667']],
    observacao: 'Ajuste publicado no DOU de 09/12/2025; altera a redação do CFOP 7.667, com efeitos a partir de 01/02/2026. Se a página do CONFAZ estiver indisponível, usa como alternativa o Decreto SEFAZ-PB nº 47.809/2026, que reproduz a alteração e confirma seus efeitos a partir de 01/02/2026. Não altera a tabela inteira.',
  },
  {
    id: 'sped',
    nome: 'Guia Prático EFD ICMS IPI — versão 3.2.5',
    orgao: 'Receita Federal — SPED',
    urls: ['https://www.gov.br/sped/pt-br/assuntos/escrituracoes-digitais/efd-icms-ipi/manuais-e-documentos-tecnicos/guia-pratico-efd-versao-3-2-5.pdf'],
    accept: 'text/html',
    timeoutMs: 60000,
    tentativas: 2,
    tipo: 'pagina-oficial-html',
    marcadores: ['Guia Prático EFD ICMS IPI versão 3.2.5', '11/12/2026'],
    observacao: 'Página oficial da Receita Federal registra o Guia Prático EFD ICMS/IPI versão 3.2.5, publicado em 11/12/2026. O monitoramento confirma a publicação; o validador local ainda não reproduz o PVA nem todos os registros.',
  },
  {
    id: 'sped-contribuicoes-pge',
    nome: 'Programa Gerador EFD-Contribuições — versão 6.2.1',
    orgao: 'Receita Federal — SPED',
    urls: ['https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/download/sped/efdc'],
    accept: 'text/html',
    timeoutMs: 40000,
    tipo: 'pagina-oficial-html',
    marcadores: ['EFD-Contribuições', 'Versão 6.2.1', 'Atualizado em 16/12/2026'],
    observacao: 'A página oficial da Receita Federal informa PGE EFD-Contribuições versão 6.2.1 e atualização em 16/12/2026. O monitor confirma apenas o marco da versão do programa. A validação estrutural local não reproduz o PGE/PVA nem todas as regras e não certifica a escrituração.',
  },
  {
    id: 'nfse',
    nome: 'Documentação atual de produção da NFS-e Nacional',
    orgao: 'Ministério da Fazenda — Portal Nacional da NFS-e',
    urls: ['https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/'],
    tipo: 'pagina-oficial-html',
    marcadores: ['Documentação Atual (Produção)', 'v1.01', 'v1.02', 'NT009'],
    observacao: 'A documentação oficial informa dois endpoints de produção paralelos: versões 1.01 (NT004+NT007) e 1.02 (NT009). O monitoramento confirma a referência à versão NT009; a validação local de XML/XSD da NFS-e ainda não está implementada.',
  },
  {
    id: 'nfse-anexo-c-indop-ibscbs',
    nome: 'Anexo C — INDOP IBS/CBS da NFS-e Nacional v1.01',
    orgao: 'Ministério da Fazenda — Portal Nacional da NFS-e',
    urls: ['https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/anexo-c-indop-ibscbs-snnfse-v1.01.xlsx'],
    accept: 'text/html',
    tipo: 'pagina-oficial-html',
    marcadores: ['anexo-c-indop-ibscbs-snnfse-v1.01.xlsx', '25/11/2026'],
    observacao: 'Monitora somente a página oficial de metadados do Anexo C em XLSX (arquivo publicado em 14/08/2026 e atualizado em 25/11/2026). Não baixa nem importa a planilha automaticamente; os indicadores continuam fora da base de validação local até extração, revisão de estrutura e testes.',
  },
];

export function fonteMonitorada(id) {
  return FONTES_MONITORADAS.find((fonte) => fonte.id === id) ?? null;
}

function contarOcorrencias(texto, termo) {
  return texto.split(termo).length - 1;
}

export function avaliarRespostaFonte(id, { status, texto, contentType = '', url = '', verificadoEm = new Date().toISOString().slice(0, 10) }) {
  const config = fonteMonitorada(id);
  if (!config) throw new Error('Fonte não monitorada: ' + id);
  const base = {
    id: config.id,
    nome: config.nome,
    orgao: config.orgao,
    url: url || config.urls[0],
    tipo: config.tipo,
    verificadoEm,
    observacao: config.observacao,
  };
  if (typeof status !== 'number' || status < 200 || status >= 400) {
    return { ...base, ok: false, status: status ?? null, bytes: 0, contentType, detalhe: 'Resposta HTTP inesperada: ' + (status ?? 'sem status') + '.' };
  }
  const corpo = typeof texto === 'string' ? texto : '';
  if (corpo.trim().length === 0) {
    return { ...base, ok: false, status, bytes: 0, contentType, detalhe: 'Resposta vazia.' };
  }
  if (id === 'ncm') {
    try {
      const dados = JSON.parse(corpo);
      if (!Array.isArray(dados?.Nomenclaturas) || dados.Nomenclaturas.length === 0) {
        return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'JSON sem lista Nomenclaturas.' };
      }
      let folhas = 0;
      for (const item of dados.Nomenclaturas) {
        const digitos = String(item?.Codigo ?? '').replace(/\D+/g, '');
        if (digitos.length === 8) folhas += 1;
      }
      const marcadoresOk = config.marcadores.every((marcador) => corpo.includes(marcador));
      if (!marcadoresOk || folhas === 0) {
        return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'JSON sem os campos ou códigos esperados.' };
      }
      return {
        ...base,
        ok: true,
        status,
        bytes: Buffer.byteLength(corpo),
        contentType,
        detalhe: 'JSON válido com ' + dados.Nomenclaturas.length + ' nomenclaturas e ' + folhas + ' códigos de 8 dígitos; vigência: ' + (dados.Data_Ultima_Atualizacao_NCM ?? 'não informada') + '.',
      };
    } catch (erro) {
      return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'JSON inválido: ' + (erro instanceof Error ? erro.message : String(erro)) + '.' };
    }
  }
  const minusculo = corpo.toLowerCase();
  const gruposMarcadores = [
    config.marcadores ?? [],
    ...(config.marcadoresAlternativos ?? []),
  ].filter((grupo) => grupo.length > 0);
  const grupoEncontrado = gruposMarcadores.find((grupo) =>
    grupo.every((marcador) => minusculo.includes(marcador.toLowerCase())),
  );
  if (!grupoEncontrado) {
    const exigidos = gruposMarcadores.map((grupo) => '[' + grupo.join(' + ') + ']').join(' ou ');
    return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'Conteúdo sem um conjunto completo de marcadores esperados: ' + exigidos + '.' };
  }
  const proibidosEncontrados = (config.marcadoresProibidos ?? [])
    .filter((marcador) => minusculo.includes(marcador.toLowerCase()));
  if (proibidosEncontrados.length > 0) {
    return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'Conteúdo contém marcador de referência histórica/revogada: ' + proibidosEncontrados.join(', ') + '.' };
  }
  const extra = id === 'classificacao'
    ? ' Bloco dadosOriginais presente; CST encontrados no HTML: ' + contarOcorrencias(corpo, '"Cst":') + '.'
    : '';
  return {
    ...base,
    ok: true,
    status,
    bytes: Buffer.byteLength(corpo),
    contentType,
    detalhe: 'Resposta HTTP ' + status + ' com marcador(es) esperado(s).' + extra,
  };
}
