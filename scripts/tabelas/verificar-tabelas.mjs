#!/usr/bin/env node
/**
 * Verifica a integridade das tabelas oficiais versionadas e imprime o resultado.
 * Não acessa a rede e não altera arquivos. Retorna código 1 se houver divergência.
 */
import { verificarIntegridadeTabelasOficiais } from '../../src/lib/assistente/tabelas-oficiais.ts';
import { FONTES_OFICIAIS_PENDENTES, REGISTRO_TABELAS_OFICIAIS } from '../../src/lib/assistente/registro-tabelas.ts';

const resultado = verificarIntegridadeTabelasOficiais();
console.log('[Tabelas] Verificação de integridade: ' + (resultado.ok ? 'OK' : 'FALHA'));
for (const item of resultado.itens) {
  console.log('  - ' + item.id + ': ' + (item.ok ? 'OK' : 'FALHA') + ' · registros ' + item.totalEncontrado + ' · hash ' + item.hashCalculado + (item.hashRegistrado === item.hashCalculado ? ' (confere)' : ' (divergente: ' + item.hashRegistrado + ')'));
  for (const erro of item.erros) console.log('      ! ' + erro);
}
console.log('[Tabelas] Registro central: ' + REGISTRO_TABELAS_OFICIAIS.length + ' tabela(s); fontes ainda não integradas como base local: ' + FONTES_OFICIAIS_PENDENTES.map((fonte) => fonte.id).join(', ') + '.');
if (!resultado.ok) process.exitCode = 1;
