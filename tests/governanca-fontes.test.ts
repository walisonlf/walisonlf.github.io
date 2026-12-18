import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOMINIOS_OFICIAIS,
  dataIsoValida,
  dominioOficial,
  validarGovernancaFonte,
  validarGovernancaFontes,
} from '../src/lib/assistente/governanca-fontes.ts';
import { FONTES_REFERENCIA, auditarFontesReferencia, fontesDeReferencia } from '../src/lib/assistente/fontes.ts';
import { ROTULOS_STATUS_FONTE } from '../src/lib/assistente/tipos.ts';
import type { FonteRastreavel } from '../src/lib/assistente/tipos.ts';

const HOJE = '2026-12-18';

function fonteBase(extra: Partial<FonteRastreavel> = {}): FonteRastreavel {
  return {
    id: 'fonte-teste',
    orgao: 'Receita Federal',
    documento: 'Lei Complementar 214/2025',
    data: '2025-01-16',
    dataPublicacao: '2025-01-16',
    dataConsulta: HOJE,
    vigencia: 'Vigente desde a publicação',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    parteRelevante: 'Disciplina IBS, CBS e Imposto Seletivo.',
    relacao: 'Norma oficial',
    status: 'vigente',
    tipo: 'legislacao',
    externo: true,
    ...extra,
  };
}

test('Governança: domínios oficiais e datas ISO são reconhecidos com rigor', () => {
  assert.ok(DOMINIOS_OFICIAIS.includes('gov.br'));
  assert.equal(dominioOficial('https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm'), true);
  assert.equal(dominioOficial('https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria'), true);
  assert.equal(dominioOficial('https://portalunico.siscomex.gov.br/classif/'), true);
  assert.equal(dominioOficial('https://www.sefaz.pb.gov.br/legislacao/'), true);
  assert.equal(dominioOficial('https://app1.sefaz.mt.gov.br/Sistema/Legislacao/'), true);
  assert.equal(dominioOficial('http://sped.rfb.gov.br/'), true);
  // sufixo falso não passa
  assert.equal(dominioOficial('https://gov.br.evil.example/pagina'), false);
  assert.equal(dominioOficial('https://blog.exemplo.com/nota'), false);
  assert.equal(dominioOficial('nao-e-url'), false);

  assert.equal(dataIsoValida('2023-12-20'), true);
  assert.equal(dataIsoValida('2024-02-29'), true);
  assert.equal(dataIsoValida('2026-02-31'), false);
  assert.equal(dataIsoValida('2026-13-01'), false);
  assert.equal(dataIsoValida('20/12/2023'), false);
  assert.equal(dataIsoValida('2023-12-20T10:00:00Z'), false);
});

test('Governança: fonte oficial válida não gera problemas', () => {
  assert.deepEqual(validarGovernancaFonte(fonteBase(), { hoje: HOJE, exigirDominioOficial: true }), []);
  // Tabela real do repositório com metadados completos
  const tabelaNcm = FONTES_REFERENCIA.find((fonte) => fonte.id === 'tabela-ncm-siscomex');
  assert.ok(tabelaNcm);
  assert.deepEqual(validarGovernancaFonte(tabelaNcm, { hoje: HOJE, exigirDominioOficial: true }), []);
  const classificacao = FONTES_REFERENCIA.find((fonte) => fonte.id === 'tabela-classificacao-tributaria-rt');
  assert.ok(classificacao);
  assert.deepEqual(validarGovernancaFonte(classificacao, { hoje: HOJE, exigirDominioOficial: true }), []);
});

