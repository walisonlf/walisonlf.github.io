import test from 'node:test';
import assert from 'node:assert/strict';

import { dataHojeSaoPaulo, type EventoCalendario } from '../src/lib/calendario.ts';
import { eventosCalendario } from '../src/data/calendario.ts';
import { statusDeCalendario } from '../src/lib/assistente/calendario-ponte.ts';
import { consultarObrigacoes } from '../src/lib/assistente/obrigacoes.ts';
import { marcosTransicao } from '../src/lib/assistente/reforma.ts';

test('calendário fiscal: status padrão usa a data atual de São Paulo, não uma data fixa', () => {
  const hoje = dataHojeSaoPaulo();
  const eventoHoje: EventoCalendario = {
    id: 'teste-data-hoje',
    data: hoje,
    titulo: 'Evento fiscal de teste na data local atual',
    descricao: 'Evento sintético para verificar classificação temporal.',
    categoria: 'Teste',
    status: 'publicado',
    fonteNome: 'Fonte oficial sintética',
    fonteUrl: 'https://example.gov.br/teste',
  };

  assert.equal(statusDeCalendario(eventoHoje), 'vigente');
  assert.equal(statusDeCalendario(eventoHoje, hoje), 'vigente');

  const marcos = marcosTransicao();
  for (const evento of eventosCalendario) {
    const marco = marcos.find((item) => item.id === evento.id);
    assert.ok(marco, 'marco não encontrado: ' + evento.id);
    assert.equal(marco.statusFonte, statusDeCalendario(evento, hoje), evento.id);
  }

  const prazos = consultarObrigacoes('reforma tributária');
  for (const prazo of prazos) {
    assert.equal(prazo.statusFonte, statusDeCalendario(prazo.evento, hoje), prazo.evento.id);
  }
});
