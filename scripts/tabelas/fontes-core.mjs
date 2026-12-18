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
    nome: 'Tabela de CFOP (CONFAZ)',
    orgao: 'CONFAZ — Conselho Nacional de Política Fazendária',
    urls: ['https://www.confaz.fazenda.gov.br/legislacao/ajustes/sinief/cfop_cvsn_70_vigente'],
    tipo: 'html-historico',
    marcadores: ['CFOP'],
    observacao: 'Página oficial disponível com histórico de redações em HTML; não há tabela estruturada estável integrada como base local.',
  },
  {
    id: 'sped',
    nome: 'Portal oficial do SPED (leiautes EFD ICMS/IPI e EFD-Contribuições)',
    orgao: 'Receita Federal — SPED',
    urls: ['http://sped.rfb.gov.br/'],
    tipo: 'portal',
    marcadores: ['SPED'],
    observacao: 'Portal oficial responde em HTTP neste ambiente; HTTPS apresentou timeout. A plataforma valida apenas regras estruturais documentadas, sem reproduzir o PVA.',
  },
  {
    id: 'nfse',
    nome: 'Portal Nacional da NFS-e',
    orgao: 'Ministério da Fazenda — Portal NFS-e',
    urls: ['https://www.gov.br/nfse/pt-br'],
    tipo: 'portal',
    marcadores: ['NFS-e'],
    observacao: 'Portal oficial disponível; leiaute nacional da NFS-e (incluindo IBS/CBS) ainda não validado como base estruturada local.',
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
  const faltando = config.marcadores.filter((marcador) => !minusculo.includes(marcador.toLowerCase()));
  if (faltando.length > 0) {
    return { ...base, ok: false, status, bytes: Buffer.byteLength(corpo), contentType, detalhe: 'Conteúdo sem os marcadores esperados: ' + faltando.join(', ') + '.' };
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