test('Governança: URL ausente, HTTP sem TLS, domínio não oficial e status inválido são bloqueados', () => {
  const semUrl = validarGovernancaFonte(fonteBase({ url: '' }), { hoje: HOJE });
  assert.ok(semUrl.some((p) => p.codigo === 'url-ausente' && p.severidade === 'critico'));

  const http = validarGovernancaFonte(fonteBase({ url: 'http://www.planalto.gov.br/lcp214' }), { hoje: HOJE });
  assert.ok(http.some((p) => p.codigo === 'http-sem-tls' && p.severidade === 'critico'));

  const invalida = validarGovernancaFonte(fonteBase({ url: 'ftp://exemplo.gov.br/arquivo' }), { hoje: HOJE });
  assert.ok(invalida.some((p) => p.codigo === 'url-invalida' && p.severidade === 'critico'));

  const privadoEstrito = validarGovernancaFonte(fonteBase({ url: 'https://blog.exemplo.com/norma' }), {
    hoje: HOJE,
    exigirDominioOficial: true,
  });
  assert.ok(privadoEstrito.some((p) => p.codigo === 'dominio-nao-oficial' && p.severidade === 'critico'));

  const privadoFlexivel = validarGovernancaFonte(fonteBase({ url: 'https://blog.exemplo.com/norma' }), { hoje: HOJE });
  assert.ok(privadoFlexivel.some((p) => p.codigo === 'dominio-nao-oficial' && p.severidade === 'atencao'));

  const statusInvalido = validarGovernancaFonte(
    fonteBase({ status: 'inventado' as unknown as FonteRastreavel['status'] }),
    { hoje: HOJE },
  );
  assert.ok(statusInvalido.some((p) => p.codigo === 'status-invalido' && p.severidade === 'critico'));

  const semVigencia = validarGovernancaFonte(fonteBase({ vigencia: '   ' }), { hoje: HOJE });
  assert.ok(semVigencia.some((p) => p.codigo === 'vigencia-ausente' && p.severidade === 'critico'));
});

test('Governança: datas separadas não podem ser futuras nem consultadas antes do documento', () => {
  const invalida = validarGovernancaFonte(fonteBase({ dataPublicacao: '31/02/2026' }), { hoje: HOJE });
  assert.ok(invalida.some((p) => p.codigo === 'data-invalida' && p.campo === 'dataPublicacao'));

  const futura = validarGovernancaFonte(fonteBase({ dataConsulta: '2027-01-01' }), { hoje: HOJE });
  assert.ok(futura.some((p) => p.codigo === 'data-futura' && p.campo === 'dataConsulta'));

  const documentoNoFuturo = validarGovernancaFonte(fonteBase({ data: '2027-05-01', dataPublicacao: undefined }), {
    hoje: HOJE,
  });
  assert.ok(documentoNoFuturo.some((p) => p.codigo === 'data-futura' && p.severidade === 'atencao'));

  // Status futuro admite data futura de vigência/publicação
  const futuraPermitida = validarGovernancaFonte(
    fonteBase({ status: 'futura', data: '2027-01-01', dataPublicacao: undefined }),
    { hoje: HOJE },
  );
  assert.equal(futuraPermitida.some((p) => p.codigo === 'data-futura'), false);

  const consultaAntes = validarGovernancaFonte(
    fonteBase({ data: '2026-12-01', dataPublicacao: '2026-12-01', dataConsulta: '2026-11-30' }),
    { hoje: HOJE },
  );
  assert.ok(consultaAntes.some((p) => p.codigo === 'datas-incompativeis' && p.severidade === 'critico'));

  const documentoAntesPublicacao = validarGovernancaFonte(
    fonteBase({ data: '2025-01-01', dataPublicacao: '2025-01-16' }),
    { hoje: HOJE },
  );
  assert.ok(documentoAntesPublicacao.some((p) => p.codigo === 'datas-incompativeis'));

  // Não atribuir data atual a documento antigo: publicação de 2023 com consulta em 2026 é válida.
  const antigo = validarGovernancaFonte(
    fonteBase({ data: '2023-12-20', dataPublicacao: '2023-12-20', dataConsulta: '2026-12-18' }),
    { hoje: HOJE },
  );
  assert.deepEqual(antigo, []);
});

test('Governança: prova social, promessa de economia e conteúdo fictício são rejeitados', () => {
  const casos: Array<Partial<FonteRastreavel>> = [
    { parteRelevante: 'Economia garantida de até 40% para sua empresa.' },
    { parteRelevante: 'Mais de 5 mil clientes satisfeitos e depoimentos de clientes.' },
    { documento: 'Consultoria líder de mercado com certificação ISO.' },
    { vigencia: 'Resultado garantido em 30 dias.' },
    { relacao: 'Exemplo fictício de fonte.' },
    { parteRelevante: 'Lorem ipsum dolor sit amet.' },
    { parteRelevante: '100% aprovado pela Receita Federal' },
  ];
  for (const extra of casos) {
    const problemas = validarGovernancaFonte(fonteBase(extra), { hoje: HOJE });
    assert.ok(
      problemas.some((p) => p.codigo === 'conteudo-suspeito' && p.severidade === 'critico'),
      JSON.stringify(extra),
    );
  }
  // Texto técnico normal não é afetado
  assert.deepEqual(
    validarGovernancaFonte(fonteBase({ parteRelevante: 'Redução de alíquota e crédito presumido conforme a lei.' }), { hoje: HOJE }),
    [],
  );
});

