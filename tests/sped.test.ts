import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITACOES_SPED,
  LIMITE_SPED_CARACTERES,
  analisarArquivoSped,
} from '../src/lib/assistente/sped.ts';

function linha(...campos: string[]): string {
  return '|' + campos.join('|') + '|';
}

function arquivoIcms(opcoes: { indOper?: string; cfop?: string; cst?: string; indMov?: string; qtd9999?: string; comC100?: boolean } = {}): string {
  const {
    indOper = '1',
    cfop = '5102',
    cst = '000',
    indMov = '0',
    qtd9999,
    comC100 = true,
  } = opcoes;
  const registros: string[] = [];
  registros.push(linha('0000', '015', '0', '01/01/2026', '31/01/2026', 'EMPRESA TESTE', '12345678000199', '', 'SP', '123456789', '3550308', '', '', 'A', '0'));
  registros.push(linha('0001', '0'));
  if (comC100) registros.push(linha('C100', indOper, '0', 'PART', '55', '00', '1', '123', '', '01/01/2026', '01/01/2026', '100'));
  registros.push(linha('C170', '1', 'PROD', '', '1', 'UN', '100', '0', indMov, cst, cfop, 'NAT'));
  registros.push(linha('C990', '4'));
  registros.push(linha('9999', qtd9999 ?? String(registros.length + 1)));
  return registros.join('\n') + '\n';
}

function arquivoContribuicoes(opcoes: { cstPis?: string; cstCofins?: string; comC100?: boolean } = {}): string {
  const { cstPis = '01', cstCofins = '01', comC100 = true } = opcoes;
  const registros: string[] = [];
  // Registro 0000 oficial da EFD-Contribuições: campos 06/07 = DT_INI/DT_FIN.
  registros.push(linha('0000', '004', '0', '', '', '01/01/2026', '31/01/2026', 'EMPRESA TESTE', '12345678000199', 'SP', '3550308', '', '00', '1'));
  registros.push(linha('0001', '0'));
  if (comC100) registros.push(linha('C100', '1', '0', 'PART', '55', '00', '1', '123', '', '01/01/2026', '01/01/2026', '100'));
  // C170 possui 37 campos. CST_PIS é o campo 25 e CST_COFINS o campo 31.
  const item = new Array<string>(37).fill('');
  item[0] = 'C170';
  item[1] = '1';
  item[2] = 'PROD';
  item[4] = '1';
  item[5] = 'UN';
  item[6] = '100';
  item[7] = '0';
  item[8] = '0';
  item[9] = '000'; // CST_ICMS (campo 10), não confundir com CST PIS/Cofins
  item[10] = '5102'; // CFOP (campo 11, obrigatório no registro)
  item[14] = '0'; // VL_ICMS (campo 15)
  item[24] = cstPis; // campo 25
  item[30] = cstCofins; // campo 31
  registros.push(linha(...item));
  registros.push(linha('C990', '4'));
  registros.push(linha('9999', String(registros.length + 1)));
  return registros.join('\r\n') + '\r\n';
}

test('SPED: arquivo EFD ICMS/IPI válido é identificado sem achados', () => {
  const resultado = analisarArquivoSped(arquivoIcms());
  assert.equal(resultado.tipo, 'efd-icms-ipi');
  assert.equal(resultado.nomeTipo, 'EFD ICMS/IPI');
  assert.deepEqual(resultado.periodo, { inicio: '01/01/2026', fim: '31/01/2026' });
  assert.equal(resultado.totalRegistros, 6);
  assert.deepEqual(resultado.blocos.map((bloco) => bloco.bloco), ['0', '9', 'C']);
  assert.deepEqual(resultado.achados, []);
  assert.deepEqual(resultado.resumo, {
    errosEstruturais: 0, errosCadastro: 0, foraDeContexto: 0, divergenciasRelacionamento: 0, analisesComplementares: 0,
  });
  assert.equal(resultado.limitacoes.length, LIMITACOES_SPED.length + 1);
  assert.ok(resultado.registrosConferidos >= 5);
});

