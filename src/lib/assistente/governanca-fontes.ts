/**
 * Governança de fontes rastreáveis da plataforma WLF.
 *
 * Regras puras, sem rede: conferem domínio oficial, HTTPS, validade e coerência
 * entre data do documento, publicação, atualização e consulta, presença de
 * vigência/status e ausência de promessas ou prova social inventada.
 */
import type { FonteRastreavel, StatusFonte } from './tipos.ts';

export const STATUS_FONTE_VALIDOS: readonly StatusFonte[] = [
  'vigente',
  'futura',
  'proposta',
  'interpretacao',
  'noticia',
  'nao-confirmado',
];

/** Domínios oficiais aceitos (comparação por sufixo com fronteira de ponto). */
export const DOMINIOS_OFICIAIS: readonly string[] = [
  'gov.br',
  'planalto.gov.br',
  'fazenda.gov.br',
  'cgibs.gov.br',
  'rfb.gov.br',
  'siscomex.gov.br',
  'svrs.rs.gov.br',
  'in.gov.br',
  'leg.br',
  'pb.gov.br',
  'mt.gov.br',
];

export type CodigoProblemaFonte =
  | 'status-invalido'
  | 'vigencia-ausente'
  | 'url-ausente'
  | 'url-invalida'
  | 'http-sem-tls'
  | 'dominio-nao-oficial'
  | 'data-invalida'
  | 'data-futura'
  | 'datas-incompativeis'
  | 'conteudo-suspeito';

export type ProblemaGovernancaFonte = {
  fonteId: string;
  codigo: CodigoProblemaFonte;
  campo: string;
  severidade: 'critico' | 'atencao';
  mensagem: string;
};

export type OpcoesGovernancaFonte = {
  /** Data de referência ISO (AAAA-MM-DD). Padrão: data atual do sistema. */
  hoje?: string;
  /** Quando true, domínio não oficial vira problema crítico. */
  exigirDominioOficial?: boolean;
};

export type ResultadoGovernancaFontes = {
  ok: boolean;
  total: number;
  problemas: ProblemaGovernancaFonte[];
  idsComProblemaCritico: string[];
  idsComAlerta: string[];
};

const PADROES_SUSPEITOS: Array<{ rotulo: string; padrao: RegExp }> = [
  { rotulo: 'promessa de economia', padrao: /economia\s+(garantida|de\s+at[ée]\s+\d+%)/i },
  { rotulo: 'resultado garantido', padrao: /resultado\s+garantido/i },
  { rotulo: 'depoimento de cliente', padrao: /depoimentos?\s+de\s+clientes?/i },
  { rotulo: 'clientes satisfeitos', padrao: /clientes\s+satisfeitos/i },
  { rotulo: 'liderança de mercado', padrao: /l[íi]der\s+de\s+mercado/i },
  { rotulo: 'prova social numérica', padrao: /milhares\s+de\s+(empresas|clientes)/i },
  { rotulo: 'certificação inventada', padrao: /certifica[cç][ãa]o\s+(iso|internacional)/i },
  { rotulo: 'garantia absoluta', padrao: /100%\s+(garantido|aprovado|seguro|eficaz)/i },
  { rotulo: 'texto de preenchimento', padrao: /lorem\s+ipsum/i },
  { rotulo: 'conteúdo fictício', padrao: /(dados|exemplo)\s+fict[íi]cios?/i },
];

function hojeIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function dataIsoValida(valor: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) return false;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

export function dominioOficial(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    return DOMINIOS_OFICIAIS.some((dominio) => host === dominio || host.endsWith('.' + dominio));
  } catch {
    return false;
  }
}