test('Governança: todas as fontes de referência oficiais do Assistente passam na auditoria', () => {
  const resultado = auditarFontesReferencia(HOJE);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.total, FONTES_REFERENCIA.length);
  assert.deepEqual(resultado.problemas, []);
  assert.ok(FONTES_REFERENCIA.length >= 9);
  for (const fonte of FONTES_REFERENCIA) {
    assert.match(fonte.url, /^https:\/\//);
    assert.ok(fonte.dataConsulta, fonte.id + ' deve ter dataConsulta');
    assert.ok(dominioOficial(fonte.url), fonte.id);
  }
  const leis = FONTES_REFERENCIA.filter((fonte) => fonte.tipo === 'legislacao');
  assert.ok(leis.length >= 2);
  for (const lei of leis) {
    assert.ok(lei.dataPublicacao, lei.id);
    assert.equal(lei.data, lei.dataPublicacao);
  }
});

test('Governança: validação em lote aponta ids críticos e alertas sem alterar as fontes', () => {
  const fontes = [
    fonteBase({ id: 'ok' }),
    fonteBase({ id: 'critica', url: 'http://www.planalto.gov.br/lcp214' }),
    fonteBase({ id: 'alerta', url: 'https://blog.exemplo.com/norma' }),
    fonteBase({ id: 'datas', data: '2027-01-01', dataPublicacao: undefined }),
  ];
  const resultado = validarGovernancaFontes(fontes, { hoje: HOJE });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.total, 4);
  assert.deepEqual(resultado.idsComProblemaCritico, ['critica', 'datas']);
  assert.deepEqual(resultado.idsComAlerta, ['alerta']);
  assert.equal(fontes.length, 4);
  assert.ok(resultado.problemas.some((p) => p.fonteId === 'alerta' && p.codigo === 'dominio-nao-oficial'));
  assert.equal(fontes[0]?.url, 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm');
});

test('Assistente: CFOP, SPED e NFS-e priorizam documentos técnicos oficiais específicos', () => {
  const cfop = fontesDeReferencia('CFOP 7.667 tabela Anexo II', 8);
  assert.ok(cfop.some((fonte) => fonte.id === 'ref-cfop-anexo-ii'));
  assert.ok(cfop.some((fonte) => fonte.id === 'ref-ajuste-sinief-39-25'));
  assert.ok(cfop.some((fonte) => fonte.id === 'ref-ajuste-sinief-39-25-pb'));
  const sped = fontesDeReferencia('SPED EFD ICMS IPI Guia Prático', 8);
  assert.ok(sped.some((fonte) => fonte.id === 'ref-sped-efd-icms-ipi'));
  const nfse = fontesDeReferencia('NFS-e nacional documentação técnica leiaute de produção', 8);
  assert.ok(nfse.some((fonte) => fonte.id === 'ref-nfse'));
  for (const fonte of [...cfop, ...sped, ...nfse]) {
    assert.equal(dominioOficial(fonte.url), true);
    assert.deepEqual(validarGovernancaFonte(fonte, { hoje: HOJE, exigirDominioOficial: true }), []);
  }
});

test('Governança: fontesDeReferencia continua selecionando fontes oficiais do tema', () => {
  const reforma = fontesDeReferencia('reforma tributaria ibs cbs', 3);
  assert.ok(reforma.length >= 2);
  for (const fonte of reforma) {
    assert.equal(dominioOficial(fonte.url), true);
    assert.equal(validarGovernancaFonte(fonte, { hoje: HOJE, exigirDominioOficial: true }).length, 0);
  }
  const operacao = fontesDeReferencia('Analisar uma operação venda de mercadoria com ICMS-ST', 5);
  assert.ok(operacao.some((fonte) => fonte.id === 'ref-lc-214-2025'), 'LC 214/2025 deve permanecer como fundamento transversal em análise operacional');
  assert.ok(operacao.some((fonte) => fonte.id === 'ref-confaz' || fonte.id === 'ref-cfop-anexo-ii'));
});


test('Governança: status informado como vigente não é apresentado como vigência juridicamente confirmada', () => {
  assert.match(ROTULOS_STATUS_FONTE.vigente, /indicada como vigente/i);
  assert.match(ROTULOS_STATUS_FONTE.vigente, /confirmar ato e alterações/i);
});


test('Pesquisa de fontes: termos parciais não selecionam normas por substring', () => {
  assert.deepEqual(fontesDeReferencia('icm', 8), []);
});
