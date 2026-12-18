/**
 * Arquitetura e contratos de preparação para a integração futura com a API de
 * Apuração da CBS (Reforma Tributária).
 *
 * Estado atual: BLOQUEADO POR CREDENCIAL. Nenhum endpoint oficial é presumido,
 * nenhuma chamada de rede é implementada e nenhum payload é apresentado como
 * contrato oficial. Os tipos abaixo descrevem apenas o contrato interno mínimo
 * para evolução supervisionada; o contrato oficial deverá ser confirmado no
 * manual e no ambiente de homologação fornecidos pela Receita Federal/CGIBS
 * após credenciamento formal.
 *
 * Este módulo é puro: não lê process.env diretamente, não acessa rede, storage
 * ou DOM. O recebimento de segredos é feito por parâmetro explícito.
 */

export type AmbienteCbs = 'homologacao' | 'producao';

export const ESTAGIO_INTEGRACAO_CBS = 'bloqueado-por-credencial' as const;
export const CONTRATO_INTERNO_CBS = 'wlf-cbs-preparacao-v0 (rascunho interno, não oficial)';

export type ConfiguracaoCbs = {
  /** Nome do contrato interno de preparação. */
  contrato: typeof CONTRATO_INTERNO_CBS;
  /** Indica se o Kill switch explícito CBS_API_ENABLED está ligado. */
  chaveLigada: boolean;
  /** URL base configurada, apenas se HTTPS e válida. */
  urlBase: string | null;
  /** Informa se há token configurado; o valor nunca é exposto. */
  tokenPresente: boolean;
  ambiente: AmbienteCbs | null;
};

export type EstadoIntegracaoCbs = {
  estagio: typeof ESTAGIO_INTEGRACAO_CBS;
  status: 'BLOQUEADO POR CREDENCIAL' | 'DESABILITADA';
  podeChamar: false;
  credenciaisFaltantes: string[];
  transporteImplementado: false;
  aviso: string;
  contrato: typeof CONTRATO_INTERNO_CBS;
};

export type CompetenciaCbs = {
  /** Competência no formato AAAA-MM. */
  competencia: string;
  ano: number;
  mes: number;
};

/**
 * Rascunho de solicitação de apuração. Os campos oficiais de identificação do
 * contribuinte e de detalhamento da apuração ainda não foram definidos aqui
 * porque dependem do manual oficial e do credenciamento.
 */
export type SolicitacaoApuracaoCbsRascunho = {
  contrato: typeof CONTRATO_INTERNO_CBS;
  competencia: string;
  observacao: 'campos oficiais pendentes de credenciamento';
};

export type ResultadoConsultaCbs =
  | {
      ok: false;
      status: 'BLOQUEADO POR CREDENCIAL' | 'DESABILITADA' | 'VALIDACAO';
      motivo: string;
      chamadaRealizada: false;
    }
  | {
      ok: true;
      status: 'CONTRATO_INTERNO_VALIDADO';
      chamadaRealizada: false;
      solicitacao: SolicitacaoApuracaoCbsRascunho;
      aviso: string;
    };

export interface TransporteCbsRascunho {
  (solicitacao: SolicitacaoApuracaoCbsRascunho): Promise<unknown>;
}

export function normalizarAmbienteCbs(valor: string | undefined): AmbienteCbs | null {
  const texto = String(valor ?? '').trim().toLowerCase();
  if (texto === 'homologacao' || texto === 'homologação') return 'homologacao';
  if (texto === 'producao' || texto === 'produção') return 'producao';
  return null;
}

export function validarUrlHttps(valor: string | undefined): string | null {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'https:') return null;
    if (!url.hostname || url.username || url.password) return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

/**
 * Lê a configuração sanitizada a partir de um objeto de ambiente.
 * O token nunca é copiado para a configuração exposta.
 */
export function lerConfiguracaoCbs(env: Record<string, string | undefined> = {}): ConfiguracaoCbs {
  const token = String(env.CBS_API_TOKEN ?? '').trim();
  return {
    contrato: CONTRATO_INTERNO_CBS,
    chaveLigada: String(env.CBS_API_ENABLED ?? '').trim().toLowerCase() === 'true',
    urlBase: validarUrlHttps(env.CBS_API_URL),
    tokenPresente: token.length > 0,
    ambiente: normalizarAmbienteCbs(env.CBS_API_AMBIENTE),
  };
}