export function validarGovernancaFonte(
  fonte: FonteRastreavel,
  opcoes: OpcoesGovernancaFonte = {},
): ProblemaGovernancaFonte[] {
  const hoje = opcoes.hoje ?? hojeIso();
  const exigirOficial = opcoes.exigirDominioOficial === true;
  const problemas: ProblemaGovernancaFonte[] = [];
  const adicionar = (
    codigo: CodigoProblemaFonte,
    campo: string,
    severidade: ProblemaGovernancaFonte['severidade'],
    mensagem: string,
  ) => problemas.push({ fonteId: fonte.id, codigo, campo, severidade, mensagem });

  if (!STATUS_FONTE_VALIDOS.includes(fonte.status)) {
    adicionar('status-invalido', 'status', 'critico', 'Status de fonte fora dos valores previstos: ' + String(fonte.status) + '.');
  }
  if (!String(fonte.vigencia ?? '').trim()) {
    adicionar('vigencia-ausente', 'vigencia', 'critico', 'Fonte sem informação de vigência.');
  }

  const url = String(fonte.url ?? '').trim();
  if (!url) {
    adicionar('url-ausente', 'url', 'critico', 'Fonte sem URL.');
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:') {
        adicionar('http-sem-tls', 'url', 'critico', 'URL oficial sem HTTPS: ' + url + '.');
      } else if (parsed.protocol !== 'https:' || !parsed.hostname) {
        adicionar('url-invalida', 'url', 'critico', 'URL de fonte inválida ou fora de HTTPS: ' + url + '.');
      } else if (!dominioOficial(url)) {
        adicionar(
          'dominio-nao-oficial',
          'url',
          exigirOficial ? 'critico' : 'atencao',
          'Domínio não reconhecido como oficial: ' + parsed.hostname + '.',
        );
      }
    } catch {
      adicionar('url-invalida', 'url', 'critico', 'URL de fonte inválida: ' + url + '.');
    }
  }

  const camposData = ['data', 'dataPublicacao', 'dataAtualizacao', 'dataConsulta'] as const;
  const datas: Partial<Record<(typeof camposData)[number], string>> = {};
  for (const campo of camposData) {
    const valor = fonte[campo];
    if (valor === undefined || valor === null || valor === '') continue;
    const texto = String(valor).trim();
    if (!dataIsoValida(texto)) {
      adicionar('data-invalida', campo, 'critico', 'Data inválida em ' + campo + ': ' + texto + ' (use AAAA-MM-DD).');
      continue;
    }
    datas[campo] = texto;
    if (texto > hoje) {
      const permitida = campo === 'data' && (fonte.status === 'futura' || fonte.status === 'proposta');
      if (!permitida) {
        adicionar('data-futura', campo, campo === 'data' ? 'atencao' : 'critico', 'Data em ' + campo + ' posterior à data de referência (' + hoje + ').');
      }
    }
  }

  const consulta = datas.dataConsulta;
  if (consulta) {
    for (const campo of ['data', 'dataPublicacao', 'dataAtualizacao'] as const) {
      const valor = datas[campo];
      if (valor && valor > consulta) {
        adicionar(
          'datas-incompativeis',
          'datas',
          'critico',
          'Data de consulta (' + consulta + ') anterior a ' + campo + ' (' + valor + ').',
        );
      }
    }
  }
  if (datas.data && datas.dataPublicacao && datas.data < datas.dataPublicacao) {
    adicionar(
      'datas-incompativeis',
      'datas',
      'critico',
      'Data do documento (' + datas.data + ') anterior à publicação (' + datas.dataPublicacao + ').',
    );
  }

  const conteudo = [fonte.documento, fonte.parteRelevante, fonte.vigencia, fonte.relacao]
    .filter((item): item is string => typeof item === 'string')
    .join(' ');
  for (const { rotulo, padrao } of PADROES_SUSPEITOS) {
    if (padrao.test(conteudo)) {
      adicionar('conteudo-suspeito', 'conteudo', 'critico', 'Conteúdo com indício de prova social ou promessa inventada (' + rotulo + ').');
    }
  }

  return problemas;
}

export function validarGovernancaFontes(
  fontes: readonly FonteRastreavel[],
  opcoes: OpcoesGovernancaFonte = {},
): ResultadoGovernancaFontes {
  const problemas: ProblemaGovernancaFonte[] = [];
  for (const fonte of fontes) {
    problemas.push(...validarGovernancaFonte(fonte, opcoes));
  }
  const idsComProblemaCritico = Array.from(
    new Set(problemas.filter((p) => p.severidade === 'critico').map((p) => p.fonteId)),
  );
  const criticos = new Set(idsComProblemaCritico);
  const idsComAlerta = Array.from(
    new Set(
      problemas
        .filter((p) => p.severidade === 'atencao' && !criticos.has(p.fonteId))
        .map((p) => p.fonteId),
    ),
  );
  return {
    ok: idsComProblemaCritico.length === 0,
    total: fontes.length,
    problemas,
    idsComProblemaCritico,
    idsComAlerta,
  };
}