test('SPED: detecção de EFD-Contribuições e validação de CST de PIS/COFINS', () => {
  const valido = analisarArquivoSped(arquivoContribuicoes());
  assert.equal(valido.tipo, 'efd-contribuicoes');
  assert.equal(valido.nomeTipo, 'EFD-Contribuições');
  assert.deepEqual(valido.achados, []);
  assert.equal(valido.totalRegistros, 6);

  const invalido = analisarArquivoSped(arquivoContribuicoes({ cstPis: '1' }));
  assert.equal(invalido.tipo, 'efd-contribuicoes');
  assert.equal(invalido.achados.length, 1);
  assert.equal(invalido.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.equal(invalido.achados[0]?.campo, 'C170.CST_PIS/CST_COFINS');
  assert.equal(invalido.resumo.errosEstruturais, 1);


  const dataInicialInvalida = analisarArquivoSped(
    arquivoContribuicoes().replace(
      '|01/01/2026|31/01/2026|EMPRESA TESTE',
      '|31/02/2026|31/01/2026|EMPRESA TESTE',
    ),
  );
  assert.equal(dataInicialInvalida.tipo, 'efd-contribuicoes');
  assert.ok(dataInicialInvalida.achados.some((item) => item.campo === '0000.DT_INI/DT_FIN'));

  const cnpjInvalido = analisarArquivoSped(
    arquivoContribuicoes().replace('|12345678000199|SP|', '|123|SP|'),
  );
  assert.ok(cnpjInvalido.achados.some((item) => item.campo === '0000.CNPJ'));
  assert.equal(JSON.stringify(cnpjInvalido).includes('12345678000199'), false);

  const ufInvalida = analisarArquivoSped(
    arquivoContribuicoes().replace('|12345678000199|SP|', '|12345678000199|S|'),
  );
  assert.ok(ufInvalida.achados.some((item) => item.campo === '0000.UF'));

  const cofinsInvalido = analisarArquivoSped(arquivoContribuicoes({ cstCofins: '' }));
  assert.equal(cofinsInvalido.achados.length, 1);
  assert.equal(cofinsInvalido.achados[0]?.campo, 'C170.CST_PIS/CST_COFINS');

  const pisInvalido = analisarArquivoSped(arquivoContribuicoes({ cstPis: 'XX' }));
  assert.equal(pisInvalido.achados.length, 1);
  assert.equal(pisInvalido.achados[0]?.campo, 'C170.CST_PIS/CST_COFINS');

  const cstIcmsEValorIcmsNaoSaoCstContribuicao = analisarArquivoSped(
    arquivoContribuicoes({ cstPis: '01', cstCofins: '01' }),
  );
  assert.deepEqual(cstIcmsEValorIcmsNaoSaoCstContribuicao.achados, []);
});

test('SPED: CFOP fora de contexto gera divergência própria, distinta de erro de formato', () => {
  const foraContexto = analisarArquivoSped(arquivoIcms({ indOper: '0', cfop: '5102' }));
  assert.equal(foraContexto.achados.length, 1);
  const achado = foraContexto.achados[0]!;
  assert.equal(achado.tipoAchado, 'codigo-fora-de-contexto');
  assert.equal(achado.campo, 'C170.CFOP');
  assert.equal(achado.valor, '5102');
  assert.match(achado.motivo, /saída.*entrada/);
  assert.equal(foraContexto.resumo.foraDeContexto, 1);
  assert.equal(foraContexto.resumo.errosEstruturais, 0);

  const compativel = analisarArquivoSped(arquivoIcms({ indOper: '0', cfop: '1102' }));
  assert.deepEqual(compativel.achados, []);

  const interestadualInvalida = analisarArquivoSped(arquivoIcms({ indOper: '1', cfop: '6102' }));
  assert.deepEqual(interestadualInvalida.achados, []);
});

test('SPED: CFOP com formato inválido e CST de ICMS inválido são erros estruturais', () => {
  const cfopInvalido = analisarArquivoSped(arquivoIcms({ cfop: '512' }));
  assert.equal(cfopInvalido.achados.length, 1);
  assert.equal(cfopInvalido.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.equal(cfopInvalido.achados[0]?.campo, 'C170.CFOP');
  assert.match(cfopInvalido.achados[0]?.evidencia ?? '', /4 dígitos/);

  const cfopZero = analisarArquivoSped(arquivoIcms({ cfop: '0102' }));
  assert.equal(cfopZero.achados.length, 1);
  assert.equal(cfopZero.achados[0]?.tipoAchado, 'erro-estrutural');

  const cstInvalido = analisarArquivoSped(arquivoIcms({ cst: '00' }));
  assert.equal(cstInvalido.achados.length, 1);
  assert.equal(cstInvalido.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.equal(cstInvalido.achados[0]?.campo, 'C170.CST_ICMS');

  const semMovimento = analisarArquivoSped(arquivoIcms({ indMov: '1', cfop: '', cst: '' }));
  assert.deepEqual(semMovimento.achados, []);
  const semCfop = analisarArquivoSped(arquivoIcms({ indMov: '0', cfop: '' }));
  assert.equal(semCfop.achados.length, 1);
  assert.match(semCfop.achados[0]?.motivo ?? '', /sem CST de ICMS ou CFOP/);
});

test('SPED: C100/C170, 0000/9999, datas e QTD_LIN são conferidos estruturalmente', () => {
  const semC100 = analisarArquivoSped(arquivoIcms({ comC100: false }));
  assert.equal(semC100.achados.length, 1);
  assert.equal(semC100.achados[0]?.tipoAchado, 'divergencia-relacionamento');
  assert.equal(semC100.resumo.divergenciasRelacionamento, 1);

  const qtdErrada = analisarArquivoSped(arquivoIcms({ qtd9999: '99' }));
  assert.equal(qtdErrada.achados.length, 1);
  assert.equal(qtdErrada.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.match(qtdErrada.achados[0]?.motivo ?? '', /QTD_LIN|Quantidade de linhas/);

  const sem9999 = arquivoIcms().split('\n').filter((l) => !l.startsWith('|9999|')).join('\n');
  const rSem9999 = analisarArquivoSped(sem9999);
  assert.ok(rSem9999.achados.some((a) => a.motivo.includes('9999 não encontrado')));

  const sem0000 = arquivoIcms().split('\n').filter((l) => !l.startsWith('|0000|')).join('\n');
  const rSem0000 = analisarArquivoSped(sem0000);
  assert.ok(rSem0000.achados.some((a) => a.motivo.includes('0000 não encontrado')));
  assert.equal(rSem0000.tipo, 'nao-identificado');

  const dataInvertida = arquivoIcms().replace('|015|0|01/01/2026|31/01/2026|', '|015|0|31/01/2026|01/01/2026|');
  const rData = analisarArquivoSped(dataInvertida);
  assert.ok(rData.achados.some((a) => a.motivo.includes('posterior')));
  assert.equal(rData.periodo, null);

  const dataInvalida = arquivoIcms().replace('|015|0|01/01/2026|31/01/2026|', '|015|0|31/02/2026|31/01/2026|');
  const rDataInvalida = analisarArquivoSped(dataInvalida);
  assert.ok(rDataInvalida.achados.some((a) => a.motivo.includes('inválidas')));

  const registroEmbranco = arquivoIcms().replace('|0001|0|', '|0001|0|\n\n');
  const rBranco = analisarArquivoSped(registroEmbranco);
  assert.ok(rBranco.achados.some((a) => a.motivo.includes('Linha em branco')));

  const delimitadorRuim = arquivoIcms().replace('|0001|0|', '0001|0');
  const rDelim = analisarArquivoSped(delimitadorRuim);
  assert.ok(rDelim.achados.some((a) => a.motivo.includes('delimitadores')));
  assert.ok(rDelim.achados.some((a) => a.tipoAchado === 'erro-estrutural'));
});

test('SPED: não varia identificadores pessoais nos achados', () => {
  const resultado = analisarArquivoSped(arquivoIcms({ indOper: '0', cfop: '5102', cst: 'XX' }));
  const serializado = JSON.stringify(resultado);
  assert.ok(!serializado.includes('12345678000199'));
  assert.ok(!serializado.includes('EMPRESA TESTE'));
  assert.ok(!serializado.includes('123456789'));
  assert.ok(!serializado.includes('123456789'));

  const cnpjRuim = arquivoIcms().replace('12345678000199', '123');
  const rCnpj = analisarArquivoSped(cnpjRuim);
  const achadoCnpj = rCnpj.achados.find((a) => a.campo === '0000.CNPJ');
  assert.ok(achadoCnpj);
  assert.match(achadoCnpj.motivo, /valor não reproduzido/);
  assert.ok(!JSON.stringify(rCnpj).includes('12345678000199'));
});

test('SPED: arquivo vazio, acima do limite e formato não identificado', () => {
  const vazio = analisarArquivoSped('');
  assert.equal(vazio.tipo, 'nao-identificado');
  assert.equal(vazio.totalRegistros, 0);
  assert.deepEqual(vazio.achados, []);

  const grande = analisarArquivoSped('x'.repeat(LIMITE_SPED_CARACTERES + 1));
  assert.equal(grande.totalRegistros, 0);
  assert.equal(grande.achados.length, 1);
  assert.match(grande.achados[0]?.motivo ?? '', /excede o limite/);
  assert.equal(grande.achados[0]?.tipoAchado, 'erro-estrutural');

  const desconhecido = [linha('0000', '001', 'X', '', '', '', '', '01/01/2026', '31/01/2026'), linha('9999', '2')].join('\n');
  const rDesconhecido = analisarArquivoSped(desconhecido);
  assert.equal(rDesconhecido.tipo, 'nao-identificado');
  assert.equal(rDesconhecido.achados.length, 1);
  assert.equal(rDesconhecido.achados[0]?.tipoAchado, 'analise-complementar');

  const sem0000 = linha('|', 'x');
  const rMalformado = analisarArquivoSped(sem0000);
  assert.ok(rMalformado.achados.length > 0);
});

test('SPED: limitações deixam claro que não é o PVA oficial', () => {
  assert.ok(LIMITACOES_SPED.length >= 6);
  const texto = LIMITACOES_SPED.join(' ');
  assert.match(texto, /PVA oficial/);
  assert.match(texto, /Não confirma a existência do CFOP/);
  assert.match(texto, /CNPJ.*não são reproduzidos/);
});
