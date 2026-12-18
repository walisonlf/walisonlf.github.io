import { perguntasDiagnostico } from '../ferramentas/diagnostico-guiado.ts';
import { itensReforma } from '../ferramentas/checklist-reforma.ts';
import type { AtividadeId, DadosColetados } from './tipos.ts';

export type OpcaoCampo = { valor: string; rotulo: string };

export type CampoColeta = {
  id: string;
  rotulo: string;
  tipo: 'texto' | 'textarea' | 'numero' | 'percentual' | 'moeda' | 'selecao' | 'data';
  opcoes?: OpcaoCampo[];
  obrigatorio?: boolean;
  ajuda?: string;
  placeholder?: string;
  etapa: number;
};

const REGIMES: OpcaoCampo[] = [
  { valor: 'simples', rotulo: 'Simples Nacional' },
  { valor: 'presumido', rotulo: 'Lucro Presumido' },
  { valor: 'real', rotulo: 'Lucro Real' },
  { valor: 'nao-sei', rotulo: 'Não sei informar' },
];

const SIM_NAO_NAO_SEI: OpcaoCampo[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'nao-sei', rotulo: 'Não sei' },
];

const OPERACOES: OpcaoCampo[] = [
  { valor: 'venda-mercadoria', rotulo: 'Venda de mercadoria' },
  { valor: 'compra-mercadoria', rotulo: 'Compra de mercadoria' },
  { valor: 'prestacao-servico', rotulo: 'Prestação de serviço' },
  { valor: 'transferencia', rotulo: 'Transferência entre estabelecimentos' },
  { valor: 'devolucao', rotulo: 'Devolução' },
  { valor: 'importacao', rotulo: 'Importação' },
  { valor: 'exportacao', rotulo: 'Exportação' },
];

const FINALIDADES: OpcaoCampo[] = [
  { valor: 'revenda', rotulo: 'Revenda' },
  { valor: 'industrializacao', rotulo: 'Industrialização' },
  { valor: 'uso-consumo', rotulo: 'Uso e consumo' },
  { valor: 'ativo', rotulo: 'Ativo imobilizado' },
  { valor: 'servico', rotulo: 'Prestação de serviço' },
  { valor: 'nao-sei', rotulo: 'Não sei' },
];

const DOCUMENTOS: OpcaoCampo[] = [
  { valor: 'nfe', rotulo: 'NF-e (modelo 55)' },
  { valor: 'nfse', rotulo: 'NFS-e' },
  { valor: 'cte', rotulo: 'CT-e' },
  { valor: 'outro', rotulo: 'Outro documento' },
  { valor: 'nao-sei', rotulo: 'Não sei' },
];

const baseOperacao: CampoColeta[] = [
  { id: 'regime', rotulo: 'Regime tributário da empresa', tipo: 'selecao', opcoes: REGIMES, obrigatorio: true, etapa: 1 },
  { id: 'ufOrigem', rotulo: 'UF de origem', tipo: 'texto', obrigatorio: true, etapa: 1, placeholder: 'Ex.: MG', ajuda: 'Sigla de duas letras.' },
  { id: 'ufDestino', rotulo: 'UF de destino', tipo: 'texto', obrigatorio: true, etapa: 1, placeholder: 'Ex.: SP' },
  { id: 'tipoOperacao', rotulo: 'Tipo de operação', tipo: 'selecao', opcoes: OPERACOES, obrigatorio: true, etapa: 1 },
  { id: 'descricao', rotulo: 'Descreva a operação ou a dúvida', tipo: 'textarea', obrigatorio: true, etapa: 2, placeholder: 'Produto ou serviço, finalidade, documento e o que precisa ser conferido.' },
  { id: 'finalidade', rotulo: 'Finalidade do bem ou serviço', tipo: 'selecao', opcoes: FINALIDADES, obrigatorio: false, etapa: 2 },
  { id: 'ncm', rotulo: 'NCM, se conhecido', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: '8 dígitos' },
  { id: 'documento', rotulo: 'Documento envolvido', tipo: 'selecao', opcoes: DOCUMENTOS, obrigatorio: false, etapa: 2 },
  { id: 'valor', rotulo: 'Valor da operação (R$)', tipo: 'moeda', obrigatorio: false, etapa: 3, placeholder: 'Ex.: 10000,00' },
  { id: 'temSt', rotulo: 'Há indício de ICMS-ST?', tipo: 'selecao', opcoes: SIM_NAO_NAO_SEI, obrigatorio: false, etapa: 3 },
  { id: 'temCredito', rotulo: 'Há crédito ou retenção a confirmar?', tipo: 'selecao', opcoes: SIM_NAO_NAO_SEI, obrigatorio: false, etapa: 3 },
];

