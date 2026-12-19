/**
 * Validador estrutural local de arquivos SPED (EFD ICMS/IPI e EFD-Contribuições).
 * Lê o conteúdo apenas em memória, sem rede, sem armazenamento e sem reproduzir
 * identificadores do contribuinte (CNPJ, CPF, nome, IE) nos achados.
 *
 * Cobre apenas regras estruturais documentadas nos leiautes oficiais:
 * delimitadores, registro 0000/9999, quantidade de linhas, datas do período,
 * presença de CNPJ/UF sem exibir valores, relação C100→C170, formato de CFOP
 * (com contexto de entrada/saída) e formato de CST. Não é o PVA oficial e não
 * confirma existência de CFOP/CST em tabelas não integradas.
 */
import { analisarCfop } from './codigos-fiscais.ts';
import type { Achado } from './tipos.ts';

export type TipoSped = 'efd-icms-ipi' | 'efd-contribuicoes' | 'nao-identificado';

export type ResultadoSped = {
  tipo: TipoSped;
  nomeTipo: string;
  totalRegistros: number;
  registrosConferidos: number;
  registrosNaoConferidos: number;
  blocos: Array<{ bloco: string; total: number }>;
  periodo: { inicio: string; fim: string } | null;
  achados: Achado[];
  resumo: {
    errosEstruturais: number;
    errosCadastro: number;
    foraDeContexto: number;
    divergenciasRelacionamento: number;
    analisesComplementares: number;
  };
  limitacoes: string[];
};

export const LIMITE_ARQUIVO_SPED_BYTES = 5 * 1024 * 1024;
export const LIMITE_SPED_CARACTERES = 5_000_000;
const MAX_ACHADOS_POR_CATEGORIA = 40;

export const LIMITACOES_SPED = [
  'Validação estrutural local e gradual: não é o PVA oficial, não transmite arquivo e não substitui a validação da SEFAZ ou da Receita Federal.',
  'Confere apenas regras estruturais documentadas nos leiautes (0000/9999, delimitadores, quantidade de linhas, datas do período, C100/C170, formato de CFOP e CST).',
  'Não valida assinatura digital, recibo, número do recibo, versão do leiaute nem todos os registros dos blocos.',
  'Não confirma a existência do CFOP em tabela oficial nem a adequação do CST a cada operação; apenas o formato e o contexto básico.',
  'Não recalcula tributos, alíquotas, bases de cálculo, créditos ou valores declarados.',
  'CNPJ, CPF, nome, IE e demais identificadores não são reproduzidos nos achados nem armazenados; o arquivo permanece neste navegador.',
];

const ACHADOS_VAZIOS = {
  errosEstruturais: 0,
  errosCadastro: 0,
  foraDeContexto: 0,
  divergenciasRelacionamento: 0,
  analisesComplementares: 0,
};

const REG_PRINCIPAIS_ICMS = new Set([
  '0000', '0001', '0150', '0200', '0990',
  'B001', 'B990',
  'C001', 'C100', 'C170', 'C190', 'C990',
  'D001', 'D990',
  'E001', 'E100', 'E990',
  'G001', 'G990',
  'H001', 'H990',
  'K001', 'K990',
  '1001', '1990',
  '9001', '9900', '9990', '9999',
]);

const REG_PRINCIPAIS_CONTRIBUICOES = new Set([
  '0000', '0001', '0110', '0140', '0150', '0200', '0990',
  'A001', 'A100', 'A990',
  'C001', 'C100', 'C170', 'C190', 'C500', 'C990',
  'D001', 'D100', 'D200', 'D500', 'D990',
  'F001', 'F100', 'F200', 'F500', 'F600', 'F990',
  'I001', 'I100', 'I200', 'I990',
  'M001', 'M100', 'M200', 'M500', 'M600', 'M990',
  '1001', '1990',
  '9001', '9900', '9990', '9999',
]);

type Contadores = typeof ACHADOS_VAZIOS;

function dataValida(texto: string): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!match) return false;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  if (mes < 1 || mes > 12 || dia < 1) return false;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

function dataParaNumero(texto: string): number {
  const [dia, mes, ano] = texto.split('/');
  return Date.UTC(Number(ano), Number(mes) - 1, Number(dia));
}

function campo(partes: string[], indice: number): string {
  return partes[indice] ?? '';
}

