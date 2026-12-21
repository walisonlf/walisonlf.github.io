export const CNAE_IBGE_API_BASE = 'https://servicodados.ibge.gov.br/api/v2/cnae';

export type NivelCnaeIbge = {
  id: string;
  descricao: string;
};

export type RegistroCnaeIbge = {
  codigo: string;
  descricao: string;
  secao: NivelCnaeIbge | null;
  divisao: NivelCnaeIbge | null;
  grupo: NivelCnaeIbge | null;
  classe: NivelCnaeIbge | null;
  observacoes: string[];
  atividades: string[];
};

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function nivelCnae(valor: unknown): NivelCnaeIbge | null {
  if (!ehObjeto(valor)) return null;
  const id = String(valor.id ?? '').trim();
  const descricao = String(valor.descricao ?? '').trim();
  if (!id || !descricao) return null;
  return { id, descricao };
}

/** Aceita CNAE de subclasse no padrão 0000-0/00 ou somente os sete dígitos. */
export function normalizarCodigoCnae(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const entrada = valor.trim();
  if (!entrada || !/^[0-9./\-\s]+$/.test(entrada)) return null;
  const codigo = entrada.replace(/\D/g, '');
  return codigo.length === 7 ? codigo : null;
}

/** Monta somente uma URL fixa do serviço oficial, após validar os sete dígitos. */
export function urlConsultaCnaeIbge(valor: unknown): string {
  const codigo = normalizarCodigoCnae(typeof valor === 'string' ? valor : '');
  if (!codigo) throw new Error('Informe um CNAE de subclasse com sete dígitos.');
  return CNAE_IBGE_API_BASE + '/subclasses/' + codigo;
}

function listaTextos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (ehObjeto(item)) return String(item.descricao ?? '').trim();
      return '';
    })
    .filter((item) => item.length > 0);
}

/**
 * Normaliza o retorno público do IBGE e ignora registros cujo código não
 * corresponda à consulta. Não interpreta enquadramento tributário.
 */
export function lerRegistroCnaeIbge(
  resposta: unknown,
  codigoSolicitado: string,
): RegistroCnaeIbge | null {
  const codigo = normalizarCodigoCnae(codigoSolicitado);
  if (!codigo) return null;

  const candidatos = Array.isArray(resposta) ? resposta : [resposta];
  const registro = candidatos.find((item) =>
    ehObjeto(item) && String(item.id ?? '').replace(/\D/g, '') === codigo,
  );
  if (!ehObjeto(registro)) return null;

  const descricao = String(registro.descricao ?? '').trim();
  if (!descricao) return null;

  // A resposta oficial da API v2 aninha a hierarquia em:
  // subclasse.classe.grupo.divisao.secao.
  // Mantém fallback para respostas planas de fixtures/consumidores legados.
  const classeBruta = registro.classe;
  const classe = nivelCnae(classeBruta);
  const grupoBruto = (ehObjeto(classeBruta) ? classeBruta.grupo : null) ?? registro.grupo;
  const grupo = nivelCnae(grupoBruto);
  const divisaoBruta = (ehObjeto(grupoBruto) ? grupoBruto.divisao : null) ?? registro.divisao;
  const divisao = nivelCnae(divisaoBruta);
  const secaoBruta = (ehObjeto(divisaoBruta) ? divisaoBruta.secao : null) ?? registro.secao;

  return {
    codigo,
    descricao,
    secao: nivelCnae(secaoBruta),
    divisao,
    grupo,
    classe,
    observacoes: listaTextos(registro.observacoes),
    atividades: listaTextos(registro.atividades),
  };
}