const definicoesRiscos: Array<[string, string]> = [
  ['cadastro-revisado', 'O cadastro de produtos foi revisado nos últimos 12 meses?'],
  ['xml-conferido', 'Os XMLs de NF-e passam por conferência antes da escrituração?'],
  ['st-difal-documentado', 'ICMS-ST e DIFAL têm premissas e documentos registrados?'],
  ['creditos-com-evidencia', 'Os créditos de PIS/COFINS possuem documento e vínculo com a operação?'],
  ['obrigacoes-em-dia', 'As obrigações acessórias são entregues no prazo, sem retificações recorrentes?'],
  ['controles-responsaveis', 'Há responsáveis definidos e registro das decisões fiscais?'],
];

const camposRiscos: CampoColeta[] = definicoesRiscos.map(([id, rotulo], indice) => ({
  id,
  rotulo,
  tipo: 'selecao',
  opcoes: [
    { valor: 'sim', rotulo: 'Sim, com evidência' },
    { valor: 'parcial', rotulo: 'Parcialmente' },
    { valor: 'nao', rotulo: 'Não' },
    { valor: 'nao-sei', rotulo: 'Não sei' },
  ],
  obrigatorio: true,
  etapa: indice < 3 ? 1 : 2,
}));

const camposReforma: CampoColeta[] = itensReforma.map((item, indice) => ({
  id: item.id,
  rotulo: item.area + ': ' + item.texto,
  tipo: 'selecao',
  opcoes: [
    { valor: 'pronto', rotulo: 'Pronto' },
    { valor: 'parcial', rotulo: 'Em andamento' },
    { valor: 'pendente', rotulo: 'Pendente' },
    { valor: 'nao-sei', rotulo: 'Não sei' },
  ],
  obrigatorio: true,
  ajuda: item.detalhe,
  etapa: indice < 8 ? 1 : indice < 16 ? 2 : 3,
}));

const camposDiagnostico: CampoColeta[] = perguntasDiagnostico.map((pergunta, indice) => ({
  id: pergunta.id,
  rotulo: pergunta.dimensao + ': ' + pergunta.pergunta,
  tipo: 'selecao',
  opcoes: pergunta.opcoes.map((opcao) => ({ valor: String(opcao.valor), rotulo: opcao.texto })),
  obrigatorio: true,
  ajuda: pergunta.subtitulo,
  etapa: indice < 3 ? 1 : indice < 5 ? 2 : 3,
}));