function criarAchado(
  achados: Achado[],
  contadores: Contadores,
  categoria: string,
  severidade: Achado['severidade'],
  nivelRisco: Achado['nivelRisco'],
  tipoAchado: Achado['tipoAchado'],
  motivo: string,
  extras: Partial<Pick<Achado, 'campo' | 'valor' | 'evidencia' | 'baseNormativa'>> = {},
): void {
  achados.push({
    id: 'sped-' + String(achados.length + 1).padStart(3, '0'),
    categoria,
    severidade,
    nivelRisco,
    tipoAchado,
    motivo,
    consequencia: 'O apontamento indica ponto de conferência estrutural; não conclui pela existência de erro fiscal nem substitui a validação oficial.',
    providencia: 'Revise a linha e o leiaute oficial do SPED; corrija o arquivo no sistema gerador e revalide antes de transmitir.',
    ...extras,
  });
  if (tipoAchado === 'erro-estrutural') contadores.errosEstruturais += 1;
  else if (tipoAchado === 'codigo-inexistente') contadores.errosCadastro += 1;
  else if (tipoAchado === 'codigo-fora-de-contexto') contadores.foraDeContexto += 1;
  else if (tipoAchado === 'divergencia-relacionamento') contadores.divergenciasRelacionamento += 1;
  else contadores.analisesComplementares += 1;
}

function limitarCategoria(achados: Achado[], contadores: Contadores, categoria: string): void {
  if (achados.filter((item) => item.categoria === categoria).length <= MAX_ACHADOS_POR_CATEGORIA) return;
  // Mantém os primeiros da categoria e remove os excedentes, registrando um aviso único.
  let vistos = 0;
  const filtrados: Achado[] = [];
  let removidos = 0;
  for (const item of achados) {
    if (item.categoria !== categoria) {
      filtrados.push(item);
      continue;
    }
    vistos += 1;
    if (vistos <= MAX_ACHADOS_POR_CATEGORIA) filtrados.push(item);
    else removidos += 1;
  }
  if (removidos > 0) {
    filtrados.push({
      id: 'sped-aviso-' + categoria,
      categoria,
      severidade: 'informacao',
      nivelRisco: 'baixo',
      tipoAchado: 'analise-complementar',
      motivo: 'Há mais ' + removidos + ' ocorrência(s) da mesma categoria não listadas individualmente para manter o relatório legível.',
      consequencia: 'O total de achados pode ser maior do que os itens exibidos nesta categoria.',
      providencia: 'Corrija as ocorrências listadas e revalide o arquivo para verificar as demais.',
    });
    achados.length = 0;
    achados.push(...filtrados);
  }
  void contadores;
}

function detectarTipo(partes0000: string[]): TipoSped {
  const p3 = campo(partes0000, 3);
  const p4 = campo(partes0000, 4);
  const p5 = campo(partes0000, 5);
  const p6 = campo(partes0000, 6);
  const p7 = campo(partes0000, 7);
  const pareceData = (valor: string) => /^\d{2}\/\d{2}\/\d{4}$/.test(valor);
  // Usa ao menos uma das datas nas posições do leiaute para identificar o tipo
  // mesmo quando a outra data está inválida e precisa ser apontada no relatório.
  if (pareceData(p4) || pareceData(p5)) return 'efd-icms-ipi';
  // No 0000 da EFD-Contribuições, DT_INI e DT_FIN são os campos 06 e 07.
  if ((p3 === '0' || p3 === '1') && (pareceData(p6) || pareceData(p7))) return 'efd-contribuicoes';
  return 'nao-identificado';
}

