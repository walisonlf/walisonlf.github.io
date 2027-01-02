import test from 'node:test';
import assert from 'node:assert/strict';

import {
  anosPadraoLinhaTempo,
  construirLinhaTempo,
  dataISOValida,
  dobrarLinhaIcs,
  escaparTextoIcs,
  eventosDoAno,
  filtrarEventos,
  formatarDataIcs,
  gerarIcs,
  ordenarEventos,
  proximosEventos,
  type EventoCalendario,
} from '../src/lib/calendario.ts';
import { eventosCalendario } from '../src/data/calendario.ts';
import { cronogramaReforma } from '../src/data/reforma-tributaria.ts';

test('calendário: coleção tem ids únicos, datas válidas e fontes http(s)', () => {
  assert.ok(eventosCalendario.length >= 6);
  const ids = new Set<string>();
  for (const evento of eventosCalendario) {
    assert.ok(evento.id, 'evento precisa de id');
    assert.equal(ids.has(evento.id), false, `id duplicado: ${evento.id}`);
    ids.add(evento.id);
    assert.equal(dataISOValida(evento.data), true, `data inválida em ${evento.id}: ${evento.data}`);
    assert.ok(evento.titulo.length > 5);
    assert.ok(evento.descricao.length > 20);
    assert.ok(['publicado', 'regulamentacao', 'projecao'].includes(evento.status));
    const url = new URL(evento.fonteUrl);
    assert.ok(url.protocol === 'http:' || url.protocol === 'https:');
  }
  const ano = (data: string) => Number(data.slice(0, 4));
  assert.ok(eventosCalendario.some((e) => ano(e.data) === 2026));
  assert.ok(eventosCalendario.some((e) => ano(e.data) === 2027));
  assert.ok(eventosCalendario.some((e) => ano(e.data) === 2033));
});

test('calendário: incorpora a decisão de 21/12/2026 e não antecipa a cobrança para janeiro', () => {
  const inicio = eventosCalendario.find((evento) => evento.id === 'reforma-2027-cbs-fim-pis-cofins');
  assert.ok(inicio);
  assert.equal(inicio.data, '2027-03-01');
  assert.match(inicio.titulo, /cobrança efetiva de CBS, IBS e Imposto Seletivo/i);
  assert.match(inicio.descricao, /pedido de destaque do ministro Flávio Dino/i);
  assert.match(inicio.descricao, /Plenário presencial, sem data definida/i);
  assert.match(inicio.descricao, /decisão individual continua eficaz/i);
  assert.doesNotMatch(inicio.descricao, /ad referendum do Plenário/i);
  assert.match(inicio.descricao, /PIS\/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS/i);

  const testes = eventosCalendario.find((evento) => evento.id === 'reforma-2027-periodo-teste-estendido');
  assert.ok(testes);
  assert.equal(testes.data, '2027-01-01');
  assert.match(testes.descricao, /janeiro e fevereiro de 2027/i);
  assert.match(testes.descricao, /regime tributário vigente em 31\/12\/2026/i);

  const etapa2027 = cronogramaReforma.find((etapa) => etapa.periodo === '2027');
  assert.ok(etapa2027);
  assert.match(etapa2027.descricao, /01\/03\/2027/);
  assert.match(etapa2027.descricao, /pedido de destaque/i);
  assert.match(etapa2027.descricao, /Plenário presencial/i);
  assert.match(etapa2027.descricao, /decisão individual continua eficaz/i);
  assert.doesNotMatch(etapa2027.descricao, /ad referendum|aguarda referendo/i);
  assert.doesNotMatch(etapa2027.descricao, /Em 01\/01\/2027, PIS e Cofins são extintos/i);
});

test('calendário: split payment opcional e B2B na 1ª etapa conforme comunicado de 30/12/2026', () => {
  const texto = eventosCalendario.map((evento) => evento.titulo + ' ' + evento.descricao).join('\n').toLowerCase();
  assert.doesNotMatch(texto, /10,4% em 2027 e 2028/);
  const split = eventosCalendario.find((evento) => evento.id === 'reforma-2027-split-payment');
  assert.ok(split);
  assert.match(split.titulo, /opcional e só B2B/i);
  assert.match(split.descricao, /comunicado conjunto RFB\/CGIBS de 30\/12\/2026/i);
  assert.match(split.descricao, /conclusão prevista para 2028/i);
  assert.match(split.descricao, /não altera o início da cobrança/i);
  assert.doesNotMatch(split.descricao, /genericamente facultativo/i);
  assert.ok(eventosCalendario.some((evento) => evento.id === 'reforma-2027-regime-transitorio-ato-15-2026'));
  const seletivo = eventosCalendario.find((evento) => evento.id === 'reforma-2027-imposto-seletivo');
  assert.ok(seletivo);
  assert.match(seletivo.descricao, /02\/02\/2027/);
  assert.match(seletivo.descricao, /15\/03\/2027/);
  assert.match(seletivo.fonteUrl, /l15588\.htm/);
});

