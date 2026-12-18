import {
  limparDossiePesquisa,
  lerDossiePesquisa,
  removerFonteDossie,
  type FonteDossiePesquisa,
  type StorageDossie,
} from '../lib/assistente/dossie-pesquisa';

function elemento<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe = '',
  texto = '',
): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  if (classe) item.className = classe;
  if (texto) item.textContent = texto;
  return item;
}

function linkSeguro(fonte: FonteDossiePesquisa): HTMLAnchorElement | null {
  const destino = fonte.urlFonte ?? fonte.hrefWlf;
  if (!destino) return null;
  const interno = destino.startsWith('/') && !destino.startsWith('//')
    && !destino.includes('\\') && !/\s/.test(destino);
  let externo = false;
  try {
    const url = new URL(destino);
    externo = url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    externo = false;
  }
  if (!interno && !externo) return null;
  const link = document.createElement('a');
  link.href = destino;
  link.textContent = fonte.urlFonte ? 'Abrir fonte original' : 'Abrir conteúdo na WLF';
  if (fonte.urlFonte) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function iniciarDossie(): void {
  const raiz = document.querySelector<HTMLElement>('[data-dossie-pesquisa]');
  if (!raiz) return;

  const lista = raiz.querySelector<HTMLElement>('[data-dossie-lista]');
  const vazio = raiz.querySelector<HTMLElement>('[data-dossie-vazio]');
  const contador = raiz.querySelector<HTMLElement>('[data-dossie-contador]');
  const status = raiz.querySelector<HTMLElement>('[data-dossie-status]');
  const imprimir = raiz.querySelector<HTMLButtonElement>('[data-dossie-imprimir]');
  const limpar = raiz.querySelector<HTMLButtonElement>('[data-dossie-limpar]');

  function obterStorage(): StorageDossie | null {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  function formatarData(valor: string): string {
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? 'data não disponível' : data.toLocaleString('pt-BR');
  }

  function renderizarFonte(fonte: FonteDossiePesquisa): HTMLElement {
    const artigo = elemento('article', 'dossie-fonte');
    const topo = elemento('div', 'dossie-fonte__topo');
    const selo = elemento('span', 'dossie-fonte__selo',
      fonte.categoria === 'externa' ? 'Pesquisa pública' : 'Base WLF');
    const data = elemento('span', 'dossie-fonte__meta', 'Adicionada em ' + formatarData(fonte.adicionadaEm));
    topo.append(selo, data);
    artigo.append(topo);
    artigo.append(elemento('h3', '', fonte.titulo));
    artigo.append(elemento('p', 'dossie-fonte__meta', fonte.origem + ' · ' + fonte.tipo));
    if (fonte.consultadoEm) {
      artigo.append(elemento('p', 'dossie-fonte__meta', 'Consultada em ' + formatarData(fonte.consultadoEm) + ' (data da consulta, não da publicação).'));
    }
    artigo.append(elemento('p', '', fonte.trecho));

    if (fonte.correspondencias.length > 0) {
      artigo.append(elemento('p', 'dossie-fonte__meta', 'Termos correspondentes: ' + fonte.correspondencias.join(' · ')));
    }
    if (fonte.recuperacao) artigo.append(elemento('p', 'dossie-fonte__meta', fonte.recuperacao));

    const acoes = elemento('div', 'dossie-fonte__acoes');
    const link = linkSeguro(fonte);
    if (link) acoes.append(link);
    const remover = elemento('button', '', 'Remover do dossiê');
    remover.type = 'button';
    remover.addEventListener('click', () => {
      const storage = obterStorage();
      if (!storage) return mostrarStatus('O armazenamento local está indisponível neste navegador.');
      removerFonteDossie(storage, fonte.chave);
      atualizar();
      mostrarStatus('Referência removida do dossiê.');
    });
    acoes.append(remover);
    artigo.append(acoes);
    return artigo;
  }

  function mostrarStatus(mensagem: string): void {
    if (status) status.textContent = mensagem;
  }

  function atualizar(): void {
    if (!lista || !vazio || !contador || !imprimir || !limpar) return;
    const storage = obterStorage();
    if (!storage) {
      lista.replaceChildren();
      vazio.hidden = false;
      contador.textContent = 'Armazenamento local indisponível.';
      imprimir.disabled = true;
      limpar.disabled = true;
      mostrarStatus('Este navegador bloqueou o armazenamento local. Verifique as permissões de privacidade.');
      return;
    }

    const fontes = lerDossiePesquisa(storage);
    lista.replaceChildren(...fontes.map(renderizarFonte));
    vazio.hidden = fontes.length > 0;
    contador.textContent = fontes.length + (fontes.length === 1 ? ' referência salva neste navegador.' : ' referências salvas neste navegador.');
    imprimir.disabled = fontes.length === 0;
    limpar.disabled = fontes.length === 0;
  }

  imprimir?.addEventListener('click', () => {
    const storage = obterStorage();
    if (!storage) return mostrarStatus('O armazenamento local está indisponível neste navegador.');
    if (lerDossiePesquisa(storage).length > 0) window.print();
  });

  limpar?.addEventListener('click', () => {
    const storage = obterStorage();
    if (!storage) return mostrarStatus('O armazenamento local está indisponível neste navegador.');
    if (!window.confirm('Limpar todas as referências deste dossiê neste navegador?')) return;
    if (!limparDossiePesquisa(storage)) return mostrarStatus('Não foi possível limpar o dossiê.');
    atualizar();
    mostrarStatus('Dossiê limpo neste navegador.');
  });

  atualizar();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarDossie, { once: true });
} else {
  iniciarDossie();
}