export function analisarArquivoSped(texto: string): ResultadoSped {
  const achados: Achado[] = [];
  const contadores: Contadores = { ...ACHADOS_VAZIOS };
  const limitacoes = [...LIMITACOES_SPED];

  if (typeof texto !== 'string' || texto.trim().length === 0) {
    return {
      tipo: 'nao-identificado',
      nomeTipo: 'arquivo vazio ou não informado',
      totalRegistros: 0,
      registrosConferidos: 0,
      registrosNaoConferidos: 0,
      blocos: [],
      periodo: null,
      achados: [],
      resumo: { ...ACHADOS_VAZIOS },
      limitacoes,
    };
  }

  if (texto.length > LIMITE_SPED_CARACTERES) {
    criarAchado(achados, contadores, 'Limite do validador', 'inconsistencia', 'alto', 'erro-estrutural',
      'O arquivo excede o limite local de 5 MB do validador estrutural e não foi analisado.',
      { evidencia: 'Tamanho do arquivo: ' + texto.length.toLocaleString('pt-BR') + ' caracteres.' });
    return {
      tipo: 'nao-identificado',
      nomeTipo: 'arquivo acima do limite',
      totalRegistros: 0,
      registrosConferidos: 0,
      registrosNaoConferidos: 0,
      blocos: [],
      periodo: null,
      achados,
      resumo: contadores,
      limitacoes,
    };
  }

  const linhasBrutas = texto.replace(/^\uFEFF/, '').split(/\r?\n/);
  while (linhasBrutas.length > 0 && linhasBrutas[linhasBrutas.length - 1] === '') linhasBrutas.pop();

  const linhas: Array<{ numero: number; conteudo: string }> = [];
  for (let i = 0; i < linhasBrutas.length; i += 1) {
    const bruta = linhasBrutas[i] ?? '';
    if (bruta.trim() === '') {
      criarAchado(achados, contadores, 'Delimitadores e linhas', 'atencao', 'baixo', 'erro-estrutural',
        'Linha em branco encontrada no arquivo.', { evidencia: 'Linha ' + (i + 1) + '.' });
      continue;
    }
    linhas.push({ numero: i + 1, conteudo: bruta.replace(/\r$/, '') });
  }

  if (linhas.length === 0) {
    criarAchado(achados, contadores, 'Delimitadores e linhas', 'inconsistencia', 'alto', 'erro-estrutural',
      'O arquivo não contém registros após a remoção de linhas em branco.');
    return {
      tipo: 'nao-identificado',
      nomeTipo: 'arquivo sem registros',
      totalRegistros: 0,
      registrosConferidos: 0,
      registrosNaoConferidos: 0,
      blocos: [],
      periodo: null,
      achados,
      resumo: contadores,
      limitacoes,
    };
  }

  type Registro = { numero: number; reg: string; partes: string[]; bemFormado: boolean };
  const registros: Registro[] = [];
  const blocosMap = new Map<string, number>();
  let malformados = 0;

  for (const linha of linhas) {
    const conteudo = linha.conteudo;
    const delimitadoresOk = conteudo.startsWith('|') && conteudo.endsWith('|') && conteudo.length >= 3;
    const partes = conteudo.split('|');
    const reg = partes[1] ?? '';
    const regOk = /^[A-Z0-9]{4}$/.test(reg);
    const bemFormado = delimitadoresOk && regOk;
    if (!bemFormado) {
      malformados += 1;
      if (malformados <= 20) {
        criarAchado(achados, contadores, 'Delimitadores e linhas', 'inconsistencia', 'alto', 'erro-estrutural',
          !delimitadoresOk
            ? 'Registro fora do padrão de delimitadores (deve iniciar e terminar com | e ter ao menos um campo).'
            : 'Código de registro (REG) ausente ou fora do padrão de 4 caracteres.',
          { evidencia: 'Linha ' + linha.numero + (regOk ? ' · REG ' + reg : ''), campo: regOk ? reg : undefined });
      }
    }
    registros.push({ numero: linha.numero, reg, partes, bemFormado });
    if (regOk) {
      const bloco = reg.charAt(0);
      blocosMap.set(bloco, (blocosMap.get(bloco) ?? 0) + 1);
    }
  }
  if (malformados > 20) {
    criarAchado(achados, contadores, 'Delimitadores e linhas', 'inconsistencia', 'alto', 'erro-estrutural',
      'Há ' + (malformados - 20) + ' outro(s) registro(s) com problema de delimitador ou REG não listados individualmente.');
  }

  const primeiro = registros[0];
  const ultimo = registros[registros.length - 1];
  const registro0000 = registros.find((item) => item.reg === '0000');
  const registro9999 = registros.find((item) => item.reg === '9999');

  let tipo: TipoSped = 'nao-identificado';
  let nomeTipo = 'não identificado';
  let periodo: { inicio: string; fim: string } | null = null;

  if (!registro0000) {
    criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
      'Registro de abertura 0000 não encontrado.', { baseNormativa: 'Leiaute EFD — registro 0000 (abertura do arquivo).' });
  } else {
    if (primeiro?.reg !== '0000') {
      criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
        'O registro 0000 não é o primeiro registro do arquivo.',
        { evidencia: 'Primeiro registro: ' + (primeiro?.reg || 'ilegível') + ' na linha ' + (primeiro?.numero ?? 0) + '.' });
    }
    const partes = registro0000.partes;
    tipo = detectarTipo(partes);
    const idxIni = tipo === 'efd-icms-ipi' ? 4 : tipo === 'efd-contribuicoes' ? 6 : -1;
    const idxFim = tipo === 'efd-icms-ipi' ? 5 : tipo === 'efd-contribuicoes' ? 7 : -1;
    if (tipo === 'nao-identificado') {
      nomeTipo = 'não identificado';
      criarAchado(achados, contadores, 'Identificação do arquivo', 'atencao', 'medio', 'analise-complementar',
        'Não foi possível identificar se o arquivo é EFD ICMS/IPI ou EFD-Contribuições pelo registro 0000. A conferência específica de CFOP/CST não foi aplicada.',
        { baseNormativa: 'Leiautes EFD ICMS/IPI e EFD-Contribuições — registro 0000.' });
    } else {
      nomeTipo = tipo === 'efd-icms-ipi' ? 'EFD ICMS/IPI' : 'EFD-Contribuições';
      const inicio = campo(partes, idxIni);
      const fim = campo(partes, idxFim);
      const inicioOk = dataValida(inicio);
      const fimOk = dataValida(fim);
      if (!inicioOk || !fimOk) {
        criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
          'Datas de início ou fim do período no registro 0000 ausentes ou inválidas (esperado DD/MM/AAAA).',
          { campo: '0000.DT_INI/DT_FIN', evidencia: 'Linha ' + registro0000.numero + '.' });
      } else if (dataParaNumero(inicio) > dataParaNumero(fim)) {
        criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
          'A data de início do período é posterior à data de fim no registro 0000.',
          { campo: '0000.DT_INI/DT_FIN', evidencia: inicio + ' a ' + fim + ' · linha ' + registro0000.numero + '.' });
      } else {
        periodo = { inicio, fim };
      }

      const camposMinimos = tipo === 'efd-icms-ipi' ? 16 : 16;
      if (partes.length < camposMinimos) {
        criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
          'Registro 0000 com quantidade de campos menor do que a prevista no leiaute para ' + nomeTipo + '.',
          { campo: '0000', evidencia: 'Linha ' + registro0000.numero + ' · ' + Math.max(partes.length - 2, 0) + ' campo(s) útil(eis).' });
      }
      if (tipo === 'efd-icms-ipi') {
        const cnpj = campo(partes, 7);
        const cpf = campo(partes, 8);
        if (!cpf && !/^\d{14}$/.test(cnpj)) {
          criarAchado(achados, contadores, 'Identificação do declarante', 'atencao', 'baixo', 'erro-estrutural',
            'CNPJ do declarante ausente ou fora do formato de 14 dígitos (valor não reproduzido por privacidade).',
            { campo: '0000.CNPJ', evidencia: 'Linha ' + registro0000.numero + '.' });
        }
        const uf = campo(partes, 9);
        if (!/^[A-Za-z]{2}$/.test(uf)) {
          criarAchado(achados, contadores, 'Identificação do declarante', 'atencao', 'baixo', 'erro-estrutural',
            'UF do declarante ausente ou fora do formato de duas letras.',
            { campo: '0000.UF', evidencia: 'Linha ' + registro0000.numero + '.' });
        }
      } else {
        const cnpj = campo(partes, 9);
        if (!/^\d{14}$/.test(cnpj)) {
          criarAchado(achados, contadores, 'Identificação do declarante', 'atencao', 'baixo', 'erro-estrutural',
            'CNPJ do declarante ausente ou fora do formato de 14 dígitos (valor não reproduzido por privacidade).',
            { campo: '0000.CNPJ', evidencia: 'Linha ' + registro0000.numero + '.' });
        }
        const uf = campo(partes, 10);
        if (!/^[A-Za-z]{2}$/.test(uf)) {
          criarAchado(achados, contadores, 'Identificação do declarante', 'atencao', 'baixo', 'erro-estrutural',
            'UF do declarante ausente ou fora do formato de duas letras.',
            { campo: '0000.UF', evidencia: 'Linha ' + registro0000.numero + '.' });
        }
      }
    }
  }

  if (!registro9999) {
    criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
      'Registro de encerramento 9999 não encontrado.', { baseNormativa: 'Leiaute EFD — registro 9999 (encerramento do arquivo).' });
  } else {
    if (ultimo?.reg !== '9999') {
      criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
        'O registro 9999 não é o último registro do arquivo.',
        { evidencia: 'Último registro: ' + (ultimo?.reg || 'ilegível') + ' na linha ' + (ultimo?.numero ?? 0) + '.' });
    }
    const qtdInformada = campo(registro9999.partes, 2);
    if (!/^\d+$/.test(qtdInformada)) {
      criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
        'Quantidade de linhas (QTD_LIN) ausente ou não numérica no registro 9999.',
        { campo: '9999.QTD_LIN', evidencia: 'Linha ' + registro9999.numero + '.' });
    } else if (Number(qtdInformada) !== linhas.length) {
      criarAchado(achados, contadores, 'Abertura e encerramento', 'inconsistencia', 'alto', 'erro-estrutural',
        'Quantidade de linhas informada no registro 9999 difere do total de registros do arquivo.',
        { campo: '9999.QTD_LIN', evidencia: 'Informado: ' + qtdInformada + ' · encontrado: ' + linhas.length + '.' });
    }
  }

  const principais = tipo === 'efd-contribuicoes' ? REG_PRINCIPAIS_CONTRIBUICOES : REG_PRINCIPAIS_ICMS;
  let registrosConferidos = 0;
  let registrosNaoConferidos = 0;
  let operacaoDocumento: '0' | '1' | null = null;
  let c170SemC100 = 0;
  let cstIcmsInvalidos = 0;
  let cfopAusentes = 0;
  let cstContribInvalidos = 0;

  if (tipo !== 'nao-identificado') {
    for (const registro of registros) {
      if (!registro.bemFormado) continue;
      if (principais.has(registro.reg)) registrosConferidos += 1;
      else registrosNaoConferidos += 1;

      if (registro.reg === 'C100') {
        const indOper = campo(registro.partes, 2);
        if (indOper !== '0' && indOper !== '1') {
          criarAchado(achados, contadores, 'Documentos fiscais (C100)', 'atencao', 'medio', 'erro-estrutural',
            'Indicador de operação (IND_OPER) do registro C100 diferente de 0 (entrada) ou 1 (saída).',
            { campo: 'C100.IND_OPER', evidencia: 'Linha ' + registro.numero + '.' });
          operacaoDocumento = null;
        } else {
          operacaoDocumento = indOper;
        }
        continue;
      }

      if (registro.reg === 'C170') {
        if (operacaoDocumento === null) {
          c170SemC100 += 1;
          if (c170SemC100 <= 20) {
            criarAchado(achados, contadores, 'Itens de documentos (C170)', 'inconsistencia', 'medio', 'divergencia-relacionamento',
              'Registro C170 encontrado sem registro C100 imediatamente anterior que identifique o documento e o sentido da operação.',
              { campo: 'C170', evidencia: 'Linha ' + registro.numero + '.', baseNormativa: 'Leiaute EFD — hierarquia C100 → C170.' });
          }
          continue;
        }
        const partes = registro.partes;
        if (tipo === 'efd-icms-ipi') {
          const indMov = campo(partes, 9);
          const cst = campo(partes, 10);
          const cfop = campo(partes, 11).trim();
          if (indMov === '0' && (cst === '' || cfop === '')) {
            criarAchado(achados, contadores, 'Itens de documentos (C170)', 'inconsistencia', 'alto', 'erro-estrutural',
              'Item com movimentação (IND_MOV = 0) sem CST de ICMS ou CFOP informado.',
              { campo: 'C170.CST_ICMS/CFOP', evidencia: 'Linha ' + registro.numero + '.' });
          }
          if (cst !== '' && !/^\d{3}$/.test(cst)) {
            cstIcmsInvalidos += 1;
            if (cstIcmsInvalidos <= 20) {
              criarAchado(achados, contadores, 'Itens de documentos (C170)', 'atencao', 'medio', 'erro-estrutural',
                'CST de ICMS/CSOSN fora do formato de 3 dígitos no registro C170.',
                { campo: 'C170.CST_ICMS', evidencia: 'Linha ' + registro.numero + '.' });
            }
          }
          if (cfop === '') {
            if (indMov === '0') cfopAusentes += 1;
          } else {
            const analise = analisarCfop(cfop);
            if (!analise.formatoValido) {
              criarAchado(achados, contadores, 'Itens de documentos (C170)', 'inconsistencia', 'alto', 'erro-estrutural',
                'CFOP fora do formato esperado de 4 dígitos com primeiro dígito válido (1 a 7).',
                { campo: 'C170.CFOP', valor: cfop, evidencia: analise.problemas.join(' ') + ' Linha ' + registro.numero + '.' });
            } else {
              const esperado: 'entrada' | 'saida' = operacaoDocumento === '0' ? 'entrada' : 'saida';
              if (analise.tipoOperacao !== esperado) {
                criarAchado(achados, contadores, 'Itens de documentos (C170)', 'inconsistencia', 'alto', 'codigo-fora-de-contexto',
                  'CFOP indica ' + (analise.tipoOperacao === 'entrada' ? 'entrada' : 'saída') + ', mas o documento C100 está marcado como ' + (esperado === 'entrada' ? 'entrada (IND_OPER = 0)' : 'saída (IND_OPER = 1)') + '.',
                  { campo: 'C170.CFOP', valor: cfop, evidencia: 'Linha ' + registro.numero + ' · abrangência: ' + analise.abrangencia + '.', baseNormativa: 'Convenio s/nº 1970 — CFOP: 1º dígito indica entrada/saída.' });
              }
            }
          }
        } else {
          // C170 tem campos próprios de CST PIS (25) e CST COFINS (31).
          // Os índices 10 e 15 são CST_ICMS e VL_BC_ICMS, não CST das contribuições.
          const cstPis = campo(partes, 25);
          const cstCofins = campo(partes, 31);
          if (!/^\d{2}$/.test(cstPis) || !/^\d{2}$/.test(cstCofins)) {
            cstContribInvalidos += 1;
            if (cstContribInvalidos <= 20) {
              criarAchado(achados, contadores, 'Itens de documentos (C170)', 'atencao', 'medio', 'erro-estrutural',
                'CST de PIS ou de COFINS fora do formato de 2 dígitos no registro C170.',
                { campo: 'C170.CST_PIS/CST_COFINS', evidencia: 'Linha ' + registro.numero + '.' });
            }
          }
        }
      }
      if (registro.reg === 'C990' || registro.reg === '9999') operacaoDocumento = null;
    }
    if (c170SemC100 > 20) {
      criarAchado(achados, contadores, 'Itens de documentos (C170)', 'inconsistencia', 'medio', 'divergencia-relacionamento',
        'Há ' + (c170SemC100 - 20) + ' outro(s) registro(s) C170 sem C100 anterior não listados individualmente.');
    }
  }

  limitarCategoria(achados, contadores, 'Delimitadores e linhas');
  limitarCategoria(achados, contadores, 'Itens de documentos (C170)');

  if (tipo === 'efd-icms-ipi' && registrosConferidos > 0) {
    limitacoes.push('A existência dos CFOPs e CSTs informados não foi conferida contra tabela oficial completa (CFOP não integrado como base local); apenas formato e coerência básica.');
    if (cfopAusentes > 0) {
      limitacoes.push('Foram encontrados ' + cfopAusentes + ' item(ns) com movimentação sem CFOP; o leiaute pode admitir exceções que este validador não distingue.');
    }
  }
  if (registrosNaoConferidos > 0) {
    limitacoes.push(registrosNaoConferidos.toLocaleString('pt-BR') + ' registro(s) de tipos não abrangidos por esta etapa do validador não foram conferidos individualmente.');
  }

  const blocos = [...blocosMap.entries()]
    .map(([bloco, total]) => ({ bloco, total }))
    .sort((a, b) => a.bloco.localeCompare(b.bloco));

  return {
    tipo,
    nomeTipo,
    totalRegistros: linhas.length,
    registrosConferidos,
    registrosNaoConferidos,
    blocos,
    periodo,
    achados,
    resumo: contadores,
    limitacoes,
  };
}
