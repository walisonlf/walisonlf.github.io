/**
 * Tipos compartilhados da plataforma de análise tributária do Assistente Fiscal.
 * Nenhum módulo desta pasta acessa rede, storage ou DOM: a lógica é pura e testável.
 */

/** Limite do CSV de cadastro lido localmente (constante leve, fora do módulo pesado de auditoria). */
export const LIMITE_CSV_CARACTERES = 1_000_000;

export type TrilhaId = 'pesquisa' | 'operacao' | 'reforma';

export type AtividadeId =
  | 'operacao'
  | 'xml'
  | 'erros'
  | 'icms'
  | 'pis-cofins'
  | 'ibs-cbs'
  | 'reforma'
  | 'codigos'
  | 'cenarios'
  | 'obrigacoes'
  | 'riscos'
  | 'diagnostico'
  | 'legislacao'
  | 'relatorio';

export type FluxoAtividade =
  | 'consulta'
  | 'diagnostico-operacao'
  | 'xml'
  | 'cadastro'
  | 'calculo-margem'
  | 'calculo-split'
  | 'cenarios'
  | 'riscos'
  | 'diagnostico-tributario'
  | 'reforma-maturidade'
  | 'obrigacoes'
  | 'legislacao'
  | 'relatorio';

export type IntencaoId =
  | 'consulta-conceitual'
  | 'interpretacao-normativa'
  | 'analise-operacao'
  | 'analise-documento'
  | 'calculo-tributario'
  | 'comparacao-cenarios'
  | 'diagnostico-risco'
  | 'reforma-tributaria'
  | 'obrigacao-acessoria'
  | 'auditoria-cadastro'
  | 'pesquisa-legislacao';

export type StatusFonte =
  | 'vigente'
  | 'futura'
  | 'proposta'
  | 'interpretacao'
  | 'noticia'
  | 'nao-confirmado';

export type NivelRisco = 'critico' | 'alto' | 'medio' | 'baixo' | 'informacao-insuficiente';

export type SeveridadeAchado = 'inconsistencia' | 'atencao' | 'informacao' | 'limitacao';

/**
 * Natureza do achado, para separar erro estrutural de código inexistente,
 * código fora de contexto, divergência de relacionamento, risco e análise complementar.
 */
export type TipoAchado =
  | 'erro-estrutural'
  | 'codigo-inexistente'
  | 'codigo-fora-de-contexto'
  | 'divergencia-relacionamento'
  | 'risco'
  | 'analise-complementar';

export type DadosColetados = Record<string, string | number | boolean | undefined>;

export type FonteRastreavel = {
  id: string;
  orgao: string;
  documento: string;
  data: string;
  vigencia: string;
  url: string;
  parteRelevante: string;
  relacao: string;
  status: StatusFonte;
  tipo: string;
  href?: string;
  externo: boolean;
  /** Versão ou ato de referência, quando aplicável. */
  versao?: string;
  /** Data do ato ou da publicação oficial, separada da data de consulta. */
  dataPublicacao?: string;
  /** Data em que a fonte foi consultada/conferida pela última vez. */
  dataConsulta?: string;
  /** Data da última atualização informada pela fonte. */
  dataAtualizacao?: string;
  /** Como o conteúdo foi obtido. */
  metodoColeta?: string;
  /** Evidência resumida da conferência da fonte. */
  evidencia?: string;
  /** Hash de integridade do conteúdo versionado, quando houver. */
  hashConteudo?: string;
};

export type Achado = {
  id: string;
  categoria: string;
  severidade: SeveridadeAchado;
  nivelRisco: NivelRisco;
  tipoAchado: TipoAchado;
  campo?: string;
  valor?: string;
  motivo: string;
  consequencia: string;
  providencia: string;
  evidencia?: string;
  baseNormativa?: string;
};

export type MemoriaCalculo = {
  titulo: string;
  formula: string;
  variaveis: Array<{ nome: string; valor: string }>;
  resultado: string;
  premissas: string[];
};

export type TabelaResposta = {
  colunas: string[];
  linhas: string[][];
};

export type SecaoResposta = {
  id: string;
  titulo: string;
  texto?: string;
  itens?: string[];
  tabela?: TabelaResposta;
  destaque?: boolean;
};

export type RelatorioAssistente = {
  identificacao: {
    titulo: string;
    responsavel: string;
    data: string;
    versao: string;
    caracteristica: string;
  };
  objetivo: string;
  cenario: string;
  dados: Array<{ rotulo: string; valor: string }>;
  premissas: string[];
  metodologia: string[];
  resultado: string;
  calculos: MemoriaCalculo[];
  riscos: Achado[];
  recomendacoes: string[];
  plano: Array<{ prazo: string; acao: string }>;
  fontes: FonteRastreavel[];
  limitacoes: string[];
};

export type RespostaAssistente = {
  atividade: AtividadeId;
  intencao: IntencaoId;
  titulo: string;
  conclusao: string;
  secoes: SecaoResposta[];
  achados: Achado[];
  fontes: FonteRastreavel[];
  informacoesPendentes: string[];
  limitacoes: string[];
  calculos: MemoriaCalculo[];
  relatorio?: RelatorioAssistente;
  simples: boolean;
  /** Verdadeiro quando faltam dados mínimos e a resposta apenas orienta a coleta. */
  pendente?: boolean;
};

export const ROTULOS_INTENCAO: Record<IntencaoId, string> = {
  'consulta-conceitual': 'Consulta conceitual',
  'interpretacao-normativa': 'Interpretação normativa',
  'analise-operacao': 'Análise de operação',
  'analise-documento': 'Análise de documento',
  'calculo-tributario': 'Cálculo tributário',
  'comparacao-cenarios': 'Comparação de cenários',
  'diagnostico-risco': 'Diagnóstico de risco',
  'reforma-tributaria': 'Reforma Tributária',
  'obrigacao-acessoria': 'Obrigação acessória',
  'auditoria-cadastro': 'Auditoria de cadastro',
  'pesquisa-legislacao': 'Pesquisa de legislação',
};

export const ROTULOS_TIPO_ACHADO: Record<TipoAchado, string> = {
  'erro-estrutural': 'Erro estrutural',
  'codigo-inexistente': 'Código inexistente na tabela oficial',
  'codigo-fora-de-contexto': 'Código fora de contexto',
  'divergencia-relacionamento': 'Divergência de relacionamento',
  risco: 'Risco',
  'analise-complementar': 'Análise complementar',
};

export const ROTULOS_RISCO: Record<NivelRisco, string> = {
  critico: 'Crítico',
  alto: 'Alto',
  medio: 'Médio',
  baixo: 'Baixo',
  'informacao-insuficiente': 'Informação insuficiente',
};

export const ROTULOS_STATUS_FONTE: Record<StatusFonte, string> = {
  vigente: 'Indicada como vigente · confirmar ato e alterações',
  futura: 'Legislação futura / transição',
  proposta: 'Proposta em discussão',
  interpretacao: 'Interpretação ou análise',
  noticia: 'Notícia / publicação monitorada',
  'nao-confirmado': 'Não confirmado',
};

export const AVISO_RELATORIO =
  'Documento educativo produzido com dados informados pelo usuário. Não é parecer, laudo ou apuração oficial. A legislação e os documentos originais prevalecem e a aplicação ao caso concreto exige validação profissional.';
