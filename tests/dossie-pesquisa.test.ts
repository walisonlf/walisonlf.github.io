import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE_DOSSIE_PESQUISA,
  LIMITE_FONTES_DOSSIE,
  adicionarFonteDossie,
  limparDossiePesquisa,
  lerDossiePesquisa,
  removerFonteDossie,
} from '../src/lib/assistente/dossie-pesquisa.ts';

class MemoriaStorage {
  dados = new Map<string, string>();
  getItem(chave: string) { return this.dados.get(chave) ?? null; }
  setItem(chave: string, valor: string) { this.dados.set(chave, valor); }
  removeItem(chave: string) { this.dados.delete(chave); }
}

function fonte(id: string) {
  return {
    id,
    titulo: 'Lei Complementar de referência ' + id,
    origem: 'Planalto',
    urlFonte: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    hrefWlf: '/fontes-e-tabelas',
    tipo: 'legislacao',
    trecho: 'Trecho público da referência normativa para consulta e conferência.',
    correspondencias: ['IBS', 'CBS'],
    recuperacao: null,
    consultadoEm: null,
    categoria: 'base-wlf' as const,
  };
}

test('dossiê local: adiciona, lista, remove e limpa referências', () => {
  const storage = new MemoriaStorage();
  const primeira = adicionarFonteDossie(storage, fonte('lc-214'), '2026-12-18T12:00:00.000Z');
  assert.deepEqual(primeira, { ok: true, adicionada: true, total: 1 });
  assert.equal(lerDossiePesquisa(storage).length, 1);

  const chave = lerDossiePesquisa(storage)[0]!.chave;
  assert.equal(removerFonteDossie(storage, chave).length, 0);
  assert.equal(limparDossiePesquisa(storage), true);
  assert.equal(storage.getItem(CHAVE_DOSSIE_PESQUISA), null);
});

test('dossiê local: preserva data da consulta externa sem confundir com data de publicação', () => {
  const storage = new MemoriaStorage();
  const consultadoEm = '2026-12-18T10:30:00.000Z';
  adicionarFonteDossie(storage, {
    ...fonte('fonte-externa'),
    categoria: 'externa',
    consultadoEm,
  });
  assert.equal(lerDossiePesquisa(storage)[0]?.consultadoEm, consultadoEm);
});

test('dossiê local: não duplica a mesma referência', () => {
  const storage = new MemoriaStorage();
  adicionarFonteDossie(storage, fonte('lc-214'));
  const duplicada = adicionarFonteDossie(storage, fonte('lc-214'));
  assert.deepEqual(duplicada, { ok: true, adicionada: false, total: 1 });
});

test('dossiê local: aceita somente links HTTPS sem credenciais ou caminhos internos WLF', () => {
  const storage = new MemoriaStorage();
  const casosInseguros = [
    { ...fonte('javascript'), urlFonte: 'javascript:alert(1)', hrefWlf: null },
    { ...fonte('credenciais'), urlFonte: 'https://usuario:senha@example.com/fonte', hrefWlf: null },
    { ...fonte('externo'), urlFonte: null, hrefWlf: '//site-externo.test/fonte' },
    { ...fonte('espacos'), urlFonte: null, hrefWlf: '/caminho com espaços' },
  ];
  for (const entrada of casosInseguros) {
    const resultado = adicionarFonteDossie(storage, entrada);
    assert.equal(resultado.ok, false);
    assert.equal(resultado.motivo, 'entrada_invalida');
  }
  assert.equal(lerDossiePesquisa(storage).length, 0);
});

test('dossiê local: salva apenas campos permitidos, sem consulta ou conteúdo de arquivos', () => {
  const storage = new MemoriaStorage();
  adicionarFonteDossie(storage, {
    ...fonte('publica'),
    consulta: 'CNPJ 00000000000000 cliente confidencial',
    xml: '<NFe>conteúdo de cliente</NFe>',
    historico: ['mensagem privada'],
  });
  const bruto = storage.getItem(CHAVE_DOSSIE_PESQUISA) ?? '';
  assert.equal(bruto.includes('CNPJ'), false);
  assert.equal(bruto.includes('<NFe>'), false);
  assert.equal(bruto.includes('historico'), false);
  assert.equal(lerDossiePesquisa(storage).length, 1);
});

test('dossiê local: limita a 50 referências e rejeita a 51ª', () => {
  const storage = new MemoriaStorage();
  for (let i = 0; i < LIMITE_FONTES_DOSSIE; i += 1) {
    assert.equal(adicionarFonteDossie(storage, fonte('fonte-' + i)).ok, true);
  }
  const excedente = adicionarFonteDossie(storage, fonte('fonte-excedente'));
  assert.equal(excedente.ok, false);
  assert.equal(excedente.motivo, 'limite_atingido');
  assert.equal(lerDossiePesquisa(storage).length, LIMITE_FONTES_DOSSIE);
});

test('dossiê local: trata armazenamento corrompido ou indisponível sem quebrar a página', () => {
  const corrompido = new MemoriaStorage();
  corrompido.setItem(CHAVE_DOSSIE_PESQUISA, '{json inválido');
  assert.deepEqual(lerDossiePesquisa(corrompido), []);

  const indisponivel = {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('blocked'); },
  };
  const resultado = adicionarFonteDossie(indisponivel, fonte('falha'));
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'armazenamento_indisponivel');
  assert.equal(limparDossiePesquisa(indisponivel), false);
});