test('calendário: ordenação, eventos do ano e próximos eventos', () => {
  const ordenados = ordenarEventos(eventosCalendario);
  for (let i = 1; i < ordenados.length; i += 1) {
    assert.ok(ordenados[i - 1]!.data <= ordenados[i]!.data);
  }
  assert.ok(eventosDoAno(eventosCalendario, 2027).length >= 4);
  const agora = new Date('2026-12-15T12:00:00Z');
  const proximos = proximosEventos(eventosCalendario, agora, 3);
  assert.equal(proximos.length, 3);
  assert.ok(proximos.every((e) => e.data >= '2026-12-15'));
  assert.ok(proximos.some((e) => e.data.startsWith('2027-')));
  // Evento passado não aparece como próximo.
  assert.equal(
    eventosDoAno(proximosEventos(eventosCalendario, new Date('2028-06-01T12:00:00Z'), 20), 2026)
      .length,
    0,
  );
});

test('calendário: filtros combinam ano, status, categoria e busca sem acento', () => {
  const nfse = filtrarEventos(eventosCalendario, { categoria: 'NFS-e' });
  assert.equal(nfse.length, 2);
  const busca = filtrarEventos(eventosCalendario, { busca: 'imposto seletivo' });
  assert.equal(busca.length, 2);
  assert.ok(busca.some((evento) => evento.id === 'reforma-2027-imposto-seletivo'));
  assert.ok(busca.some((evento) => evento.id === 'reforma-2027-cbs-fim-pis-cofins'));
  const status = filtrarEventos(eventosCalendario, { status: 'regulamentacao' });
  assert.ok(status.every((e) => e.status === 'regulamentacao'));
  const ano = filtrarEventos(eventosCalendario, { ano: 2029 });
  assert.equal(ano.length, 1);
  assert.equal(ano[0]!.data, '2029-01-01');
  assert.equal(filtrarEventos(eventosCalendario, { ano: 2030 }).length, 0);
});

test('linha do tempo: cobre 2026 a 2033 e distribui eventos e transição', () => {
  const anos = anosPadraoLinhaTempo();
  assert.deepEqual(anos, [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033]);
  const linha = construirLinhaTempo(cronogramaReforma, eventosCalendario);
  assert.equal(linha.length, 8);
  assert.equal(linha[0]!.ano, 2026);
  assert.equal(linha[7]!.ano, 2033);
  assert.ok(linha.find((e) => e.ano === 2027)!.eventos.length >= 4);
  for (let ano = 2029; ano <= 2032; ano += 1) {
    const etapa = linha.find((e) => e.ano === ano)!;
    assert.equal(etapa.titulo, 'Transição do ICMS e do ISS para o IBS');
    assert.equal(etapa.anoDaTransicao, ano - 2029 + 1);
    assert.equal(etapa.totalAnosTransicao, 4);
  }
  assert.equal(linha.find((e) => e.ano === 2033)!.eventos.length >= 1, true);
});

test('ics: gera calendário válido, escapa texto, dobra linhas e usa datas exclusivas', () => {
  assert.equal(escaparTextoIcs('A; B, C\\D\nE'), 'A\\; B\\, C\\\\D\\nE');
  assert.equal(formatarDataIcs('2027-01-01'), '20270101');
  assert.equal(formatarDataIcs('2027-12-31', 1), '20280101');
  assert.throws(() => formatarDataIcs('2027-13-01'));

  const longa = 'x'.repeat(260) + ' ação';
  const dobrada = dobrarLinhaIcs(longa);
  const partes = dobrada.split('\r\n ');
  assert.ok(partes.length > 3);
  assert.equal(partes.map((p) => (p.startsWith(' ') ? p.slice(1) : p)).join('').length, longa.length);
  for (const parte of partes) {
    assert.ok(new TextEncoder().encode(parte).length <= 75);
  }

  const eventos: EventoCalendario[] = [
    {
      id: 'evento-teste',
      data: '2027-02-02',
      titulo: 'Evento com acento: ação; teste, ok',
      descricao: 'Linha 1\nLinha 2 com ' + 'detalhe '.repeat(30),
      categoria: 'Reforma Tributária',
      status: 'publicado',
      fonteNome: 'Fonte oficial',
      fonteUrl: 'https://exemplo.gov.br/ato',
      notaData: 'Marco anual de referência.',
    },
  ];
  const ics = gerarIcs(eventos, {
    nome: 'Calendário WLF',
    descricao: 'Calendário de teste',
    siteUrl: 'https://wlfsolucoesfiscais.online/',
    agora: new Date('2026-12-15T12:00:00Z'),
  });

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal(ics.includes('\n') && !ics.includes('\r\n'), false);
  assert.match(ics, /DTSTART;VALUE=DATE:20270202\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20270203\r\n/);
  assert.match(ics, /UID:evento-teste@wlfsolucoesfiscais\.online\r\n/);
  assert.match(ics, /DTSTAMP:20261215T120000Z\r\n/);
  assert.match(ics, /SUMMARY:Evento com acento: ação\\; teste\\, ok/);
  assert.match(ics, /TRANSP:TRANSPARENT/);
  // Nenhuma linha física pode passar de 75 octetos.
  for (const linha of ics.split('\r\n')) {
    assert.ok(new TextEncoder().encode(linha).length <= 75, `linha longa: ${linha}`);
  }
});
