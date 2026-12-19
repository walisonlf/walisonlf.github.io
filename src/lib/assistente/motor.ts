import {
  buscarNaBase,
  LIMITACOES_ASSISTENTE,
  type EntradaAssistente,
} from '../assistente-fiscal.ts';
import { formatarMoeda } from '../format.ts';
import { atividadePorId, type Atividade } from './atividades.ts';
import { camposPorAtividade, validarColeta, validarDataISO } from './coleta.ts';
import { classificarIntencao, type ResultadoIntencao } from './intencao.ts';
import { combinarFontes, FONTES_REFERENCIA, fontesDeReferencia, selecionarFontes } from './fontes.ts';
import { fontesTabelasOficiais } from './tabelas-oficiais.ts';
import { auditarCadastroCsv } from './cadastro.ts';
import {
  calcularSplitComMemoria,
  compararMargens,
  validarEntradasMargem,
  validarEntradasSplit,
} from './calculos.ts';
import { auditarCodigos, diagnosticarOperacao, diagnosticarRiscos, diagnosticarTributario } from './diagnostico.ts';
import { consultarObrigacoes, eventosParaFontes } from './obrigacoes.ts';
import { diagnosticarMaturidade, marcosTransicao } from './reforma.ts';
import { montarRelatorio, planoDosRiscos, relatorioDaResposta } from './relatorio.ts';
import { CRITERIOS_RISCO, consolidarRiscos, criarAchado, resumoRiscos } from './riscos.ts';
import { analisarXmlNFe } from './xml-analise.ts';
import type {
  Achado,
  AtividadeId,
  DadosColetados,
  FonteRastreavel,
  MemoriaCalculo,
  RelatorioAssistente,
  RespostaAssistente,
  SecaoResposta,
  TabelaResposta,
} from './tipos.ts';

export type EntradaAnalise = {
  atividade: AtividadeId;
  dados?: DadosColetados;
  texto?: string;
  xml?: string;
  csv?: string;
  base: EntradaAssistente[];
  data?: string;
  gerarRelatorio?: boolean;
};

type ResultadoFluxo = {
  titulo: string;
  conclusao: string;
  secoes: SecaoResposta[];
  achados: Achado[];
  fontesFluxo?: FonteRastreavel[];
  informacoesPendentes?: string[];
  limitacoes?: string[];
  calculos?: MemoriaCalculo[];
  simples?: boolean;
  relatorioDados?: {
    objetivo?: string;
    cenario?: string;
    dados?: Array<{ rotulo: string; valor: string }>;
    premissas?: string[];
  };
  relatorio?: RelatorioAssistente;
};

function secao(
  id: string,
  titulo: string,
  opcoes: { texto?: string; itens?: string[]; tabela?: TabelaResposta; destaque?: boolean } = {},
): SecaoResposta {
  const resultado: SecaoResposta = { id, titulo };
  if (opcoes.texto !== undefined) resultado.texto = opcoes.texto;
  if (opcoes.itens !== undefined) resultado.itens = opcoes.itens;
  if (opcoes.tabela !== undefined) resultado.tabela = opcoes.tabela;
  if (opcoes.destaque) resultado.destaque = true;
  return resultado;
}

function unicos(lista: string[]): string[] {
  const vistos = new Set<string>();
  const resultado: string[] = [];
  for (const item of lista) {
    const limpo = item.trim();
    if (!limpo || vistos.has(limpo)) continue;
    vistos.add(limpo);
    resultado.push(limpo);
  }
  return resultado;
}

function textoDe(dados: DadosColetados, chave: string): string {
  const valor = dados[chave];
  if (valor === undefined || valor === null) return '';
  return String(valor).trim();
}

