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
