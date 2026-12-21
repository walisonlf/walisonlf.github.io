import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compararCreditoPresumido,
  extrairCreditoPresumidoHtml,
  gerarArquivoCreditoPresumido,
  hashCreditoPresumidoDados,
  validarCreditoPresumido,
} from '../scripts/tabelas/credito-presumido-core.mjs';

const html = `
<!doctype html>
<html lang="pt-BR">
  <body>
    <h1>Tabela de Crédito Presumido</h1>
    <h4>Detalhes do Crédito Presumido 1</h4>
    <p>Código: 1 Descrição: Crédito presumido da aquisição de bens e serviços de produtor rural não contribuinte, observado o art. 168 da Lei Complementar nº 214, de 2025.</p>
    <h5>Configurações:</h5>
    <p>Apropria DFE: Não Apropria Evento: Sim Deduz Crédito Presumido: Não Declaração de Pagamento: Sim NFe: Sim NFCe: Não CTe: Não NFSe: Sim</p>
    <h5>IBS (Imposto sobre Bens e Serviços)</h5>
    <p>Aplicável: Sim Início Vigência: 01/01/2027 Fim Vigência: Indeterminado</p>
    <h5>CBS (Contribuição sobre Bens e Serviços)</h5>
    <p>Aplicável: Sim Início Vigência: 01/01/2027 Fim Vigência: Indeterminado</p>

    <h4>Detalhes do Crédito Presumido 8</h4>
    <p>Código: 8 Descrição: Crédito presumido na aquisição por contribuinte na Zona Franca de Manaus, observado o art. 447 da Lei Complementar nº 214, de 2025.</p>
    <h5>Configurações:</h5>
    <p>Apropria DFE: Não Apropria Evento: Sim Deduz Crédito Presumido: Não Declaração de Pagamento: Não NFe: Sim NFCe: Não CTe: Não NFSe: Não</p>
    <h5>IBS (Imposto sobre Bens e Serviços)</h5>
    <p>Aplicável: Sim Início Vigência: Não informado Fim Vigência: Indeterminado</p>
    <h5>CBS (Contribuição sobre Bens e Serviços)</h5>
    <p>Aplicável: Não</p>
  </body>
</html>
`;

test('cCredPres: extrai códigos, indicadores documentais e vigências de IBS/CBS', () => {
  const dados = extrairCreditoPresumidoHtml(html);
  assert.equal(dados.length, 2);
  assert.equal(dados[0]?.codigo, '1');
  assert.doesNotMatch(dados[0]?.descricao ?? '', /Configurações:/i);
  assert.equal(dados[0]?.apropriaDfe, false);
  assert.equal(dados[0]?.apropriaEvento, true);
  assert.equal(dados[0]?.documentos.nfse, true);
  assert.equal(dados[0]?.ibs.inicioVigencia, '2027-01-01');
  assert.equal(dados[0]?.cbs.aplicavel, true);
  assert.equal(dados[1]?.codigo, '8');
  assert.equal(dados[1]?.ibs.aplicavel, true);
  assert.equal(dados[1]?.ibs.inicioVigencia, null);
  assert.equal(dados[1]?.cbs.aplicavel, false);
});

test('cCredPres: rejeita página que não contém detalhes ou indicadores incompletos', () => {
  assert.throws(() => extrairCreditoPresumidoHtml('<html><body>Tabela de Crédito Presumido</body></html>'), /Nenhum detalhe/);
  const incompleto = html.replace('Apropria DFE: Não Apropria Evento: Sim Deduz Crédito Presumido: Não Declaração de Pagamento: Sim NFe: Sim NFCe: Não CTe: Não NFSe: Sim', 'Apropria DFE: Não');
  assert.throws(() => extrairCreditoPresumidoHtml(incompleto), /Configurações ou indicadores incompletos/);
});

test('cCredPres: valida unicidade, ordenação e vigência e gera snapshot com hash', () => {
  const dados = extrairCreditoPresumidoHtml(html);
  assert.equal(validarCreditoPresumido(dados).length, 2);
  assert.throws(() => validarCreditoPresumido([dados[0]!, dados[0]!]), /duplicado/);
  const alterado = dados.map((item) => ({ ...item, descricao: item.codigo === '1' ? item.descricao + ' alteração' : item.descricao }));
  assert.deepEqual(compararCreditoPresumido(dados, dados).mudou, false);
  assert.deepEqual(compararCreditoPresumido(dados, alterado).alterados, ['1']);
  assert.match(hashCreditoPresumidoDados(dados), /^[0-9a-f]{64}$/);
  const arquivo = gerarArquivoCreditoPresumido(dados, {
    versao: 'IT 2025.002 v1.70',
    ato: 'Tabela de Código de Crédito Presumido do IBS/CBS',
    publicadoEm: '2026-10-01',
    consultadoEm: '2026-12-21',
  });
  assert.match(arquivo.conteudo, /CREDITO_PRESUMIDO_IBSCBS/);
  assert.equal(arquivo.hashConteudo, hashCreditoPresumidoDados(dados));
  assert.throws(() => gerarArquivoCreditoPresumido(dados, { versao: '', ato: '', publicadoEm: '2026-10-01' }), /obrigatórios/);
});
