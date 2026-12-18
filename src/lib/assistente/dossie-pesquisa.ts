export const CHAVE_DOSSIE_PESQUISA = 'wlf_dossie_pesquisa_v1';
export const LIMITE_FONTES_DOSSIE = 50;

export type FonteDossiePesquisa = {
  chave: string;
  id: string;
  titulo: string;
  origem: string;
  urlFonte: string | null;
  hrefWlf: string | null;
  tipo: string;
  trecho: string;
  correspondencias: string[];
  recuperacao: string | null;
  consultadoEm: string | null;
  categoria: 'base-wlf' | 'externa';
  adicionadaEm: string;
};

export type EntradaDossiePesquisa = Omit<FonteDossiePesquisa, 'chave' | 'adicionadaEm' | 'consultadoEm'> & {
  adicionadaEm?: string;
  consultadoEm?: string | null;
};

export type StorageDossie = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type ResultadoDossie = {
  ok: boolean;
  adicionada: boolean;
  total: number;
  motivo?: 'entrada_invalida' | 'limite_atingido' | 'armazenamento_indisponivel';
};

function textoSeguro(valor: unknown, limite: number): string {
  return typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, limite) : '';
}

function urlExternaSegura(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function caminhoWlfSeguro(valor: unknown): string | null {
  if (typeof valor !== 'string' || !valor.startsWith('/') || valor.startsWith('//') || valor.includes('\\') || /\s/.test(valor)) {
    return null;
  }
  return valor.slice(0, 500);
}

function chaveDaFonte(fonte: Omit<FonteDossiePesquisa, 'chave'>): string {
  return [fonte.categoria, fonte.id, fonte.urlFonte ?? fonte.hrefWlf ?? 'sem-url'].join('|');
}

export function normalizarFonteDossie(
  entrada: unknown,
  adicionadaEm = new Date().toISOString(),
): FonteDossiePesquisa | null {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return null;
  const valor = entrada as Record<string, unknown>;
  const id = textoSeguro(valor.id, 160);
  const titulo = textoSeguro(valor.titulo, 180);
  const origem = textoSeguro(valor.origem, 120);
  const tipo = textoSeguro(valor.tipo, 60);
  const trecho = textoSeguro(valor.trecho, 1100);
  const categoria = valor.categoria === 'externa' ? 'externa' : valor.categoria === 'base-wlf' ? 'base-wlf' : null;
  const urlFonte = urlExternaSegura(valor.urlFonte);
  const hrefWlf = caminhoWlfSeguro(valor.hrefWlf);
  if (!id || !titulo || !origem || !tipo || !trecho || !categoria || (!urlFonte && !hrefWlf)) return null;

  const correspondencias = Array.isArray(valor.correspondencias)
    ? valor.correspondencias
      .filter((item): item is string => typeof item === 'string')
      .map((item) => textoSeguro(item, 60))
      .filter(Boolean)
      .slice(0, 10)
    : [];
  const recuperacao = textoSeguro(valor.recuperacao, 140) || null;
  const consultaBruta = textoSeguro(valor.consultadoEm, 40);
  const consultaTimestamp = consultaBruta ? Date.parse(consultaBruta) : Number.NaN;
  const consultadoEm = Number.isNaN(consultaTimestamp) ? null : new Date(consultaTimestamp).toISOString();
  const data = textoSeguro(adicionadaEm, 40) || new Date().toISOString();
  const semChave: Omit<FonteDossiePesquisa, 'chave'> = {
    id,
    titulo,
    origem,
    urlFonte,
    hrefWlf,
    tipo,
    trecho,
    correspondencias,
    recuperacao,
    consultadoEm,
    categoria,
    adicionadaEm: data,
  };
  return { ...semChave, chave: chaveDaFonte(semChave) };
}

export function lerDossiePesquisa(storage: StorageDossie): FonteDossiePesquisa[] {
  try {
    const bruto = storage.getItem(CHAVE_DOSSIE_PESQUISA);
    if (!bruto) return [];
    const valor: unknown = JSON.parse(bruto);
    if (!Array.isArray(valor)) return [];
    const fontes = valor
      .map((item) => normalizarFonteDossie(item, (item as Record<string, unknown>)?.adicionadaEm as string | undefined))
      .filter((item): item is FonteDossiePesquisa => item !== null);
    return fontes.slice(0, LIMITE_FONTES_DOSSIE);
  } catch {
    return [];
  }
}

function gravar(storage: StorageDossie, fontes: FonteDossiePesquisa[]): boolean {
  try {
    storage.setItem(CHAVE_DOSSIE_PESQUISA, JSON.stringify(fontes));
    return true;
  } catch {
    return false;
  }
}

export function adicionarFonteDossie(
  storage: StorageDossie,
  entrada: unknown,
  agora = new Date().toISOString(),
): ResultadoDossie {
  const fonte = normalizarFonteDossie(entrada, agora);
  if (!fonte) return { ok: false, adicionada: false, total: lerDossiePesquisa(storage).length, motivo: 'entrada_invalida' };
  const fontes = lerDossiePesquisa(storage);
  if (fontes.some((item) => item.chave === fonte.chave)) {
    return { ok: true, adicionada: false, total: fontes.length };
  }
  if (fontes.length >= LIMITE_FONTES_DOSSIE) {
    return { ok: false, adicionada: false, total: fontes.length, motivo: 'limite_atingido' };
  }
  const atualizadas = [...fontes, fonte];
  if (!gravar(storage, atualizadas)) {
    return { ok: false, adicionada: false, total: fontes.length, motivo: 'armazenamento_indisponivel' };
  }
  return { ok: true, adicionada: true, total: atualizadas.length };
}

export function removerFonteDossie(storage: StorageDossie, chave: string): FonteDossiePesquisa[] {
  const fontes = lerDossiePesquisa(storage).filter((fonte) => fonte.chave !== chave);
  gravar(storage, fontes);
  return fontes;
}

export function limparDossiePesquisa(storage: StorageDossie): boolean {
  try {
    storage.removeItem(CHAVE_DOSSIE_PESQUISA);
    return true;
  } catch {
    return false;
  }
}


export const LIMITE_ARQUIVO_DOSSIE = 250_000;

export type ResultadoImportacaoDossie = {
  ok: boolean;
  importadas: number;
  ignoradas: number;
  total: number;
  limiteAtingido: boolean;
  motivo?: 'arquivo_grande' | 'json_invalido' | 'formato_invalido' | 'armazenamento_indisponivel';
};

export function exportarDossiePesquisa(
  storage: StorageDossie,
  exportadoEm = new Date().toISOString(),
): string {
  const pacote = {
    formato: 'wlf-dossie-pesquisa',
    versao: 1,
    exportadoEm,
    fontes: lerDossiePesquisa(storage),
  };
  return JSON.stringify(pacote, null, 2);
}

export function importarDossiePesquisa(
  storage: StorageDossie,
  conteudo: string,
  agora = new Date().toISOString(),
): ResultadoImportacaoDossie {
  const atuais = lerDossiePesquisa(storage);
  if (conteudo.length > LIMITE_ARQUIVO_DOSSIE) {
    return { ok: false, importadas: 0, ignoradas: 0, total: atuais.length, limiteAtingido: false, motivo: 'arquivo_grande' };
  }

  let pacote: unknown;
  try {
    pacote = JSON.parse(conteudo);
  } catch {
    return { ok: false, importadas: 0, ignoradas: 0, total: atuais.length, limiteAtingido: false, motivo: 'json_invalido' };
  }
  if (!pacote || typeof pacote !== 'object' || Array.isArray(pacote)) {
    return { ok: false, importadas: 0, ignoradas: 0, total: atuais.length, limiteAtingido: false, motivo: 'formato_invalido' };
  }
  const objeto = pacote as Record<string, unknown>;
  if (objeto.formato !== 'wlf-dossie-pesquisa' || objeto.versao !== 1 || !Array.isArray(objeto.fontes)) {
    return { ok: false, importadas: 0, ignoradas: 0, total: atuais.length, limiteAtingido: false, motivo: 'formato_invalido' };
  }

  const mapa = new Map(atuais.map((fonte) => [fonte.chave, fonte]));
  let importadas = 0;
  let ignoradas = Math.max(0, objeto.fontes.length - 500);
  let limiteAtingido = false;
  for (const item of objeto.fontes.slice(0, 500)) {
    const registro = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    const normalizada = normalizarFonteDossie(
      item,
      typeof registro.adicionadaEm === 'string' ? registro.adicionadaEm : agora,
    );
    if (!normalizada || mapa.has(normalizada.chave)) {
      ignoradas += 1;
      continue;
    }
    if (mapa.size >= LIMITE_FONTES_DOSSIE) {
      ignoradas += 1;
      limiteAtingido = true;
      continue;
    }
    mapa.set(normalizada.chave, normalizada);
    importadas += 1;
  }

  const atualizadas = [...mapa.values()].slice(0, LIMITE_FONTES_DOSSIE);
  if (importadas > 0 && !gravar(storage, atualizadas)) {
    return {
      ok: false,
      importadas: 0,
      ignoradas,
      total: atuais.length,
      limiteAtingido,
      motivo: 'armazenamento_indisponivel',
    };
  }
  return { ok: true, importadas, ignoradas, total: atualizadas.length, limiteAtingido };
}


export function formatarCitacaoDossie(fonte: FonteDossiePesquisa, destinoCompleto?: string): string {
  const origem = [fonte.origem, fonte.tipo].filter(Boolean).join(' — ');
  const timestamp = fonte.consultadoEm ? new Date(fonte.consultadoEm) : null;
  const dataConsulta = timestamp && !Number.isNaN(timestamp.getTime())
    ? ' Consulta realizada em ' + timestamp.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ' (data da consulta, não da publicação).'
    : '';
  const destino = destinoCompleto || fonte.urlFonte || fonte.hrefWlf || '';
  return fonte.titulo + '. ' + origem + '.' + dataConsulta + (destino ? ' Disponível em: ' + destino + '.' : '');
}