export const camposPorAtividade: Record<AtividadeId, CampoColeta[]> = {
  operacao: baseOperacao,
  xml: [],
  erros: [
    { id: 'descricao', rotulo: 'Descreva o erro ou a divergência', tipo: 'textarea', obrigatorio: true, etapa: 1, placeholder: 'Mensagem de rejeição, campo apontado e o que foi informado.' },
    { id: 'codigoErro', rotulo: 'Código ou mensagem do sistema', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: 'Ex.: mensagem ou código exibido pelo sistema emissor' },
    { id: 'documento', rotulo: 'Documento ou rotina envolvida', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: 'NF-e, SPED, apuração, cadastro' },
    { id: 'periodo', rotulo: 'Período de referência', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: 'Ex.: 03/2027' },
  ],
  icms: baseOperacao.filter((campo) => campo.id !== 'temCredito'),
  'pis-cofins': [
    { id: 'regime', rotulo: 'Regime tributário da empresa', tipo: 'selecao', opcoes: REGIMES, obrigatorio: true, etapa: 1 },
    { id: 'descricao', rotulo: 'Descreva a receita, compra ou crédito', tipo: 'textarea', obrigatorio: true, etapa: 1 },
    { id: 'tipoReceita', rotulo: 'Natureza da operação', tipo: 'selecao', opcoes: [
      { valor: 'revenda', rotulo: 'Revenda de mercadoria' },
      { valor: 'insumo', rotulo: 'Insumo ou serviço' },
      { valor: 'servico', rotulo: 'Receita de serviço' },
      { valor: 'financeira', rotulo: 'Receita financeira' },
      { valor: 'nao-sei', rotulo: 'Não sei' },
    ], obrigatorio: false, etapa: 1 },
    { id: 'receita', rotulo: 'Receita ou valor da operação (R$)', tipo: 'moeda', obrigatorio: false, etapa: 2 },
    { id: 'custo', rotulo: 'Custo ou valor do insumo (R$)', tipo: 'moeda', obrigatorio: false, etapa: 2 },
    { id: 'temCredito', rotulo: 'Há crédito ou retenção a confirmar?', tipo: 'selecao', opcoes: SIM_NAO_NAO_SEI, obrigatorio: false, etapa: 2 },
  ],
  'ibs-cbs': [
    { id: 'descricao', rotulo: 'Digite sua dúvida sobre IBS, CBS, Imposto Seletivo ou transição', tipo: 'textarea', obrigatorio: true, etapa: 1, placeholder: 'Ex.: O que é cClassTrib e quando passa a ser exigido?' },
  ],
  reforma: camposReforma,
  codigos: [
    { id: 'descricao', rotulo: 'Produto ou operação', tipo: 'textarea', obrigatorio: false, etapa: 1 },
    { id: 'ncm', rotulo: 'NCM', tipo: 'texto', obrigatorio: false, etapa: 1, placeholder: '8 dígitos' },
    { id: 'cfop', rotulo: 'CFOP', tipo: 'texto', obrigatorio: false, etapa: 1, placeholder: '4 dígitos' },
    { id: 'cst', rotulo: 'CST de ICMS', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: '2 dígitos' },
    { id: 'csosn', rotulo: 'CSOSN', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: '3 dígitos' },
    { id: 'cstIbsCbs', rotulo: 'CST de IBS/CBS', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: '3 dígitos (ex.: 000)' },
    { id: 'cClassTrib', rotulo: 'cClassTrib', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: '6 dígitos' },
    { id: 'regime', rotulo: 'Regime tributário', tipo: 'selecao', opcoes: REGIMES, obrigatorio: false, etapa: 2 },
  ],
  cenarios: [
    { id: 'valorVenda', rotulo: 'Preço de venda atual (R$)', tipo: 'moeda', obrigatorio: true, etapa: 1 },
    { id: 'custo', rotulo: 'Custo do produto ou serviço (R$)', tipo: 'moeda', obrigatorio: true, etapa: 1 },
    { id: 'percentualAtual', rotulo: 'Percentual atual de tributos sobre a venda (%)', tipo: 'percentual', obrigatorio: true, etapa: 1, ajuda: 'Percentual informado por você; o assistente não define alíquota.' },
    { id: 'percentualHipotetico', rotulo: 'Percentual hipotético do novo cenário (%)', tipo: 'percentual', obrigatorio: true, etapa: 1, ajuda: 'Cenário informado por você, apenas para comparação.' },
    { id: 'receitaMensal', rotulo: 'Receita mensal para o split payment (R$)', tipo: 'moeda', obrigatorio: false, etapa: 2 },
    { id: 'percentualB2B', rotulo: 'Percentual de vendas B2B (%)', tipo: 'percentual', obrigatorio: false, etapa: 2 },
    { id: 'prazoMedioDias', rotulo: 'Prazo médio de recebimento (dias)', tipo: 'numero', obrigatorio: false, etapa: 2 },
    { id: 'percentualRetencao', rotulo: 'Retenção hipotética do split (%)', tipo: 'percentual', obrigatorio: false, etapa: 2 },
  ],
  obrigacoes: [
    { id: 'descricao', rotulo: 'Qual obrigação, prazo ou documento você quer localizar?', tipo: 'textarea', obrigatorio: true, etapa: 1, placeholder: 'Ex.: cronograma da NFS-e para IBS e CBS.' },
    { id: 'regime', rotulo: 'Regime tributário, se relevante', tipo: 'selecao', opcoes: REGIMES, obrigatorio: false, etapa: 2 },
    { id: 'uf', rotulo: 'UF ou município, se relevante', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: 'Ex.: MG' },
    { id: 'periodo', rotulo: 'Período de interesse', tipo: 'texto', obrigatorio: false, etapa: 2, placeholder: 'Ex.: 2027' },
  ],
  riscos: camposRiscos,
  diagnostico: camposDiagnostico,
  legislacao: [
    { id: 'pergunta', rotulo: 'Qual regra, tema ou documento você quer pesquisar?', tipo: 'textarea', obrigatorio: true, etapa: 1, placeholder: 'Ex.: regra vigente sobre split payment e onde está publicada.' },
  ],
  relatorio: [
    { id: 'objetivo', rotulo: 'Objetivo do relatório', tipo: 'textarea', obrigatorio: true, etapa: 1, placeholder: 'Ex.: registrar a análise de uma operação interestadual para discussão interna.' },
    { id: 'cenario', rotulo: 'Cenário analisado', tipo: 'textarea', obrigatorio: true, etapa: 1 },
    { id: 'conclusao', rotulo: 'Conclusão ou resultado já obtido', tipo: 'textarea', obrigatorio: true, etapa: 1 },
    { id: 'premissas', rotulo: 'Premissas, se houver', tipo: 'textarea', obrigatorio: false, etapa: 2 },
  ],
};

