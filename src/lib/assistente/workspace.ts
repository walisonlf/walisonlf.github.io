import type { AtividadeId, DadosColetados, RespostaAssistente } from './tipos.ts';

export type EtapaWorkspace = 'iniciar' | 'responder' | 'revisar' | 'verificar' | 'relatorio';
export type IdEtapaWorkspace = EtapaWorkspace;

export const ETAPAS_WORKSPACE: Array<{ id: EtapaWorkspace; rotulo: string; descricao: string }> = [
  { id: 'iniciar', rotulo: 'Iniciar', descricao: 'Escolher a atividade e o objetivo.' },
  { id: 'responder', rotulo: 'Responder', descricao: 'Preencher apenas os dados necessários.' },
  { id: 'revisar', rotulo: 'Revisar', descricao: 'Conferir dados, resposta, fontes e limites.' },
  { id: 'verificar', rotulo: 'Verificar', descricao: 'Confirmar pendências e pontos de atenção.' },
  { id: 'relatorio', rotulo: 'Relatório', descricao: 'Gerar, imprimir ou exportar o documento.' },
];

export type RegistroHistorico = {
  id: string;
  atividade: AtividadeId;
  titulo: string;
  resumo: string;
  criadoEm: string;
};

export type EstadoWorkspace = {
  atividade: AtividadeId | null;
  etapa: EtapaWorkspace;
  dados: DadosColetados;
  resposta: RespostaAssistente | null;
  verificado: boolean;
  historico: RegistroHistorico[];
  atualizadoEm: string;
};

export const LIMITE_HISTORICO_WORKSPACE = 8;

export function criarWorkspace(agora = new Date().toISOString()): EstadoWorkspace {
  return {
    atividade: null,
    etapa: 'iniciar',
    dados: {},
    resposta: null,
    verificado: false,
    historico: [],
    atualizadoEm: agora,
  };
}

export function selecionarAtividade(
  estado: EstadoWorkspace,
  atividade: AtividadeId,
  agora = new Date().toISOString(),
): EstadoWorkspace {
  return {
    ...estado,
    atividade,
    etapa: 'iniciar',
    dados: {},
    resposta: null,
    verificado: false,
    atualizadoEm: agora,
  };
}

export function atualizarDados(
  estado: EstadoWorkspace,
  dados: DadosColetados,
  agora = new Date().toISOString(),
): EstadoWorkspace {
  return {
    ...estado,
    dados: { ...estado.dados, ...dados },
    resposta: null,
    verificado: false,
    atualizadoEm: agora,
  };
}

export function registrarResposta(
  estado: EstadoWorkspace,
  resposta: RespostaAssistente,
  dados: DadosColetados,
  agora = new Date().toISOString(),
): EstadoWorkspace {
  const registro: RegistroHistorico = {
    id: resposta.atividade + '-' + estado.historico.length + '-' + resposta.intencao,
    atividade: resposta.atividade,
    titulo: resposta.titulo,
    resumo: resposta.conclusao.replace(/\s+/g, ' ').slice(0, 180),
    criadoEm: agora,
  };
  const historico = [registro, ...estado.historico].slice(0, LIMITE_HISTORICO_WORKSPACE);
  return {
    ...estado,
    etapa: 'revisar',
    dados: { ...estado.dados, ...dados },
    resposta,
    verificado: false,
    historico,
    atualizadoEm: agora,
  };
}

export function marcarVerificado(estado: EstadoWorkspace, agora = new Date().toISOString()): EstadoWorkspace {
  if (!estado.resposta) return estado;
  return {
    ...estado,
    etapa: 'verificar',
    verificado: true,
    atualizadoEm: agora,
  };
}

export function marcarRelatorio(estado: EstadoWorkspace, agora = new Date().toISOString()): EstadoWorkspace {
  if (!estado.resposta || !estado.verificado) return estado;
  return {
    ...estado,
    etapa: 'relatorio',
    atualizadoEm: agora,
  };
}

export function podeAvancar(estado: EstadoWorkspace): boolean {
  switch (estado.etapa) {
    case 'iniciar': return estado.atividade !== null;
    case 'responder': return estado.resposta !== null;
    case 'revisar': return estado.resposta !== null;
    case 'verificar': return estado.resposta !== null && estado.verificado;
    case 'relatorio': return false;
    default: return false;
  }
}

export function proximaEtapa(etapa: EtapaWorkspace): EtapaWorkspace | null {
  const indice = ETAPAS_WORKSPACE.findIndex((item) => item.id === etapa);
  if (indice < 0 || indice >= ETAPAS_WORKSPACE.length - 1) return null;
  return ETAPAS_WORKSPACE[indice + 1]?.id ?? null;
}

export function etapaAnterior(etapa: EtapaWorkspace): EtapaWorkspace | null {
  const indice = ETAPAS_WORKSPACE.findIndex((item) => item.id === etapa);
  if (indice <= 0) return null;
  return ETAPAS_WORKSPACE[indice - 1]?.id ?? null;
}

export function avancar(estado: EstadoWorkspace, agora = new Date().toISOString()): EstadoWorkspace {
  if (!podeAvancar(estado)) return estado;
  const proxima = proximaEtapa(estado.etapa);
  if (!proxima) return estado;
  return { ...estado, etapa: proxima, atualizadoEm: agora };
}

export function voltar(estado: EstadoWorkspace, agora = new Date().toISOString()): EstadoWorkspace {
  const anterior = etapaAnterior(estado.etapa);
  if (!anterior) return estado;
  return { ...estado, etapa: anterior, atualizadoEm: agora };
}

/** Limpeza total: remove dados, resposta, histórico e reinicia o fluxo. */
export function limparWorkspace(agora = new Date().toISOString()): EstadoWorkspace {
  return criarWorkspace(agora);
}