function comoNumero(dados: DadosColetados, chave: string): number | null {
  const valor = dados[chave];
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function rotuloCampo(atividade: AtividadeId, chave: string): string {
  const campo = (camposPorAtividade[atividade] ?? []).find((item) => item.id === chave);
  return campo?.rotulo ?? chave;
}

function dadosRotulados(atividade: AtividadeId, dados: DadosColetados): Array<{ rotulo: string; valor: string }> {
  const linhas: Array<{ rotulo: string; valor: string }> = [];
  for (const [chave, valor] of Object.entries(dados)) {
    if (valor === undefined || valor === null || String(valor).trim() === '') continue;
    const texto = String(valor).replace(/\s+/g, ' ').trim();
    linhas.push({
      rotulo: rotuloCampo(atividade, chave),
      valor: texto.length > 220 ? texto.slice(0, 217) + '...' : texto,
    });
  }
  return linhas;
}

function resumirCenario(atividade: AtividadeId, dados: DadosColetados): string {
  const itens = dadosRotulados(atividade, dados).slice(0, 4).map((item) => item.rotulo + ': ' + item.valor);
  return itens.length > 0 ? itens.join('; ') : 'Cenário descrito na atividade.';
}

function dataAtualLocalISO(): string {
  const agora = new Date();
  const ano = String(agora.getFullYear()).padStart(4, '0');
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return ano + '-' + mes + '-' + dia;
}

function dataFormatadaCurta(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? match[3] + '/' + match[2] + '/' + match[1] : iso;
}

function respostaPendente(
  atividadeId: AtividadeId,
  intencao: ResultadoIntencao['intencao'],
  titulo: string,
  motivo: string,
  pendencias: string[],
  dados: DadosColetados,
  fontes: FonteRastreavel[],
  orientacao: string[] = [],
): RespostaAssistente {
  const secoes: SecaoResposta[] = [];
  if (Object.keys(dados).length > 0) {
    secoes.push(secao('dados', 'Dados recebidos', {
      tabela: {
        colunas: ['Campo', 'Valor'],
        linhas: dadosRotulados(atividadeId, dados).map((item) => [item.rotulo, item.valor]),
      },
    }));
  }
  secoes.push(secao('pendentes', 'Informações necessárias', { itens: pendencias, destaque: true }));
  if (orientacao.length > 0) secoes.push(secao('orientacao', 'Como continuar', { itens: orientacao }));
  return {
    atividade: atividadeId,
    intencao,
    titulo,
    conclusao: motivo,
    secoes,
    achados: [criarAchado({
      prefixo: 'pendente-' + atividadeId,
      categoria: 'Informação insuficiente',
      severidade: 'limitacao',
      motivo,
      consequencia: 'Sem os dados mínimos, qualquer conclusão seria suposição.',
      providencia: pendencias[0] ?? 'Completar as informações indicadas.',
    })],
    fontes,
    informacoesPendentes: unicos(pendencias),
    limitacoes: [...LIMITACOES_ASSISTENTE],
    calculos: [],
    simples: false,
    pendente: true,
  };
}

function analisarErro(dados: DadosColetados): ResultadoFluxo {
  const pendencias: string[] = [];
  const codigo = textoDe(dados, 'codigoErro');
  const documento = textoDe(dados, 'documento');
  const periodo = textoDe(dados, 'periodo');
  if (!codigo) pendencias.push('Informar o código ou a mensagem completa do sistema emissor, se disponível.');
  if (!documento) pendencias.push('Confirmar se o erro ocorre na emissão, no cadastro, na escrituração ou na apuração.');
  if (!periodo) pendencias.push('Informar o período de referência do erro.');

  const roteiro = [
    'Registrar a mensagem completa, o campo apontado e o passo em que o erro ocorre.',
    'Reproduzir o cenário em ambiente de homologação ou com massa de teste controlada, sem alterar o documento original.',
    'Conferir cadastro do item (NCM, CFOP, CST/CSOSN, unidade) e dados do emitente/destinatário.',
    'Validar a regra citada na mensagem na documentação oficial do sistema e na legislação vigente.',
    'Corrigir a causa documentada e registrar a evidência antes de reemitir ou transmitir.',
  ];

  return {
    titulo: 'Investigação de erro tributário',
    conclusao: 'O erro relatado precisa ser confirmado no documento e na mensagem completa do sistema. ' +
      (pendencias.length > 0
        ? 'Ainda faltam dados para direcionar a causa; siga o roteiro abaixo sem presumir a regra.'
        : 'Com os dados informados, siga o roteiro de verificação e confirme a regra na fonte oficial.'),
    secoes: [
      secao('dados', 'Dados recebidos', {
        texto: textoDe(dados, 'descricao'),
        tabela: {
          colunas: ['Campo', 'Valor'],
          linhas: [
            ['Código/mensagem', codigo || 'não informado'],
            ['Documento/rotina', documento || 'não confirmado'],
            ['Período', periodo || 'não informado'],
          ],
        },
      }),
      secao('roteiro', 'Roteiro de verificação', { itens: roteiro }),
      secao('pendentes', 'Informações pendentes', { itens: pendencias, destaque: true }),
    ],
    achados: [criarAchado({
      prefixo: 'erro', categoria: 'Erro tributário', severidade: 'limitacao',
      motivo: 'A causa do erro não foi confirmada automaticamente com a mensagem e o documento disponíveis.',
      consequencia: 'Corrigir sem confirmar a causa pode gerar rejeição repetida ou ajuste indevido.',
      providencia: 'Conferir a mensagem completa, reproduzir o cenário e validar a regra na fonte oficial.',
    }), ...(codigo ? [] : [criarAchado({
      prefixo: 'erro-codigo', categoria: 'Erro tributário', severidade: 'atencao',
      campo: 'codigoErro', motivo: 'Código ou mensagem do sistema não informado.',
      consequencia: 'Sem o código, a investigação fica dependente de interpretação genérica.',
      providencia: 'Copiar a mensagem exata exibida pelo sistema emissor.',
    })])],
    informacoesPendentes: pendencias,
    limitacoes: [
      'A análise local não consulta o sistema emissor nem confirma rejeição específica de layout.',
      'A mensagem do sistema pode ter regra própria; confirme no manual e na legislação vigente.',
    ],
    simples: false,
    relatorioDados: { objetivo: 'Investigar erro ou divergência tributária.', cenario: textoDe(dados, 'descricao') },
  };
}

function analisarPisCofins(dados: DadosColetados, atividade: Atividade): ResultadoFluxo {
  const achados: Achado[] = [];
  const pendencias: string[] = [];
  const regime = textoDe(dados, 'regime');
  const tipoReceita = textoDe(dados, 'tipoReceita');
  const temCredito = textoDe(dados, 'temCredito');
  const receita = comoNumero(dados, 'receita');
  const custo = comoNumero(dados, 'custo');

  if (regime === 'simples') {
    achados.push(criarAchado({
      prefixo: 'pis-simples', categoria: 'PIS/COFINS · regime', severidade: 'informacao',
      campo: 'regime', valor: 'Simples Nacional',
      motivo: 'No Simples Nacional, PIS e COFINS são apurados no DAS; receitas fora do DAS, retenções e substituição precisam ser confirmadas.',
      consequencia: 'Tratar a operação como não cumulativa sem essa confirmação pode gerar destaque ou crédito indevido.',
      providencia: 'Confirmar o enquadramento, as receitas sujeitas ao DAS e eventuais retenções na operação.',
      baseNormativa: 'LC 123/2006 (conferir regra vigente).',
    }));
  }
  if ((regime === 'real' || regime === 'presumido') && temCredito === 'sim') {
    achados.push(criarAchado({
      prefixo: 'pis-credito', categoria: 'PIS/COFINS · créditos', severidade: 'atencao',
      campo: 'temCredito', valor: 'sim',
      motivo: 'Há crédito ou retenção de PIS/COFINS a confirmar.',
      consequencia: 'Crédito sem documento hábil, vínculo com a operação ou requisito do regime pode ser glosado.',
      providencia: 'Confirmar documento fiscal, vínculo com a receita/insumo e requisito legal do crédito ou retenção.',
      baseNormativa: 'Lei 10.637/2002 e Lei 10.833/2003 (conferir vigência e regra aplicável).',
    }));
  }
  if (regime === 'presumido' && temCredito === 'sim') {
    achados.push(criarAchado({
      prefixo: 'pis-presumido', categoria: 'PIS/COFINS · regime', severidade: 'atencao',
      campo: 'regime', valor: 'Lucro Presumido',
      motivo: 'No Lucro Presumido, o regime de PIS/COFINS pode ser cumulativo ou não cumulativo conforme a receita e as atividades.',
      consequencia: 'A premissa de crédito pode estar incorreta se o regime efetivo for o cumulativo.',
      providencia: 'Confirmar o regime efetivo de apuração antes de calcular qualquer crédito.',
      baseNormativa: 'Lei 9.718/1998, Lei 10.637/2002 e Lei 10.833/2003 (conferir vigência).',
    }));
  }
  if (receita === null && custo === null) {
    pendencias.push('Informar receita e/ou custo para dimensionar o impacto financeiro, se desejado.');
  }
  if (receita !== null && custo !== null && custo > receita) {
    achados.push(criarAchado({
      prefixo: 'pis-custo', categoria: 'PIS/COFINS · premissa', severidade: 'atencao',
      campo: 'custo', valor: formatarMoeda(custo) + ' contra receita de ' + formatarMoeda(receita),
      motivo: 'O custo informado supera a receita da operação.',
      consequencia: 'A premissa pode indicar erro de preenchimento ou operação deficitária.',
      providencia: 'Conferir os valores antes de qualquer comparação.',
    }));
  }

  const tributos = [
    'PIS — confirmar regime, base, alíquota, CST e retenção.',
    'COFINS — confirmar regime, base, alíquota, CST e retenção.',
    'Créditos — verificar documento hábil, vínculo com a operação e requisito legal.',
    'CBS — a Reforma prevê a extinção de PIS/Cofins e o início da CBS em 2027; confirmar o cronograma e a regra vigente.',
  ];
  if (tipoReceita === 'financeira') {
    tributos.push('Receita financeira — confirmar tratamento específico e eventual variação de alíquota.');
  }

  const conclusao = 'A análise de PIS/COFINS foi organizada com os dados informados. ' +
    resumoRiscos(achados).texto +
    (pendencias.length > 0 ? ' Permanecem pendências de informação para dimensionar o impacto.' : '') +
    ' Os tributos e créditos dependem de documento e regra vigente confirmados.';

  return {
    titulo: 'Análise de PIS, COFINS e créditos',
    conclusao,
    secoes: [
      secao('dados', 'Dados recebidos', {
        tabela: {
          colunas: ['Campo', 'Valor'],
          linhas: dadosRotulados(atividade.id, dados).map((item) => [item.rotulo, item.valor]),
        },
      }),
      secao('tributos', 'Frentes a confirmar', { itens: tributos }),
      secao('creditos', 'Checklist de créditos e retenções', {
        itens: [
          'Documento fiscal hábil e vinculação com a operação.',
          'Requisito legal do regime efetivo (cumulativo ou não cumulativo).',
          'Segregação de receitas, insumos e despesas quando aplicável.',
          'Registro da memória de cálculo e da decisão fiscal.',
        ],
      }),
      ...(pendencias.length > 0 ? [secao('pendentes', 'Informações pendentes', { itens: pendencias, destaque: true })] : []),
    ],
    achados: consolidarRiscos(achados),
    informacoesPendentes: pendencias,
    limitacoes: [
      'A análise não calcula PIS/COFINS sem percentual, base e regime confirmados.',
      'Crédito, retenção e alíquota dependem de documento e da regra vigente; não há promessa de recuperação.',
    ],
    simples: false,
    relatorioDados: { objetivo: 'Analisar tratamento de PIS/COFINS e créditos.', cenario: textoDe(dados, 'descricao') },
  };
}

function analisarCenarios(dados: DadosColetados, atividade: Atividade): ResultadoFluxo | RespostaAssistente {
  const valorVenda = comoNumero(dados, 'valorVenda');
  const custo = comoNumero(dados, 'custo');
  const percentualAtual = comoNumero(dados, 'percentualAtual');
  const percentualHipotetico = comoNumero(dados, 'percentualHipotetico');
  if (valorVenda === null || custo === null || percentualAtual === null || percentualHipotetico === null) {
    return respostaPendente(
      atividade.id, 'comparacao-cenarios', 'Simulação de cenários',
      'Faltam valores mínimos para calcular a comparação.',
      ['Informar preço de venda, custo, percentual atual e percentual hipotético.'],
      dados, [],
    );
  }
  const margemAtual = ((valorVenda - custo - valorVenda * (percentualAtual / 100)) / valorVenda) * 100;
  const margemArredondada = Math.round((margemAtual + Number.EPSILON) * 100) / 100;
  const entradaMargem = {
    valorVenda, custo, margemAtualInformada: margemArredondada, percentualAtual, percentualHipotetico,
  };
  const erros = validarEntradasMargem(entradaMargem);
  if (erros.length > 0) {
    return respostaPendente(
      atividade.id, 'comparacao-cenarios', 'Simulação de cenários',
      'Os valores informados precisam de ajuste antes do cálculo.',
      erros, dados, [],
    );
  }
  const calculo = compararMargens(entradaMargem);
  const secoes: SecaoResposta[] = [];
  const calculos: MemoriaCalculo[] = [...calculo.calculos];
  const achados: Achado[] = [...calculo.achados];
  const pendencias: string[] = [];
  const m = calculo.margem;

  secoes.push(secao('dados', 'Premissas informadas', {
    tabela: {
      colunas: ['Campo', 'Valor'],
      linhas: [
        ['Preço de venda', formatarMoeda(valorVenda)],
        ['Custo', formatarMoeda(custo)],
        ['Percentual atual', percentualAtual.toLocaleString('pt-BR') + '%'],
        ['Percentual hipotético', percentualHipotetico.toLocaleString('pt-BR') + '%'],
      ],
    },
  }));
  const linhasCenario = (cenario: typeof m.atual) => [
    ['Preço', formatarMoeda(cenario.preco)],
    ['Custo', formatarMoeda(cenario.custo)],
    ['Tributos', formatarMoeda(cenario.tributos)],
    ['Margem (R$)', formatarMoeda(cenario.margemValor)],
    ['Margem (%)', cenario.margemPercentual.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'],
  ];
  secoes.push(secao('cenario-atual', 'Cenário atual', {
    tabela: { colunas: ['Indicador', 'Valor'], linhas: linhasCenario(m.atual) },
  }));
  secoes.push(secao('cenario-hipotetico', 'Cenário hipotético, sem repasse', {
    tabela: { colunas: ['Indicador', 'Valor'], linhas: linhasCenario(m.hipotetico) },
  }));
  secoes.push(secao('comparativo', 'Comparativo dos cenários', {
    tabela: {
      colunas: ['Cenário', 'Tributos', 'Margem (R$)', 'Margem (%)', 'Variação (p.p.)'],
      linhas: [
        ['Atual', formatarMoeda(m.atual.tributos), formatarMoeda(m.atual.margemValor), m.atual.margemPercentual.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%', '—'],
        ['Hipotético sem repasse', formatarMoeda(m.hipotetico.tributos), formatarMoeda(m.hipotetico.margemValor), m.hipotetico.margemPercentual.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%', m.variacaoMargemPP.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
      ],
    },
  }));
  secoes.push(secao('precos', 'Preço para preservar o lucro e ponto de equilíbrio', {
    itens: [
      'Preço para manter o lucro atual: ' + formatarMoeda(m.precoParaManterLucro) + ' (aumento de ' + formatarMoeda(m.aumentoPrecoValor) + ', ' + m.aumentoPrecoPercentual.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%).',
      'Preço de equilíbrio no cenário hipotético: ' + formatarMoeda(m.precoEquilibrio) + '.',
      'Margem informada x calculada: divergência de ' + m.divergenciaMargemInformadaPP.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' pontos percentuais.',
    ],
  }));
  secoes.push(secao('memoria', 'Memória de cálculo', {
    itens: calculo.calculos.map((item) => item.titulo + ': ' + item.formula + ' = ' + item.resultado),
  }));

  let splitResumo = '';
  const receitaMensal = comoNumero(dados, 'receitaMensal');
  const percentualB2B = comoNumero(dados, 'percentualB2B');
  const prazoMedioDias = comoNumero(dados, 'prazoMedioDias');
  const percentualRetencao = comoNumero(dados, 'percentualRetencao');
  if (receitaMensal !== null) {
    if (percentualB2B === null || prazoMedioDias === null || percentualRetencao === null) {
      pendencias.push('Para simular o split payment, informe percentual B2B, prazo médio de recebimento e retenção hipotética.');
    } else {
      const entradaSplit = { receitaMensal, percentualB2B, prazoMedioDias, percentualRetencao };
      const errosSplit = validarEntradasSplit(entradaSplit);
      if (errosSplit.length > 0) {
        pendencias.push(...errosSplit);
      } else {
        const split = calcularSplitComMemoria(entradaSplit);
        calculos.push(...split.calculos);
        achados.push(...split.achados);
        secoes.push(secao('split', 'Split payment — hipóteses do usuário', {
          tabela: {
            colunas: ['Indicador', 'Valor'],
            linhas: [
              ['Receita B2B mensal', formatarMoeda(split.split.receitaB2B)],
              ['Retido no mês', formatarMoeda(split.split.retidoMes)],
              ['Retido em 12 meses', formatarMoeda(split.split.retidoAno)],
              ['Capital comprometido no prazo médio', formatarMoeda(split.split.capitalComprometido)],
            ],
          },
          texto: 'Memória: receita B2B = receita × percentual B2B; retido = receita B2B × retenção; capital = retido × (prazo / 30).',
        }));
        splitResumo = ' No split payment informado, o valor retido no mês seria ' + formatarMoeda(split.split.retidoMes) + '.';
      }
    }
  } else {
    pendencias.push('Se quiser avaliar caixa, informe receita mensal, mix B2B, prazo médio e retenção hipotética para o split payment.');
  }

  secoes.push(secao('premissas', 'Premissas e limites do cálculo', {
    itens: unicos([...calculo.premissas, ...(receitaMensal !== null && percentualB2B !== null && prazoMedioDias !== null && percentualRetencao !== null ? ['O split payment usa hipóteses lineares informadas pelo usuário.'] : [])]),
  }));

  const direcao = m.variacaoMargemPP < 0 ? 'reduz' : m.variacaoMargemPP > 0 ? 'aumenta' : 'mantém';
  const conclusao = 'Com as premissas informadas, o cenário hipotético ' + direcao + ' a margem de ' +
    formatarMoeda(m.atual.margemValor) + ' para ' + formatarMoeda(m.hipotetico.margemValor) +
    ' (variação de ' + m.variacaoMargemPP.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    ' pontos percentuais). Para preservar o lucro atual, o preço seria ' + formatarMoeda(m.precoParaManterLucro) +
    '.' + splitResumo + ' Os percentuais são hipóteses do usuário, não alíquota oficial nem promessa de resultado.';

  return {
    titulo: 'Comparação de cenários de margem e caixa',
    conclusao,
    secoes,
    achados: consolidarRiscos(achados),
    informacoesPendentes: pendencias,
    limitacoes: [
      'Cálculo educativo e linear com percentuais informados pelo usuário.',
      'Não considera créditos, ICMS-ST, benefícios, regime específico ou efeitos reais de caixa.',
      'Não substitui estudo de precificação nem validação contábil/tributária.',
    ],
    calculos,
    simples: false,
    relatorioDados: {
      objetivo: 'Comparar cenário atual e hipotético de preço, margem e caixa com percentuais informados pelo usuário.',
      cenario: 'Preço ' + formatarMoeda(valorVenda) + ', custo ' + formatarMoeda(custo) + ', percentual atual ' + percentualAtual + '% e hipotético ' + percentualHipotetico + '%.',
      premissas: unicos([...calculo.premissas, ...(pendencias.length > 0 ? pendencias : [])]),
      dados: dadosRotulados(atividade.id, dados),
    },
  };
}

function analisarObrigacoes(dados: DadosColetados, data?: string): ResultadoFluxo {
  const consulta = textoDe(dados, 'descricao');
  const periodo = textoDe(dados, 'periodo');
  const encontrados = consultarObrigacoes(consulta, periodo || undefined, data);
  const fontes = eventosParaFontes(encontrados);

  if (encontrados.length === 0) {
    return {
      titulo: 'Obrigações e prazos — calendário local',
      conclusao: 'Não encontrei prazo ou obrigação correspondente na base local do calendário. Não vou estimar data sem fonte oficial. Reformule com o ano (ex.: 2027), o documento (NF-e ou NFS-e) ou o tema (IBS, CBS, split payment, Imposto Seletivo).',
      secoes: [
        secao('consulta', 'Consulta realizada', { texto: consulta }),
        secao('sugestoes', 'Como refinar a busca', {
          itens: [
            'Informar o ano de interesse, por exemplo 2027 ou 2029.',
            'Informar o documento: NF-e, NFS-e, SPED ou obrigação acessória.',
            'Informar o tema: IBS, CBS, split payment, Imposto Seletivo ou transição.',
          ],
        }),
        secao('limites', 'Limites do calendário local', {
          itens: [
            'O calendário é uma coleção editorial local com fonte indicada; não é coleta automática.',
            'Prazos estaduais e municipais precisam ser confirmados no portal do ente competente.',
          ],
        }),
      ],
      achados: [criarAchado({
        prefixo: 'prazo-vazio', categoria: 'Obrigações e prazos', severidade: 'limitacao',
        motivo: 'Nenhum prazo ou obrigação localizado para os termos informados.',
        consequencia: 'Não há data confiável para orientar o planejamento.',
        providencia: 'Refinar a consulta por ano, documento ou tema e conferir no portal oficial.',
      })],
      informacoesPendentes: ['Refinar a consulta para localizar o prazo correspondente.'],
      limitacoes: ['Sem correspondência na base local, nenhuma data é estimada.'],
      simples: false,
    };
  }

  const linhas = encontrados.map((item) => [
    dataFormatadaCurta(item.evento.data),
    item.evento.titulo,
    item.rotuloStatus,
    item.evento.fonteNome,
  ]);

  const primeiro = encontrados[0];
  const conclusao = 'Foram localizados ' + encontrados.length + ' marco(s) no calendário local. ' +
    (primeiro ? 'O primeiro é "' + primeiro.evento.titulo + '" em ' + dataFormatadaCurta(primeiro.evento.data) + '. ' : '') +
    'Confirme status, data e regra aplicável na fonte oficial antes de assumir uma obrigação. Itens em regulamentação não são regra consolidada.';

  return {
    titulo: 'Obrigações e prazos da transição',
    conclusao,
    secoes: [
      secao('consulta', 'Consulta realizada', { texto: consulta + (periodo ? ' · período ' + periodo : '') }),
      secao('prazos', 'Marcos localizados', {
        tabela: { colunas: ['Data', 'Marco / obrigação', 'Status editorial', 'Fonte'], linhas },
      }),
      secao('orientacao', 'Como interpretar', {
        itens: [
          'Publicado: localizado em fonte oficial; confira a redação vigente.',
          'Regulamentação em evolução: a regra operacional ainda pode mudar.',
          'Projeção: planejamento, não obrigação consolidada.',
          'Prazos estaduais e municipais não estão completos neste calendário local.',
        ],
      }),
    ],
    achados: [criarAchado({
      prefixo: 'prazo-info', categoria: 'Obrigações e prazos', severidade: 'informacao',
      motivo: 'Prazos localizados em calendário editorial local com fonte indicada.',
      consequencia: 'Datas e status podem ser atualizados pela regulamentação.',
      providencia: 'Confirmar no portal oficial indicado antes de definir obrigação ou prazo interno.',
    })],
    fontesFluxo: fontes,
    limitacoes: [
      'Calendário editorial local, sem coleta automática e sem cobertura completa de regras estaduais/municipais.',
      'Status editorial não substitui a leitura do ato oficial vigente.',
    ],
    simples: false,
    relatorioDados: { objetivo: 'Localizar obrigações e prazos relacionados à consulta.', cenario: consulta + (periodo ? ' · ' + periodo : '') },
  };
}

function analisarLegislacao(
  consultaTexto: string,
  base: EntradaAssistente[],
  fontesBase: FonteRastreavel[],
  atividade: Atividade,
): ResultadoFluxo {
  const consulta = buscarNaBase(consultaTexto, base, { limite: 4 });
  if (!consulta.encontrou) {
    return {
      titulo: atividade.id === 'ibs-cbs' ? 'Consulta sobre IBS, CBS e Reforma Tributária' : 'Pesquisa de legislação e fontes',
      conclusao: consulta.resposta,
      secoes: [
        secao('sugestoes', 'Sugestões para reformular', { itens: consulta.sugestoes }),
        secao('limites', 'Limites da consulta local', {
          itens: [
            'A base local só responde quando encontra trecho com correspondência suficiente.',
            'Nenhuma regra é criada ou inferida quando não há fonte na base.',
          ],
        }),
      ],
      achados: [criarAchado({
        prefixo: 'busca-vazia', categoria: 'Base local', severidade: 'limitacao',
        motivo: 'Não encontrei base suficiente na base pública local para essa pergunta.',
        consequencia: 'Responder sem fonte seria supor uma regra fiscal.',
        providencia: 'Reformular com termo fiscal específico (IBS, CBS, split payment, cClassTrib, NCM, DIFAL, SPED) ou encaminhar para análise individualizada.',
      })],
      informacoesPendentes: ['Reformular a consulta com termo fiscal específico.'],
      limitacoes: ['Consulta restrita à base pública versionada da WLF.'],
      simples: true,
    };
  }

  const entradas = consulta.entradas;
  const primeira = entradas[0];
  const trechos = entradas.map((entrada, indice) =>
    (indice + 1) + '. ' + entrada.titulo + ' — ' + entrada.texto.slice(0, 700) +
    (entrada.texto.length > 700 ? '...' : '') + ' (fonte: ' + (entrada.fonteOficial?.nome ?? entrada.fonteNome) + '; revisão/publicação: ' + entrada.data + ')');

  const simples = entradas.length <= 1 && (atividade.id === 'ibs-cbs');
  const titulo = atividade.id === 'ibs-cbs'
    ? 'Consulta sobre IBS, CBS e Reforma Tributária'
    : 'Pesquisa de legislação e fontes';
  const conclusao = entradas.length === 1 && primeira
    ? 'A base local encontrou 1 referência sobre o tema. ' + primeira.titulo + ': ' + primeira.texto.slice(0, 420) +
      (primeira.texto.length > 420 ? '...' : '') +
      ' Confira a fonte oficial e a vigência antes de aplicar.'
    : 'A base local encontrou ' + entradas.length + ' referências sobre o tema. ' +
      (primeira ? 'A principal é "' + primeira.titulo + '" (' + (primeira.fonteOficial?.nome ?? primeira.fonteNome) + ', ' + primeira.data + '). ' : '') +
      'Os trechos estão listados abaixo; confira a fonte oficial e a vigência antes de aplicar.';
  const secoes: SecaoResposta[] = [
    secao('fundamento', 'Trechos localizados na base WLF', { itens: trechos }),
    secao('fontes', 'Fontes rastreáveis', {
      tabela: {
        colunas: ['Órgão/fonte', 'Documento', 'Data', 'Status', 'Link'],
        linhas: fontesBase.map((fonte) => [
          fonte.orgao, fonte.documento, dataFormatadaCurta(fonte.data),
          fonte.status, fonte.url,
        ]),
      },
    }),
    secao('limites', 'Como interpretar', {
      itens: [
        'Resposta baseada em trechos versionados da base pública local; não é parecer nem interpretação nova.',
        'A legislação e os atos oficiais prevalecem sobre comentários e análises secundárias.',
        'Se a base não cobrir o caso concreto, informe os dados ou encaminhe para validação profissional.',
      ],
    }),
  ];
  return {
    titulo,
    conclusao,
    secoes,
    achados: [],
    informacoesPendentes: [],
    limitacoes: [
      'Consulta restrita à base pública local versionada da WLF.',
      'Trechos resumidos; a redação completa e vigente deve ser conferida na fonte oficial.',
    ],
    simples,
    relatorioDados: {
      objetivo: consultaTexto,
      cenario: 'Consulta à base pública local da WLF',
      dados: [{ rotulo: 'Pergunta', valor: consultaTexto }, { rotulo: 'Referências localizadas', valor: String(entradas.length) }],
    },
  };
}

function analisarReforma(dados: DadosColetados, data?: string): ResultadoFluxo {
  const diag = diagnosticarMaturidade(dados);
  const marcos = marcosTransicao(data);
  const fontesMarcos: FonteRastreavel[] = marcos.map((marco) => ({
    id: 'marco-' + marco.id,
    orgao: marco.fonteNome,
    documento: marco.titulo,
    data: marco.data,
    vigencia: marco.notaData ?? 'Data de referência; confirmar cronograma na fonte oficial',
    url: marco.fonteUrl,
    parteRelevante: marco.descricao.slice(0, 320),
    relacao: 'Marco de transição (' + marco.categoria + ')',
    status: marco.statusFonte === 'vigente' ? 'vigente' : marco.statusFonte === 'futura' ? 'futura' : 'proposta',
    tipo: 'calendario',
    externo: /^https:\/\//i.test(marco.fonteUrl),
  }));

  const itensNaoAvaliados = diag.itens.filter((item) => item.situacao === 'Não avaliado').length;
  const itensNaoSei = diag.itens.filter((item) => item.situacao === 'Não sei').length;
  const pendencias: string[] = [];
  if (itensNaoAvaliados > 0) pendencias.push('Avaliar os ' + itensNaoAvaliados + ' itens ainda não avaliados do checklist de maturidade.');
  if (itensNaoSei > 0) pendencias.push('Confirmar a situação dos ' + itensNaoSei + ' itens marcados como "Não sei".');

  const linhasItens = diag.itens.map((item) => [
    item.area + ' — ' + item.item,
    item.situacao,
    item.risco,
    item.prioridade,
    'Impacto: ' + item.impacto + ' Providência: ' + item.providencia + ' Dados: ' + item.dadosNecessarios,
  ]);
  const linhasPlano = diag.resultado.plano.flatMap((plano) =>
    plano.itens.map((item) => [plano.titulo, item]));
  const linhasMarcos = marcos.map((marco) => [
    dataFormatadaCurta(marco.data), marco.titulo, marco.statusFonte, marco.fonteNome,
  ]);

  const secoes: SecaoResposta[] = [
    secao('resultado-maturidade', 'Resumo de maturidade', { texto: diag.resumo, destaque: true }),
    secao('itens-reforma', 'Itens avaliados: situação, risco, impacto e providência', {
      tabela: {
        colunas: ['Área / item', 'Situação', 'Risco', 'Prioridade', 'Impacto, providência e dados necessários'],
        linhas: linhasItens,
      },
    }),
    secao('plano-reforma', 'Plano 30-60-90', {
      tabela: { colunas: ['Prazo', 'Ação'], linhas: linhasPlano },
      itens: diag.resultado.plano.flatMap((plano) => plano.itens.map((item) => plano.titulo + ' :: ' + item)),
    }),
    secao('marcos', 'Marcos da transição (2026–2033)', {
      tabela: { colunas: ['Data', 'Marco', 'Status da fonte', 'Fonte'], linhas: linhasMarcos },
      texto: 'Cronograma editorial local; confirme cada data e regra na fonte oficial antes de decidir.',
    }),
    secao('premissas', 'Premissas do diagnóstico', {
      itens: [
        'Checklist de 24 itens em 12 áreas; respostas declaradas pelo usuário.',
        'Percentual de prontidão orientativo; não é auditoria nem garantia de conformidade.',
        'Cronograma e regulamentação da Reforma podem mudar; a fonte oficial prevalece.',
      ],
    }),
    ...(pendencias.length > 0 ? [secao('pendentes', 'Informações pendentes', { itens: pendencias, destaque: true })] : []),
  ];

  return {
    titulo: 'Diagnóstico de maturidade para a Reforma Tributária',
    conclusao: diag.resumo,
    secoes,
    achados: diag.achados,
    fontesFluxo: combinarFontes(
      fontesMarcos,
      FONTES_REFERENCIA.filter((fonte) => ['ref-ec-132-2023', 'ref-lc-214-2025'].includes(fonte.id)),
    ),
    informacoesPendentes: pendencias,
    limitacoes: [
      'Diagnóstico orientativo baseado nas respostas declaradas; não substitui auditoria ou parecer.',
      'Não há alíquota, prazo ou regra inventada: o cronograma e as referências vêm de fontes versionadas e sujeitas a atualização.',
      'O checklist mede prontidão de processos, cadastro, ERP, preço, margem, caixa e governança.',
    ],
    calculos: [],
    simples: false,
    relatorioDados: {
      objetivo: 'Avaliar a maturidade da empresa para a transição da Reforma Tributária.',
      cenario: 'Checklist de prontidão com ' + diag.resultado.respondidos + ' de ' + diag.resultado.total +
        ' itens respondidos; prontidão de ' + diag.resultado.percentual + '% (' + diag.resultado.rotuloNivel + ').',
      dados: diag.resultado.porArea.map((area) => ({
        rotulo: area.area,
        valor: area.percentual + '% · ' + area.nivel,
      })),
      premissas: [
        'Respostas declaradas pelo usuário no checklist de maturidade.',
        'Percentual orientativo, sem auditoria de evidências.',
      ],
    },
  };
}

function analisarRiscos(dados: DadosColetados, atividade: Atividade): ResultadoFluxo {
  const diag = diagnosticarRiscos(dados);
  const linhas = diag.achados.map((achado) => [
    achado.nivelRisco, achado.categoria, achado.campo ?? '', achado.motivo, achado.consequencia, achado.providencia,
  ]);
  const secoes: SecaoResposta[] = [
    secao('dados', 'Respostas do diagnóstico', {
      tabela: {
        colunas: ['Campo', 'Resposta'],
        linhas: dadosRotulados(atividade.id, dados).map((item) => [item.rotulo, item.valor]),
      },
    }),
    secao('resumo-riscos', 'Resumo dos riscos', { texto: diag.resumo.texto, destaque: true }),
    secao('mapa-riscos', 'Mapa de riscos, consequência e providência', {
      tabela: {
        colunas: ['Nível', 'Categoria', 'Campo', 'Motivo', 'Consequência', 'Providência'],
        linhas: linhas.length > 0 ? linhas : [['—', '—', '—', 'Nenhum risco declarado com os dados informados.', '—', 'Manter monitoramento periódico.']],
      },
    }),
    secao('criterios', 'Critérios de classificação de risco', {
      itens: CRITERIOS_RISCO.map((criterio) => criterio.nivel + ': ' + criterio.criterio + ' Prazo típico: ' + criterio.prazoTipico + '.'),
    }),
    secao('providencias', 'Próximas providências', {
      itens: unicos(diag.achados.map((achado) => achado.providencia)),
    }),
  ];

  return {
    titulo: 'Diagnóstico de riscos fiscais',
    conclusao: diag.resumo.texto + ' A classificação segue critérios documentados e depende de evidência; informação não confirmada fica no nível "informação insuficiente".',
    secoes,
    achados: diag.achados,
    informacoesPendentes: diag.achados
      .filter((achado) => achado.nivelRisco === 'informacao-insuficiente')
      .map((achado) => achado.providencia),
    limitacoes: [
      'Critérios orientativos; não é probabilidade estatística nem conclusão automática de ilegalidade.',
      'Risco depende de evidência documental; respostas declaradas não substituem auditoria.',
    ],
    simples: false,
    relatorioDados: {
      objetivo: 'Consolidar riscos fiscais e prioridades a partir das respostas declaradas.',
      cenario: 'Diagnóstico de risco com ' + diag.respondidos + ' respostas na base local.',
    },
  };
}

function analisarDiagnostico(dados: DadosColetados, atividade: Atividade, data?: string): ResultadoFluxo {
  const diag = diagnosticarTributario(dados, data);
  const secoes: SecaoResposta[] = [
    secao('dados', 'Dados do diagnóstico', {
      tabela: {
        colunas: ['Campo', 'Resposta'],
        linhas: dadosRotulados(atividade.id, dados).map((item) => [item.rotulo, item.valor]),
      },
    }),
    secao('resultado', 'Pontuação orientativa', {
      texto: diag.leituraGeral,
      destaque: true,
    }),
    secao('prioridades', 'Dimensões prioritárias', {
      tabela: {
        colunas: ['Dimensão', 'Nível', 'Ação sugerida', 'Ferramenta de apoio'],
        linhas: diag.prioridades.length > 0
          ? diag.prioridades.map((item) => [item.titulo, item.nivel, item.acao, item.ferramenta])
          : [['Nenhuma dimensão com exposição declarada', 'Baixa', 'Manter revisão periódica.', 'Calendário Tributário']],
      },
    }),
    secao('plano', 'Plano sugerido', {
      texto: diag.plano.nome + ' · ' + diag.plano.preco + '. ' + diag.plano.justificativa,
    }),
    secao('premissas', 'Premissas', {
      itens: [
        'Diagnóstico orientativo com sete dimensões declaradas pelo usuário (escala 0 a 3).',
        'A pontuação mede exposição percebida, não conformidade real.',
        'A recomendação de plano é comercial/educativa e não obriga contratação.',
      ],
    }),
  ];
  return {
    titulo: 'Diagnóstico tributário orientativo',
    conclusao: diag.nivelRotulo + ': pontuação ' + diag.pontuacao + '/' + diag.pontuacaoMaxima +
      ' (' + diag.percentualExposicao + '% de exposição). ' + diag.leituraGeral +
      ' O resultado é orientativo e depende de validação com evidências.',
    secoes,
    achados: diag.achados,
    informacoesPendentes: [],
    limitacoes: [
      'Autoavaliação orientativa; não é auditoria nem diagnóstico conclusivo.',
      'A recomendação de plano não substitui escopo técnico e proposta formal.',
    ],
    simples: false,
    relatorioDados: {
      objetivo: 'Avaliar exposição e prioridades em sete dimensões da operação.',
      cenario: 'Diagnóstico tributário orientativo com pontuação ' + diag.pontuacao + '/' + diag.pontuacaoMaxima + '.',
    },
  };
}

export function executarAnalise(entrada: EntradaAnalise): RespostaAssistente {
  const atividade = atividadePorId(entrada.atividade);
  if (!atividade) throw new Error('Atividade desconhecida.');
  const dadosBrutos = entrada.dados ?? {};
  const textoLivre = (
    entrada.texto ??
    (textoDe(dadosBrutos, 'descricao') ||
      textoDe(dadosBrutos, 'pergunta') ||
      textoDe(dadosBrutos, 'objetivo'))
  ).trim();
  const classificacao = classificarIntencao(textoLivre || atividade.exemplo, atividade.id);
  const coleta = validarColeta(atividade.id, dadosBrutos);
  const dados = coleta.dados;
  const textoConsulta = unicos([
    textoLivre,
    textoDe(dados, 'descricao'),
    textoDe(dados, 'pergunta'),
    textoDe(dados, 'objetivo'),
    textoDe(dados, 'cenario'),
    atividade.titulo,
  ]).join(' ');
  const buscaBase = selecionarFontes(textoConsulta, entrada.base, 4);
  const fontesRef = fontesDeReferencia(textoConsulta + ' ' + atividade.titulo, 3);
  const fontesIniciais = combinarFontes(buscaBase.fontes, fontesRef);
  const data = validarDataISO(entrada.data ?? '') ?? dataAtualLocalISO();
  const pendenciasIniciais: string[] = [];

  if (atividade.id === 'xml' && (!entrada.xml || !entrada.xml.trim())) {
    return respostaPendente(
      atividade.id, classificacao.intencao, 'Leitura local de XML de NF-e',
      'Selecione um arquivo XML de NF-e modelo 55 para iniciar a conferência local.',
      ['Arquivo XML não selecionado.'],
      dados, fontesIniciais,
      ['Use o campo "Análise local de XML de NF-e" e escolha um arquivo de até 1 MB.', 'Nenhum arquivo é enviado; a leitura ocorre neste navegador.'],
    );
  }

  if (!coleta.ok) {
    pendenciasIniciais.push(...coleta.ausentes.map((item) => 'Preencher: ' + item));
    pendenciasIniciais.push(...coleta.erros);
    pendenciasIniciais.push(...coleta.alertasPii);
    return respostaPendente(
      atividade.id, classificacao.intencao, 'Dados necessários para ' + atividade.titulo,
      'Ainda não há dados suficientes para concluir esta análise. ' +
        (pendenciasIniciais[0] ?? 'Revise os campos indicados.'),
      pendenciasIniciais, dados, fontesIniciais,
      ['Corrigir os campos indicados e executar novamente.'],
    );
  }

  let fluxo: ResultadoFluxo;
  switch (atividade.id) {
    case 'operacao':
    case 'icms': {
      const diag = diagnosticarOperacao(dados);
      const linhasTributos = diag.tributosAvaliar.map((item) => {
        const partes = item.split(' — ');
        return [partes[0] ?? item, partes.slice(1).join(' — ')];
      });
      const secoes: SecaoResposta[] = [
        secao('dados', 'Dados conferidos', {
          tabela: {
            colunas: ['Campo', 'Valor'],
            linhas: diag.dadosConferidos.map((item) => [item.rotulo, item.valor]),
          },
        }),
        secao('tributos', 'Tributos e pontos a avaliar', {
          tabela: { colunas: ['Tributo / frente', 'O que confirmar'], linhas: linhasTributos },
          texto: linhasTributos.length === 0 ? 'Informe o tipo de operação para listar os tributos candidatos.' : undefined,
        }),
        secao('documentos', 'Documentos e confirmações', { itens: diag.documentosConfirmar }),
        secao('providencias', 'Próximas providências', { itens: diag.providencias }),
      ];
      if (diag.pendencias.length > 0) {
        secoes.push(secao('pendentes', 'Informações pendentes', { itens: diag.pendencias, destaque: true }));
      }
      const resumo = resumoRiscos(diag.achados);
      const pendenciaTexto = diag.pendencias.length > 0
        ? ' A conclusão permanece condicionada a: ' + diag.pendencias.join(' ')
        : '';
      fluxo = {
        titulo: atividade.id === 'icms' ? 'Análise de ICMS, substituição tributária e DIFAL' : 'Análise de operação fiscal',
        conclusao: 'A operação foi organizada com os fatos informados. ' + resumo.texto + pendenciaTexto +
          ' Este diagnóstico não fixa alíquota nem substitui a conferência da regra vigente e dos documentos.',
        secoes,
        achados: diag.achados,
        informacoesPendentes: diag.pendencias,
        limitacoes: [
          'Análise qualitativa: não calcula tributo sem base, alíquota e regra confirmadas.',
          'Fatos não informados não são presumidos; hipóteses ficam sinalizadas.',
          'Regras de ICMS-ST, DIFAL e crédito dependem da UF, do produto e da operação concreta.',
        ],
        simples: false,
        relatorioDados: {
          objetivo: 'Analisar o tratamento tributário de uma operação.',
          cenario: resumirCenario(atividade.id, dados),
          dados: diag.dadosConferidos,
        },
      };
      break;
    }
    case 'erros':
      fluxo = analisarErro(dados);
      break;
    case 'pis-cofins':
      fluxo = analisarPisCofins(dados, atividade);
      break;
    case 'xml': {
      const analise = analisarXmlNFe(entrada.xml ?? '');
      const linhasGrupos = analise.grupos.map(({ indice, grupo, achados }) => {
        const cst = grupo.cstIcms ? 'CST ' + grupo.cstIcms : grupo.csosn ? 'CSOSN ' + grupo.csosn : '—';
        return [
          String(indice + 1),
          grupo.ncm ?? '—',
          grupo.cfop ?? '—',
          cst,
          grupo.cClassTrib ?? '—',
          grupo.valorProdutos > 0 ? formatarMoeda(grupo.valorProdutos) : '—',
          grupo.valorIcms > 0 ? formatarMoeda(grupo.valorIcms) : '—',
          grupo.valorIcmsSt > 0 ? formatarMoeda(grupo.valorIcmsSt) : '—',
          (grupo.valorIbsUf + grupo.valorIbsMunicipio + grupo.valorCbs) > 0
            ? formatarMoeda(grupo.valorIbsUf + grupo.valorIbsMunicipio + grupo.valorCbs)
            : '—',
          achados.length + ' achado(s)',
        ];
      });
      fluxo = {
        titulo: 'Conferência local de XML de NF-e',
        conclusao: analise.resumoTexto + '. ' + analise.resumoRiscos.texto +
          ' A leitura é estrutural e não classifica o documento como incorreto.',
        secoes: [
          secao('documento', 'Documento lido', { texto: analise.resumoTexto, destaque: true }),
          secao('grupos', 'Grupos tributários', {
            tabela: {
              colunas: ['Grupo', 'NCM', 'CFOP', 'CST/CSOSN', 'cClassTrib', 'Produtos', 'ICMS', 'ICMS-ST', 'IBS/CBS', 'Achados'],
              linhas: linhasGrupos,
            },
            texto: linhasGrupos.length === 0 ? 'Nenhum grupo tributário localizado no XML.' : undefined,
          }),
          secao('orientacao', 'Como usar esta leitura', {
            itens: [
              'Confira cada achado no XML original e no cadastro antes de concluir.',
              'DIFAL não é calculado com os campos agregados desta leitura.',
              'O arquivo e o resumo permanecem apenas neste navegador.',
            ],
          }),
          secao('limitacoes', 'Limitações da leitura', { itens: analise.limitacoes }),
        ],
        achados: analise.achados,
        fontesFluxo: [...fontesTabelasOficiais(), ...fontesDeReferencia('xml nfe ibs cbs icms difal', 3)],
        informacoesPendentes: analise.documento.gruposTributariosOmitidos > 0
          ? ['Revisar os grupos tributários omitidos pelo limite da leitura local.']
          : [],
        limitacoes: analise.limitacoes,
        calculos: [],
        simples: false,
        relatorioDados: {
          objetivo: 'Conferir estrutura, tributos e inconsistências de um XML de NF-e modelo 55.',
          cenario: analise.resumoTexto,
          dados: [
            { rotulo: 'Documento', valor: analise.resumoTexto },
            { rotulo: 'Risco predominante', valor: analise.resumoRiscos.nivelPredominante },
            { rotulo: 'Achados', valor: String(analise.achados.length) },
          ],
        },
      };
      break;
    }
    case 'codigos': {
      if (entrada.csv && entrada.csv.trim()) {
        const auditoria = auditarCadastroCsv(entrada.csv);
        const linhas = auditoria.achados.slice(0, 60).map((achado) => [
          achado.nivelRisco, achado.campo ?? '—', achado.motivo, achado.providencia,
        ]);
        fluxo = {
          titulo: 'Auditoria local de cadastro fiscal (CSV)',
          conclusao: 'A auditoria local leu ' + auditoria.linhasLidas + ' linha(s) e encontrou ' +
            auditoria.achados.length + ' achado(s), incluindo a conferência de existência de NCM e cClassTrib nas tabelas oficiais vigentes. ' + auditoria.resumoRiscos.texto +
            ' A conferência é de formato, preenchimento e existência oficial; não define NCM correto, CST aplicável ou direito a crédito.',
          secoes: [
            secao('resumo', 'Resumo da leitura', {
              texto: 'Linhas lidas: ' + auditoria.linhasLidas + '. Colunas reconhecidas: ' +
                (auditoria.colunasReconhecidas.join(', ') || 'nenhuma') + '. Colunas ignoradas: ' +
                (auditoria.colunasIgnoradas.slice(0, 12).join(', ') || 'nenhuma') + '.',
              destaque: true,
            }),
            secao('achados-cadastro', 'Achados do cadastro' + (auditoria.achados.length > 60 ? ' (primeiros 60)' : ''), {
              tabela: { colunas: ['Nível', 'Campo', 'Motivo', 'Providência'], linhas },
              texto: linhas.length === 0 ? 'Nenhum achado de preenchimento ou formato foi localizado.' : undefined,
            }),
            secao('pendentes-confirmacao', 'Confirmações recomendadas', { itens: auditoria.pendenciasConfirmacao }),
            secao('limitacoes', 'Limitações da auditoria', { itens: auditoria.limitacoes }),
          ],
          achados: auditoria.achados,
          fontesFluxo: [...fontesTabelasOficiais(), ...fontesDeReferencia('ncm cst csosn cClassTrib cadastro', 2)],
          informacoesPendentes: auditoria.pendenciasConfirmacao,
          limitacoes: auditoria.limitacoes,
          calculos: [],
          simples: false,
          relatorioDados: {
            objetivo: 'Auditar preenchimento e formato do cadastro fiscal em CSV.',
            cenario: 'CSV com ' + auditoria.linhasLidas + ' linha(s); ' + auditoria.achados.length + ' achado(s).',
            dados: [
              { rotulo: 'Linhas lidas', valor: String(auditoria.linhasLidas) },
              { rotulo: 'Colunas reconhecidas', valor: auditoria.colunasReconhecidas.join(', ') || 'nenhuma' },
              { rotulo: 'Colunas ignoradas', valor: auditoria.colunasIgnoradas.slice(0, 12).join(', ') || 'nenhuma' },
            ],
          },
        };
        break;
      }
      const aud = auditarCodigos(dados);
      const secoes: SecaoResposta[] = [
        secao('dados', 'Códigos informados', {
          tabela: {
            colunas: ['Campo', 'Valor'],
            linhas: dadosRotulados(atividade.id, dados).map((item) => [item.rotulo, item.valor]),
          },
        }),
        secao('orientacao', 'Conferência de códigos', { itens: aud.orientacao }),
        secao('pendentes', 'Confirmações recomendadas', { itens: aud.pendencias, destaque: aud.pendencias.length > 0 }),
      ];
      fluxo = {
        titulo: 'Conferência de NCM, CFOP, CST e cClassTrib',
        conclusao: 'A conferência de códigos foi concluída com os dados informados. ' + resumoRiscos(aud.achados).texto +
          ' O resultado valida formato e combinação declarada; não confirma a classificação fiscal correta do produto ou da operação.',
        secoes,
        achados: aud.achados,
        fontesFluxo: [...fontesTabelasOficiais(), ...fontesDeReferencia('ncm cfop cst csosn cclassTrib', 2)],
        informacoesPendentes: aud.pendencias,
        limitacoes: [
          'Confere formato, coerência declarada e existência de NCM e cClassTrib nas tabelas oficiais vigentes; não confirma o enquadramento tributário correto.',
          'A classificação de NCM, CST/CSOSN e cClassTrib depende de análise do produto e da regra vigente; a existência do código na tabela oficial não confirma a classificação correta.',
          'Para conferir um cadastro inteiro, anexe um CSV na área de auditoria de cadastro.',
        ],
        simples: false,
        relatorioDados: {
          objetivo: 'Conferir códigos fiscais informados e combinações declaradas.',
          cenario: resumirCenario(atividade.id, dados),
        },
      };
      break;
    }
    case 'cenarios': {
      const resultado = analisarCenarios(dados, atividade);
      if ('intencao' in resultado) return resultado;
      fluxo = resultado;
      break;
    }
    case 'obrigacoes':
      fluxo = analisarObrigacoes(dados, data);
      break;
    case 'riscos':
      fluxo = analisarRiscos(dados, atividade);
      break;
    case 'diagnostico':
      fluxo = analisarDiagnostico(dados, atividade, data);
      break;
    case 'reforma':
      fluxo = analisarReforma(dados, data);
      break;
    case 'ibs-cbs':
    case 'legislacao':
      fluxo = analisarLegislacao(textoConsulta, entrada.base, buscaBase.fontes, atividade);
      break;
    case 'relatorio': {
      const objetivo = textoDe(dados, 'objetivo');
      const cenario = textoDe(dados, 'cenario');
      const conclusaoUsuario = textoDe(dados, 'conclusao');
      const premissasUsuario = textoDe(dados, 'premissas');
      const fontes = combinarFontes(buscaBase.fontes, fontesRef);
      const limitacoes = [
        'Este relatório foi montado com dados declarados e não executou cálculo, leitura de XML/CSV ou análise de operação.',
        'Revisar o texto, os dados e as fontes antes de compartilhar; anexar evidências do caso concreto.',
      ];
      const relatorio = montarRelatorio({
        titulo: 'Relatório técnico fiscal — ' + (objetivo.slice(0, 70) || 'objetivo informado'),
        atividade: 'relatorio',
        objetivo,
        cenario,
        dados: dadosRotulados('relatorio', dados),
        premissas: premissasUsuario ? [premissasUsuario] : [],
        metodologia: [
          'Relatório elaborado a partir dos dados declarados pelo usuário.',
          'Fontes localizadas na base pública local e nas referências oficiais, sem envio externo.',
        ],
        resultado: conclusaoUsuario,
        recomendacoes: ['Validar o conteúdo com o responsável fiscal e anexar evidências antes de qualquer decisão.'],
        fontes,
        limitacoes,
        data,
      });
      fluxo = {
        titulo: 'Relatório técnico fiscal',
        conclusao: 'Relatório montado com o objetivo, o cenário e a conclusão informados. O documento está pronto para revisão, impressão ou exportação e mantém as limitações explícitas.',
        secoes: [
          secao('objetivo', 'Objetivo', { texto: objetivo }),
          secao('cenario', 'Cenário analisado', { texto: cenario }),
          secao('resultado', 'Resultado registrado', { texto: conclusaoUsuario, destaque: true }),
          secao('dados', 'Dados informados', {
            tabela: {
              colunas: ['Campo', 'Valor'],
              linhas: dadosRotulados('relatorio', dados).map((item) => [item.rotulo, item.valor]),
            },
          }),
          ...(premissasUsuario ? [secao('premissas', 'Premissas', { itens: [premissasUsuario] })] : []),
          secao('fontes', 'Fontes rastreáveis', {
            tabela: {
              colunas: ['Órgão/fonte', 'Documento', 'Data', 'Status'],
              linhas: fontes.map((fonte) => [fonte.orgao, fonte.documento, dataFormatadaCurta(fonte.data), fonte.status]),
            },
          }),
          secao('limitacoes', 'Limitações', { itens: limitacoes }),
        ],
        achados: [],
        informacoesPendentes: [],
        limitacoes,
        calculos: [],
        simples: false,
        relatorio,
        relatorioDados: { objetivo, cenario, dados: dadosRotulados('relatorio', dados) },
      };
      break;
    }
    default:
      throw new Error('Fluxo não implementado para a atividade.');
  }

  // A simulação de margem/caixa é matemática e não deve receber fontes normativas por associação textual.
  const fontes = atividade.id === 'cenarios' ? [] : combinarFontes(buscaBase.fontes, fluxo.fontesFluxo, fontesRef);
  const achados = consolidarRiscos(fluxo.achados);
  const informacoesPendentes = unicos([...pendenciasIniciais, ...(fluxo.informacoesPendentes ?? [])]);
  const limitacoes = unicos([...(fluxo.limitacoes ?? []), ...LIMITACOES_ASSISTENTE]);
  const resposta: RespostaAssistente = {
    atividade: atividade.id,
    intencao: classificacao.intencao,
    titulo: fluxo.titulo,
    conclusao: fluxo.conclusao,
    secoes: fluxo.secoes,
    achados,
    fontes,
    informacoesPendentes,
    limitacoes,
    calculos: fluxo.calculos ?? [],
    simples: fluxo.simples ?? false,
  };

  if (fluxo.relatorio) {
    resposta.relatorio = fluxo.relatorio;
  } else if (entrada.gerarRelatorio) {
    resposta.relatorio = relatorioDaResposta(resposta, {
      objetivo: fluxo.relatorioDados?.objetivo ?? textoDe(dados, 'objetivo') ??
        ('Analisar ' + atividade.titulo.toLowerCase() + ' com os dados informados.'),
      cenario: fluxo.relatorioDados?.cenario ?? (textoDe(dados, 'cenario') || resumirCenario(atividade.id, dados)),
      dados: fluxo.relatorioDados?.dados ?? dadosRotulados(atividade.id, dados),
      premissas: fluxo.relatorioDados?.premissas ??
        fluxo.secoes.find((item) => item.id === 'premissas')?.itens ?? [],
      data,
    });
  }

  return resposta;
}

export { planoDosRiscos };