const CAMPOS_MONETARIOS = new Set(['valor', 'receita', 'custo', 'valorVenda', 'receitaMensal']);
const CAMPOS_PERCENTUAIS = new Set(['percentualAtual', 'percentualHipotetico', 'percentualB2B', 'percentualRetencao']);
const CAMPOS_NUMERICOS = new Set(['prazoMedioDias']);

function numeroDeTexto(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== 'string') return null;
  const limpo = valor.trim().replace(/^R\\$\\s*/i, '').replace(/\\s/g, '');
  if (!limpo || !/^-?[0-9.,]+$/.test(limpo)) return null;

  let normalizado = limpo;
  const ultimaVirgula = limpo.lastIndexOf(',');
  const ultimoPonto = limpo.lastIndexOf('.');
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    normalizado = ultimaVirgula > ultimoPonto
      ? limpo.replace(/\\./g, '').replace(',', '.')
      : limpo.replace(/,/g, '');
  } else if (ultimaVirgula >= 0) {
    if ((limpo.match(/,/g) ?? []).length !== 1) return null;
    normalizado = limpo.replace(',', '.');
  }
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}
export function somenteDigitos(valor: string): string {
  return valor.replace(/\D+/g, '');
}

const UFS_BRASILEIRAS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

export function validarUF(valor: string): string | null {
  const uf = valor.trim().toUpperCase();
  return UFS_BRASILEIRAS.has(uf) ? uf : null;
}

export function validarDataISO(valor: string): string | null {
  const texto = valor.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!match) return null;
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) {
    return null;
  }
  return texto;
}

function contemDadoPessoalReconhecivel(texto: string): boolean {
  const padroes = [
    /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/,
    /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/,
    /[\w.+-]+@[\w-]+\.[\w.]+/,
    /\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/,
    /\\b\\d{5}-\\d{3}\\b|\\bCEP\\s*[:=]?\\s*\\d{8}\\b/i,
    /\b\d{44}\b/,
  ];
  return padroes.some((padrao) => padrao.test(texto));
}
export type ResultadoColeta = {
  ok: boolean;
  erros: string[];
  ausentes: string[];
  alertasPii: string[];
  dados: DadosColetados;
};

/**
 * Valida e normaliza os dados informados. Campos vazios obrigatórios viram
 * informação pendente, nunca suposição. Detecta PII evidente para orientar a
 * remoção antes de continuar.
 */