export function credenciaisFaltantesCbs(env: Record<string, string | undefined> = {}): string[] {
  const config = lerConfiguracaoCbs(env);
  const faltantes: string[] = [];
  if (!config.chaveLigada) faltantes.push('CBS_API_ENABLED=true (kill switch da integração)');
  if (!config.urlBase) faltantes.push('CBS_API_URL (URL HTTPS fornecida no credenciamento)');
  if (!config.tokenPresente) faltantes.push('CBS_API_TOKEN (credencial fornecida no credenciamento)');
  if (!config.ambiente) faltantes.push('CBS_API_AMBIENTE (homologacao ou producao)');
  return faltantes;
}

/**
 * Avalia o estado da integração sem realizar chamadas. Mesmo com variáveis
 * presentes, o transporte oficial não está implementado nesta versão e a
 * plataforma permanece sem chamadas reais.
 */
export function avaliarIntegracaoCbs(env: Record<string, string | undefined> = {}): EstadoIntegracaoCbs {
  const config = lerConfiguracaoCbs(env);
  const faltantes = credenciaisFaltantesCbs(env);
  const bloqueada = faltantes.length > 0 || !config.chaveLigada;
  return {
    estagio: ESTAGIO_INTEGRACAO_CBS,
    status: bloqueada ? 'BLOQUEADO POR CREDENCIAL' : 'DESABILITADA',
    podeChamar: false,
    credenciaisFaltantes: faltantes,
    transporteImplementado: false,
    aviso: bloqueada
      ? 'Integração com a API de Apuração da CBS bloqueada: credenciais oficiais ausentes ou kill switch desligado. Nenhuma chamada é feita e nenhum dado é simulado como oficial.'
      : 'Credenciais presentes, mas o transporte oficial ainda não foi implementado nem validado em homologação. Nenhuma chamada é feita nesta versão.',
    contrato: CONTRATO_INTERNO_CBS,
  };
}

export function validarCompetenciaCbs(valor: unknown): CompetenciaCbs | null {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(texto);
  if (!match) return null;
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  if (ano < 2000 || ano > 2100) return null;
  return { competencia: texto, ano, mes };
}

export function montarSolicitacaoApuracaoCbsRascunho(competencia: string): SolicitacaoApuracaoCbsRascunho {
  const valida = validarCompetenciaCbs(competencia);
  if (!valida) throw new Error('Competência inválida: use o formato AAAA-MM.');
  return {
    contrato: CONTRATO_INTERNO_CBS,
    competencia: valida.competencia,
    observacao: 'campos oficiais pendentes de credenciamento',
  };
}

/**
 * Cliente fail-closed de preparação. Nunca chama o transporte: apenas valida a
 * competência e devolve o estado explícito de bloqueio/validação de rascunho.
 * Quando a integração oficial for aprovada, este ponto deverá ser substituído
 * por implementação revisada, com credencial apenas no servidor.
 */
export function criarClienteCbsPreparacao(env: Record<string, string | undefined> = {}) {
  const estado = avaliarIntegracaoCbs(env);
  return {
    estado,
    consultarApuracao(competencia: string, _transporte?: TransporteCbsRascunho): ResultadoConsultaCbs {
      void _transporte;
      const valida = validarCompetenciaCbs(competencia);
      if (!valida) {
        return {
          ok: false,
          status: 'VALIDACAO',
          motivo: 'Competência inválida: use o formato AAAA-MM.',
          chamadaRealizada: false,
        };
      }
      if (estado.status !== 'DESABILITADA') {
        return {
          ok: false,
          status: 'BLOQUEADO POR CREDENCIAL',
          motivo: 'Credenciais oficiais ausentes ou kill switch desligado (CBS_API_ENABLED). Nenhuma chamada foi realizada.',
          chamadaRealizada: false,
        };
      }
      return {
        ok: true,
        status: 'CONTRATO_INTERNO_VALIDADO',
        chamadaRealizada: false,
        solicitacao: montarSolicitacaoApuracaoCbsRascunho(valida.competencia),
        aviso: 'Contrato interno de rascunho validado localmente; o contrato oficial e o transporte não foram implementados nem validados.',
      };
    },
  };
}