export function validarColeta(atividade: AtividadeId, entrada: DadosColetados): ResultadoColeta {
  const campos = camposPorAtividade[atividade] ?? [];
  const erros: string[] = [];
  const ausentes: string[] = [];
  const alertasPii: string[] = [];
  const dados: DadosColetados = {};

  for (const campo of campos) {
    const bruto = entrada[campo.id];
    const vazio = bruto === undefined || bruto === null || String(bruto).trim() === '';
    if (vazio) {
      if (campo.obrigatorio) ausentes.push(campo.rotulo);
      continue;
    }

    if (campo.tipo === 'selecao') {
      const valor = String(bruto);
      if (campo.opcoes && !campo.opcoes.some((opcao) => opcao.valor === valor)) {
        erros.push('Opção inválida em ' + campo.rotulo + '.');
        continue;
      }
      dados[campo.id] = valor;
      continue;
    }

    if (campo.tipo === 'textarea' || campo.tipo === 'texto') {
      const texto = String(bruto).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1600);
      if (!texto) {
        if (campo.obrigatorio) ausentes.push(campo.rotulo);
        continue;
      }
      if (contemDadoPessoalReconhecivel(texto)) {
        alertasPii.push('O campo "' + campo.rotulo + '" contém possível CPF, CNPJ ou e-mail, telefone, CEP ou chave de acesso. Remova dados pessoais antes de continuar.');
        // O valor bruto não é armazenado: a resposta pendente não deve ecoar o dado pessoal.
        continue;
      }
      if (campo.id === 'ufOrigem' || campo.id === 'ufDestino' || campo.id === 'uf') {
        const uf = validarUF(texto);
        if (!uf) {
          erros.push(campo.rotulo + ' deve ser uma sigla de UF válida (duas letras).');
          continue;
        }
        dados[campo.id] = uf;
        continue;
      }
      if (['ncm', 'cfop', 'cst', 'csosn', 'cstIbsCbs', 'cClassTrib'].includes(campo.id)) {
        const digitos = somenteDigitos(texto);
        const esperado: Record<string, number> = { ncm: 8, cfop: 4, cst: 2, csosn: 3, cstIbsCbs: 3, cClassTrib: 6 };
        if (digitos.length !== (esperado[campo.id] ?? 0)) {
          erros.push(campo.rotulo + ' deve ter ' + esperado[campo.id] + ' dígitos.');
          continue;
        }
        dados[campo.id] = digitos;
        continue;
      }
      dados[campo.id] = texto;
      continue;
    }

    if (campo.tipo === 'moeda' || campo.tipo === 'percentual' || campo.tipo === 'numero' || campo.tipo === 'data') {
      if (campo.tipo === 'data') {
        const texto = validarDataISO(String(bruto));
        if (!texto) erros.push(campo.rotulo + ' deve conter uma data real no formato AAAA-MM-DD.');
        else dados[campo.id] = texto;
        continue;
      }
      const numero = numeroDeTexto(bruto);
      if (numero === null) {
        erros.push(campo.rotulo + ' deve conter um número válido.');
        continue;
      }
      if (numero < 0) {
        erros.push(campo.rotulo + ' não pode ser negativo.');
        continue;
      }
      if (campo.tipo === 'percentual' && numero > 100 && campo.id !== 'percentualAtual' && campo.id !== 'percentualHipotetico') {
        erros.push(campo.rotulo + ' deve ficar entre 0% e 100%.');
        continue;
      }
      if ((CAMPOS_MONETARIOS.has(campo.id) || campo.tipo === 'moeda') && numero > 1_000_000_000_000) {
        erros.push(campo.rotulo + ' excede o limite da análise local.');
        continue;
      }
      if (CAMPOS_PERCENTUAIS.has(campo.id) && numero > 100) {
        erros.push(campo.rotulo + ' deve ficar entre 0% e 100%.');
        continue;
      }
      if (CAMPOS_NUMERICOS.has(campo.id) && numero > 3650) {
        erros.push(campo.rotulo + ' excede o limite de 3.650 dias.');
        continue;
      }
      dados[campo.id] = numero;
      continue;
    }

    dados[campo.id] = String(bruto).slice(0, 200);
  }

  // Coerência básica de CST/CSOSN: ambos preenchidos geram alerta de revisão.
  if (dados.cst && dados.csosn && !erros.some((erro) => erro.includes('CST') || erro.includes('CSOSN'))) {
    erros.push('Informe CST ou CSOSN, não os dois ao mesmo tempo: confirme qual conjunto se aplica ao regime.');
  }

  return { ok: erros.length === 0 && ausentes.length === 0 && alertasPii.length === 0, erros, ausentes, alertasPii, dados };
}

export function camposDaEtapa(atividade: AtividadeId, etapa: number): CampoColeta[] {
  return (camposPorAtividade[atividade] ?? []).filter((campo) => campo.etapa === etapa);
}

export const TOTAL_ETAPAS_FORM = 3;
